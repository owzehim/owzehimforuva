# Deploy Supabase Edge Functions from this computer (SEC-68).
#
# Edge Functions are deployed only from a maintainer's terminal, with the Supabase CLI login of
# that computer (`supabase login`). No Supabase access token is stored in GitHub, so access to
# the repository alone cannot deploy functions or reach the Supabase account.
#
# Usage (from the repository root):
#   ./scripts/deploy-functions.ps1 -Project dev        log-redemption manage-legal-consent
#   ./scripts/deploy-functions.ps1 -Project production log-redemption
#
# Production deploys only from branch `main`, DEV only from `dev`, and only when the working tree
# is clean and identical to the branch on GitHub, so each project runs exactly the reviewed code.
# verify_jwt and entry points come from supabase/config.toml. Database migrations are NOT run
# here (README: "Database changes and deployment"); apply them first when a function needs them.

param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('dev', 'production')]
    [string]$Project,

    [Parameter(Mandatory = $true, ValueFromRemainingArguments = $true)]
    [string[]]$Functions
)

$ErrorActionPreference = 'Stop'

function Stop-Deploy([string]$Message) {
    Write-Host $Message -ForegroundColor Red
    exit 1
}

$refs = @{ dev = 'smesebnighdcwqcgokhg'; production = 'npvcghdzrtqrlliprtnw' }
$branchFor = @{ dev = 'dev'; production = 'main' }
$projectRef = $refs[$Project]
$branch = $branchFor[$Project]

$root = (git rev-parse --show-toplevel).Trim()
if ($LASTEXITCODE -ne 0) { Stop-Deploy 'Run this inside the repository.' }
Set-Location $root

foreach ($name in $Functions) {
    if ($name -notmatch '^[a-z0-9-]+$') { Stop-Deploy "Invalid function name: $name" }
    if (-not (Test-Path "supabase/functions/$name/index.ts")) { Stop-Deploy "No function $name" }
}

$current = (git symbolic-ref --quiet --short HEAD)
if ($current -ne $branch) {
    Stop-Deploy "$Project deploys only from branch $branch (current: $current)."
}

if (git status --porcelain) {
    Stop-Deploy 'The working tree has uncommitted or untracked changes. Commit or stash them first.'
}

git fetch --quiet origin $branch
if ($LASTEXITCODE -ne 0) { Stop-Deploy "git fetch origin $branch failed." }
$local = (git rev-parse HEAD).Trim()
$remote = (git rev-parse "origin/$branch").Trim()
if ($local -ne $remote) {
    Stop-Deploy "Local $branch ($($local.Substring(0,7))) differs from origin/$branch ($($remote.Substring(0,7))). Pull or push first."
}

Write-Host ''
Write-Host "Project : $Project ($projectRef)"
Write-Host "Commit  : $($local.Substring(0,7)) on $branch"
Write-Host "Function: $($Functions -join ', ')"
if ($Project -eq 'production') {
    $answer = Read-Host 'Type production to deploy'
    if ($answer -ne 'production') { Stop-Deploy 'Cancelled.' }
}

foreach ($name in $Functions) {
    Write-Host "Deploying $name ..."
    supabase functions deploy $name --project-ref $projectRef --use-api
    if ($LASTEXITCODE -ne 0) { Stop-Deploy "Deploy of $name failed; functions after it were not deployed." }
}
Write-Host "Done: $($Functions -join ', ') -> $Project at $($local.Substring(0,7))." -ForegroundColor Green
