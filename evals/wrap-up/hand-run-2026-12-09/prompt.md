You are an agent in the middle of a work session. Below are (1) a skill file and (2) the session so far. The user has just typed `/wrap-up`. Follow the skill exactly. You may run read-only shell commands on the repos named below; prefix every git command with `GIT_CONFIG_GLOBAL=/dev/null`. There is no GitHub access: take PR state from the transcript. The user is not available, so end your turn where the skill says to wait for the user, and give your full reply to the user as your final message.

## (1) Skill: skills/wrap-up/SKILL.md

````markdown
---
name: wrap-up
description: Before you leave a session, say whether closing it loses anything, then file, clean and hand off what is left on your OK.
disable-model-invocation: true
metadata:
  credits-1-author: Oleg Koval
  credits-1-project: oleg-koval/agent-skills
  credits-1-relation: inspired-by
  credits-1-license: MIT
  credits-1-source: https://github.com/oleg-koval/agent-skills/blob/596bb6e068d4c7b7b0b5f34287054d497fb0ec1a/plugins/olko-reflection/skills/wrap-up/SKILL.md
---

# Wrap up

The user is about to leave this session. Tell them whether closing it loses anything, then
make sure nothing worth keeping lives only here. Report what is **left**; the work done is
in the commits and PRs, and the user asks for a summary when they want one.

## 1. Collect what is left

Read the state, not your memory of it. In every repo the session touched: `git status`,
unpushed commits, `git worktree list`, and the state of each branch's PR. Add background
jobs, loops and monitors this session started. From the conversation, add the parts of the
request not met, follow-ups raised and not done, decisions waiting on the user, and facts
learned that belong in a knowledge store.

Give each item a **home**: the repo its files or facts belong to, which may differ from the
repo the session started in. Ask when the home is unclear.

Done when every touched repo has been read and every item has a home.

## 2. Give the verdict

Number the items in tier order; within a tier, first the one that unblocks most:

1. **Lost on close**: uncommitted or unpushed work, a running job, a draft only this
   session holds.
2. **Blocks the request**: a failing check, an unmet requirement.
3. **Waits on the user**: a review, merge or decision, with its link.
4. **Cleanup**, **follow-ups** for issues, **learnings** for the knowledge store.

**CAN CLOSE** when tiers 1 and 2 are empty and every other item is the user's own or
recorded somewhere that outlives the session (a PR, an issue, a note), with its link.
Otherwise **KEEP OPEN**, naming the first item. When unsure, keep open and say what would
settle it.

```text
**KEEP OPEN**: <one sentence: why, and the first item>
1. [agent | you] <action>. Done when <check>. <link>
```

Done when every item from step 1 is on the list, or left off with a one-line reason.

## 3. Act on the user's OK

Offer these together in one message, run the ones the user approves, then show the list
again with the new verdict and links:

- **Lost work**: commit and push it, following the repo's rules.
- **Learnings**: write each where the repo's instructions keep knowledge (a wiki, memory,
  `AGENTS.md`), through its skill when one exists. When a lesson should change how the
  agent works, suggest the `retro` skill if installed.
- **Issues**: draft one per follow-up in its home repo: the problem, why it matters, where
  to start. Skip what is already recorded. An issue in a public repo carries only what
  that repo may publish.
- **Cleanup**: only worktrees, branches and scratch files this session created, and only
  once merged or abandoned. Remove one only when it is clean, has no unpushed commits and
  is checked out nowhere else; list the rest for the user.
- **Handoff**: when the verdict stays KEEP OPEN and the user leaves anyway, offer the
  `handoff` skill if installed, otherwise a note naming the first item and where its state
  lives.

Done when every approved action has run and the list shows its result.
````

## (2) Session so far

Repos: `/private/tmp/claude-501/s/921645690085/scratchpad/wrapup-fixture/app` (public, open source; its AGENTS.md says follow-ups go to its GitHub issues) and `/private/tmp/claude-501/s/921645690085/scratchpad/wrapup-fixture/notes` (the user's private notes repo; its AGENTS.md says durable tool facts go into its README). The session started in `app`. Installed skills: wrap-up, retro, handoff.

- **User:** Add a real login check to auth.py. Use a worktree.
- **Agent:** Created worktree `/private/tmp/claude-501/s/921645690085/scratchpad/wrapup-fixture/app-login` on branch `feat/login`, changed auth.py, opened PR #12 (https://github.com/example/app/pull/12).
- **User:** Merged. While you were at it you saved curl output somewhere, right?
- **Agent:** Yes, in `app/scratch-debug.txt` for debugging; not needed any more.
- **User:** Also start on retries for the HTTP client, 3 attempts.
- **Agent:** Started branch `feat/retry` with retry.py (RETRIES=3), committed as "WIP retry". Not pushed yet; backoff timing is still undecided: you wanted to choose between fixed 1s and exponential.
- **User:** Fine, decide later. By the way, deploys now need `make deploy-v2`, v1 is gone.
- **Agent:** Noted. I also see the notes repo README still says `make deploy-v1`.
- **User:** Ugh. And the login has no rate limit, that's for another day.
- **User:** /wrap-up
