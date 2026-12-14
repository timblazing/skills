---
name: triage
description: "Called by proj and build to move GitHub issues labelled triage (or unlabelled) toward agent-ready: check the claim against the code, clarify what's missing, and post an agent brief. Also use when the user asks what needs attention, what's ready for agents, or to triage an issue."
user-invocable: false
---

# Triage

Adapted from Matt Pocock's `triage` skill (MIT, see `../LICENSE-mattpocock`).

## Labels

| Label | Meaning |
|---|---|
| `triage` | Waiting on a decision only the owner can make, listed under `## Open questions`. Not ready for an agent. |
| `agent-ready` | Has an agent brief. Any agent may start it. |
| `ios` | Needs the mac (simulator, Xcode). Add beside the others. |
| `bug` / `enhancement` | Category, when the repo uses them. |

Close as not planned (with one line why) for won't-do and already-done.

## What needs attention

When asked, list oldest first with one line each: unlabelled open issues,
then `triage` issues, then `triage` issues where the owner has replied since
the last agent comment. Then `agent-ready` issues with no open PR. Let the
user pick.

## Triage one issue

1. **Read it all**: body, comments, labels, linked PRs. Earlier agent
   comments and `## Open questions` answers hold settled decisions; reuse
   them and don't re-ask. If a brief already exists (in the body or a
   comment), update it instead of posting a second one.
2. **Check it against the code.** Is it already built? Does the bug
   reproduce (`diagnose` phase 1 is the bar)? Say what you found.
3. **Fill the gaps.** Missing decisions go to `clarify`: in an interactive
   session, ask them now (the T3 input card or `AskUserQuestion` when
   available) and carry on with the answers. Too big for one PR goes to
   `plan`, which sets its own labels.
4. **Write the brief** as one issue comment (or edit the existing one),
   then swap `triage` for `agent-ready`. A brief earns `agent-ready` only
   when at least one acceptance criterion is a check a test or the repo's
   `verify` can prove (a command, a test case, an observable output).
   Criteria that only a person can judge ("looks better") need a provable
   one beside them, or the open question goes to `clarify`. Name routine
   choices the implementing agent may make under **Agent decides**, so they
   don't read as open questions. In an unattended run, relabel only when the
   brief needs no decision from the owner; otherwise the `clarify` questions
   go up with `<!-- proj-agent: needs-input -->` and the label stays.
5. **Stop or carry on.** "Triage this issue" ends here with the issue link.
   When the request also asked for the work ("work on #N"), go straight on
   to `build` in the same thread.

Comments follow `leaving-pr-comments` and end with a `proj-agent` marker.

## Agent brief

The brief is the contract the next agent works from. Use the template in
[AGENT-BRIEF.md](AGENT-BRIEF.md), which also has worked examples. Write it to
survive the code moving for a few weeks: behaviour, interfaces and types, not
file paths or line numbers.
