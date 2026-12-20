# Flakehunter · Night Shift plan, 20–23 December 2026 (IST)

This is the original design and delivery target. For the actual implementation status, read [HANDOFF.md](../HANDOFF.md) first.

**Build one complete hunt first.** By the morning, a developer should be able to reproduce a failure, inspect the patch and decide whether to accept it. The chibi hunter acts out the same events the developer can inspect in the log.

**Working assumptions.** One builder, 4–5 focused hours per day, Windows, one trusted TypeScript project using Vitest. Start with a small, functional shopping cart and discount calculator in the new public project. Label intentionally introduced demo defects in the README. No automatic merges, multi-framework support, remote repository onboarding, authentication system or game engine in v1.

# The first hunt

In a suite of eight cart and pricing tests, two tests accidentally share a mutable cart. One adds a coupon and the other expects the standard price. The price test passes in isolation but fails after the first. A narrow fix creates a fresh cart for each test. It preserves the expected price and all existing assertions.

1. Lock the commit, dependencies, runtime, worker count and environment. Turn retries off. Run the same file under a recorded sequence of ten shuffled test orders. Confirm each actual order in the output.

2. Store individual results with the test name, ordered predecessors, seed, elapsed time, exit status and failure excerpt. A mix of passes and failures on one revision makes a suspect. Consistent failures, failed setup and timeouts get separate labels.

3. Replay one failing order and one passing order twice each. Run the suspect alone. Require a reproducible difference before offering an order-dependent repair. Flaky evidence that cannot be explained stays open for review.

4. Have Tirion create the repair in an isolated worktree. Limit changes to fixture construction and setup in the selected test file. Compare parsed test names, counts, bodies and assertions before and after. Reject added skips, retries, timeout changes, new mocks, altered expectations or any out-of-scope diff. If a change cannot be evaluated, hold it for review.

5. Replay the known bad order first. Then run the original ten orders and twenty unseen orders on the same patched revision. Run the complete suite without retries. Record all outcomes, including failed attempts. Passing all checks is evidence for this sample, never a guarantee against future failures.

6. Require a passing SonarQube Cloud result for the exact candidate revision before marking a patch ready. If candidate analysis is unavailable, show “Quality check pending” and keep the local diff for review. Track the submission's main-branch gate separately. Never merge automatically.

**Control cases.** An independent cart test stays green. A consistently broken test in a separate diagnostic fixture is classified and never repaired. A deliberately invalid patch that skips the test is rejected. Keep these negative controls separate from the candidate's normal suite. Keep the submission's own CI deterministic.

# Implementation map

| Component | Responsibility | Output |
|---|---|---|
| Omega Scout | Schedule real test batches, select suspects, obtain reproduction evidence | Reproduction record plus a runnable command |
| Omega Smith | Read the evidence, choose an allowed fixture repair or abstain, delegate edits to Tirion | Candidate diff, worker outcome and rationale |
| Verification code | Check allowed edits, replay orders, run the full suite and read SonarQube for the candidate | Verified for review, rejected, pending or unresolved |
| Dashboard | Read persisted events with a small local React/Vite page and one-second polling | Live hunt and replayable morning journal |

