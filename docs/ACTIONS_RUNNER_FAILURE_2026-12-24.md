# GitHub Actions runner-admission diagnostic — 2026-12-24

## Evidence
- Original build/test run: https://github.com/StanTCL/cip-spin-throw-booth/actions/runs/51566394774 — failure.
- Independent minimal runner probe: https://github.com/StanTCL/cip-spin-throw-booth/actions/runs/51566394844 — failure.
- Both jobs reported no executed steps. The connector returned no step summaries and log retrieval returned BlobNotFound on earlier runs.
- The minimal diagnostic only runs `echo` and `node --version`, without checkout, dependencies, or project code.
- Therefore the failure is occurring before the game's test/build steps. **Exact GitHub account/runner restriction remains unknown**: do not claim it is definitely billing.

## Owner-side account checks (required to identify the exact cause)
1. Open the minimal run page and read any visible top-of-page annotation/banner. Capture its exact text.
2. In GitHub personal Settings > Billing and licensing (or Billing and plans) > Budgets and alerts / Usage, review Actions spending budgets, exhausted included usage, payment issues, and stop-usage settings. Changing a budget or billing settings must be performed by the owner.
3. In the private repo Settings > Actions > General, verify Actions permissions and that GitHub-hosted runners are allowed.
4. If the diagnostic still fails after resolving any restriction, contact GitHub Support with the two run IDs above and the symptom: `completed/failure`, no job steps, no logs / BlobNotFound.
5. Once GitHub-hosted runners work, re-run the draft PR workflow; do not merge without a successful `npm test` and `npm run build`.

## Independent local verification (Windows)
Run `powershell -ExecutionPolicy Bypass -File .\scripts\verify-arcade.ps1` from the repository root, with Node 22 and npm available. The script installs from package lock, executes Vitest and Vite/TypeScript build, and writes `arcade-verification.log`. Do not commit the generated log (it can contain environment data); share only relevant error excerpts.

## Release gate
- Added four arcade modes and original 25-career founding badges remain **DRAFT / NOT DEPLOYED**.
- A source review or minimal runner diagnostic is not a substitute for a passing build or mobile gameplay verification.
