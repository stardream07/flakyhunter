# Flakehunter ⚔️

**Momo hunts flaky tests while you sleep.** This first case follows a coupon that leaks from one test into the next. The repository is named `flakyhunter`. The product name is Flakehunter.

**Continuing this project?** Read [HANDOFF.md](HANDOFF.md) for current status, known blockers, and a prompt for the next session. See the [original plan](docs/IMPLEMENTATION_PLAN.md) and [storyboard](docs/STORYBOARD.md).

## Run on Windows

Clone this repository and open a normal PowerShell window. Sign in to GitHub if prompted. If Git is missing, install Git for Windows first or download the repository ZIP and extract it. From an extracted copy, start at the setup script inside the project folder.

```powershell
git clone https://github.com/stardream07/flakyhunter.git
Set-Location flakyhunter
.\setup-windows.ps1
```

Review the installer first. It tries WinGet for missing Node and Git, uses npm for local packages, and checks the official Tirion PowerShell installer against a pinned Git blob before installing the CLI for the current user. It then runs the tests and starts an Omega hunt with a preset repair. A successful setup opens the journal. The script does not sign in, publish, spend model credits, or change execution policies. If scripts are disabled, use the manual steps in [HANDOFF.md](HANDOFF.md).

A starter for the Night Shift hackathon. Momo chases an order-dependent price failure in a deliberately defective cart fixture. This version targets the included sample only.

## Start offline

Use Node.js 22.18 or newer. From this folder run **node smoke.mjs** for dependency-free checks. Open **index.html** directly for the interactive browser edition. It uses a bundled copy of the core and a preset repair. The browser never launches tools. Use the second strategy to watch the skip guard reject an unsafe shortcut.

## Vitest on the local machine

Run npm install, review and retain the generated package-lock.json, then run npm test. The normal tests verify the detector without running an intentionally failing suite in CI. npm run dev serves the lab locally.

Run **npm run hunt -- example1** for 45 fresh Vitest processes. The ten scan orders produce four failures. The worker replays one failing and one passing seed twice each, checks price alone, copies only the sample to runs/example1/candidate, switches fixture factories there, then tries thirty orders. Each Vitest exit code, recorded test name, status and order must agree with the model. Monetary figures are computed by the cart code. Inspect the full Vitest JSON for actual failures. The baseline stays untouched.

Open runs/example1/journal.html for a replay of that specific completed run. Inspect report.json for the handoff. To test recovery, interrupt during verification, then rerun with the same command and ID. Compare timestamps for completed keys. Use one process per run ID. New inputs or different modes need a new ID. Do not publish raw runs or private paths.

## Sponsor integration to validate locally

Try npm run omega -- omega1 for the Omega workflow adapter. It uses tool stages with disk checkpoints based on cookbook 39. Its default repair is deterministic. After configuring the Tirion CLI and a model, npm run omega -- omega2 --tirion requests one exact replacement line using the included sample as context. Model calls may cost money. The allowlist accepts only the isolated fixture selection. No model-generated program runs. A blocked or interrupted request needs manual review. Use no secrets in the sample.

## Scope and provenance

This scaffold was generated with ChatGPT Codex. Use Tirion for the main project development, record actual use, and disclose all tools. The Omega adapter, Tirion invocation and Vitest subprocess integration require local validation. The main-branch quality gate reader requires a linked SonarQube Cloud project. No verified candidate gate, independent model-driven agent team, arbitrary-repository support, automatic merges or six-hour run are claimed. Keep any sample logs separate from qualifying evidence.

[Event](https://www.wemakedevs.org/hackathons/nightshift) · [Omega recipes](https://github.com/future-agi/omega/tree/main/examples/cookbook) · [Tirion automation](https://www.tirioncode.com/docs/automation/)

## Windows quick start

The Windows setup initializes local Git, installs the project dependencies and Tirion CLI, and tries a real Vitest hunt under Omega using a preset repair. It never publishes files. Run **tirion** from the project to sign in and use it for primary development. Use **.\\node_modules\\.bin\\omega.cmd setup** to choose a model for Omega. The checkpoint workflow itself only needs a model for Tirion when --tirion is enabled. Use npm.cmd on Windows if npm.ps1 is unavailable.

For a model-backed repair run **npm.cmd run omega -- live1 --tirion**. Use the same ID to resume a safe interruption. Inspect runs/live1 before retrying an uncertain model request. This starter performs one fixture edit in a scratch copy, never merges it, and keeps the candidate gate pending.

After linking this GitHub repository in SonarQube Cloud, set main as the primary branch, enable automatic analysis and run **npm.cmd run gate -- YOUR_SONAR_PROJECT_KEY** in a clean published clone. Select the US endpoint only for a US organization via SONAR_REGION=us. Authentication, if required, uses SONAR_TOKEN from your environment. Never commit credentials. A missing or mismatched SHA never passes. The gate only covers the published main commit, not the local candidate.
