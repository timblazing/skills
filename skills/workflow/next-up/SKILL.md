---
name: next-up
description: Pick what to work on next, or get GitHub issues ready to hand to an agent. Use when Clay asks "what should we work on next", "what's next" or "what's left", or asks to triage issues or get them agent-ready.
---

# Next up

GitHub issues and the code are the truth. Check both now; notes and old threads go stale.

## "What should we work on next?"

1. Read the open issues, open PRs, the last couple of weeks of commits, and any roadmap the
   project's `AGENTS.md` points to. Check which issues are already done or blocked.
2. Recommend **one** thing, with the reason in a sentence. Add up to two runners-up, a line each.
   Unfinished work and open PRs come before new work.
3. If something only needs Clay (a merge, a decision, a sign-in), put it first.
4. Offer to start. No issues left: look at the app and suggest the one improvement worth most.

## "Get these agent-ready"

1. Read every issue in full, comments and linked PRs included. Settled answers stay settled.
2. Check each one against the code: already built, still reproducible, waiting on something?
   Look up every fact yourself.
3. Collect the decisions only Clay can make, **across all the issues**, and ask them in one batch
   with the question tool, your recommendation first (a second card if they don't fit in one). For a
   question about looks, show a rough inline sketch before asking; the real design comes with the work.
4. Put this in the issue (update an existing brief, don't add a second one):

   ```markdown
   ## Agent brief
   **Goal:** <what is different for the user afterwards, and why>
   **Now:** <current behaviour; for a bug, how to reproduce it>
   **Judged on:**
   - [ ] <something a command, test or screenshot can show>
   **How to check:** <the command, page or flow>
   **Decided:** <Clay's answers>
   **Agent decides:** <routine choices left open>
   **Leave alone:** <nearby things out of scope>
   ```

   Describe behaviour, not file paths; the code moves before the work starts.
5. When the repo has the labels, swap `triage` for `agent-ready`. Keep `triage` on an issue that is
   still waiting, with what it waits for under `## Open questions`. Don't create labels.
6. Being asked to get issues agent-ready covers editing and relabelling those issues. Ask before
   closing one or opening new ones.

Report which issues are ready, which wait and on what, and which one to start with.
