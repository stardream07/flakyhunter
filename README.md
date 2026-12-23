# Flakehunter ⚔️

Momo hunts a flaky Vitest failure while you sleep. In the included TypeScript demo, a coupon survives into the next test, so a ₹100 cart sometimes costs ₹80. The worker reproduces both outcomes, tries one fixture change in a private copy and reruns the suite. A human decides what to do with the diff.

## What ran on Windows

**December 22–23 · 28 verified batches, zero deferred.** In the [first six hours](docs/evidence/submission-review.md#december-2223-windows-run), Omega completed 24 batches and 5,760 candidate checks. There were no gaps longer than 17 minutes in that window. The owner independently confirmed no intervention. The longest stretch within that local gap limit was 407 minutes.

| Stage | Observed result |
| --- | --- |
| Reproduce | 143 of 280 baseline orders failed across the full run. Scout found the price test failed when coupon ran first. |
| Review | Smith recommended a fresh cart. The worker reused the earlier Tirion selection `isolated` in scratch copies. The shift made zero new Tirion requests. |
| Verify | All 840 candidate orders passed, covering 6,720 checks. The local audit marked the candidate ready for human review. |
| Decide | [SonarQube Cloud](https://sonarcloud.io/dashboard?id=stardream07_flakyhunter&branch=main) passed on the [checked-out revision](https://github.com/stardream07/flakyhunter/runs/157707060154). The scratch change still has a pending gate. Nothing was merged. |

The [earlier December 21–22 run](docs/evidence/windows-scout.md) had 27 original batches and a separate last-slot recovery. None contributes to the figures above. A [separate preset restart test](docs/evidence/windows-recovery.json) demonstrated resumption from verification 6 after a forced stop at 5.

**Try it locally.** Open [index.html](index.html) in a browser for the illustrated replay. For real Vitest execution and the forced restart, use the Windows instructions below. The timestamped export stays private pending review and permission.

## Windows setup

Use a private Git clone for shifts. Install [Git for Windows](https://git-scm.com/download/win) first if necessary. In ordinary PowerShell, run the following from a directory where you keep projects.

```powershell
git clone https://github.com/stardream07/flakyhunter.git
Set-Location flakyhunter
.\setup-windows.ps1
```

For an existing clone, start in its root with a clean working tree and run `git pull --ff-only` before setup. Review the script first. It tries WinGet for missing prerequisites, requires Node 22.18+, checks the Tirion installer against a pinned Git blob, installs locked npm dependencies, runs tests and opens a journal. Use `-NoOpen` to keep the browser closed. Setup needs no model. It does not change execution policy. If script execution is blocked, install [Node LTS](https://nodejs.org/), [Tirion CLI](https://www.tirioncode.com/docs/platforms/) and Git yourself, then use the individual commands below.

```powershell
node smoke.mjs
npm.cmd ci --legacy-peer-deps
npm.cmd test
tirion.exe --version
.\node_modules\.bin\omega.cmd --version
npm.cmd run omega -- first
Invoke-Item .\runs\first\journal.html
npm.cmd run recovery
```

The legacy peer option avoids an npm 10.9.9 resolver exception. Keep one process per ID. Reuse a batch ID only with the same flags and unchanged inputs. Never repeat an uncertain Tirion request. Inspect `requested.json`, `proposal.json` and `declined.json` locally first.

## Reproduce the restart

Run `npm.cmd run recovery` after setup. The test launches an isolated preset worker and kills only that child after verification 5. It saves the completed results in memory, restarts with the same run ID and compares the records byte for byte. All ten scans, five replays, five candidate results and the patch must survive. The resumed worker must complete 6 through 30 once each in sequence, then pass the regression suite. No model is required.

For a quick offline check with Node alone, run `node --test tools/restart.test.mjs`. This checks the saved event sequence and rejects altered examples. The [original Windows job](https://github.com/stardream07/flakyhunter/actions/runs/50635582486/job/156243953104) recorded verification 5 at 14:13:43.448 UTC on December 20 and verification 6 at 14:13:47.129 UTC. The job log confirms that the patch and first five candidate results were preserved. The stronger comparison of all 20 earlier attempts applies to new runs.

## Local night shift

Install and start [Ollama for Windows](https://ollama.com/download/windows). Keep the computer plugged in with the lid and PowerShell open. Full and Overnight ask Windows to prevent idle sleep until the script exits. The display can switch off. If Windows refuses the request, the script warns you. Avoid manual sleep, restarts and checkout changes. Between batches, PowerShell shows the next scheduled start in local time. The live modes download the local Qwen 2.5 Coder 3B model if missing, about 1.9 GB in our test. The scripts use Tirion offline mode and loopback Ollama, without an API key. Automated shift workers and Tirion draft, recovery and repair calls receive only selected system and local model settings. They do not inherit a shell's Sonar, GitHub or provider tokens. PowerShell resolves the installed Tirion application before starting a batch. Direct Node launches use the default per-user installation or the absolute CLI path in `FLAKEHUNTER_TIRION_EXE`. Interactive development runs under your usual account. No GitHub Actions job runs on push.

The Windows launcher checks the local model list directly. A live shift preloads Qwen on loopback before the first batch. The initial load has three minutes and each Omega reviewer has four minutes. PowerShell shows when each step starts. If a batch times out, run `node tools/inspect.mjs BATCH_ID` with the printed batch name before retrying. A telemetry warning from `tirion doctor` can appear even when both network checks pass. The actual repair still requires a successful Tirion exit, a completed result and the exact allowed change.

| Command in PowerShell | What it does |
| --- | --- |
| `.\night-windows.ps1 -Mode Rehearse` | Two fast preset batches to exercise the scheduler |
| `.\night-windows.ps1 -Mode ScoutRecover` | Review the latest saved Scout reply offline without another model request |
| `.\night-windows.ps1 -Mode ScoutDraft` | Request an optional alternative from local Tirion and review it privately |
| `.\night-windows.ps1 -Mode Scout` | Check the installed selector, report and regression suite offline. Add `-RunId SHIFT_ID` to review saved observations |
| `.\night-windows.ps1 -Mode Develop` | Open local Tirion for development, for example [a Scout review](docs/scout-task.txt) |
| `.\night-windows.ps1 -Mode LiveRehearsal` | Verify a local Tirion proposal and its reuse in two to four batches |
| `.\night-windows.ps1 -Mode Overnight` | Runs a live rehearsal, then launches a fresh full shift only on success |
| `.\night-windows.ps1 -Mode Full -RunId night1` | Starts the full schedule directly. With an interrupted ID it resumes for recovery only |

If PowerShell scripts are blocked and the prerequisites and model are already installed, the equivalent individual commands for live execution are below. Start with a clean clone. Use a fresh pilot ID each time.

```powershell
$env:TIRION_OFFLINE = '1'
$env:TIRION_DISABLE_TELEMETRY = '1'
$settingsDir = Join-Path $PWD.Path ('runs\.tirion-settings\' + [guid]::NewGuid().ToString('N'))
[void][System.IO.Directory]::CreateDirectory($settingsDir)
$settingsFile = Join-Path $settingsDir 'local.toml'
[System.IO.File]::Copy((Resolve-Path .\tools\local.toml).Path, $settingsFile, $false)
$env:TIRION_SETTINGS_PATH = $settingsFile
$env:OLLAMA_HOST = '127.0.0.1:11434'
ollama.exe pull qwen2.5-coder:3b
if ($LASTEXITCODE -ne 0) { throw 'Ollama pull failed.' }
node shift.mjs pilot1 --rehearse --tirion
if ($LASTEXITCODE -eq 0) { node shift.mjs night1 --tirion }
```

A full shift schedules 28 batches 15 minutes apart, about 6 hours 45 minutes plus the last batch. Each batch runs ten scan orders, two bad and two good replays and a price-only control. Only approved batches run thirty candidate orders and the candidate regression suite. The planner allocates different permutations across all 28 batches. Replays deliberately repeat observed orders. No heartbeat counts as work.

1. Scout sees the observed Vitest order, price and outcome in an Omega agent step. Smith reviews that diagnosis against the replays. Both use the local model. Independent code requires the known coupon dependency and exact numeric assertion.
2. Until a repair verifies, each fresh batch approved by both agents asks Tirion to choose `isolated`, `leaking` or `abstain` as a single word. Only `isolated` permits the worker to build `export const fixture = isolated`. Free-form text is never applied. The worker checks the full answer in Tirion’s result JSON. It never extracts a keyword from prose or retries a rejected answer. The worker checks the exact line again before writing it. Later batches reuse that verified proposal after fresh agent reviews. The original fixture, assertions and tests stay intact. A valid agent decision that withholds approval defers that batch. It makes no Tirion request and applies no change. If Tirion completes successfully and explicitly selects `leaking` or `abstain`, that batch also enters the queue without an edit. The next sample uses new orders and fresh reviews. A completed nonempty reply outside the label format is rejected and queued as `invalid-format`. No text is extracted or applied. Empty replies, malformed result JSON, conflicting structured output, uncertain calls, timeouts, CLI failures and permission errors stop the run. The live pilot needs a verified Tirion repair and a separate verified reuse within four batches. It never repeats a deferred batch.
3. Open `runs/<shift>/handover/morning.json` and review `shift.jsonl`. Each batch has a `report.json` under `runs/<shift>-b00` through `-b27`. Only verified batches have a repair journal. The `reviewQueue` lists deferred batches. These contribute zero candidate orders and checks. The summary counts all completed requests in `tirionRequests`, verified originals in `tirionRepairs`, and both explicit no-change decisions and format rejections in `tirionHolds`. A restart, short run, large gap or rehearsal cannot qualify as uninterrupted. Inspect for human intervention separately. Keep raw runs private.

### Check Scout without starting a shift

Run `.\night-windows.ps1 -Mode Scout` after setup. It checks the installed selector against 90 cases including 33 planned samples, runs the report and response tests, then runs Vitest. Use `node tools/check-scout.mjs` for the selector alone.

To apply the selector to a completed shift, add `-RunId SHIFT_ID`. The launcher opens a fresh offline morning report. The report reconstructs the baseline results from the saved log, infers the suspect and predecessor independently for each batch, then compares both replay seeds with the original selections. It labels this as a retrospective check. It does not rerun the tests from that night, call a model, modify the original evidence or extend the recorded time.

The selector needs one test that both passes and fails. Every other test must always pass. Exactly one other test must precede the suspect on every failure and follow it on every pass. Ambiguous or invalid input returns `null`. The worker still requires the specific coupon and price evidence before it can try the single fixture change.

### Optional Tirion experiments

Tirion supplied two examples with multiple intermittent tests. Both are now negative cases. Codex wrote the selector. The installed version needs no generated code. To experiment separately, `ScoutDraft` makes one offline request with a four-minute limit. `ScoutRecover` attempts to load a previously completed answer without a model call. If prompt matching fails, review the local session HTML privately. Keep settings, transcripts and draft files under ignored `runs/`.

Open the displayed relative path in a text editor and read the complete code before typing `TEST`. The launcher keeps the source out of console logs and passes no account tokens from the parent environment to draft tests. These tests still run with your user permissions. Press Enter to skip execution. These modes never install, commit or push a draft. Each launch gives Tirion a private settings copy to protect the tracked template.

### Recheck an existing Tirion repair

If an earlier live batch verified the repair, use `.\night-windows.ps1 -Mode Overnight -VerifiedOrigin YOUR_SHIFT-b00` with that specific successful batch ID. The source must have an original Tirion choice, a matching proposal, the approved Omega review, 30 distinct passing orders, the regression result and matching fixture and test files. Missing or inconsistent records stop the pilot before it can submit a new prompt. The worker only reads the old files and rebuilds the candidate from current sources.

This mode uses fresh local Omega reviews and requires two newly verified batches from the same source within four pilot slots. The scheduled shift also requires two or more verified batches and the full timing checks. The summary lists the old batch in `priorRepair` and records zero new Tirion requests. Present it as a verification run of an earlier Tirion repair. Omit the option for a new live Tirion selection.

### Interrupted before the last batch

Keep the checkout at the recorded revision. Do not pull, delete the missing worker's neighbours or start a second shift with the same ID. For a verified-origin shift with 27 verified batches, a recorded interruption and no b27 folder, `node tools/recover-last.mjs SHIFT_ID` checks the ledger, repair and timing without launching a model. Add `--recover` only after the worker has stopped. Start Ollama first. If the checkout predates this tool, use Git fetch and read only the reviewed helper from its commit without checking out new files.

Recovery saves and verifies a private copy of the original state and ledger under `runs/SHIFT_ID/handover/before-recovery`, then asks the original scheduler to run the missing slot with the same repair. It never replays the pilot. A saved `recovery.json` distinguishes the recovery time from the earlier interrupted attempt. Preserve both time ranges. The original start time in the scheduler for the pending slot includes the interruption. No recovery counts as an uninterrupted run.

### Inspect a completed night

On Windows, run `.\morning-windows.ps1 -RunId SHIFT_ID` from the project root to open Momo’s morning report. On any platform, `node tools/morning.mjs SHIFT_ID` prints the local paths. The static HTML includes the failing seed, matching candidate result, timing gaps, per-batch details and a link to the log. The audit matches the saved ledger to the checkpoint, follows the original Tirion choice through every reuse and checks request totals and review eligibility against the batch records. A conflicting summary stops the export. Private repair IDs stay local. For a last-slot recovery it also checks the original snapshot and separates the later work. It does not launch agents, modify records, publish files or change eligibility. The new review directory holds `night-log.json` with UTC events, test orders, counts and timing gaps. Review it before sharing and keep the original files private.

Expand **First six hours** to see the hourly breakdown in Indian Standard Time. That interval starts at the original first batch and stops six hours later, or earlier if the original records end sooner. Recovered batches are excluded. Each attempt counts at completion. A batch earns its candidate checks only once it has verified. A gap crossing the cutoff is still flagged. The JSON export keeps exact UTC timestamps under `firstSixHours`. Reaching the cutoff says only that the original records span that time.

The scheduler and report check every saved attempt boundary. They highlight silences longer than the 15-minute cadence plus two minutes, including pauses inside one test. PowerShell shows the longest stretch after each full batch. The Windows launcher warns if it cannot confirm AC power. Stay connected to a charger because Windows may suspend power requests on battery. This is a local diagnostic. The [event FAQ](https://www.wemakedevs.org/hackathons/nightshift) asks for six consecutive hours without human input. Check what actually happened during any gaps. Neither intent nor human intervention can be established from timestamps alone. To test the audit in isolation, run `node --test tools/audit.test.mjs`.

## SonarQube Cloud

[Flakehunter on SonarQube Cloud](https://sonarcloud.io/dashboard?id=stardream07_flakyhunter&branch=main) uses automatic analysis. Check the **SonarCloud Code Analysis** result on the exact GitHub commit. A neutral result or an uncomputed gate does not establish a pass.

For local verification, run `npm.cmd run gate` on a clean, published main checkout. The default project key is `stardream07_flakyhunter` in the EU region. Private access may require `SONAR_TOKEN` in the process environment. Keep it out of chat, the command line and Git. Forks can override the key with `SONAR_PROJECT_KEY` and the region with `SONAR_REGION` (`eu` or `us`).

The verifier checks the remote commit and latest analysis twice, then writes the status and failing metric names to `runs/main-gate-<sha>.json`. Only an uncontradicted OK passes. This covers published main only. A local candidate still needs separate verification. No merge is automatic.

## Browser demo and provenance

Open `index.html` directly for Momo, the sword animation, pause, resume, replay and the rejected skip demonstration. The browser uses a bundled cart implementation. It launches no tools. Use `npm.cmd run dev` for the local Vite server.

ChatGPT Codex wrote most of the implementation, including the selector, scheduler, checks and integration. Tirion CLI supplied [two development examples](docs/evidence/submission-review.md) that Codex adapted into negative tests. In a separate pilot Tirion chose `isolated`. The worker constructed the restricted fixture edit. Later shifts reused that choice. Local Qwen 2.5 Coder 3B via Ollama powered the Omega reviews. The available evidence does not establish Tirion as the primary development tool.

This demonstration targets a single trusted TypeScript fixture. Do not run it on untrusted code.

[Hackathon](https://www.wemakedevs.org/hackathons/nightshift) · [Original plan](docs/IMPLEMENTATION_PLAN.md) · [Storyboard](docs/STORYBOARD.md) · [Omega recipes](https://github.com/future-agi/omega/tree/main/examples/cookbook) · [Tirion offline mode](https://www.tirioncode.com/docs/local-models/)

## License

Flakehunter is available under the [MIT License](LICENSE).
