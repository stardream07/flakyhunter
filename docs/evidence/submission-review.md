# Submission evidence review · December 22, 2026

**Eligibility remains unresolved.** The [Night Shift rules](https://www.wemakedevs.org/hackathons/nightshift) require Tirion as the primary coding tool. Codex wrote most of the project, including the Scout selector and scheduler. Tirion produced two inputs that Codex adapted into negative tests ([first](https://github.com/stardream07/flakyhunter/commit/e0d62228ee0eae7587d8300337ab10adfb7c7311), [second](https://github.com/stardream07/flakyhunter/commit/86a0ea25f183efa94ceeea8a69d794ea85da129d)). Neither supplied the selector implementation. A separate pilot used Tirion to choose a fixture label. The worker constructed the permitted edit in a scratch copy. This history does not establish primary development with Tirion.

## Windows evidence

The owner ran read-only PowerShell checks. The 27 pre-recovery ledger lines matched the first 27 final lines in order after joining lines. The prior repair reference matched the earlier pilot. That pilot recorded exit code 0 and selected `isolated`. All 27 original batches reused it.

| Period | Verified batches | Baseline failures | Passing candidate orders | Checks |
| --- | ---: | ---: | ---: | ---: |
| Original b00–b26 | 27 | 137 of 270 | 810 | 6,480 |
| Later recovery b27 | 1 | 6 of 10 | 30 | 240 |

By the six-hour cutoff, 22 of the original 27 batches had verified. That represents 660 candidate orders and 5,280 checks at 30 orders and 240 checks per verified batch. Three of the five [recorded gaps](windows-scout.md) overlap those six hours. The cutoff falls inside the longest gap. The owner reports no intervention during that period. Elapsed time alone cannot confirm uninterrupted execution. The 17-minute threshold is a project diagnostic.

The saved export summary showed 28 verified batches in total, zero new Tirion requests, `eligibleForReview=false` and `candidateGate=pending`. The six-hour count came from the archived ledger. An independent JavaScript calculation matched the scheduled seeds at 29a7cdc and 562dac9 and reproduced the 137/6 split. This adds no run time.

## Remaining decisions

The owner confirmed personal registration. Each additional member must register. [SonarQube passed on 562dac9](https://github.com/stardream07/flakyhunter/runs/157694636421) with 15 new issues. Check the current main revision separately. The local repair has no matching gate.

Keep the repository private. MIT licensing was approved. Obtain separate permission for external contact, releasing logs, changing visibility, submitting or merging a repair. Preserve saved work. Do not start another shift by default or repeat uncertain requests. See the [submission plan](../SUBMISSION_PLAN.md) for the demo and feedback checklist.
