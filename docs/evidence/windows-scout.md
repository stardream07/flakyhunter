# Windows results from the December 21 shift

This summary comes from the owner's displayed Windows report and their confirmation on December 22. The timestamped log is a separate local file. The report at [44b0f3a](https://github.com/stardream07/flakyhunter/commit/44b0f3afbdf5688490774ef4c3e9b1935ec8f5b3) applied the new Scout selector retrospectively to observations from [29a7cdc](https://github.com/stardream07/flakyhunter/commit/29a7cdc). That review added no runtime to the shift.

## Why the same cart cost two different amounts

| Order in the saved baseline | Orders | Result |
| --- | ---: | --- |
| Coupon before price | 143 | All failed. The price was ₹80 instead of ₹100. |
| Price before coupon | 137 | All passed at ₹100. |

Scout found one matching predecessor across the 280 baseline orders. It selected the same first failing and passing seeds as the original record in every batch. With a new cart per test, the candidate passed all 840 orders and 6,720 checks. Those totals include the separately recovered batch.

Omega reviewed a previously verified Tirion repair. The verification shift made zero new Tirion requests. The SonarQube result for the candidate remains pending.

## Timing and intervention

The original 27 batches span 11:25:35 to 19:41:16 UTC on December 21, or 16:55:35 on December 21 to 01:11:16 IST on December 22. The report shows 8 hours 15 minutes 40 seconds elapsed. The owner reported leaving the agents alone during the first six hours, approximately 16:55 to 22:55 IST. This is a statement by the operator. The timestamps cannot confirm the cause of each gap or continuous execution.

| Gaps on December 21 in UTC | Duration shown |
| --- | --- |
| 14:41:53 to 14:59:59 | 18m 06s |
| 15:31:16 to 16:07:20 | 36m 03s |
| 17:08:32 to 18:08:42 | 1h 00m 10s |
| 18:24:21 to 18:45:39 | 21m 17s |
| 18:48:11 to 19:21:51 | 33m 39s |

The longest stretch under the project's 17-minute gap check was 3h 16m 17s. That check measures scheduling gaps. The [event FAQ](https://www.wemakedevs.org/hackathons/nightshift) addresses operator intervention separately. The local review flag remains false.

The interruption was recorded at 23:43:02 UTC on December 21. Batch 28 ran separately from 07:28:08 to 07:30:58 UTC on December 22. Its time is excluded from the original span.

## Reviewing the log

On the original Windows checkout, open Momo's report and follow **Open timestamped log** to inspect the generated `night-log.json`. Keep raw sessions, tokens and private paths out of any shared materials. This summary does not substitute for the event log.
