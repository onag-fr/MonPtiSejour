<#
.SYNOPSIS
  Déploie le paquet de MonPtiSéjour sur la Web App de production (ADR-052, V0.9.0.0).

.DESCRIPTION
  Déploiement ZIP par Azure CLI, authentifié par Entra ID (aucune authentification de base),
  avec la session Azure CLI déjà ouverte par le propriétaire (principal de service de
  déploiement : le secret n'est jamais passé à ce script ni écrit sur disque par lui).

  Contrôles avant tout envoi, le script s'arrête au premier écart :
    - session Azure CLI ouverte sur l'abonnement et le locataire attendus ;
    - paquet présent, manifeste lisible, construit depuis un commit (gitDirty refusé) ;
    - Web App présente, HTTPS uniquement, Easy Auth actif (jamais de code exposé sans Easy Auth) ;
    - plateforme alignée sur PUBLIC_ORIGIN et ALLOWED_USER_OBJECT_IDS (Sync-PlatformSettings.ps1
      -Check : origines CORS, redirections et identités d'Easy Auth) ;
    - confirmation : saisie du nom de la Web App, ou -Confirmed après autorisation explicite
      du propriétaire.
  Déploiement sans le suivi de démarrage d'Azure CLI (--track-status false) : au premier
  déploiement, ce suivi a signalé un échec alors que le site démarrait (constat de V0.9.0.0) ;
  Test-Deployment.ps1, qui attend que la santé réponde, fait foi.
  Après le déploiement : ligne ajoutée à artifacts/deployments.log (sans secret), puis
  Test-Deployment.ps1 sur l'adresse de la Web App.

  Avant un déploiement qui n'est pas le premier : sauvegarde manuelle vérifiée dans l'application
  et paquet précédent conservé dans artifacts/ (retour arrière par redéploiement,
  APPLICATION_DEPLOYMENT.md).
  Compatible Windows PowerShell 5.1 et PowerShell 7 (fichier en UTF-8 avec BOM).

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/Deploy-Application.ps1 -SubscriptionId <id> -TenantId <id>
#>
param(
  [Parameter(Mandatory = $true)][string]$SubscriptionId,
  [Parameter(Mandatory = $true)][string]$TenantId,
  [string]$ResourceGroup = 'mps-fc-main-rg-001',
  [string]$AppName = 'mps-fc-app-001',
  [string]$PackagePath,
  [switch]$Confirmed,
  [switch]$SkipTests
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

function Invoke-Az([string[]]$Arguments) {
  $output = & az @Arguments --only-show-errors
  if ($LASTEXITCODE -ne 0) { throw "Échec : az $($Arguments -join ' ') (code $LASTEXITCODE)" }
  return ($output -join "`n")
}

if (-not (Get-Command az -ErrorAction SilentlyContinue)) { throw 'Azure CLI (az) introuvable.' }

# 1. Session et cible.
$account = (& az account show --output json --only-show-errors) -join "`n"
if ($LASTEXITCODE -ne 0) { throw 'Aucune session Azure CLI : le propriétaire ouvre la session (az login).' }
$account = $account | ConvertFrom-Json
if ($account.id -ne $SubscriptionId) { throw "Abonnement actif $($account.id), attendu $SubscriptionId." }
if ($account.tenantId -ne $TenantId) { throw "Locataire actif $($account.tenantId), attendu $TenantId." }
Write-Output "Session : $($account.user.type) $($account.user.name), abonnement $($account.name)"

# 2. Paquet et manifeste.
if (-not $PackagePath) {
  $version = (Get-Content -Raw -Encoding UTF8 'version.json' | ConvertFrom-Json).version
  $PackagePath = Join-Path $root "artifacts/MonPtiSejour-v$version.zip"
}
if (-not (Test-Path $PackagePath)) { throw "Paquet introuvable : $PackagePath (npm run package)." }
$PackagePath = (Resolve-Path $PackagePath).Path
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::OpenRead($PackagePath)
try {
  $entry = $archive.GetEntry('manifest.json')
  if (-not $entry) { throw 'manifest.json absent du paquet.' }
  $reader = New-Object IO.StreamReader($entry.Open(), [Text.Encoding]::UTF8)
  try { $manifest = $reader.ReadToEnd() | ConvertFrom-Json } finally { $reader.Dispose() }
}
finally { $archive.Dispose() }
if ($manifest.gitDirty) { throw 'Paquet construit depuis une copie de travail modifiée (gitDirty) : refusé.' }
Write-Output "Paquet : version $($manifest.version), commit $($manifest.gitCommit), construit le $($manifest.buildDate)"

# 3. Web App et Easy Auth.
$site = Invoke-Az @('webapp', 'show', '--resource-group', $ResourceGroup, '--name', $AppName,
  '--query', '{id:id,host:defaultHostName,httpsOnly:httpsOnly,state:state}', '--output', 'json') |
  ConvertFrom-Json
if (-not $site.httpsOnly) { throw "$AppName : HTTPS uniquement non activé." }
$auth = Invoke-Az @('rest', '--method', 'get', '--url',
  "https://management.azure.com$($site.id)/config/authsettingsV2?api-version=2024-04-01",
  '--output', 'json') | ConvertFrom-Json
if (-not $auth.properties.platform.enabled) {
  throw "$AppName : Easy Auth inactif ; il doit être configuré avant tout déploiement du code."
}
if ($auth.properties.globalValidation.unauthenticatedClientAction -ne 'AllowAnonymous') {
  throw "$AppName : Easy Auth doit être en mode « anonyme autorisé » (ADR-007)."
}
Write-Output "Cible : $AppName ($($site.host)), état $($site.state), Easy Auth actif"
& (Join-Path $PSScriptRoot 'Sync-PlatformSettings.ps1') -SubscriptionId $SubscriptionId -TenantId $TenantId `
  -ResourceGroup $ResourceGroup -AppName $AppName -Check
if ($LASTEXITCODE -ne 0) { throw 'Plateforme non alignée : lancer Sync-PlatformSettings.ps1 avant de déployer.' }

# 4. Confirmation.
if (-not $Confirmed) {
  $answer = Read-Host "Saisir « $AppName » pour déployer la version $($manifest.version)"
  if ($answer -ne $AppName) { throw 'Déploiement annulé.' }
}

# 5. Déploiement (Entra ID, sans authentification de base) et journal local.
Invoke-Az @('webapp', 'deploy', '--resource-group', $ResourceGroup, '--name', $AppName,
  '--src-path', $PackagePath, '--type', 'zip', '--track-status', 'false', '--output', 'none') | Out-Null
$logLine = '{0}	{1}	{2}	{3}	{4}' -f (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ'),
  $AppName, $manifest.version, $manifest.gitCommit, (Split-Path -Leaf $PackagePath)
New-Item -ItemType Directory -Force (Join-Path $root 'artifacts') | Out-Null
Add-Content -Encoding UTF8 -Path (Join-Path $root 'artifacts/deployments.log') -Value $logLine
Write-Output "Déployé : version $($manifest.version) sur $AppName"

if (-not $SkipTests) {
  & (Join-Path $PSScriptRoot 'Test-Deployment.ps1') -BaseUrl "https://$($site.host)"
  if ($LASTEXITCODE -ne 0) { throw 'Tests de fumée en échec après le déploiement.' }
}
