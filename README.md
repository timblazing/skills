# Agent Skills

The agent skills I actually use, kept in one place so every machine I work on (Mac, servers) has the same set. They work with Claude Code and Codex, and with any agent that reads `~/.agents/skills`.

## Skills

Cloudflare skills are grouped under `skills/cloudflare/`, and the homelab's
`arcane` and `beszel` under `skills/homelab/`, in the repository to
keep the source tree manageable. The installer links each skill by its folder
name into the top level of both `~/.agents/skills` and `~/.claude/skills`, where
the agents discover them.

| Skill | What it does | Source |
| --- | --- | --- |
| [arcane](skills/homelab/arcane) | Read-only Arcane checks (containers, ports, updates, jobs) across the homelab's Docker hosts; credentials from Infisical | mine, moved from the retired homelab repo |
| [beszel](skills/homelab/beszel) | Read-only Beszel checks (hardware, disks, S.M.A.R.T., ZFS, systemd) for every homelab host; credentials from Infisical | mine, moved from the retired homelab repo |
| [tailscale](skills/homelab/tailscale) | Tailnet admin through the Tailscale API: devices, policy, DNS, keys; writes only with the owner's OK; credentials from Infisical | mine |
| [agent-browser](skills/agent-browser) | Browser automation CLI for agents | [vercel-labs/agent-browser](https://github.com/vercel-labs/agent-browser) (Apache-2.0) |
| [cliproxy-image](skills/cliproxy-image) | Draw simple SVGs or generate raster artwork through CLIProxyAPI from Claude or Codex | mine |
| [frontend-design](skills/frontend-design) | Distinctive, intentional visual design | [anthropics/skills](https://github.com/anthropics/skills) (Apache-2.0, see LICENSE.txt) |
| [design-taste-frontend](skills/design-taste-frontend) | Research-led art direction, page composition and real-browser critique | tasteskill v2 |
| [github-issue-images](skills/github-issue-images) | Screenshots in GitHub issues and comments via a hidden git ref (not a branch) | mine |
| [open-pencil](skills/open-pencil) | Inspect, edit and export `.fig` files via OpenPencil | [open-pencil/open-pencil](https://github.com/open-pencil/open-pencil) (MIT) |
| [proj](skills/proj) | Read proj (read-only MCP, tailnet only) and file follow-ups as GitHub issues | mine |
| [pick-ui-library](skills/pick-ui-library) | Curated library picks for frontend tasks (manual invoke only) | [emilkowalski/skills](https://github.com/emilkowalski/skills) (MIT) |
| [scan-to-threejs](skills/scan-to-threejs) | Rebuild editable Three.js rooms from scans and photo references | [wesbos/3d-model-anything](https://github.com/wesbos/3d-model-anything/tree/main/.agents/skills/scan-to-threejs) |
| [security-audit](skills/security-audit) | Source-first security review and full codebase audits with validated findings | [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill), revision `c1c8a8c1471069fb0e188eeaff69b8e8db6564a8` (MIT, see LICENSE) |
| [ui-sdk](skills/ui-sdk) | UI SDK composition and interaction tests for existing SDK projects or authorized pilots | [vercel-labs/ui](https://github.com/vercel-labs/ui/tree/8060d16d7a9ab3fc79fee25764607344df078c36/packages/core/skills/ui-sdk), pinned `8060d16d7a9ab3fc79fee25764607344df078c36` (Apache-2.0; [local adaptations](skills/ui-sdk/PROVENANCE.md)) |
| [ui-check](skills/ui-check) | Headless screenshots to visually check UI | mine |
| [ui-qa](skills/ui-qa) | Functional browser testing: flows, forms, console errors | mine |
| [ui-evidence](skills/ui-evidence) | Before/after screenshots committed to a PR | mine |
| [vercel-react-best-practices](skills/vercel-react-best-practices) | React/Next.js performance rules | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) (MIT) |

### Workflow (`skills/workflow/`)

PR and review workflow, adapted from [t3dotgg/tstack](https://github.com/t3dotgg/tstack)
(MIT, see `skills/workflow/LICENSE-tstack`; vendored at `7de017b`) for $20
Claude and Codex plans: one cross-provider reviewer at medium effort, 2-3
rounds, review skipped for small changes, Greptile only on big PRs.

| Skill | Say | What it does | Source |
| --- | --- | --- | --- |
| [build](skills/workflow/build) | (automatic, any code change) | The factory loop: understand → build → prove → review → ship. Calls the child skills below, plus branch policy, tiers, CI template, Greptile rules | mine (was `pr-workflow`) |
| [cross-review](skills/workflow/cross-review) | "cross review", "sol loop", "council" | Other flagship (Opus ↔ Sol) reviews the change in a short loop | replaces tstack `sol-loop` + `council` |
| [full-send](skills/workflow/full-send) | "full send" | Prove, review, file, babysit, merge (personal repos) | tstack, edited |
| [full-stop](skills/workflow/full-stop) | "full stop" | Same, but stops with the PR ready for you to merge | tstack, edited |
| [file-pr](skills/workflow/file-pr) | "file a PR" | Short PR that leads with the problem | tstack, edited |
| [babysit-pr](skills/workflow/babysit-pr) | "babysit" | Watch CI and review bots, fix real findings | tstack, edited |
| [github](skills/workflow/github) | "github", issue or PR number | `gh` mechanics: issues, issue to PR, review, CI, auth; routes to references | [NousResearch/hermes-agent](https://github.com/NousResearch/hermes-agent) `github` skill (MIT, see `LICENSE-hermes`; commit `95fc3e6`), edited |
| [leaving-pr-comments](skills/workflow/leaving-pr-comments) | (automatic) | Attribution format for agent-posted comments | tstack |
| [modernize](skills/workflow/modernize) | "modernize" | Rebase an old PR and decide if it should still exist | tstack |
| [takeover](skills/workflow/takeover) | "take over" | Finish someone else's PR, branch, or thread | tstack |
| [captain](skills/workflow/captain) | "Use the captain skill for owner/repo" (proj's Agents page) | Run a project's channel: slice the request, launch crew threads (one PR each), post status, ask through decision cards | mine |

### Factory children (`skills/workflow/`)

Adapted from [mattpocock/skills](https://github.com/mattpocock/skills) (MIT, see
`skills/workflow/LICENSE-mattpocock`; commit `4ae2317`). Nobody types these:
`build`, `proj` and `retro` call them. Children set `user-invocable: false` and
their descriptions start "Called by …".

| Skill | Called by | What it does | Source |
| --- | --- | --- | --- |
| [clarify](skills/workflow/clarify) | build, triage | Rounds of numbered questions with recommended answers; ADRs for hard-to-reverse decisions. Unattended runs post the questions on the issue and stop | `grilling` + `domain-modeling` |
| [plan](skills/workflow/plan) | build, triage | Splits work into tracer-bullet sub-issues with blockers. Small, low-risk plans go straight to `agent-ready`; bigger ones wait for approval | `to-spec` + `to-tickets` |
| [diagnose](skills/workflow/diagnose) | build | Red loop → reproduce → minimise → hypotheses → fix + regression test | `diagnosing-bugs` |
| [tdd](skills/workflow/tdd) | build | Red-green at agreed seams | `tdd` |
| [triage](skills/workflow/triage) | proj | `triage` → `agent-ready` with an agent brief | `triage`, cut down |
| [retro](skills/workflow/retro) | weekly task | Factory notes → fixes to skills, checks, AGENTS.md | `retro` |
| [research](skills/workflow/research) | clarify, plan, anyone | Background agent, primary sources, cited markdown | `research` |
| [wizard](skills/workflow/wizard) | anyone | Bash script that walks you through manual setup (secrets, dashboards) | `wizard` |
| [writing-for-agents](skills/workflow/writing-for-agents) | retro, skill edits | How to write skills and AGENTS.md | `writing-for-agents` |

Frontend work enters through `build` and its [frontend routing reference](skills/workflow/build/references/frontend.md): design direction, personal catalog and applicable Devl patterns, existing primitives, then functional and visual proof. The UI SDK skill is scoped to existing integrations or an authorized pilot; it does not migrate projects or require agent bridges.

Motion follows [shared purpose-first guidance](skills/design-taste-frontend/references/motion.md):
no motion quota, small interaction feedback, and one distinctive idea by default when the subject
warrants it. Motion implementation guidance is reached on demand; Anime.js is an optional tool for
a deliberate timeline or SVG sequence. No animation engine or MCP server is installed by these links.

The `ui-*` skills run on `agent-browser`. `ui-qa`'s Helium mode (driving your real, logged-in browser) works on macOS only.

## Install

```sh
git clone https://github.com/timblazing/skills.git ~/DEV/github/skills
~/DEV/github/skills/install.sh
```

`install.sh` symlinks each skill in `skills/` (including categorized folders)
into `~/.agents/skills/<name>`, then links `~/.claude/skills/<name>` and
`~/.gemini/config/skills/<name>` (Antigravity's global skills) to that.
It also installs the steering files below. Edit them in the repo, then commit and push.
You can re-run it any time. Anything already at one of those paths gets moved
to `~/.agents/backups/` rather than deleted.

`install.sh` also copies [`workflows/`](workflows) into `~/.t3/workflows` on any machine with T3 Code, so T3 Code's durable Workflows (Labs) run from this repo and the server hot-reloads them. It copies rather than links, because the server only notices writes inside that folder. It never deletes a file there. Author them with the vendored [t3-workflows](skills/workflow/t3-workflows) skill; bump a workflow's `version` instead of editing one that has unfinished runs.

The manual `issue-scout` workflow takes a GitHub issue URL and shows the owner an investigation and an independent assessment. **Proceed** authorizes local implementation and verification in a T3-managed worktree based on `origin/main`. An independent model reviews each candidate before the workflow publishes it. The workflow uses one PR per run and waits for its GitHub checks. Two repair rounds are shared between review and CI. If checks are missing, time out, or still fail at the limit, the run reports the PR, check state, and outstanding findings. Existing repo rules govern merging.

**Clarify** posts one `needs-input` comment. **Stop** and an expired decision end without implementation. Reuse the original run key when starting the same run and use `t3 workflow resume <run-id>` after a pause. The `t3`, `git`, and authenticated `gh` CLIs must be available to the T3 host, and the issue repository must have its checkout at `~/DEV/github/<repo>` with `origin` pointing to that GitHub repo. Version 2 stays runnable for earlier runs. The agent steps inherit the project’s runtime permissions and receive briefs scoped to local work.

`issue-scout-nightly` (same file, pilot from timblazing/proj#428) runs daily at 02:00 server time. It picks the oldest open `agent-ready` issue with no `no-nightly` label, linked branch, closing PR or earlier scout run in the repos listed in the store key `issue-scout-nightly/repos`, and starts one `issue-scout` v5 run under the key `nightly:OWNER/REPO#N` with `proceed: true`: the label stands in for the owner's Proceed, so it skips the question and goes straight to implementation, review and repair. If the implementing agent can't finish (failed verification, uncommitted work), the run ends as `implementation-failed` instead of pausing. It never merges. At most one run starts a night, and a key never reruns. An empty or missing list starts nothing. Opt in with `t3 workflow store set issue-scout-nightly/repos '["timblazing/proj"]'`; proj's [nightly guide](https://github.com/timblazing/proj/blob/main/docs/guides/t3-nightly.md) covers enabling, rollback and cutover.

Run the workflow regression tests with `node --test tests/` (Node 24). They use local Git repositories and a simulated GitHub endpoint, including a lost response after PR creation, and the nightly picker's cases ported from proj's `lib/nightly-picker.test.ts`.

On those same T3 machines (never in CI) it also schedules [`bin/sweep-merged-branches`](bin/sweep-merged-branches) daily at 09:37: a LaunchAgent (`dev.timblazing.sweep-merged-branches`, log in `/tmp/sweep-merged-branches.log`) on the Mac, a systemd user timer (`sweep-merged-branches.timer`) on Linux. T3 removes a thread's worktree when its PR merges but keeps the branch; the sweep deletes local branches in `~/DEV/github/*` and every T3 project's repo that aren't checked out, have no open PR, and are already in `origin`'s default branch or are exactly a merged PR's head. It also removes Claude Code's `.claude/worktrees/agent-*` worktrees once they're clean and merged. T3's own worktrees stay T3's job (Settings → Storage). `--dry-run` lists what it would delete.

To leave a skill off one machine (for example `open-pencil` on a headless server), list it in `~/.config/agent-skills/skip`:

```sh
mkdir -p ~/.config/agent-skills && echo open-pencil >> ~/.config/agent-skills/skip
./install.sh
```

## Home repo and steering files

This repo is my home repo: everything that steers an agent lives here, and every machine gets it from `install.sh`. Steering files are what an agent loads before it starts work and what shapes how it works.

| File in this repo | Installed as | Read by |
| --- | --- | --- |
| `config/AGENTS.md` | `~/.agents/AGENTS.md`, linked as `~/.claude/CLAUDE.md` and `~/.gemini/config/AGENTS.md` | Every Claude Code, Codex and Antigravity session |
| `config/codex/AGENTS.md` | appended to the above to make `~/.codex/AGENTS.md` (a generated file, so re-run `install.sh` after editing) | Codex only: model routing, Sol subagents |
| `config/claude/rules/model-routing.md` | `~/.claude/rules/` | Claude Code only: Opus plans, Sonnet and Haiku subagents do the work |
| `config/claude/agents/*.md` | `~/.claude/agents/` | Claude Code subagents (architect, implementer, quick-worker) |
| `config/codex/agents/*.toml` | rendered into `~/.codex/agents/` with the Sol preference (not linked) | Codex subagents (sol_engineer, sol_researcher, sol_reviewer) |
| `config/sol.json` | `~/.agents/sol.json` | The one Sol model preference: Codex specialists, issue-scout, cross-review |
| `config/claude/settings.json` | merged into `~/.claude/settings.json` | Claude Code: shared configuration; see settings ownership below |
| `config/repos.md` | `~/.agents/repos.md` | Agents working across repos: where each repo is and what it is |
| `skills/**/SKILL.md` | `~/.agents/skills/`, `~/.claude/skills/`, `~/.gemini/config/skills/` | Every agent: the descriptions decide when a skill loads |

Steering files that don't live here:

- **Each repo's `AGENTS.md`**: rules for that repo only. For registered projects, proj refreshes "Unattended agents" and adds missing "Code Review Rules" through its setup PR. The shared Docs rules live in `config/AGENTS.md`; setup leaves existing repo Docs sections alone. This skills repo is outside proj's project registry, so its root instructions need an explicit refresh from proj's template.
- **Machine-local Claude settings**: `install.sh` merges only the keys in `config/claude/settings.json`. Hooks, the status line and auto mode stay in each machine's `~/.claude/settings.json`, because the tools that add them (proj's activity hook, Orca, hark) write machine-specific paths. Model, effort, theme and output style are each machine's own (see settings ownership below). Nothing is merged in CI.

`retro` edits these files when a week's Factory notes show an agent was misled. Use `writing-for-agents` for any edit.

### Sol model

`config/sol.json` (`model`, `label`, `effort`) is the single Sol preference. `install.sh` renders it into the three `~/.codex/agents/*.toml` specialists and the Sol line of `~/.codex/AGENTS.md`. New `issue-scout` runs (v6) read `~/.agents/sol.json` once and keep that model for assess, implement, repairs and the PR's `Agent:` line. `cross-review` routes Claude's reviews to it. A specialist that hardcodes its own `model_reasoning_effort` keeps it.

- **Change it:** edit `config/sol.json`, commit and push, then sync (`git pull && ./install.sh`). Runs already started keep their model; scout versions 2 to 5 keep `gpt-6.1-sol`.
- **Verify:** `bin/check-sol --codex` checks the Codex CLI's model cache. For each T3 host, save the `orchestrator_capabilities` output (pass `environmentId` for the Mac) to a file and run `bin/check-sol --t3 FILE --host NAME`. It reports a missing or disabled provider, an unlisted model, an unsupported effort and unreadable input. Both anton and the Mac were verified on 2026-12-14.
- **Promote a favorite:** star the model in T3's model picker, run `bin/check-sol --t3 FILE`, which lists it as `candidate`, then edit `config/sol.json`. A favorite or a newly advertised model never changes a run by itself.
- **Roll back:** revert the commit and sync.

### Settings ownership

`install.sh` runs on every sync and merges `config/claude/settings.json` into `~/.claude/settings.json` one top-level key at a time: a key in the shared file replaces the machine's value for that key, and every other key is left as it is. Nothing is merged in CI (`CI` set), so unattended runs keep the runner's settings.

| Owner | Keys | On sync |
| --- | --- | --- |
| Shared (this repo) | `env`, `permissions`, `enabledPlugins`, `extraKnownMarketplaces`, `spinnerTipsEnabled`, `alwaysThinkingEnabled`, `autoCompactEnabled`, `sandbox`, `autoMode` | Replaced with the shared value. `permissions` is replaced whole, so the shared allow and deny lists win; a rule added to `permissions` in `~/.claude/settings.json` is dropped on the next sync, so put machine-only rules in a project's `.claude/settings.local.json`. |
| Each machine | `model`, `effortLevel`, `theme`, `outputStyle` | Never written. Set them on each machine with `/model` and `/config`, or by editing `~/.claude/settings.json`. The installer skips them even if they are added to the shared file. |
| Each machine | Anything else: `hooks`, `statusLine`, keys a tool installed | Left alone. |

A fresh machine gets Claude Code's defaults for the four preferences until you set them. Moving a key between owners is a decision: update the shared file, the `LOCAL_ONLY` list in `install.sh` and this table together. There is no deep merge of nested keys or permission lists.

### Working across repos

Start agents in each repo's own T3 Code project, as usual. For a change that spans repos (a rename across projects, a shared config bump), start in the `skills` project: the shared AGENTS.md points agents at `~/.agents/repos.md`, and each repo still gets its own branch, worktree and PR. Repos are not cloned inside this one, so T3 Code keeps one checkout per repo.

For a change that crosses services, read the [system map](docs/architecture.md) for ownership and authoritative references. A T3 Code project is separate from a registered proj project: skills stays outside proj's registry, and proj's Docs UI stays hidden. Agents reach these shared docs through local pointers or GitHub; proj's docs MCP only covers registered projects.

## External apps

Agents reach external apps through [Executor](https://executor.sh), self-hosted at `https://executor.blasingame.dev` (tailnet only), not through a skill. Each machine connects Claude Code and Codex to its MCP endpoint with its own personal access token (Executor → Account → Tokens), so one machine's token can be revoked alone:

```sh
claude mcp add --transport http --scope user executor https://executor.blasingame.dev/org/executor/mcp --header "Authorization: Bearer <token>"
```

```toml
# ~/.codex/config.toml
[mcp_servers.executor]
url = "https://executor.blasingame.dev/org/executor/mcp"
http_headers = { "Authorization" = "Bearer <token>" }
```

Apps and accounts are added on proj's MCP page. `config/AGENTS.md` tells agents how to use it.

## Keeping machines in sync

Because the installed skills are symlinks into this repo, editing a skill on any machine edits the repo directly.

- **Change a skill:** edit it in `skills/`, then commit and push.
- **Add a skill:** drop its folder in `skills/`, run `./install.sh`, then commit and push.
- **Remove a skill:** delete its folder and run `./install.sh`, which prunes the dead links. Then commit and push.
- **Other machines:** `git pull && ./install.sh`. On anton, a user systemd timer (`agent-skills-sync.timer`) runs `~/.local/bin/sync-agent-skills` hourly against `~/.local/share/agent-skills`; it pulls and reruns `install.sh` only when `main` moved. Elsewhere, a cron entry does the same:

  ```cron
  0 * * * * cd ~/DEV/github/skills && git pull -q --ff-only && ./install.sh >/dev/null
  ```

## Updating third-party skills

Vendored skills don't update themselves. To refresh one, copy the new version over its folder from the upstream repo, check the diff, and commit.
