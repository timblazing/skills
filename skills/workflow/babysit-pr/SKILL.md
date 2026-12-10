---
name: babysit-pr
description: Monitor a pull request through review and CI. Use when the user asks to monitor, watch, or babysit a PR.
---

# Babysit PR

Many repos have AI review bots. They're helpful, even if they are not always
right. For `gh` commands (reading checks, replying to review threads, REST
fallbacks), see the `github` skill.

## Handing over

Hand the PR to the user only when all of these hold on the latest head:

- every required check is green (or the repo has no checks and your local
  checks passed);
- for `Risk: medium` or `high`: every review bot that reviews this repo on
  its own, or that was requested on this PR, has reviewed the latest head.
  A `Risk: low` PR doesn't wait for bots: hand it over once checks are green
  (handle any findings already posted on the head);
- no unresolved review threads: each finding is fixed, or answered with a
  written reason and resolved;
- the body still matches the `file-pr` contract (`Agent:` and `Risk:` lines
  first; update `Risk:` if a fix touched a protected path).

Until then, loop: fix, prove, push, wait. After 3 fix pushes without
agreement, stop and ask the user. Bots that are advisory (CodeRabbit) never
block the handover.

### When proj merges it

proj (the owner's dev hub) has a per-project auto-merge mode: Off, Low-stakes
only, or Always. A PR it will merge doesn't need the user. When the proj MCP
tool `pull_merge_outlook` is loaded, call it at handover with the repo name and
PR number. Without the tool (cloud runs, CI), skip this section silently.

- **`projMerges: true`, `readyNow: true`:** don't ask the user to merge. Say
  "Ready; proj auto-merges this (<mode>)". In T3 Code, unwatch and end the turn.
  T3 settles the thread when the merge lands.
- **`projMerges: true`, `readyNow: false`:** keep babysitting. `waitingOn` says
  what's left.
- **`projMerges: false`:** hand over as usual, with the reason in one line,
  for example "You merge it: Risk: medium" or "You merge it: touches
  .github/workflows/ci.yml".
- **`headSha` isn't your last push:** proj hasn't synced it yet. Ask once more
  on the next wake. If it still lags, report with the answer you have and say
  it was for an older head.
- **`lastAttempt.outcome: failed`:** proj tried and GitHub refused. Report the
  `detail` and hand the PR to the user.

Never merge it yourself because proj would (that's still "full send" only),
and never rewrite `Risk:` to get a PR auto-merged. Rate risk honestly per
`file-pr`.

## Waiting

Never write your own watcher, polling loop, or `sleep` loop. Use one watcher
per PR: `watch_pull_request` in T3 Code, `pr-wait` everywhere else. Never run
both on the same PR. Every watcher on a GitHub account shares one rate limit.

### In T3 Code: `watch_pull_request`

Handle the existing checks and comments first. Then call
`watch_pull_request` and end your turn. T3 Code wakes you with a message when
a check fails, the required checks pass, someone comments or reviews, or the
branch conflicts.

- **Only the thread that owns the PR watches it.** If you are a delegated
  child task (a reviewer, a Sol round, any `delegate_task` child), never call
  `watch_pull_request`. The parent owns the PR. Do not watch PRs you are not
  working on.
- **A wake is news, not a merge decision.** Check the merge gate yourself.
- **Unwatch when you hand off.** A watched thread stays in Working and out of
  the user's inbox. When you stop (ready, blocked, or asking the user a question),
  call `unwatch_pull_request` first. A merge or close ends the watch on its
  own.
- **"Stopped watching, could not read it"** usually means GitHub's rate limit
  is used up. Run `gh api rate_limit --jq .resources.graphql` before you
  watch again. If `remaining` is near 0, wait for `reset` with one background
  command, then watch again. Never watch again in a tight loop.

### Everywhere else: `pr-wait`

Wait with `scripts/pr-wait` from this skill's directory (use its absolute
path).

```bash
pr-wait <pr> [--repo owner/name] [--until ready|green|any-change]
```

It prints one line per real event. It exits 0 when the `--until` condition is
met or the PR merges, 1 when it needs you (a required check failed, conflicts,
unresolved threads, PR closed), and 2 on bad input.

- `ready` (default): required checks green, Greptile or Macroscope reviewed the
  head, and no unresolved threads. Use this to babysit.
- `green`: required checks only. Use it when Greptile was not requested on
  this PR (the usual case: the user's Greptile free plan has ~50 reviews a
  month, so it only runs when someone comments `@greptileai`).

A repo with no checks at all never reaches `green` or `ready`. Do not wait
there: prove with local checks and report the PR as ready yourself.
- `any-change`: exit on the first event.

In Claude Code, run it with the Monitor tool (`timeout_ms: 3600000`), so each
line wakes you. Without a monitor, run it as one long command. It ends on its
own.

Start it again after you push, after you handle an exit 1, and after a resume.
It remembers what it already reported, so nothing that arrived in between is
lost. If it says another pid already watches the PR, do not start a second one.
Kill the old one only if its events do not reach you.

With either watcher: when an event needs no action, end your turn without a
message. Never post or say "still waiting".

## GitHub rate limits

`gh pr create`, `gh pr view`, and `gh pr checks` use GraphQL. When GraphQL is
used up, the REST limit is separate and usually still has room. Use
`gh api repos/<owner>/<repo>/pulls/<n>` to read a PR, and
`gh api repos/<owner>/<repo>/commits/<sha>/check-runs` for checks.

## Reviews

Greptile does not post its review as a comment. It writes a summary block
into the **PR body** (`<!-- greptile_comment -->`, "Confidence Score: N/5",
"Last reviewed commit: …") and adds a `Greptile Review` check run, plus inline
threads for findings. It has reviewed the head when that check run on the
head is done or the body block's "Last reviewed commit" is the head. A
T3 watch wake doesn't fire for body edits, so read the body and check runs
(`gh api repos/<owner>/<repo>/pulls/<n> --jq .body`) before saying you are
waiting on Greptile. `pr-wait` reads the body block for you.

Only act on checks and comments newer than the latest push. Verify every bot
finding against the source before changing code. Fix real findings and CI
failures, distinguish repository failures from infrastructure flakes, and reply
with a written reason when dismissing false positives.

If the repo has `.macroscope/check-run-agents/*.md`, read those rules before you
reply to a Macroscope finding. Its findings cite them.

CodeRabbit is advisory. Treat its findings like any other finding, but never
wait for it and never hold a merge for it.

If a review bot leaves feedback you believe is not worth addressing, reply with
a written reason and resolve the comment. Use the `leaving-pr-comments` skill
for every comment posted on the user's behalf.

Screenshots and videos help as well, when you have a way to upload them.

Keep the PR at the size the user's goal needs. Review loops tend to grow a
PR one cheap-looking fix at a time. Fix real bugs in the intended case.
Decline the rest with a written reason, and list them as follow-ups:
unneeded tests, guards for edge cases that do not matter, extra integration
or compatibility, and small performance costs. Prefer the fix that deletes or
narrows code.

## Base branch and merging

Keep an eye on changes to `main` and rebase when needed. `pr-wait` reports when
new base commits touch this PR's files, and when the PR becomes BEHIND or DIRTY.
`watch_pull_request` reports conflicts only, so check for BEHIND yourself
before you call the PR ready.
If an overlapping PR makes this one obsolete, stop monitoring, report it to the
user, and ask before closing the PR unless closure was explicitly authorized.

If nothing has changed, stay quiet rather than posting filler comments. Stop
when `pr-wait` exits 0, or in T3 Code when the merge gate passes on the latest
head. Merge only when the user explicitly requested it;
otherwise report that the PR is ready (or that proj merges it, above). Right before a merge, run `git fetch` and
check the PR again. Never merge when it is BEHIND or DIRTY, or when base commits
that landed after the last green run touch this PR's files. Rebase, push, and
wait for green again.
