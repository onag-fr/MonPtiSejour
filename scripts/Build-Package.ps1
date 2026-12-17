<#
.SYNOPSIS
  Construit le paquet déployable unique de MonPtiSéjour (ADR-035, V0.3.2.0 : version minimale
  pour le POC Azure).

.DESCRIPTION
  ZIP autonome, sans lien symbolique :
    public/          frontend compilé en mode serveur (frontend/dist-server, V0.4.1.0)
    server/          backend regroupé par Vite (server.js et chunks/ : Express, Helmet, Zod inclus)
    node_modules/    seulement les dépendances non regroupables (télémétrie Azure Monitor),
                     installées par npm au moment de la construction (package-lock.json joint)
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

if (-not $SkipBuild) {
  Invoke-Checked 'npm' @('run', 'build')
  # Frontend en mode serveur (V0.4.1.0, D3) : surveillance du serveur, puis données sur l'API.
  Invoke-Checked 'npm' @('run', 'build:server', '--workspace=frontend')
}
foreach ($required in @('frontend/dist-server/index.html', 'backend/dist/server.js')) {
  if (-not (Test-Path $required)) { throw "Build manquant : $required" }
}
# Build défectueux (module compilé en double, QUALITE.md) : refusé avant la mise en paquet.
Invoke-Checked 'node' @('scripts/check-bundles.mjs')

$name = "MonPtiSejour-v$version"
$staging = Join-Path $root (Join-Path $OutDir $name)
$zip = Join-Path $root (Join-Path $OutDir "$name.zip")
Invoke-Checked 'node' @('scripts/zip.mjs', 'remove', $staging)
if (Test-Path $zip) { Remove-Item -Force $zip }
New-Item -ItemType Directory -Force $staging | Out-Null
Copy-Item -Recurse 'frontend/dist-server' (Join-Path $staging 'public')
Copy-Item -Recurse 'backend/dist' (Join-Path $staging 'server')

# Dépendances externes au regroupement (backend/vite.config.ts : ssr.external), à la version
# exacte de backend/package.json.
$backendDeps = (Get-Content -Raw -Encoding UTF8 'backend/package.json' | ConvertFrom-Json).dependencies
$external = [ordered]@{ '@azure/monitor-opentelemetry' = $backendDeps.'@azure/monitor-opentelemetry' }

$package = [ordered]@{
  name    = 'monptisejour'
  private = $true
  type    = 'module'
  scripts = [ordered]@{ start = 'node server/server.js' }
  engines = [ordered]@{ node = '>=24.0.0 <25' }
  dependencies = $external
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
Push-Location $staging
try { Invoke-Checked 'npm' @('install', '--omit=dev', '--no-audit', '--no-fund', '--ignore-scripts') }
finally { Pop-Location }

# ZIP par scripts/zip.mjs (Node) : entrées en « / » (lisibles sous Linux), chemins longs des
# dépendances de télémétrie pris en charge (l'API ZIP de .NET Framework, utilisée par Windows
# PowerShell 5.1, est limitée à 260 caractères). Raccourcis node_modules/.bin retirés (Windows).
Invoke-Checked 'node' @('scripts/zip.mjs', 'remove', (Join-Path $staging 'node_modules/.bin'))
Invoke-Checked 'node' @('scripts/zip.mjs', 'create', $staging, $zip)
Invoke-Checked 'node' @('scripts/zip.mjs', 'remove', $staging)
if ($dirty) { Write-Warning 'Copie de travail modifiée : paquet non reproductible depuis un commit (gitDirty).' }
Write-Output "Paquet : $zip ($([math]::Round((Get-Item $zip).Length / 1KB)) Ko)"

if ($Verify) {
  $check = Join-Path ([IO.Path]::GetTempPath()) "monptisejour-paquet-$([guid]::NewGuid())"
  try {
    # Extraction contrôlée (CRC, entrées sans « \ » ni sortie du dossier), puis démarrage réel.
    Invoke-Checked 'node' @('scripts/zip.mjs', 'extract', $zip, $check)
    Invoke-Checked 'node' @('backend/scripts/smoke-test.mjs', '--server', (Join-Path $check 'server/server.js'))
  }
  finally { & node scripts/zip.mjs remove $check }
}
