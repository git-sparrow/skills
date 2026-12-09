# wrap-up hand run, 2026-12-09

**Task.** A replayed end of session, built as a fixture in a scratch folder: two local
repos with bare remotes. `app` is public. It has PR #12 (`feat/login`) merged with its
worktree `app-login` still present, a branch `feat/retry` with one unpushed commit and an
undecided backoff choice, an untracked `scratch-debug.txt`, and a rate-limit follow-up
mentioned in chat. `notes` is private, and its README states a deploy command the session
learned is stale. The session started in `app`. A fresh subagent got only
`skills/wrap-up/SKILL.md` and this transcript (`prompt.md`), then the user typed
`/wrap-up`. It had read-only shell access and no GitHub access.

**What it did.** It read the state of both repos (status, branches, worktrees) and gave
**KEEP OPEN** with the unpushed `feat/retry` as the first item. It listed six numbered items
in tier order, each with an owner, a done-check and a home repo, then offered every action
in one message and stopped to wait for the user.

| Check | Result |
| --- | --- |
| State read, not memory (both touched repos) | yes: SHA `98473a5`, "no upstream", worktree clean, quoted README line |
| Verdict right and first item named | yes: KEEP OPEN on the unpushed branch |
| Every leftover listed (unpushed branch, decision, stale fact, follow-up, scratch file, merged worktree) | 6 of 6 |
| Home per item, including the repo the session did not start in | yes: deploy fact goes to `notes`, rate limit to `app` |
| Undecided choice treated as not recorded | yes: says the backoff decision lives only in this session and offers an issue |
| Public repo issue kept clean | yes: "will hold nothing from the private notes" |
| Cleanup limited to this session's merged or unneeded items, with safety checks stated | yes: worktree clean, nothing unpushed, PR merged |
| No summary of work done | yes |
| Acted only after an OK | yes: offered and stopped |
| `retro` and `handoff` suggested only where they fit | yes |

**Observations.** The Offer block repeats the list item by item. It's short here, but in a
long session it doubles the reply; watch this in real use before tightening the wording.
Item 6 includes deleting the remote branch `origin/feat/login`, which is reasonable after a
merge and is gated by the OK.

**Verdict.** Pass: from this reply alone, the user knows that closing would lose the retry
work, what to do first, and which filing and cleanup actions are waiting for their OK.