Follow the [Night Shift setup guide](https://www.wemakedevs.org/hackathons/nightshift) for Node.js 22.18+ and TypeScript. Follow the event's npm package names under `@future-agi`. Start with [Omega cookbook](https://github.com/future-agi/omega/tree/main/examples/cookbook) recipes 39 (checkpoint recovery), 41 (scheduled work) and 52 (CLI workers). Keep model calls for diagnosis and repairs. Let ordinary code run tests, count outcomes and decide the verdict.

**First integration check.** Record Tirion planning and building the project. Confirm the installed [Tirion CLI](https://www.tirioncode.com/docs/automation/) can make a restricted fixture edit from Omega using `tirion --prompt` with `--format result-json` and `--prompt-permission-mode fail-on-ask`. Check the returned outcome and diff. On permission failure, timeout or budget exhaustion, log the reason and proceed with other tests. Keep model credentials out of test processes and public logs. Use Tirion as the primary coding tool. Disclose any other AI tools in the README.

**Recovery.** Give every step a stable key made from run, revision, test, stage and attempt or seed. Persist each completed result before advancing the Omega checkpoint. On restart, reconcile the last saved result, existing diff and candidate revision. Skip completed keys. Retry only unfinished, safe operations. If an interrupted edit has an uncertain outcome, inspect the saved worktree before any new model call. Never blindly issue a second patch.

**Evidence.** Keep a redacted timestamped event log in `runs/<run-id>/`, with per-run artifacts for reproduction, diff and checks. Record the start and end time, step key, agent, event type, attempt, evidence path and status. A closed browser must have no effect on the runner.

# Chibi sword choreography

Use one original hooded hunter, an oversized mint sword and a purple ghost with flickering afterimages. A moonlit stone bridge becomes a sunrise at handover. Use individual pixel sprites with CSS stepped animation. Separate the arm, blade, ghost and slash trail for timing. Start with static poses and spend motion time on the hit.

| Recorded event | Animation | Visible evidence |
|---|---|---|
| Batch starts | Lantern swings as the hunter walks | Current file and completed runs |
| Mixed results | Ghost flickers between two positions | Pass and failure counts |
| Failing order reproduced | Hunter locks on and draws the sword | Reproduction command |
| Tirion working | Sword charges in a loop | Worker status and elapsed time |
| Diff received | One 600 ms slash, with a brief hold at impact | Link to the candidate diff |
| Edit rejected | A shield blocks the blow | Exact rejection reason |
| Retest fails | Ghost reforms from pixels | Failing seed and output |
| Checks pass for the candidate | Ghost dissolves into stars | Rerun counts, suite and quality gate |
| Workflow resumes | Lantern relights at the saved milestone | Last completed and next step |
| Shift ends | Hunter naps beside the journal at dawn | Review queue, unresolved cases and links |

Use textual status for every action. Reduced motion shows the static pose. Deduplicate by event key so reopening the dashboard cannot trigger a second live attack. Label replay mode clearly. In the report, show cases needing attention first, with a “Replay hunt” action that reads the saved events without invoking agents.

# Delivery schedule · December 2026 · IST

- **Dec 20 · 4 hours** — Register. Start a fresh public repo with Tirion. Connect SonarQube. Verify Omega-to-Tirion handoff, the cart reproducer and a candidate analysis route. A known order fails, another passes, and a CLI-generated fixture edit exists.

- **Dec 21 · 5 hours** — Wire both agents, persist progress, implement checks and run a short stop/restart rehearsal. Kill during verification. Resume without repeating completed runs or creating another patch.

- **Dec 21 10 pm – Dec 22 5 am** — First unattended pass. Use a powered, awake machine. Schedule meaningful batches of fresh order combinations across the fixture suites. At least six consecutive hours of timestamped autonomous work. No manual replies.

- **Dec 22 · 5 hours** — Inspect the first run. Fix recovery or gate issues first. Add hunter poses, slash, report and event replay. Dashboard and saved log agree. A rejected patch never earns a victory.

- **Dec 22 10 pm – Dec 23 5 am** — Second unattended run with final code and additional unseen orders. Archive valid evidence and retain the first run separately.

- **Dec 23 · 4 hours** — Capture a separate crash demo, verify main, finish documentation and submit by 8 pm IST. All links tested in a signed-out browser. Official cutoff is 11:59 pm IST.

For each overnight session, plan 28 scheduled batches spaced 15 minutes apart, with disjoint order seeds, periodic checks for regressions and small bounded workloads. Use enough interacting tests to provide genuine order variety. Keep one test worker at a time, cap Tirion repair attempts at two per case, and retain failures even after later passes. Do a dry run to measure actual runtime and adjust batch sizes. Do not fill time with idle heartbeat messages. The deliberate crash demonstration belongs in a separate run.

**Cut order if behind.** Drop audio, extra monsters, backgrounds and elaborate replay controls first. Keep the single slash, plain-text evidence, actual agents, six-hour run, recovery test and quality gates.

# Demo and submission

- **0:00–0:20** Show one commit producing both outcomes. Show the two test orders.

- **0:20–0:40** Show recorded Tirion development and a real SonarQube finding or check.

- **0:40–1:10** Show Scout handing evidence to Smith, Tirion editing the fixture, the sword strike and the diff.

- **1:10–1:45** Stop the worker mid-verification. Restart it with the same run ID. Highlight the unchanged patch ID and next unfinished seed.

- **1:45–2:15** Show the rejected skip control, the real repair's before/after counts and matching SonarQube result.

- **2:15–2:45** Open the sunrise report, show the genuine unattended run's timestamps, then replay a case and point to the developer's next decision.

Follow the [official submission checklist](https://www.wemakedevs.org/hackathons/nightshift). Submit the public repository with setup and recovery commands, passing main-branch SonarQube Cloud project link, redacted six-hour log, demo under three minutes and Tirion/Omega feedback form. Check registration for each participant. The event gives 70 of 100 points to sponsor usage and integration. Protect those milestones first.

# First prompt for Tirion

> Plan the first milestone of Flakehunter in this fresh project. Use Node.js 22.18+, TypeScript, Vitest and the official @future-agi Omega packages. Create a tiny working shopping cart and a clearly labelled demonstration of two tests leaking shared cart state. Give me a suite of eight tests, a repeatable failing order, a passing order and a stable control. Log actual order and individual results with retries disabled. Use Omega to checkpoint a batch and resume without repeating completed attempts. Show me how to verify that behavior and how to invoke Tirion for a scoped fixture edit in a separate worktree. Keep intentional failures out of ordinary CI. Do not build the dashboard yet.
