# SEC-64: set (or replace) SHEET_RETRY_SECRET, the secret of the GitHub job
# "Sheet sync retry". It can only re-send Sheet rows; the daily deletion job
# keeps its own RETENTION_JOB_SECRET.
#
# Usage (from the repository root, after `supabase login`):
#   ./scripts/set-sheet-retry-secret.ps1
#
# The value is made here, saved as a production Edge Function secret, and
# copied to the clipboard for GitHub. It is never shown. Run it again at any
# time for a new value (then update the GitHub secret again).

$ErrorActionPreference = 'Stop'
$ProjectRef = 'npvcghdzrtqrlliprtnw'

$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
$secret = -join ($bytes | ForEach-Object { $_.ToString('x2') })

$envFile = [System.IO.Path]::GetTempFileName()
try {
    [System.IO.File]::WriteAllText($envFile, "SHEET_RETRY_SECRET=$secret`n")
    supabase secrets set --env-file $envFile --project-ref $ProjectRef | Out-Null
    $saved = $LASTEXITCODE -eq 0
} finally {
    Remove-Item $envFile -Force -Confirm:$false
}
if (-not $saved) {
    Write-Host 'The secret was not saved. Are you logged in (supabase login)?' -ForegroundColor Red
    exit 1
}

Set-Clipboard -Value $secret
Write-Host 'Saved in Supabase. The value is on the clipboard (not shown here).' -ForegroundColor Green
Write-Host 'Paste it now: GitHub > Settings > Environments > production-db > Add environment secret'
Write-Host 'Name: SHEET_RETRY_SECRET (if it already exists: the pencil icon next to it).'
