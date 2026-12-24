# Local fallback for private-repository GitHub Actions runner admission failures.
# Run from Windows PowerShell: powershell -ExecutionPolicy Bypass -File .\scripts\verify-arcade.ps1
$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path (Join-Path $PSScriptRoot '..'))
$report = Join-Path (Get-Location) 'arcade-verification.log'
"Arcade local validation - $(Get-Date -Format o)" | Set-Content -Encoding UTF8 $report
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  "BLOCKED: npm is not on PATH. Install/activate Node 22." | Tee-Object -FilePath $report -Append
  exit 2
}
$steps = @(
  @{ Name='Dependency installation'; Command='npm ci' },
  @{ Name='Automated tests'; Command='npm test -- --reporter=dot' },
  @{ Name='TypeScript and Vite build'; Command='npm run build' }
)
foreach ($step in $steps) {
  ("STEP: " + $step.Name + " :: " + $step.Command) | Tee-Object -FilePath $report -Append
  & cmd.exe /d /s /c ($step.Command + ' 2>&1') | Tee-Object -FilePath $report -Append
  if ($LASTEXITCODE -ne 0) {
    ("FAILED: " + $step.Name + " (exit " + $LASTEXITCODE + ")") | Tee-Object -FilePath $report -Append
    exit $LASTEXITCODE
  }
}
"PASS: all local test and build steps finished successfully." | Tee-Object -FilePath $report -Append
exit 0
