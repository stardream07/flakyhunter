# Flakehunter ⚔️

Momo hunts a flaky Vitest failure while you sleep. In the included TypeScript demo, a coupon survives into the next test, so a ₹100 cart sometimes costs ₹80. The worker reproduces both outcomes, tries one fixture change in a private copy and reruns the suite. A human decides what to do with the diff.

**What has actually passed?** The [Windows check](https://github.com/stardream07/flakyhunter/actions/runs/50635582486/job/156243953104) at `f71bd79` ran Omega 1.8.3, 10 regression tests, a 45-process hunt with a preset repair, and a separate hard-kill recovery test. [Recorded timestamps](docs/evidence/windows-recovery.json) show verification picking up at six after five. The owner's Windows run at `29a7cdc` verified 27 batches and recovered the last one separately. The console showed 143 baseline failures, 840 verified orders, 6,720 candidate checks and zero deferrals. This shift reused a previously verified Tirion repair. It made zero new Tirion requests. The original attempt was interrupted and SonarQube remains unverified. See [HANDOFF.md](HANDOFF.md) for the evidence ledger.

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

The legacy peer option avoids an npm 10.9.9 resolver exception. The recovery command kills only the isolated child it launches. Its second process must reuse the proposal, fixture bytes and first five result files. Keep one process per ID. Reuse a batch ID only with the same flags and unchanged inputs. Never repeat an uncertain Tirion request. Inspect `requested.json`, `proposal.json` and `declined.json` locally first.

## Local night shift

Install and start [Ollama for Windows](https://ollama.com/download/windows). Keep the computer plugged in with the lid and PowerShell open. Full and Overnight ask Windows to prevent idle sleep until the script exits. The display can switch off. If Windows refuses the request, the script warns you. Avoid manual sleep, restarts and checkout changes. Between batches, PowerShell shows the next scheduled start in local time. The live modes download the local Qwen 2.5 Coder 3B model if missing, about 1.9 GB in our test. The scripts use Tirion offline mode and loopback Ollama, without an API key. No GitHub Actions job runs on push.

The Windows launcher checks the local model list directly. A live shift preloads Qwen on loopback before the first batch. The initial load has three minutes and each Omega reviewer has four minutes. PowerShell shows when each step starts. If a batch times out, run `node tools/inspect.mjs BATCH_ID` with the printed batch name before retrying. A telemetry warning from `tirion doctor` can appear even when both network checks pass. The actual repair still requires a successful Tirion exit, a completed result and the exact allowed change.

| Command in PowerShell | What it does |
| --- | --- |
| `.\night-windows.ps1 -Mode Rehearse` | Two fast preset batches to exercise the scheduler |
| `.\night-windows.ps1 -Mode ScoutRecover` | Review the latest saved Scout reply offline without another model request |
| `.\night-windows.ps1 -Mode ScoutDraft` | Request one offline inference function from Tirion, review the code, then test it locally |
| `.\night-windows.ps1 -Mode Scout` | Open local Tirion Build with the replay selector task, then test and commit only that new file on success |
| `.\night-windows.ps1 -Mode Develop` | Opens local Tirion for development. Start with [the Scout task](docs/scout-task.txt) and review the proposed code |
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

### Build Scout with Tirion

The Windows launcher gives Tirion a fresh settings copy under ignored `runs/.tirion-settings/` on each live launch. Keep these files private. If an earlier session left only ` M tools/local.toml` in `git status --short`, use `git stash push -m "Local Tirion settings" -- tools/local.toml` to save your changes locally and return to the project template. Check `git stash list` for the saved entry. Review custom settings privately before reapplying them. Stashing does not touch ignored run evidence.

If Build printed a tool call without writing a file, exit Tirion and use `.\night-windows.ps1 -Mode ScoutDraft` from a clean checkout with Ollama running and the model installed. This makes one offline request in Ask mode with a four-minute limit. A progress line appears every 15 seconds. The launcher provides the input validation and asks Tirion for the inference logic. JSON tool requests and incomplete answers are rejected.

For a completed reply rejected by the old parser, run `.\night-windows.ps1 -Mode ScoutRecover` first. It reads the latest Scout draft's saved reply or looks up its completed [local Tirion session](https://www.tirioncode.com/reference/sessions/export/). It skips Ollama and never submits a prompt. If the older CLI cannot export the session or the answer is unusable, recovery stops. Keep any generated session, reply and companion files private under `runs/`. Only the format summary is needed for troubleshooting.

New drafts keep the completed text as `reply.txt` before parsing. A single fenced JavaScript function may have explanatory prose around it. Multiple blocks and tool requests are rejected. A block-bodied `const inferReplay = (rows) => { ... }` is converted to a named function for review.

Read the whole draft before typing `TEST`. The checks execute generated JavaScript with your user permissions. Format and syntax checks do not isolate the code. Press Enter to leave a valid draft under the ignored runs directory without executing it. After approval, the draft must pass 82 selector checks before installation. The launcher checks the installed file and runs regressions before a local commit. It never pushes or starts a shift. Run `node --test tools/scout-source.test.mjs` for the response handling tests.

From a clean checkout with Ollama running, run `.\night-windows.ps1 -Mode Scout`. This opens the local interactive Tirion session with [the task](docs/scout-task.txt). Capture the real work for the demo. Inspect the proposed implementation of `src/select-replay.mjs` and test results before exiting. The launcher runs `node tools/check-scout.mjs` and the regression suite, then commits the single new file locally if the scope and tests pass. It does not push. A failed attempt can resume with only the untracked selector present. Use `git show --stat HEAD` to inspect the commit. Do not publish transcripts or tokens.

The selector must infer the intermittent test and its unique predecessor from the actual orders, including renamed cases. The checks cover conflicting evidence, duplicate seeds, malformed rows, multiple suspects and all planned samples. The worker records `selectReplay` in the Scout record when the module exists and refuses disagreement with the allowed fixture. Without it, the original fixture detector remains active and is labeled `fixture-only`. This launch path alone is no proof of Tirion authorship.

### Recheck an existing Tirion repair

If an earlier live batch verified the repair, use `.\night-windows.ps1 -Mode Overnight -VerifiedOrigin YOUR_SHIFT-b00` with that specific successful batch ID. The source must have an original Tirion choice, a matching proposal, the approved Omega review, 30 distinct passing orders, the regression result and matching fixture and test files. Missing or inconsistent records stop the pilot before it can submit a new prompt. The worker only reads the old files and rebuilds the candidate from current sources.

This mode uses fresh local Omega reviews and requires two newly verified batches from the same source within four pilot slots. The scheduled shift also requires two or more verified batches and the full timing checks. The summary lists the old batch in `priorRepair` and records zero new Tirion requests. Present it as a verification run of an earlier Tirion repair. Omit the option for a new live Tirion selection.

### Interrupted before the last batch

Keep the checkout at the recorded revision. Do not pull, delete the missing worker's neighbours or start a second shift with the same ID. For a verified-origin shift with 27 verified batches, a recorded interruption and no b27 folder, `node tools/recover-last.mjs SHIFT_ID` checks the ledger, repair and timing without launching a model. Add `--recover` only after the worker has stopped. Start Ollama first. If the checkout predates this tool, use Git fetch and read only the reviewed helper from its commit without checking out new files.

Recovery saves and verifies a private copy of the original state and ledger under `runs/SHIFT_ID/handover/before-recovery`, then asks the original scheduler to run the missing slot with the same repair. It never replays the pilot. A saved `recovery.json` distinguishes the recovery time from the earlier interrupted attempt. Preserve both time ranges. The original start time in the scheduler for the pending slot includes the interruption. No recovery counts as an uninterrupted run.

### Inspect a completed night

On Windows, run `.\morning-windows.ps1 -RunId SHIFT_ID` from the project root to open Momo’s morning report. On any platform, `node tools/morning.mjs SHIFT_ID` prints the local paths. The static HTML includes the failing seed, matching candidate result, timing gaps, per-batch details and a link to the log. The audit reads the saved ledger and checkpoint. For a last-slot recovery it also checks the original snapshot and separates the later work. It does not launch agents, modify records, publish files or change eligibility. The new review directory holds `night-log.json` with UTC events, test orders, counts and timing gaps. Review it before sharing and keep the original files private.

The scheduler and report check every saved attempt boundary. They highlight silences longer than the 15-minute cadence plus two minutes, including pauses inside one test. PowerShell shows the longest stretch after each full batch. The Windows launcher warns if it cannot confirm AC power. Stay connected to a charger because Windows may suspend power requests on battery. This is a local diagnostic. The [event FAQ](https://www.wemakedevs.org/hackathons/nightshift) asks for six consecutive hours without human input. Check what actually happened during any gaps. Neither intent nor human intervention can be established from timestamps alone. To test the audit in isolation, run `node --test tools/audit.test.mjs`.

## SonarQube Cloud

[Connect GitHub](https://docs.sonarsource.com/sonarqube-cloud/getting-started/github), grant access only to this repository and select automatic analysis if available. Check that private analysis fits the available plan before proceeding. Keep the repository private until the owner explicitly approves publication.

Use a clean, published main checkout. Set `SONAR_REGION` to `us` for a US project, otherwise the default is EU. Supply `SONAR_TOKEN` privately in your environment if required. Run `npm.cmd run gate -- YOUR_PROJECT_KEY`. The verifier checks the remote SHA and latest analysis twice, then records the status in `runs/main-gate-<sha>.json`. Only OK passes. The local candidate has no published revision and stays pending. No merge is automatic.

## Browser demo and provenance

Open `index.html` directly for Momo, the sword animation, pause, resume, replay and the rejected skip demonstration. The browser uses a bundled cart implementation. It launches no tools. Use `npm.cmd run dev` for the local Vite server.

ChatGPT Codex built the scaffold, integration code, checks and scheduler. Tirion CLI installed successfully. Its first development prompt timed out. In a separate local rehearsal, both Omega agents approved a fresh cart and Tirion completed its request, but the original exact-text guard rejected the answer. A second attempt using the CLI output schema exited with code 1 before verification. A later single-word pilot reached the second batch, evidence that the first local Tirion choice passed verification. The later verification shift validated the prior repair's saved evidence before reuse. Primary development with Tirion remains unproven. This is a single-fixture demonstration, with no support for untrusted repositories.

[Hackathon](https://www.wemakedevs.org/hackathons/nightshift) · [Original plan](docs/IMPLEMENTATION_PLAN.md) · [Storyboard](docs/STORYBOARD.md) · [Omega recipes](https://github.com/future-agi/omega/tree/main/examples/cookbook) · [Tirion offline mode](https://www.tirioncode.com/docs/local-models/)
