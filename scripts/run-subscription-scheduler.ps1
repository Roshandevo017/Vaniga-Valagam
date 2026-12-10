param(
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Push-Location $ProjectRoot

try {
  Write-Host "[Vaniga Valagam] Running subscription reminder scheduler..." -ForegroundColor Cyan
  if ($DryRun) {
    node "scripts\run-subscription-scheduler.mjs" --dry-run
  } else {
    node "scripts\run-subscription-scheduler.mjs"
  }
  $code = $LASTEXITCODE
  if ($code -eq 0) {
    Write-Host "[Vaniga Valagam] Scheduler completed successfully." -ForegroundColor Green
  } else {
    Write-Host "[Vaniga Valagam] Scheduler exited with code $code." -ForegroundColor Red
  }
  exit $code
} finally {
  Pop-Location
}
