# Flakehunter · The ₹20 Mystery

**A ₹100 cart sometimes costs ₹80. Run the price test alone and the bug disappears.**

Momo hunts the flaky test overnight. Flakehunter shuffles the suite, reproduces the failure, tries one repair in a scratch copy and checks the very same orders. In the morning you get a diff, the evidence and a decision to make.

## Play the investigation

Open [index.html](index.html) locally and choose **Start the hunt**. No installation or model needed. Pause the animation, open the journal to compare orders, then try **skipping the price test**. Momo blocks the shortcut because it would hide the defect.

| Order | Price | Result |
| --- | ---: | --- |
| Coupon → Price, shared cart | ₹80 | Failed |
| Price → Coupon, shared cart | ₹100 | Passed |
| Coupon → Price, fresh cart per test | ₹100 | Passed |

The browser runs an eight-test example with preset decisions. A saved Vitest journal replays recorded observations instead. Neither invokes a model or writes to the repository.

## Overnight results

**December 22–23, 2026 · Windows · [a6cca3f](https://github.com/stardream07/flakyhunter/commit/a6cca3f8496a80c6e1446ed1a817e23c4dc54973)**

| Window | Verified batches | Candidate orders passed | Checks passed |
| --- | ---: | ---: | ---: |
| First six hours | 24 | 720 | 5,760 |
| Full run, including those six hours | 28 | 840 | 6,720 |

Across the full run, 143 of 280 baseline orders failed. All 28 batches verified and none were deferred. The first six hours had no gaps above 17 minutes. The longest stretch within that local threshold was 407 minutes. The operator separately reported no intervention during those six hours.

[Open the timestamped execution log](runs/night-log.json) · [Read the run summary and tool contributions](docs/evidence/submission-review.md)

The log contains 1,260 test attempts in UTC. For an example, compare `scout-3` and `verify-1` in the first batch. Both ran the same eight tests in the same order with seed 51. The second run passed with a fresh cart. The totals exclude the previous night’s 27 batches and its separate recovery.

## How the agents work

1. **Scout** scans ten test orders. It replays a failing and passing order twice each, then checks price alone. A deterministic selector rejects ambiguous evidence.
2. **Smith** checks Scout’s diagnosis against those results. Both Omega agents use local Qwen via Ollama. They can abstain.
3. **The worker** accepts only the approved fixture choice. Tirion chose `isolated` during an earlier pilot. The final shift rechecked and reused that choice after fresh agent reviews. It made zero new Tirion requests.
4. **Verification** runs 30 orders per approved batch, plus a regression suite. The journal records the exact orders. Omega preserves progress across a restart.
5. **Handover** compares the ledger with the checkpoint, traces the choice and pairs failing seeds with their reruns. The developer reviews the result.

```diff
- export const fixture = leaking
+ export const fixture = isolated
```

The worker changes only the scratch copy. It keeps all assertions and never merges automatically.

## Run locally

Use Git and Node.js 22.18 or later. In a fresh checkout, run these PowerShell commands for a preset Omega investigation. Use an unused ID.

```powershell
npm.cmd ci --legacy-peer-deps
npm.cmd test
npm.cmd run omega -- first
Invoke-Item .\runs\first\journal.html
```

The preset runs Vitest without inference. For a local model, Tirion setup, shift scheduling and troubleshooting, see the [Windows guide](docs/WINDOWS.md). To inspect an existing shift, use `node tools/morning.mjs SHIFT_ID`. Each export creates a new folder. Open `morning.html` beside `night-log.json`.

## Verify recovery and quality

`node --test tools/restart.test.mjs` checks [recorded Windows events](docs/evidence/windows-recovery.json) offline. For an independent crash exercise, `npm.cmd run recovery` starts a separate preset worker and kills only that child after verification 5. The worker must resume at 6 with the same journal, patch and all 20 earlier attempts intact. Orders 6–30 must finish once each. This exercise contributes no time to the overnight run.

[SonarQube Cloud](https://sonarcloud.io/dashboard?id=stardream07_flakyhunter&branch=main) checks main. The [analysis for the overnight revision](https://github.com/stardream07/flakyhunter/runs/157707060154) passed. For a newer commit check the exact SHA or use `npm.cmd run gate` on clean, published main. **The scratch candidate still awaits its own quality check.** Passing tests and the local review flag alone do not approve a merge.

## Scope and attribution

This project supports one trusted TypeScript cart fixture. Never run untrusted repositories through it. Keep raw sessions, local settings and credentials private. If a model call ends ambiguously, inspect its saved records before doing anything else. Never repeat an uncertain request.

Flakehunter was developed using a combination of Tirion, ChatGPT Codex, and local AI models.

- **Tirion** contributed [two example inputs](docs/evidence/submission-review.md) used for regression testing and selected the fixture repair during a separate pilot.
- **ChatGPT Codex** handled the implementation, integration, and presentation.
- **Omega**, powered by locally hosted Qwen 2.5 Coder 3B, coordinated the diagnostic and repair review agents.

[MIT license](LICENSE)
