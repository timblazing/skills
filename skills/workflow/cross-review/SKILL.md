---
name: cross-review
description: Get a second opinion on a change from the other provider's flagship model (Gemini reviews Claude's work, Claude reviews Gemini's) in a short, budgeted loop. Use when the user says "cross review", "sol loop", "council", or "second opinion", and as the review step of full-send / full-stop.
---

# Cross-review

A budget version of tstack's `sol-loop` and `council` for a $20 Claude plan
and a $20 Gemini plan: one reviewer, medium effort, few rounds. You are one
side of the council; the reviewer is the other.

Make the smallest changes that satisfy the reviewer. Fight scope creep and
push back with evidence.

## Pick the reviewer

| You are running | Reviewer |
|---|---|
| Claude (Opus/Sonnet) | Latest Gemini Neon |
| Gemini | Latest Claude Opus |

Use medium effort unless the user asks for more. If the user names a model,
use it.

Routes, in order:

1. **T3 Code:** `orchestrator_capabilities` once, then `delegate_task`
   (`role: "review"`, `mode: "async"`) with the other provider's flagship and
   medium effort in `target.options`. New `clientRequestId` per round; save
   the `taskId`. Never use `t3_thread_send`, `create_threads`, or
   `t3_thread_launch` for review. On a usage limit (429, "usage limit"),
   retry once on another instance of the same provider if one is listed,
   then fall back to route 2.
2. **Claude outside T3:** run Antigravity's CLI read-only from the repo root:
   `agy --mode plan --model gemini-4-neon-medium --print-timeout 5m -p "<brief>"`
   (`agy models` lists newer ones). It can't run commands this way, so paste the
   output of `git diff <base>` and any untracked files into the brief.
   **Gemini outside T3:** run Claude Code read-only:
   `claude -p --permission-mode plan "<brief>"`.
3. **Neither available or both out of quota:** use a fresh same-provider
   subagent and label the report "same-provider review". If there is no
   subagent either, skip the review and say so; self-review is not review.

Run one reviewer at a time, and never let it start subagents.

## When to skip (full-send / full-stop only)

When invoked by name, always run. When called from full-send or full-stop,
skip, and say why in the report, if the change is:

- docs, comments, formatting, config values, or copy only; or
- under ~30 changed lines of behavior code with direct proof, outside the
  risk areas.

Risk areas always get review: auth, permissions, payments, data deletion or
migration, security, concurrency/state, public API changes.

## Budget

- Default **2 rounds**: round 1 full, round 2 only fixes and open ids.
- **3 rounds** only for risk areas with an open blocker/should, or when the
  user asks.
- Stop early when a round returns only nits.
- Keep a ledger: id, severity, outcome.

## 1. Scope

Run `git status --short`; never stash, discard, or include unrelated changes.
Base: `git fetch origin`, then `git merge-base HEAD origin/<base>`. The change
is base to working tree, including untracked files. Run the covering checks
first; do not send code the change breaks.

## 2. Brief

The reviewer has no history, so the brief is complete:

```
Review only. Do not edit, commit, push, comment on PRs, or start subagents.
Repo: <abs path> Base: <sha> Intent: <1-2 sentences> Out of scope: <scope>
Checks: <commands and results>
See: git diff <base> [-- <paths>]; git status --short (read untracked).
Read the diff, the functions it touches, and their direct callers. Find bugs,
broken callers, and mismatch with intent. Skip style unless it hides a bug.
Hold to the smallest change: flag code, tests, or guards the intent does not
need.
blocker = intended case wrong. should = real bug callers will hit. nit = rest.
Reply in under 300 words:
VERDICT: APPROVE or CHANGES
S1 [blocker|should|nit] <file>:<line> <claim>. Fix: <suggestion>
```

Do not edit scoped files while the review runs. A timeout, error, or empty
reply is not approval: retry once.

## 3. Answer findings

Check each finding and its severity yourself.

- **Agree:** smallest fix; prefer deleting or narrowing over new helpers.
- **Disagree:** say why with evidence (file:line, test, output).
- **Nit / out of scope:** decline in one line.

Re-run checks and `git diff --shortstat <base>`. If review grew the diff, cut
first. Do not agree just to end the loop.

## 4. Stop

- **Agreed:** APPROVE on the current diff with nothing blocker/should open.
- **Stuck:** an item disputed after two replies, or budget spent. Show both
  sides in 2-3 lines each; the user decides.

If the work goes into a PR, add above the model line in the description:
`Cross-reviewed: <N> rounds with <model>. Verdict: <approved|disputed>`

Report: rounds, reviewer model and route, fixed and declined findings.
