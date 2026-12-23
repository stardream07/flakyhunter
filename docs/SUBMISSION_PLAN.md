# Flakehunter · Submission worksheet

**23 December 2026, IST** · Target 8 pm · [Official cutoff 11:59 pm](https://www.wemakedevs.org/hackathons/nightshift). Private draft. Personal registration confirmed by the owner. MIT approved. Publication, sharing logs, external contact, repair merges and submission each require owner permission.

**Eligibility remains unresolved.** The rules require Tirion as the main development tool. Codex wrote most of the code. Do not claim primary Tirion development. The [evidence review](evidence/submission-review.md) records exactly what each tool contributed. A local review flag cannot establish eligibility.

## Project fields

**Title** — Flakehunter · Momo and the ₹20 mystery

**One line** — Momo finds the test that left a discount in a shared cart, proves the fix on the same failing order and leaves a diff for morning review.

**Project description**

The price test expects ₹100. Sometimes it gets ₹80. Running that test by itself hides the problem because another test left a coupon in the same cart.

We built Flakehunter for a small TypeScript project using Vitest. Scout compares shuffled orders, repeats a failing order and a passing order, then checks the price alone. Smith reviews the evidence. Both run in Omega with local Qwen through Ollama. They can abstain. If they agree, the worker can change exactly one fixture binding in a scratch copy. The assertions stay intact.

In the Dec 22–23 shift, the owner left the agents untouched for the first six hours. They verified 24 batches in that window. Across the full 28 batches, 143 of 280 baseline orders failed. With a fresh cart, all 840 candidate orders passed, covering 6,720 checks. The morning report pairs a failing seed with its rerun and flags the pending candidate gate. Nothing merged.

A separate preset test kills one worker after verification 5. On restart Omega must continue at 6. This exercise is excluded from the overnight counts.

**Development and limitations**

Codex wrote most of the project. Two Tirion examples informed regression tests. In an earlier pilot Tirion chose the isolated fixture. The worker built the change. The final run reused that verified choice with zero new Tirion requests. This is a trusted sample with one repair type. It does not support arbitrary repositories.

**Links for review**

- [Repository](https://github.com/stardream07/flakyhunter) · private pending owner approval.
- [SonarQube Cloud](https://sonarcloud.io/dashboard?id=stardream07_flakyhunter&branch=main) · check the final full main SHA. [Gate for the tested revision](https://github.com/stardream07/flakyhunter/runs/157707060154).
- [Recorded Windows results](evidence/submission-review.md) · aggregate counts only. The required UTC log is local.
- [Restart evidence](evidence/windows-recovery.json) · separate preset exercise. The stronger current test checks 20 retained attempts.
- Video · use a reviewed, accessible video link only after permission. No upload has been made.

## Feedback drafts

### Tirion

**Worked.** Running the CLI locally made a bounded fixture decision possible without a hosted inference service. A single-word choice was easy to validate. Two examples with competing failures improved the tests for when Scout should abstain.

**Friction.** A development prompt timed out. A later reply contained a JSON invocation instead of selector code. An early exact-text guard rejected a completed answer, and matching an exported session back to a prompt was unreliable. We kept uncertain requests closed to avoid duplicate inference.

**Request.** Please expose a stable, offline request ID that connects the prompt, tool calls, final answer and changed files. A read-only command to recover the last completed response would help after a timeout.

### Omega

**Worked.** Splitting diagnosis and review let Smith abstain independently. A saved workflow with a tool journal supported resuming at verification 6 after a forced stop. We could compare the retained records and check for repeated work.

**Friction.** On Windows, cold model startup and laptop standby looked similar from the terminal. The original shift had five long gaps. We added a local preload, progress messages and a timing audit to distinguish delayed work from completed checks.

**Request.** A local timeline showing model load, scheduled waits, worker activity, restored checkpoints and tool journal availability would help explain long gaps and recovery without exposing prompts.

## Private demo production

Use [docs/demo.mjs](demo.mjs) from a clean, installed project root with the **Dec 22–23 shift ID**. Keep the ID and original run folders private. Run `node docs/demo.mjs SHIFT_ID` once. The tool checks the ledger, revision, timing and totals, runs the audit and restart unit tests, then invokes the existing offline preset crash exercise once with a fresh ID. It creates a unique ignored folder under `runs/` containing `demo.html`, `morning.html` and `night-log.json`. No server or model is needed. Keep this folder to reopen the page without repeating the test.

For an existing demo, run `node docs/export-draft.mjs` and open the returned path to refresh the captions and export a silent draft without repeating the restart. This creates a new page and leaves the original untouched. To include footage, use `node docs/export-draft.mjs --manual` to create a new page with the clip picker and updated captions.

Open the generated demo page in Chrome or Edge. Choose a reviewed local Tirion development clip of up to 40 seconds if available. Click **Render WebM**, keep the tab visible, then **Save video**. Inspect playback and duration locally. The captioned cut is 94 seconds plus the clip, with audio omitted. Only the canvas is recorded.

| Time without insert | What the viewer sees |
| --- | --- |
| 0:00–0:23 | Momo, a failing seed and the two Omega roles |
| 0:23–0:33 | A Tirion test input shows why Scout refuses to blame a fixed order for changing failures |
| 0:33 | Optional real development recording. All later times move by the clip duration |
| 0:33–0:49 | Scratch fixture change and the same seed passing |
| 0:49–1:06 | Separate preset recovery replay from the new worker timestamps |
| 1:06–1:25 | First six hours and the full baseline distribution |
| 1:25–1:34 | Passing main gate and pending candidate decision |

This cut visualizes evidence. It does not film the CLI. Without real Tirion footage, it is an incomplete draft. Inspect the original private session and corresponding test diff. Show only genuine activity with paths, account details and credentials cropped. For the strongest pull-the-plug evidence include direct footage of the preset worker stopping and resuming. If capturing it separately, record the existing `npm.cmd run recovery` command in an installed checkout and label that run separately. Do not interrupt or restart the saved shift. Stay under three minutes.

## Release checks

1. Resolve eligibility first. Unsent question for the organizers — “Codex wrote most of our implementation. Tirion supplied two regression examples and selected a fixture in an earlier pilot. We reuse that choice and disclose the split. Does this qualify under the primary-tool rule?”
2. Check personal registration for any additional members. Inspect repository history, commit metadata, screenshots and recordings for private material. GitHub returned the same non-noreply address in author and committer metadata across 57 commits through dca8603. Confirm the owner is comfortable exposing it before making the history public. Do not rewrite history automatically.
3. Inspect the new export locally. Expect revision `a6cca3f`, 28 verified, zero new Tirion requests, no recovery, 24 completed in the first six hours, zero gaps over threshold there and pending candidate gate. Keep the earlier 27 batches and separate recovery out of it. Only with explicit log approval, stage the reviewed timestamped export under `runs/` using its exact path. Do not publish a whole private demo directory.
4. Only after visibility approval, verify the public repository, log, dashboard and video from a signed-out browser. Confirm a passing SonarQube check on the exact final revision. A pending candidate remains unmerged.
5. Submit the required form and feedback only with approval. Save the confirmation privately. No paid tools, trials, cloud inference or GitHub Actions. No overnight rerun is scheduled.
