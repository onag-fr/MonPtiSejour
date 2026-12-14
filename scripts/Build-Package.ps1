<#
.SYNOPSIS
  Construit le paquet déployable unique de MonPtiSéjour (ADR-035, V0.3.2.0 : version minimale
  pour le POC Azure).

.DESCRIPTION
  ZIP autonome, sans node_modules ni lien symbolique :
    public/          frontend compilé (frontend/dist)
    server/server.js backend regroupé par Vite (Express, Helmet, Zod inclus)
    package.json     démarrage : npm start (node server/server.js)
    manifest.json    application, version du produit, format des données, commit, date
  Produit dans artifacts/ (exclu de Git). Avec -Verify, le paquet est extrait dans un dossier
  temporaire et son serveur est réellement démarré (backend/scripts/smoke-test.mjs).
  Compatible Windows PowerShell 5.1 et PowerShell 7 (fichier en UTF-8 avec BOM, sans quoi
  PowerShell 5.1 lit les accents en Windows-1252). Aucune action Azure.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/Build-Package.ps1 -Verify
#>
param(
  [string]$OutDir = 'artifacts',
  [switch]$Verify,
  [switch]$SkipBuild
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$utf8 = New-Object System.Text.UTF8Encoding $false

function Invoke-Checked([string]$File, [string[]]$Arguments) {
  & $File @Arguments
  if ($LASTEXITCODE -ne 0) { throw "Échec : $File $($Arguments -join ' ') (code $LASTEXITCODE)" }
}

$version = (Get-Content -Raw -Encoding UTF8 'version.json' | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+\.\d+$') { throw "Version du produit invalide : $version" }
$schema = [regex]::Match((Get-Content -Raw 'shared/src/migrations.ts'), 'SCHEMA_VERSION = (\d+)').Groups[1].Value
$commit = (& git rev-parse HEAD).Trim()
$dirty = [bool](& git status --porcelain)

if (-not $SkipBuild) { Invoke-Checked 'npm' @('run', 'build') }
foreach ($required in @('frontend/dist/index.html', 'backend/dist/server.js')) {
  if (-not (Test-Path $required)) { throw "Build manquant : $required" }
}

$name = "MonPtiSejour-v$version"
$staging = Join-Path $root (Join-Path $OutDir $name)
$zip = Join-Path $root (Join-Path $OutDir "$name.zip")
if (Test-Path $staging) { Remove-Item -Recurse -Force $staging }
if (Test-Path $zip) { Remove-Item -Force $zip }
New-Item -ItemType Directory -Force (Join-Path $staging 'server') | Out-Null
Copy-Item -Recurse 'frontend/dist' (Join-Path $staging 'public')
Copy-Item 'backend/dist/server.js' (Join-Path $staging 'server/server.js')

$package = [ordered]@{
  name    = 'monptisejour'
  private = $true
  type    = 'module'
  scripts = [ordered]@{ start = 'node server/server.js' }
  engines = [ordered]@{ node = '>=24.0.0 <25' }
}
$manifest = [ordered]@{
  application   = 'MonPtiSéjour'
  version       = $version
  schemaVersion = [int]$schema
  gitCommit     = $commit
  gitDirty      = $dirty
  buildDate     = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
}
[IO.File]::WriteAllText((Join-Path $staging 'package.json'), ($package | ConvertTo-Json -Depth 5), $utf8)
[IO.File]::WriteAllText((Join-Path $staging 'manifest.json'), ($manifest | ConvertTo-Json -Depth 5), $utf8)

# ZIP avec des séparateurs « / » (Compress-Archive de PowerShell 5.1 écrit des « \ », illisibles
# sous Linux) ; aucun lien symbolique n'est copié.
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::Open($zip, [IO.Compression.ZipArchiveMode]::Create)
try {
  Get-ChildItem -Recurse -File $staging | ForEach-Object {
    $entry = $_.FullName.Substring($staging.Length + 1).Replace('\', '/')
    [IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
      $archive, $_.FullName, $entry, [IO.Compression.CompressionLevel]::Optimal) | Out-Null
  }
}
finally { $archive.Dispose() }
Remove-Item -Recurse -Force $staging
if ($dirty) { Write-Warning 'Copie de travail modifiée : paquet non reproductible depuis un commit (gitDirty).' }
Write-Output "Paquet : $zip ($([math]::Round((Get-Item $zip).Length / 1KB)) Ko)"

if ($Verify) {
  $check = Join-Path ([IO.Path]::GetTempPath()) "monptisejour-paquet-$([guid]::NewGuid())"
  [IO.Compression.ZipFile]::ExtractToDirectory($zip, $check)
  try {
    $entries = [IO.Compression.ZipFile]::OpenRead($zip)
    $backslash = @($entries.Entries | Where-Object { $_.FullName.Contains('\') }).Count
    $entries.Dispose()
    if ($backslash) { throw "Entrées du ZIP avec « \ » : $backslash" }
    Invoke-Checked 'node' @('backend/scripts/smoke-test.mjs', '--server', (Join-Path $check 'server/server.js'))
  }
  finally { Remove-Item -Recurse -Force $check }
}
