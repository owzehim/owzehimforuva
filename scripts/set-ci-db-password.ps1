# SEC-64: set (or replace) the password of the read-only database account
# `ci_readonly` that the GitHub Actions jobs use, and copy the connection
# string for the GitHub secret SUPABASE_PROD_DB_URL to the clipboard.
#
# Usage (from the repository root, after `supabase login`):
#   ./scripts/set-ci-db-password.ps1
#
# The password is made here, never shown and never stored. Only its SCRAM
# hash is sent to the database, so it does not end up in the database logs.
# Run it again at any time for a new password (then update the secret again).

$ErrorActionPreference = 'Stop'
$ProjectRef = 'npvcghdzrtqrlliprtnw'
$Iterations = 4096

function Stop-Script([string]$Message) {
    Write-Host $Message -ForegroundColor Red
    exit 1
}

function Get-RandomBytes([int]$Count) {
    $bytes = New-Object byte[] $Count
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    return , $bytes
}

function Get-HmacSha256([byte[]]$Key, [string]$Text) {
    $hmac = New-Object System.Security.Cryptography.HMACSHA256 -ArgumentList (, $Key)
    try { return , $hmac.ComputeHash([System.Text.Encoding]::ASCII.GetBytes($Text)) } finally { $hmac.Dispose() }
}

# Same format as pg_authid.rolpassword: SCRAM-SHA-256$<iterations>:<salt>$<StoredKey>:<ServerKey>
function Get-ScramVerifier([string]$Password, [byte[]]$Salt) {
    $derive = New-Object System.Security.Cryptography.Rfc2898DeriveBytes -ArgumentList $Password, $Salt, $Iterations, ([System.Security.Cryptography.HashAlgorithmName]::SHA256)
    try { $salted = $derive.GetBytes(32) } finally { $derive.Dispose() }
    $clientKey = Get-HmacSha256 $salted 'Client Key'
    $serverKey = Get-HmacSha256 $salted 'Server Key'
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try { $storedKey = $sha.ComputeHash($clientKey) } finally { $sha.Dispose() }
    return 'SCRAM-SHA-256${0}:{1}${2}:{3}' -f $Iterations, [Convert]::ToBase64String($Salt), [Convert]::ToBase64String($storedKey), [Convert]::ToBase64String($serverKey)
}

# 48 hex characters (192 random bits): no character that needs escaping in a URL.
$password = -join ((Get-RandomBytes 24) | ForEach-Object { $_.ToString('x2') })
$verifier = Get-ScramVerifier $password (Get-RandomBytes 16)

$tempDir = Join-Path $PSScriptRoot '../supabase/.temp'
$linkedRef = if (Test-Path "$tempDir/project-ref") { (Get-Content "$tempDir/project-ref" -Raw).Trim() } else { '' }
$poolerUrl = if (Test-Path "$tempDir/pooler-url") { (Get-Content "$tempDir/pooler-url" -Raw).Trim() } else { '' }
$poolerHost = if ($poolerUrl -match '@([a-z0-9.-]+\.pooler\.supabase\.com)') { $Matches[1] } else { '' }
if ($linkedRef -ne $ProjectRef -or -not $poolerHost) {
    Stop-Script "This folder is not linked to production. Run: supabase link --project-ref $ProjectRef"
}

$sqlFile = [System.IO.Path]::GetTempFileName()
try {
    $sql = "ALTER ROLE ci_readonly WITH PASSWORD '$verifier';"
    [System.IO.File]::WriteAllText($sqlFile, $sql)
    supabase db query --linked --project-ref $ProjectRef -f $sqlFile | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Stop-Script 'The password was not set. Was migration 20261226130000 applied to production, and are you logged in (supabase login)?'
    }
} finally {
    Remove-Item $sqlFile -Force -Confirm:$false
}

Set-Clipboard -Value "postgresql://ci_readonly.${ProjectRef}:${password}@${poolerHost}:5432/postgres"
Write-Host 'Password set. The connection string is on the clipboard (not shown here).' -ForegroundColor Green
Write-Host 'Paste it now: GitHub > Settings > Environments > production-db > SUPABASE_PROD_DB_URL > Update.'
