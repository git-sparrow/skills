# Live run: Claude Code coordinator, Codex and Claude experts (2026-12-07)

A real consultation used cross-design 0.2.3 on a personal, non-code decision: how the repo
owner should position his public profiles, and where research notes should live. This
record keeps only data about the skill. The brief, evidence, candidates and responses
contain personal career material and stay in the owner's private repository.

**Result: READY, with the latest revision UNREVIEWED.** v1 and v2 were each challenged by
both experts, and both returned REVISE every time. v3 applies the cycle-2 amendments; the
budget allowed no third cycle. The owner accepted the plan and settled the eight human
decisions it raised in the same session.

## Bindings

| Expert | Configured model | Harness | Resolved identity |
| --- | --- | --- | --- |
| a | `gpt-6.2-astra`, reasoning effort max | codex-cli 0.174.0 `exec` with `--ignore-user-config --ignore-rules --ephemeral -s read-only` and `--output-schema` pinning the identity fields, under an ad-hoc process-group supervisor | Unknown: the CLI reports no provider model ID |
| b | `claude-opus-5-5`, effort max | Claude Code Plan subagent (no edit tools), fresh context | Not independently verified |

The coordinator was Claude Code on Opus 5.5 at effort max. Isolation from the other
expert's attempts and the ban on browsing were enforced by prompt only. Codex may still
load `~/.codex/AGENTS.md`, and the Claude subagent loads the user's memory file.

## Timeline (UTC)

| Step | Time |
| --- | --- |
| Session start | 15:03 |
| Clarifying questions to the owner (2 rounds) | 15:22–15:32 |
| Brief and evidence written; market research by web search | 15:40–15:46 |
| `init`, budget 30 min total, 10 min per call | 15:49:22 |
| Last of six responses recorded | 16:16:22 |
| `decision.md` written | 16:18 |

Preparation took about 46 minutes, and the consultation itself 29 minutes of its 30.

## Calls

Six calls, all accepted: no retries, no failures, no late responses. All six were
rechecked after the run (raw text equals the recorded response; result and candidate
digests match).

| Phase | a: wall time | a: input / reasoning tokens | b: wall time |
| --- | --- | --- | --- |
| Proposal | 478 s | 56,486 / 11,791 | 481 s |
| Challenge 1 (v1) | 386 s | 117,999 / 9,888 | 272 s |
| Challenge 2 (v2) | 377 s | 195,350 / 9,271 | 276 s |

Codex input grows with each phase because the request carries both earlier proposals and
the prior cycle's responses. Token counts for b are not exposed by the subagent.

## What worked

- The two models disagreed usefully. Each challenge found real errors in the candidate:
  a wrong claim that one proof item closed a gap, a mislabelled baseline, and miscounted
  evidence, which one expert later corrected in its own count.
- The identity, digest and deadline checks caught nothing, because nothing went wrong.
  Pinning the identity fields in Codex's `--output-schema` gave valid envelopes on every
  call.
- Ending at READY with an UNREVIEWED v3 was honest and still actionable. The human
  decisions were listed separately, and the owner settled them afterwards.

## Problems, and where they are tracked

- **No supervisor on macOS.** `references/transports.md` asked for "an existing process
  supervisor"; the machine had neither `timeout` nor `gtimeout`. The coordinator wrote a
  Python supervisor and a Codex launcher, about 20 minutes, into a temporary folder.
  Fixed by the runner in `skills/cross-design/scripts/provider.mjs` (PR #45).
- **The brief paraphrased rules.** Two constraints were paraphrased rather than quoted,
  and both experts acted on the paraphrase: they asked to remove wording the owner had
  approved. The brief also left out the owner's stated purpose for a project, which put
  an unwanted item in the plan. Issue #46 proposes quoting constraints verbatim and
  stating each asset's purpose.
- **Coordinator errata between versions.** v2 had mislabelled decision numbers and one
  factual slip, both fixed in v3. Without a third cycle, v3's fixes are unreviewed by
  design.
- **Transport headers drifted.** The Claude header said "about 8 minutes" and the Codex
  header "about 9" for the same per-call limit. The shared runner removes hand-written
  headers.
