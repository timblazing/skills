# Issues

`gh` run inside a clone targets that repo; add `--repo owner/name` anywhere else.

## Read

```bash
gh issue list                                   # open
gh issue list --state all --search "login error"
gh issue list --label bug --assignee @me
gh issue view 42 --json title,body,comments     # always with comments (--comments can print nothing)
gh issue view 42 --json title,body,labels,state,comments
```

Search for duplicates (open and closed) before creating one.

## Create

In a proj repo, the `proj` skill's "Follow-ups become issues" rules decide the label: `agent-ready` by default, with an agent brief from the `triage` skill's [AGENT-BRIEF.md](../../triage/AGENT-BRIEF.md) as the body; `triage` only with an `## Open questions` section. Elsewhere, write for someone with no context: what is wrong or wanted, how to see it, what done looks like. Short and plain.

```bash
gh issue create --title "Login ignores ?next=" --body-file /tmp/brief.md --label agent-ready --label bug
```

Use `--body-file` for anything multi-line. Bug body: what happens, steps to reproduce, expected, actual, environment or error output. Feature body: the problem it solves, the proposed behaviour, alternatives if any. Skip sections with nothing to say.

- Don't @-mention bots or people in the body (see the rules in `SKILL.md`).
- Include `## Before/after` only for frontend work with screenshots to embed. Its body contains only screenshots. Otherwise omit the section. Use `github-issue-images` to upload screenshots before filing.
- In a repo whose issues feed proj, the issue is the only backlog: don't keep local TODO lists instead.

## Manage

```bash
gh issue edit 42 --add-label "bug" --remove-label "needs-triage"
gh issue edit 42 --add-assignee @me
gh issue comment 42 --body-file /tmp/comment.md
gh issue close 42 --reason completed        # or "not planned"
gh issue reopen 42
gh issue develop 42 --checkout              # branch linked to the issue
```

Comments you post on an issue end with the proj status marker, last line, own line:

```md
Root cause is in the auth middleware; fix is up in the PR.

<!-- proj-agent: working -->
```

Use `needs-input` when you are waiting for an answer and `done` when the work is finished. Follow `leaving-pr-comments` for attribution.

A PR closes an issue when its body has `Closes #42` (also `Fixes`, `Resolves`).

## Sub-issues and blockers

Both are GraphQL mutations on node ids.

```bash
nid() { gh api repos/OWNER/REPO/issues/$1 -q .node_id; }
# 43 becomes a sub-issue of 42
gh api graphql -f query='mutation($p:ID!,$c:ID!){addSubIssue(input:{issueId:$p,subIssueId:$c}){subIssue{number}}}' -f p=$(nid 42) -f c=$(nid 43)
# 44 is blocked by 43
gh api graphql -f query='mutation($i:ID!,$b:ID!){addBlockedBy(input:{issueId:$i,blockingIssueId:$b}){issue{number}}}' -f i=$(nid 44) -f b=$(nid 43)
```

`issueDependenciesSummary { blockedBy }` on an issue counts its open blockers only. The nightly run's picker skips an `agent-ready` issue while that count is above zero, so always add the real link, not just a "Blocked by" line in the body.

## Triage

Moving an issue from `triage` to `agent-ready` is the `triage` skill's job. For the mechanics: `gh issue list --label triage`, read each one with comments, and check it still reproduces on the default branch. Closing, relabelling in bulk, or closing issues you didn't open needs confirmation.

## Bulk

Preview first, then act:

```bash
gh issue list --label wontfix --json number --jq '.[].number'
```

Run the write only after the user confirms the list.
