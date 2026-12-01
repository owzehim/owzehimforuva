# Deploy Supabase Edge Functions from this computer (SEC-68).
#
# Edge Functions are deployed only from a maintainer's terminal, with the Supabase CLI login of
# that computer (`supabase login`). No Supabase access token is stored in GitHub, so access to
# the repository alone cannot deploy functions or reach the Supabase account.
#
# Usage (from the repository root):
#   ./scripts/deploy-functions.ps1 -Project dev                  # only what changed since the last deploy
#   ./scripts/deploy-functions.ps1 -Project production
#   ./scripts/deploy-functions.ps1 -Project dev -All             # every function
#   ./scripts/deploy-functions.ps1 -Project dev log-redemption   # named functions only
#   add -DryRun to see the list without deploying
#
# Without names, the script compares the current commit with the commit this computer last
# deployed to that project (kept in .git/deploy-state-<project>.txt, never committed) and picks
# the function folders that changed. A change in _shared/, deno.lock or supabase/config.toml can
# affect every function, so then all functions are deployed. With no record yet, all functions.
#
# Production deploys only from branch `main`, DEV only from `dev`, and only when the working tree
# is clean and identical to the branch on GitHub, so each project runs exactly the reviewed code.
# verify_jwt and entry points come from supabase/config.toml. Database migrations are NOT run
# here (README: "Database changes and deployment"); apply them first when a function needs them.

param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('dev', 'production')]
    [string]$Project,

    [switch]$All,

    [switch]$DryRun,

    [Parameter(ValueFromRemainingArguments = $true)]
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

$allFunctions = @(Get-ChildItem supabase/functions -Directory |
    Where-Object { $_.Name -notlike '_*' -and (Test-Path (Join-Path $_.FullName 'index.ts')) } |
    ForEach-Object { $_.Name } | Sort-Object)

$current = (git symbolic-ref --quiet --short HEAD)
if ($current -ne $branch) {
    Stop-Deploy "$Project deploys only from branch $branch (current: $current). Run: git checkout $branch"
}

if (git status --porcelain) {
    Stop-Deploy 'The working tree has uncommitted or untracked changes. Commit or stash them first.'
}

git fetch --quiet origin $branch
if ($LASTEXITCODE -ne 0) { Stop-Deploy "git fetch origin $branch failed." }
$local = (git rev-parse HEAD).Trim()
$remote = (git rev-parse "origin/$branch").Trim()
if ($local -ne $remote) {
    Stop-Deploy "Local $branch ($($local.Substring(0,7))) differs from origin/$branch ($($remote.Substring(0,7))). Run: git pull"
}

$gitDir = (git rev-parse --absolute-git-dir).Trim()
$stateFile = Join-Path $gitDir "deploy-state-$Project.txt"
$lastDeployed = if (Test-Path $stateFile) { (Get-Content $stateFile -TotalCount 1).Trim() } else { '' }

$reason = ''
if ($Functions -and $Functions.Count -gt 0) {
    if ($All) { Stop-Deploy 'Use either -All or function names, not both.' }
    foreach ($name in $Functions) {
        if ($name -notmatch '^[a-z0-9-]+$') { Stop-Deploy "Invalid function name: $name" }
        if ($allFunctions -notcontains $name) { Stop-Deploy "No function $name" }
    }
    $selected = @($Functions)
    $reason = 'named on the command line'
} elseif ($All) {
    $selected = $allFunctions
    $reason = '-All'
} elseif (-not $lastDeployed) {
    $selected = $allFunctions
    $reason = "no earlier deploy recorded on this computer for $Project"
} else {
    $known = git rev-parse --verify --quiet "$lastDeployed^{commit}"
    if (-not $known) {
        $selected = $allFunctions
        $reason = "last recorded commit $($lastDeployed.Substring(0,7)) not found"
    } else {
        $changed = @(git diff --name-only $lastDeployed $local -- supabase/functions supabase/config.toml)
        $sharedChanged = $changed | Where-Object {
            $_ -like 'supabase/functions/_shared/*' -or $_ -eq 'supabase/functions/deno.lock' -or $_ -eq 'supabase/config.toml'
        }
        if ($sharedChanged) {
            $selected = $allFunctions
            $reason = "shared code changed since $($lastDeployed.Substring(0,7)) ($(@($sharedChanged)[0]) ...)"
        } else {
            $selected = @($changed |
                Where-Object { $_ -match '^supabase/functions/([a-z0-9-]+)/' } |
                ForEach-Object { $Matches[1] } | Sort-Object -Unique |
                Where-Object { $allFunctions -contains $_ })
            $reason = "changed since last deploy $($lastDeployed.Substring(0,7))"
            $removed = @($changed |
                Where-Object { $_ -match '^supabase/functions/([a-z0-9-]+)/index\.ts$' } |
                ForEach-Object { $Matches[1] } | Sort-Object -Unique |
                Where-Object { $allFunctions -notcontains $_ })
            if ($removed.Count -gt 0) {
                Write-Host "Removed from the repository (delete in the Supabase dashboard if still deployed): $($removed -join ', ')" -ForegroundColor Yellow
            }
        }
    }
}

Write-Host ''
Write-Host "Project  : $Project ($projectRef)"
Write-Host "Commit   : $($local.Substring(0,7)) on $branch"
Write-Host "Why      : $reason"
if ($selected.Count -eq 0) {
    Write-Host 'Nothing to deploy: no Edge Function changed since the last deploy.' -ForegroundColor Green
    exit 0
}
Write-Host "Functions: $($selected.Count) - $($selected -join ', ')"
if ($DryRun) {
    Write-Host 'Dry run: nothing deployed.' -ForegroundColor Yellow
    exit 0
}

$expected = if ($Project -eq 'production') { 'production' } else { 'y' }
$answer = Read-Host "Type $expected to deploy"
if ($answer -ne $expected) { Stop-Deploy 'Cancelled.' }

foreach ($name in $selected) {
    Write-Host "Deploying $name ..."
    supabase functions deploy $name --project-ref $projectRef --use-api
    if ($LASTEXITCODE -ne 0) {
        Stop-Deploy "Deploy of $name failed; functions after it were not deployed. Fix it and run the same command again."
    }
}

# Only a full selection (automatic or -All) moves the record forward; deploying a few named
# functions does not mean the others are up to date.
if (-not ($Functions -and $Functions.Count -gt 0)) {
    Set-Content -Path $stateFile -Value $local -Encoding ascii
}
Write-Host "Done: $($selected -join ', ') -> $Project at $($local.Substring(0,7))." -ForegroundColor Green
