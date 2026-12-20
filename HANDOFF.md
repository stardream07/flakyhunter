# Continue Flakehunter here

**Checkpoint · 20 December 2026, IST** | [Night Shift event](https://www.wemakedevs.org/hackathons/nightshift) | Deadline 23 December 2026 at 11:59 pm IST. The planned submission buffer is 8 pm IST.

## Start here in a new account

> Continue stardream07/flakyhunter from this checkout. Read HANDOFF.md, README.md and docs/IMPLEMENTATION_PLAN.md. Preserve the working sample, Momo, the sword animation and journal. First get a verified Windows run with real Vitest, Omega and Tirion. Connect SonarQube Cloud and check the exact main-branch revision. Use Tirion as the primary development tool for the remaining build and document the tool split honestly. Record actual results and blockers here after each milestone. Keep this repository private until the owner authorizes a visibility change. Never commit credentials, personal paths, fake evidence or raw private logs.

The original chat, account and private Pages are unnecessary for running the included code. A second account needs GitHub access to this private repository. The external concept PNG is described in [the storyboard](docs/STORYBOARD.md). The complete browser artwork is embedded in index.html.

## What exists

- **index.html** runs offline. Start hunt, pause, resume, replay, choose the skip attempt and expand the journal. This is a self-contained JavaScript and Canvas implementation. It includes a copy of the cart logic. Keep it in sync with src/hunt.mjs until the browser build imports it directly.
- **src/hunt.mjs, src/fixture.mjs and fixture/cart.test.ts** implement an intentionally leaky shared shopping cart and a fresh-cart alternative. Eight tests in reproducible orders distinguish an intermittent failure from a consistent failure and a stable control. Only the isolated fixture assignment is allowed. The control rejects a skipped test.
- **smoke.mjs** uses Node assertions. **tests/hunt.test.ts** is the Vitest regression suite. The deliberately failing test file is outside normal CI.
- **cli.mjs and src/worker.mjs** run 45 Vitest subprocesses. Ten scan orders, two replays each of one bad and one good seed, one price-only check, and 30 verification orders. A candidate lives in runs/ID/candidate. Completed keys persist as JSON via temporary file and rename. The report and journal are separate from the original checkout. Do not reuse an ID with changed inputs or mode. Use one worker per ID.
- **omega.mjs** wraps those stages in an Omega tool workflow with persisted checkpoints. It is not yet a multi-agent production service. The optional --tirion switch asks the CLI for an allowlisted fixture line via stdin. A nonzero exit, interrupted request or unexpected output stops the run. No automatic merge.
- **gate.mjs** checks a clean, published main checkout against the latest matching SonarQube Cloud analysis. It fails closed on a missing revision, HTTP error or failing gate. This is separate from the candidate, which is never marked Sonar-approved.
- **setup-windows.ps1** bootstraps this checkout. The original general-purpose installer was adapted to this repo so it no longer needs to create another project folder.

## Verification ledger

| Check | Evidence | Limits |
| --- | --- | --- |
| Cart logic | In JavaScript, orders 1, 3, 5 and 8 of the first 10 failed. Each failure followed the coupon. Isolated price passed. Fresh carts passed all 30 distinct orders, 240 checks. | Local Node and Vitest execution still required. |
| Interface | JavaScript with simulated DOM and canvas reached 45 journal entries, pause/resume and replay. Skip control stopped after 15 entries. | Visually inspect on a real browser. |
| Recovery | In-memory test doubles interrupted attempt 23. A restart used 46 calls for 45 completed attempts and one simulated model call. | Not a real Omega process kill. |
| Gate logic | Stubbed responses accepted matching OK and rejected ERROR, revision mismatch and HTTP 403. | Not a live SonarQube analysis. |
| Windows access | Managed shell and desktop failed before launching programs with CreateProcessWithLogonW error 3. Node bridge also reported an unusable CODEX_CLI_PATH. | Windows itself and installed tool versions were not diagnosed. Retry from an ordinary PowerShell terminal or a fresh desktop session. |

No real six-hour run, model call, paid API usage, sponsor login, or verified remote gate has been recorded. The initial scaffold was built in ChatGPT Codex. Keep this fact in the README. The rules require Tirion as the main development tool. Record Tirion doing substantive implementation, not just executing a prompt at runtime.

## Next session checklist

1. **Get the sample running locally.** Follow README. If PowerShell scripts are blocked, install Node 22.18+ and Git and [Tirion CLI](https://www.tirioncode.com/docs/platforms/) using the official installers. Open a new terminal in this checkout. Run the commands below one at a time. Stop at the first failure. Verify the installed npm API against Omega cookbook recipes 39, 41 and 52. Commit the generated package-lock.json after a successful installation.

```powershell
node -v
git --version
node smoke.mjs
npm.cmd install
npm.cmd test
tirion.exe --version
.\node_modules\.bin\omega.cmd --version
npm.cmd run omega -- first
Invoke-Item .\runs\first\journal.html
```

2. **Sign in locally.** Launch tirion.exe, select a provider and run tirion.exe doctor. Configure Omega with .\node_modules\.bin\omega.cmd setup. Do not paste credentials into a chat. Run the model-backed command below only with a configured provider. It may incur charges. Confirm the diff changes only the factory, all tests remain present, and the new report names Tirion.

```powershell
npm.cmd run omega -- live1 --tirion
```

3. **Connect SonarQube Cloud.** [Sign in with GitHub](https://sonarcloud.io/), import the personal account, grant access only to this project and analyze flakyhunter. Prefer automatic analysis if offered. A private repo may need a different plan. Ask the owner before changing visibility. Run the command below with the real project key. Keep tokens out of commits and logs. See [the GitHub setup guide](https://docs.sonarsource.com/sonarqube-cloud/getting-started/github).

```powershell
npm.cmd run gate -- YOUR_PROJECT_KEY
```

4. **Use Tirion to develop the two Omega agents.** Scout must collect actual Vitest order and failure evidence. Smith must act only on reproducible evidence, delegate the edit to Tirion and abstain on uncertainty. Replace the fixed sample oracle for broader hunts. Ensure the complete candidate suite runs and a gate result is bound to its actual revision. Keep manual review. Add tests for interrupted CLI edits, changed inputs, stale gates, timeouts, fail-on-ask and empty results.
5. **Prove crash recovery separately.** Stop mid-verification, restart with the identical run ID, compare attempt timestamps, and show that the existing patch was reused. Record this for the video.
6. **Build and run the unattended schedule.** Current commands run one short batch. Add real scheduled work with fresh orders, stable seeds and bounded model calls. Target the nights of Dec 21 and 22, 10 pm–5 am IST. Keep a timestamped log of at least six consecutive hours without human input. No simulated time, duplicated results or idle padding. Keep only sanitized evidence under docs/evidence after review.
7. **Finish submission.** Check registration, public repo requirement, passing main quality gate, project URL, six-hour log, demo of at most three minutes including Tirion development and crash recovery, and sponsor feedback. Use the plan for demo timing and optional morning report prize.

## Known integration risks

The npm dependencies are not locked yet. The adapter uses Omega tool stages without a model provider and needs validation against the installed version. JSON reporter order, Tirion output, Cloud API response shape and PowerShell installer behavior all require real checks. A failed CLI request with a requested.json marker must be reconciled manually before repeating. Do not use an untrusted repository. Keep the demo fixture and all candidate copies isolated. The UI currently supports recorded local replays and in-browser runs, not real-time remote updates.


## Windows verification follow-up

The managed Windows launch error reproduced on shell and desktop. The Node bridge also failed to start. A headless Windows Actions job runs setup with a named run ID and checks the preset Omega report and checkpoint. A green job only validates installation and the preset workflow. Check Actions before claiming a result. No credentials are required for this job.

Windows job 156241117742 reached Node 22.24.0 but failed to parse the run ID parameter. Corrected the script and queued a clean retry.

Added a private, read-only Tirion lab using runner-local Ollama. It requests a Scout implementation for review without executing its output and separately tries the restricted Omega repair. Inspect actual job results before crediting either milestone.

Job 156241523659 passed the Node smoke checks. npm 10.9.9 failed in dependency resolution with an internal edgesOut exception. Retrying with explicit legacy peer resolution on install and ci.

Added a SonarQube Cloud check with revision and analysis race detection, HTTP and stale-response tests, and a main-only Actions job. This first probe assumes EU and stardream07_flakyhunter unless repository settings override them. No passing analysis is assumed.

On Windows job 156242057384, Node smoke and four Vitest tests passed. Omega 1.8.3 ran 45 subprocesses with a preset repair, four baseline failures and 240 passing checks after repair. Tirion 0.5.0.983 installed. The job failed its separate path check because setup wrote first instead of ci. Fixed that argument and added a forced process kill and restart test. The SonarQube EU default-key probe in job 156242555872 returned HTTP 404. Main is unverified.

Scout now reads Vitest assertion outcomes and numeric failure values. Verification starts with the observed bad seed, runs thirty orders and checks the regression suite in the isolated copy. The deterministic schedule reserves 840 distinct orders beyond the demo. Timing tests use synthetic timestamps only in unit tests. No shift has been certified.

All workflows switched to manual dispatch only to protect private-repo minutes. Run the long shift locally with a local model. The owner has not connected SonarQube yet.

Windows job [156243188572](https://github.com/stardream07/flakyhunter/actions/runs/50635337566/job/156243188572) passed the full preset hunt, forcibly killed the Omega process after verify-5, then resumed at verify-6 with byte-identical proposal, patch, and first five verification records. Captured the generated npm lock from the runner, checked registry URLs and integrity fields and pinned direct versions. This run preceded the new reporter and scheduler.

Added local-only Windows night runner. Rehearse uses two fast preset batches. LiveRehearsal uses a loopback model and Full requires a new uninterrupted ID for 28 batches at 15-minute intervals. The sanitized attempt ledger and summary stay under runs/ID/handover. Rehearsals and restarts never count as uninterrupted evidence. Local execution remains blocked by the Windows process launch error. No full shift has run.

The reporter, preset candidate suite and recovery passed on Windows at f71bd79 (job 156243953104). The separate Tirion lab loaded Qwen but timed out after 540s without code. Its follow-up npm install failed before model repair. Corrected the result-json parser to check outcome.status and added local Omega Scout and Smith agent steps. These new steps are unverified on a real model. They run only for live shifts or explicit --team. No Tirion-authored code is claimed.

Overnight mode chains a fresh live rehearsal into a local full run only when the rehearsal succeeds. Its 60 order permutations are disjoint from the demo and full shift. All model-backed worker entry points require Tirion offline mode. Verified 930 distinct order permutations and matching baseline evidence in JavaScript; this is a planner check, not a timed run.
