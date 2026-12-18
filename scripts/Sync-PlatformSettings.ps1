<#
.SYNOPSIS
  Aligne les réglages de la plateforme App Service sur les paramètres de l'application
  (V0.9.0.0, décision du propriétaire du 18 décembre 2026).

.DESCRIPTION
  Source unique : deux paramètres de l'application (variables d'environnement de la Web App).
    PUBLIC_ORIGIN            adresses publiques (https://hôte, séparées par des virgules)
                             -> origines CORS d'App Service
                             -> « Allowed external redirect URLs » d'Easy Auth
                                (sans elles, Easy Auth refuse toute création par un 403 vide :
                                protection anti-CSRF, ADR-007)
    ALLOWED_USER_OBJECT_IDS  Object IDs Entra des propriétaires
                             -> identités autorisées par la politique d'Easy Auth
  Reste manuel (le principal de service n'a pas accès à Entra) : l'adresse de redirection
  https://<adresse>/.auth/login/aad/callback de l'inscription d'application.

  Affiche les écarts ; -Check s'arrête là (code 1 si un écart existe, utilisé par
  Deploy-Application.ps1). Sinon, applique après confirmation (saisie du nom de la Web App, ou
  -Confirmed après autorisation explicite du propriétaire), puis relit et vérifie.
  Refuse d'agir si Easy Auth est inactif. Aucun secret lu ni écrit.
  Compatible Windows PowerShell 5.1 et PowerShell 7 (fichier en UTF-8 avec BOM).

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/Sync-PlatformSettings.ps1 -SubscriptionId <id> -TenantId <id> -Check
#>
param(
  [Parameter(Mandatory = $true)][string]$SubscriptionId,
  [Parameter(Mandatory = $true)][string]$TenantId,
  [string]$ResourceGroup = 'mps-fc-main-rg-001',
  [string]$AppName = 'mps-fc-app-001',
  [switch]$Check,
  [switch]$Confirmed
)
$ErrorActionPreference = 'Stop'
$guid = '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
$authApi = 'api-version=2024-04-01'

function Invoke-Az([string[]]$Arguments) {
  $output = & az @Arguments --only-show-errors
  if ($LASTEXITCODE -ne 0) { throw "Échec : az $($Arguments -join ' ') (code $LASTEXITCODE)" }
  return ($output -join "`n")
}

function Split-List([string]$Value) {
  return @(($Value -split ',') | ForEach-Object { $_.Trim() } | Where-Object { $_ })
}

# Ensembles comparés sans tenir compte de l'ordre ni de la casse.
function Get-Difference([string[]]$Current, [string[]]$Desired) {
  $cur = @($Current | ForEach-Object { $_.ToLowerInvariant() })
  $des = @($Desired | ForEach-Object { $_.ToLowerInvariant() })
  [pscustomobject]@{
    Missing = @($des | Where-Object { $cur -notcontains $_ })
    Extra   = @($cur | Where-Object { $des -notcontains $_ })
  }
}

function Write-JsonBody([object]$Value) {
  $path = [IO.Path]::Combine([IO.Path]::GetTempPath(), "mps-sync-$([guid]::NewGuid()).json")
  # ASCII seul : Azure CLI réencode le corps dans la page de code de Windows.
  $json = [regex]::Replace(($Value | ConvertTo-Json -Depth 30 -Compress), '[^\x00-\x7F]',
    { param($m) '\u{0:x4}' -f [int][char]$m.Value })
  [IO.File]::WriteAllText($path, $json, (New-Object Text.UTF8Encoding $false))
  return $path
}

if (-not (Get-Command az -ErrorAction SilentlyContinue)) { throw 'Azure CLI (az) introuvable.' }
$account = (& az account show --output json --only-show-errors) -join "`n"
if ($LASTEXITCODE -ne 0) { throw 'Aucune session Azure CLI : le propriétaire ouvre la session (az login).' }
$account = $account | ConvertFrom-Json
if ($account.id -ne $SubscriptionId) { throw "Abonnement actif $($account.id), attendu $SubscriptionId." }
if ($account.tenantId -ne $TenantId) { throw "Locataire actif $($account.tenantId), attendu $TenantId." }

# 1. Source : paramètres de l'application.
$settings = Invoke-Az @('webapp', 'config', 'appsettings', 'list', '--resource-group', $ResourceGroup,
  '--name', $AppName, '--subscription', $SubscriptionId, '--output', 'json') | ConvertFrom-Json
$origins = Split-List (($settings | Where-Object { $_.name -eq 'PUBLIC_ORIGIN' }).value)
$identities = Split-List (($settings | Where-Object { $_.name -eq 'ALLOWED_USER_OBJECT_IDS' }).value)
if (-not $origins.Count) { throw 'PUBLIC_ORIGIN absent ou vide.' }
foreach ($o in $origins) {
  $u = $null
  if (-not [Uri]::TryCreate($o, [UriKind]::Absolute, [ref]$u) -or $u.Scheme -ne 'https' -or
    $u.GetLeftPart([UriPartial]::Authority) -ne $o) { throw "PUBLIC_ORIGIN : adresse invalide (https://hôte attendu) : $o" }
}
if (-not $identities.Count) { throw 'ALLOWED_USER_OBJECT_IDS absent ou vide.' }
foreach ($i in $identities) { if ($i -notmatch $guid) { throw "ALLOWED_USER_OBJECT_IDS : GUID invalide : $i" } }
$identities = @($identities | ForEach-Object { $_.ToLowerInvariant() })

# 2. État de la plateforme.
$site = Invoke-Az @('webapp', 'show', '--resource-group', $ResourceGroup, '--name', $AppName,
  '--subscription', $SubscriptionId, '--query', 'id', '--output', 'tsv')
$authUrl = "https://management.azure.com$site/config/authsettingsV2?$authApi"
$webUrl = "https://management.azure.com$site/config/web?$authApi"
function Read-State {
  $auth = Invoke-Az @('rest', '--method', 'get', '--url', $authUrl, '--output', 'json') | ConvertFrom-Json
  $web = Invoke-Az @('rest', '--method', 'get', '--url', $webUrl, '--output', 'json') | ConvertFrom-Json
  $aad = $auth.properties.identityProviders.azureActiveDirectory
  [pscustomobject]@{
    Auth       = $auth
    Enabled    = [bool]$auth.properties.platform.enabled
    Cors       = @($web.properties.cors.allowedOrigins | Where-Object { $_ })
    Redirects  = @($auth.properties.login.allowedExternalRedirectUrls | Where-Object { $_ })
    Identities = @($aad.validation.defaultAuthorizationPolicy.allowedPrincipals.identities | Where-Object { $_ })
  }
}
function Get-Drift($State) {
  [ordered]@{
    'origines CORS'                       = Get-Difference $State.Cors $origins
    'redirections autorisées (Easy Auth)' = Get-Difference $State.Redirects $origins
    'identités autorisées (Easy Auth)'    = Get-Difference $State.Identities $identities
  }
}
# Affiche chaque écart (Write-Host : hors du flux de sortie) et renvoie leur nombre.
function Show-Drift($Drift) {
  $count = 0
  foreach ($name in $Drift.Keys) {
    $d = $Drift[$name]
    foreach ($m in $d.Missing) { Write-Host "ÉCART  $name : à ajouter $m"; $count++ }
    foreach ($e in $d.Extra) { Write-Host "ÉCART  $name : à retirer $e"; $count++ }
    if (-not ($d.Missing.Count + $d.Extra.Count)) { Write-Host "OK     $name" }
  }
  return $count
}

$state = Read-State
if (-not $state.Enabled) { throw "$AppName : Easy Auth inactif ; rien n'est modifié." }
$count = Show-Drift (Get-Drift $state)
if (-not $count) { Write-Output 'Plateforme alignée sur PUBLIC_ORIGIN et ALLOWED_USER_OBJECT_IDS.'; exit 0 }
if ($Check) { Write-Output "$count écart(s) : lancer Sync-PlatformSettings.ps1 sans -Check."; exit 1 }

# 3. Confirmation puis application.
if (-not $Confirmed) {
  $answer = Read-Host "Saisir « $AppName » pour appliquer ces $count changement(s)"
  if ($answer -ne $AppName) { throw 'Synchronisation annulée.' }
}
$cors = Write-JsonBody @{ properties = @{ cors = @{ allowedOrigins = $origins; supportCredentials = $false } } }
try { Invoke-Az @('rest', '--method', 'patch', '--url', $webUrl, '--body', "@$cors", '--output', 'none') | Out-Null }
finally { Remove-Item -Force $cors }
$p = $state.Auth.properties
if (-not $p.login) { $p | Add-Member -NotePropertyName login -NotePropertyValue ([pscustomobject]@{}) }
$p.login | Add-Member -Force -NotePropertyName allowedExternalRedirectUrls -NotePropertyValue $origins
$policy = $p.identityProviders.azureActiveDirectory.validation.defaultAuthorizationPolicy
$policy.allowedPrincipals | Add-Member -Force -NotePropertyName identities -NotePropertyValue $identities
$auth = Write-JsonBody @{ properties = $p }
try { Invoke-Az @('rest', '--method', 'put', '--url', $authUrl, '--body', "@$auth", '--output', 'none') | Out-Null }
finally { Remove-Item -Force $auth }

# 4. Relecture.
$after = Read-State
if (-not $after.Enabled) { throw "$AppName : Easy Auth inactif après l'écriture." }
$remaining = Show-Drift (Get-Drift $after)
if ($remaining) { Write-Output "$remaining écart(s) restant(s) après l'écriture."; exit 1 }
Write-Output 'Plateforme alignée (relue après écriture). Rappel : adresse de redirection Entra à ajouter à la main pour toute nouvelle adresse.'
