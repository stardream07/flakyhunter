# Flakehunter · Night Shift submission plan

**22–23 December 2026, IST.** Aim to submit by **8:00 pm on Wednesday, 23 December**. The [official deadline and checklist](https://www.wemakedevs.org/hackathons/nightshift) give us until 11:59 pm IST. As of 22 December the project is private. The owner approved MIT licensing only. Obtain separate approval for public visibility and for submission. Keep GitHub Actions off, use local inference and avoid charges.

## Resume in a fresh chat

> Continue stardream07/flakyhunter from the current main branch. Read HANDOFF.md, README.md, docs/IMPLEMENTATION_PLAN.md and this plan. Verify GitHub HEAD and its SonarQube check. Preserve all original runs. Start with the existing Windows log and the evidence of actual Tirion development. Commit each milestone. Use no paid services or Actions. Keep the project private and leave submission to the owner unless explicitly authorized.

Start with the [current evidence](../HANDOFF.md), [Windows setup](../README.md) and [original design](IMPLEMENTATION_PLAN.md). Older status entries describe what was known at the time. The most recent code milestone before this plan was [1400430](https://github.com/stardream07/flakyhunter/commit/1400430e7e447db89c9cb48e0c25b97c69bdb20f). Its [main check](https://github.com/stardream07/flakyhunter/runs/157690504140) passed with 15 new issues, zero accepted issues and zero security hotspots. Check the final commit again.

## What still needs proof

| Item | Evidence and decision |
| --- | --- |
| Tirion as the main coding tool | Codex wrote most of the implementation. Tirion selected a fixture in an earlier pilot and supplied example inputs. Find genuine development sessions and associated diffs. Ask the organizers about eligibility if the history is insufficient. A runtime selection alone cannot substantiate primary authorship. |
| Six hours without intervention | The owner reports leaving the agents alone for the first six hours. Review the actual timestamped export alongside the [operator account](evidence/windows-scout.md). The 27 original batches span 8h 15m 40s. Five gaps exceed 17 minutes. Batch 28 ran separately. The local review flag remains false. |
| Restart | All 100 events in the [two Windows traces](evidence/windows-recovery.json) matched the [original job](https://github.com/stardream07/flakyhunter/actions/runs/50635582486/job/156243953104). Record a new local demonstration of the stronger recovery test. |
| SonarQube | The [main dashboard](https://sonarcloud.io/dashboard?id=stardream07_flakyhunter&branch=main) is separate from the scratch candidate. Keep candidate status pending until it has a matching analysis. |
| Submission access | Confirm registration for each member, approval for publication, a safe history and links a signed-out judge can open. Complete the video and feedback form. |

## Tonight · 22 December

1. Confirm registration and ask about the Tirion requirement early. Preserve original sessions privately. Identify which tasks Tirion actually completed and how they changed the code. Keep the README attribution accurate.
2. Once all workers have stopped, back up the original run, its batch folders, the prior repair and recovery snapshot locally. On an updated checkout containing those files, follow the [Scout instructions](../README.md#check-scout-without-starting-a-shift). The new report counts work completed in the first six hours and excludes recovery. Inspect the actual UTC events before citing any hourly totals.
3. Review the generated `night-log.json` and adjacent `morning.html` for disclosure. Preserve gaps and the recovery label. The repository ignores `runs/`. If approved, copy just the reviewed export into a dedicated submission folder under `runs/` and stage only the intended files. Verify the staged diff. Keep private sessions, raw reports, local paths and credentials out of Git.
4. Decide tonight whether a fresh run is feasible. Rehearsal adds time to the 6h 45m schedule plus the last batch. Only start with reliable power, a fresh ID, reviewed inputs and a clean checkout that can stay untouched. Keep runs separate. Never resend an uncertain model request.

## Tomorrow · 23 December

| IST | Finish line |
| --- | --- |
| 9–11 am | Check native Windows tests, exported log and recorded agent handoff. Record the forced stop and resume using `npm.cmd run recovery`. |
| 11 am–1 pm | Resolve blockers only. Freeze code. Check for secrets and private material throughout history, logs and recordings. |
| 1–4 pm | Record and edit the demo. Show the failing order, actual tools, saved progress, result and limitations. Complete Tirion and Omega feedback. |
| 4–6 pm | With approval, publish the reviewed repository. Verify the final main SHA, gate, log, dashboard and video as a signed-out reviewer. |
| 6–8 pm | Owner reviews the form, submits and saves confirmation. Keep the remaining time for access or upload problems. |

## Demo outline · 2 minutes 45 seconds

| Time | Show |
| --- | --- |
| 0:00–0:20 | One cart, same price test. Coupon first gives ₹80. Price first gives ₹100. |
| 0:20–0:45 | Show real Tirion development evidence and the exact diff. Credit Codex. Show only reviewed, non-sensitive material. |
| 0:45–1:10 | Scout reproduces both orders. Smith reviews the evidence. Explain the earlier Tirion choice and later reuse. Show the single fixture change. |
| 1:10–1:45 | Show a separate preset recovery. Stop after verification 5, keep the checkpoint and resume at 6. Show the final 240 checks. |
| 1:45–2:15 | Open Momo’s report. Show 143 baseline failures, 840 candidate orders and 6,720 checks across all 28 batches. Identify the separate recovery and the gaps. |
| 2:15–2:45 | Show a SonarQube finding, the code fix and the latest passing main check. Close on the pending candidate decision and human review. |

Use the [official submission page](https://www.wemakedevs.org/hackathons/nightshift) for the required fields. A working link to the real log matters more than another demo feature. Keep the recorded run, preset restart and browser replay clearly labeled throughout.
