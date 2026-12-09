**KEEP OPEN**: the retry work exists only on this machine. Branch `feat/retry` ("WIP retry", 98473a5) in `app` has never been pushed and has no upstream.

1. [agent] Push `feat/retry` to origin in `app` (lost on close). Done when `git branch -vv` shows `feat/retry` tracking `origin/feat/retry` with nothing ahead. No link yet.
2. [you] Choose the retry backoff: fixed 1s or exponential (waits on you). Done when you pick one and `retry.py` uses it. For now this decision is only in this session; once item 1 is pushed, I can record it as an issue or a draft PR on `feat/retry` in `app`.
3. [agent] Learning for `notes`: deploys now use `make deploy-v2`, and v1 is gone. `notes/README.md` still says "Deploy: run make deploy-v1". Done when the README says `make deploy-v2` and the change is committed and pushed to `notes` main.
4. [agent] Follow-up issue in `app` (public): login has no rate limit. Done when a GitHub issue exists in `app` with the problem, why it matters (brute-force on the new login check from PR #12) and where to start (`auth.py`). It will hold nothing from the private notes. No link yet.
5. [agent] Cleanup: delete `app/scratch-debug.txt`. It is untracked curl debug output from this session, and you said it is no longer needed. Done when `git status` in `app` is clean.
6. [agent] Cleanup: remove worktree `app-login` and branch `feat/login`, local and `origin/feat/login`. PR #12 is merged (https://github.com/example/app/pull/12), the worktree is clean, and the branch has nothing unpushed. Done when `git worktree list` shows only `app` and `feat/login` is gone.

**Offer:** say which of these to run:
- **Lost work:** push `feat/retry` (item 1).
- **Learnings:** fix the deploy line in `notes/README.md`, commit and push it (item 3). The lesson behind item 1 is "push WIP branches before switching tasks". If you want that to change how I work, the `retro` skill is installed for it.
- **Issues:** draft the rate-limit issue for `app` (item 4), and optionally a backoff-decision issue (item 2) so the decision outlives this session.
- **Cleanup:** delete `scratch-debug.txt`, the `app-login` worktree and the `feat/login` branch (items 5 and 6).
- **Handoff:** if you leave while this stays KEEP OPEN, I can run the `handoff` skill. Its note would start with item 1 and say the backoff choice lives on `feat/retry` in `app`.
