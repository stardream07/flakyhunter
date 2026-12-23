# Flakehunter · Release notes for the project owner

**23 December 2026, IST** · Target 8 pm · [Official cutoff 11:59 pm](https://www.wemakedevs.org/hackathons/nightshift). Personal registration confirmed by the owner. MIT approved. Publication, sharing logs, external contact, repair merges and submission each require owner permission.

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
- [Restart evidence](evidence/windows-recovery.json) · separate preset exercise. The stronger test passed locally on December 23, retaining all 20 attempts.
- Video · use a reviewed, accessible video link only after permission. No upload has been made.

## Feedback drafts

### Tirion

**Worked.** Running the CLI locally made a bounded fixture decision possible without a hosted inference service. A single-word choice was easy to validate. Two examples with competing failures improved the tests for when Scout should abstain.

**Friction.** A development prompt timed out. A later reply contained a JSON invocation instead of selector code. During report planning the local model proposed priorities, then printed patch instructions with no tool calls. A clear applied-versus-proposed indicator would help. An early exact-text guard rejected a completed answer, and matching an exported session back to a prompt was unreliable. We kept uncertain requests closed to avoid duplicate inference.

**Request.** Please expose a stable, offline request ID that connects the prompt, tool calls, final answer and changed files. A read-only command to recover the last completed response would help after a timeout.

### Omega

**Worked.** Splitting diagnosis and review let Smith abstain independently. A saved workflow with a tool journal supported resuming at verification 6 after a forced stop. We could compare the retained records and check for repeated work.

**Friction.** On Windows, cold model startup and laptop standby looked similar from the terminal. The original shift had five long gaps. We added a local preload, progress messages and a timing audit to distinguish delayed work from completed checks.

**Request.** A local timeline showing model load, scheduled waits, worker activity, restored checkpoints and tool journal availability would help explain long gaps and recovery without exposing prompts.

## Local release package

The overnight shift, original morning audit and separate preset crash exercise already completed. Use the existing local artifacts. Keep the original shift, preset results and first demo together in the same project. No upload, model call or recovery is needed to refresh the package.

From the project root, run `node docs/export-draft.mjs --review` to print the new app path. Every refresh creates a different ignored `runs/release-*` folder. Use the same folder for all of these files.

| File | Role |
| --- | --- |
| `index.html` | Interactive cart example with links to the full report and execution log |
| `morning.html` | Static report for the audited Windows shift |
| `night-log.json` | Validated UTC events for local review |
| `studio.html` | Manual WebM production with a clip picker and resolution options |
| `render.html` | Automatic 720p export and playback check without a development clip |

The refresh finds the original live shift by revision and timing. It compares the newly audited state and ledger with the existing export, rejects conflicts and reads only JSON from the previous movie page. The three separate recovery timestamps come from that page. The app, art, report and player come from the current source. Never edit the saved files to satisfy a check.

Use `studio.html` for final production. Select the second local Tirion recording from December 23. For a video longer than 40 seconds, the studio inserts the opening eight seconds, omits the bottom 10% and labels the excerpt as planning. The second recording shows the proposed review criteria. Its final response reported no tool calls. It establishes a design discussion only. Do not run the suggested commands or claim the feature shipped. A shorter clip of up to 40 seconds plays in full without cropping. Screen out paths, secrets, prompts containing private details and account information. The studio captures only the canvas and omits audio. Choose 1080p if the machine can sustain it, otherwise 720p. Click **Render WebM**, keep the tab visible and inspect playback before saving. The download is a separate local file.

| Base timeline | Evidence |
| --- | --- |
| 0:00–0:23 | Price changes with order, same failing seed and passing control |
| 0:23–0:40 | Omega handoff and the negative test informed by Tirion |
| 0:40 | The planning excerpt runs until 0:48. Add eight seconds to each subsequent time for this cut |
| 0:40–0:58 | Permitted scratch edit and matched rerun |
| 0:58–1:18 | Separate forced restart after verification 5 and continuation at 6 |
| 1:18–1:40 | Six-hour interval, full baseline and successful candidate checks |
| 1:40–2:00 | Main analysis, candidate review and sunrise |

The planning cut lasts 128 seconds. The base cut lasts 120 seconds and the maximum is 160 seconds. Animated events reconstruct measured results. They are not terminal recordings. The planning clip does not demonstrate an implemented edit. The event asks for footage of Tirion building the project. For direct agent and recovery footage use only genuinely recorded material. If adding it in a separate editor, keep the total under three minutes. No clip resolves the primary-tool requirement by itself.

## Release checks

1. Resolve eligibility first. Unsent question for the organizers — “Codex wrote most of our implementation. Tirion supplied two regression examples and selected a fixture in an earlier pilot. We reuse that choice and disclose the split. Does this qualify under the primary-tool rule?”
2. Check personal registration for any additional members. Inspect repository history, commit metadata, screenshots and recordings for private material. GitHub returned the same non-noreply address in author and committer metadata across 57 commits through dca8603. Confirm the owner is comfortable exposing it before making the history public. Do not rewrite history automatically.
3. Inspect the new export locally. Expect revision `a6cca3f`, 28 verified, zero new Tirion requests, no recovery, 24 completed in the first six hours, zero gaps over threshold there and pending candidate gate. Keep the earlier 27 batches and separate recovery out of it. Only with explicit log approval, stage the reviewed timestamped export under `runs/` using its exact path. Do not publish a whole private demo directory.
4. Only after visibility approval, verify the public repository, log, dashboard and video from a signed-out browser. Confirm a passing SonarQube check on the exact final revision. A pending candidate remains unmerged.
5. Submit the required form and feedback only with approval. Save the confirmation privately. No paid tools, trials, cloud inference or GitHub Actions. No overnight rerun is scheduled.
