---
name: pr
description: Take a finished change from branch to live, covering the pull request, risk check, Greptile review, merge and deploy. Use whenever a change is ready for a PR, when asked to open, file, watch, babysit or merge a PR, when commenting on GitHub, and when Clay says "full send" (merge it) or "full stop" (stop before merging).
---

# PR

Repos that work straight on `main` (homelab, photo-frame, skills) skip this: prove the change, push, and
deploy the way the repo says.

## 1. Prove it

Rebase on the latest default branch. Run the checks that cover the change, and use the changed thing
once for real (`ui-check` for looks, `ui-qa` for flows). Read your own diff and cut what the goal
doesn't need.

## 2. Set the risk

- **High:** sign-in or permissions, payments, database schema or migrations, deleting or rewriting
  data, secrets. Greptile reviews it and **Clay merges it**.
- **Medium:** over 300 changed lines (not counting lockfiles, generated files and docs), or checks
  and deploy files. Greptile reviews it, you merge it.
- **Low:** everything else. No review, you merge it.

## 3. Open it

A real PR, not a draft. The title says what is better for the user, in the style of recent PRs.
Check for secrets, then use this body and nothing more:

```markdown
**What changed:** <the problem and what is different now, in a sentence or two>
**Risk:** <Low | Medium | High>: <what could break, or why nothing should>
**Checked:** <what you ran or clicked, and the result>

| Before | After |
| --- | --- |
| <image> | <image> |

<model> in <harness>
```

Leave the table out when nothing visible changed. Take the "before" shot before you edit. `gh` can't
attach images, so run `scripts/upload-image -R owner/repo -d pr-<branch> -c "<caption>" <file>` from
this skill's folder and paste the tag it prints. It keeps the images inside the repo. Never use a public image host.

## 4. Greptile (Medium and High only)

Comment exactly `@greptileai review` on the PR, once. It takes about 3 minutes and 1 credit, and the
600 credits have to last the year, so don't ask again after fixing things. Check each finding
against the code, fix the real ones, and answer the rest in a line. If nothing has arrived after 10
minutes or the credits are gone, carry on and say so in the report. Greptile is the only reviewer:
don't send the diff to another model unless Clay asks.

## 5. Wait and merge

- In T3 Code: `watch_pull_request`, then end your turn. Elsewhere: `scripts/pr-wait <pr> --until green`.
  Never poll or sleep.
- Merge (squash) when the checks pass on the latest commit, no real finding is open and the branch has
  no conflict.
- Leave it for Clay, with the reason, when the risk is High, Clay said "full stop", it has the
  `no-automerge` label, the repo has no checks, or the repo isn't `timblazing/*`. Unattended runs
  follow the project's own auto-merge setting.
- If a check fails, find out whether the change broke it before re-running it.

## 6. Finish

Confirm the deploy finished and the change is live. Remove the branch, worktree and servers you
started. Report what is live, the PR link, and anything Clay has to do.

## Comments on GitHub

Other than the Greptile request, start a comment written for Clay with:

```markdown
> [!NOTE]
> 🤖 **<model> responding on behalf of Clay**
```

Then the conclusion first, in a few lines. No secrets or private details.
