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
