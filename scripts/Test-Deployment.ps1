<#
.SYNOPSIS
  Tests de fumée de MonPtiSéjour déployé sur Azure, sans session ni donnée (V0.9.0.0).

.DESCRIPTION
  Requêtes anonymes uniquement, sans suivre les redirections :
    - santé publique 200 {"status":"ok"} (attendue jusqu'à -TimeoutSeconds : initialisation) ;
    - en-têtes de sécurité (HSTS, nosniff, politique de sécurité du contenu, no-store sur /api) ;
    - HTTP redirigé vers HTTPS ;
    - /api sans session : 401 RFC 9457 ; en-têtes d'identité forgés : refusés ;
    - pages sans session : redirection vers la connexion avec l'adresse demandée ;
    - Easy Auth actif : /.auth/login/aad redirige vers Microsoft Entra ID.
  Ne vérifie ni la connexion, ni le MFA, ni les données : recette manuelle (phase H).
  Avec -Local : serveur local (http://localhost) démarré avec AUTH_MODE=easyauth, sans les deux
  contrôles propres à Azure (HTTP vers HTTPS, Easy Auth), pour vérifier le script lui-même.
  Code de sortie 1 si un contrôle échoue. Compatible Windows PowerShell 5.1 et
  PowerShell 7 (fichier en UTF-8 avec BOM).

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/Test-Deployment.ps1 -BaseUrl https://mps-fc-app-001.azurewebsites.net
#>
param(
  [Parameter(Mandatory = $true)][string]$BaseUrl,
  [int]$TimeoutSeconds = 300,
  [switch]$Local
)
$ErrorActionPreference = 'Stop'
$uri = [Uri]$BaseUrl.TrimEnd('/')
$base = $uri.GetLeftPart([UriPartial]::Authority)
if ($uri.AbsolutePath -ne '/') { throw "Adresse sans chemin attendue : $BaseUrl" }
if ($Local) {
  if ($uri.Host -notin 'localhost', '127.0.0.1') { throw "-Local : adresse locale attendue : $BaseUrl" }
}
elseif ($uri.Scheme -ne 'https') { throw "Adresse HTTPS attendue : $BaseUrl" }

Add-Type -AssemblyName System.Net.Http
$handler = New-Object Net.Http.HttpClientHandler
$handler.AllowAutoRedirect = $false
$handler.UseCookies = $false
$client = New-Object Net.Http.HttpClient($handler)
$client.Timeout = [TimeSpan]::FromSeconds(30)
$script:failures = 0

function Send([string]$Url, [hashtable]$Headers = @{}) {
  $request = New-Object Net.Http.HttpRequestMessage([Net.Http.HttpMethod]::Get, $Url)
  foreach ($name in $Headers.Keys) { $request.Headers.TryAddWithoutValidation($name, $Headers[$name]) | Out-Null }
  $response = $client.SendAsync($request).GetAwaiter().GetResult()
  $all = @{}
  foreach ($h in $response.Headers) { $all[$h.Key.ToLowerInvariant()] = ($h.Value -join ', ') }
  foreach ($h in $response.Content.Headers) { $all[$h.Key.ToLowerInvariant()] = ($h.Value -join ', ') }
  [pscustomobject]@{
    Status   = [int]$response.StatusCode
    Headers  = $all
    Location = if ($response.Headers.Location) { $response.Headers.Location.ToString() } else { '' }
    Body     = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
  }
}

function Check([string]$Label, [bool]$Ok, [string]$Detail = '') {
  if ($Ok) { Write-Output "OK     $Label" }
  else { Write-Output "ÉCHEC  $Label $Detail"; $script:failures++ }
}

try {
  # Santé : 503 tant que l'initialisation du stockage n'est pas terminée.
  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  do {
    try { $health = Send "$base/api/v1/health" } catch { $health = $null }
    if ($health -and $health.Status -eq 200) { break }
    Start-Sleep -Seconds 10
  } while ((Get-Date) -lt $deadline)
  $healthOk = $health -and $health.Status -eq 200 -and ($health.Body | ConvertFrom-Json).status -eq 'ok'
  Check 'santé publique 200 {"status":"ok"}' $healthOk $(if ($health) { "(HTTP $($health.Status))" } else { '(injoignable)' })
  if (-not $healthOk) { exit 1 }
  Check 'santé : rien d''autre que le statut' ($health.Body.Trim() -eq '{"status":"ok"}') $health.Body
  Check 'santé : Cache-Control no-store' ($health.Headers['cache-control'] -match 'no-store')
  Check 'en-tête Strict-Transport-Security' ([bool]$health.Headers['strict-transport-security'])
  Check 'en-tête X-Content-Type-Options nosniff' ($health.Headers['x-content-type-options'] -eq 'nosniff')

  if (-not $Local) {
    $plain = Send ("http://$($uri.Host)/api/v1/health")
    Check 'HTTP redirigé vers HTTPS' (($plain.Status -in 301, 302, 307, 308) -and $plain.Location.StartsWith('https://')) "(HTTP $($plain.Status))"
  }

  $me = Send "$base/api/v1/me"
  Check '/api sans session : 401' ($me.Status -eq 401) "(HTTP $($me.Status))"
  Check '/api sans session : application/problem+json' ($me.Headers['content-type'] -match 'application/problem\+json')

  $forged = Send "$base/api/v1/me" @{
    'X-MS-CLIENT-PRINCIPAL-ID'   = '00000000-0000-4000-8000-000000000001'
    'X-MS-CLIENT-PRINCIPAL-NAME' = 'test-forge'
  }
  Check '/api avec en-têtes d''identité forgés : refusé' ($forged.Status -in 401, 403) "(HTTP $($forged.Status))"

  $page = Send "$base/reservations"
  Check 'page sans session : redirection vers la connexion' (($page.Status -eq 302) -and $page.Location.StartsWith('/.auth/login/aad')) "(HTTP $($page.Status) $($page.Location))"
  Check 'page sans session : retour à l''adresse demandée' ($page.Location -match 'post_login_redirect_uri=%2Freservations')
  Check 'page : politique de sécurité du contenu' ([bool]$page.Headers['content-security-policy'])

  if (-not $Local) {
    $login = Send "$base/.auth/login/aad"
    Check 'Easy Auth : connexion par Microsoft Entra ID' (($login.Status -eq 302) -and $login.Location.StartsWith('https://login.microsoftonline.com/')) "(HTTP $($login.Status))"
  }
}
finally { $client.Dispose() }

if ($script:failures) { Write-Output "$($script:failures) contrôle(s) en échec."; exit 1 }
Write-Output 'Tests de fumée : OK.'
