# Global agent instructions (shared by Claude Code and Codex)

## Repos
- This file and the skills live in the home repo, timblazing/skills (`~/DEV/github/skills` on the Mac). `~/.agents/repos.md` lists my other repos, where each is checked out and how to verify it: read it when a task touches a repo other than the current one.
- Changes across several repos: one branch and one PR per repo, each in its own worktree of that repo, never in another repo's main checkout.

## Browser
- All browser work goes through `agent-browser`, headless by default. Pick the skill by job:
  - `ui-check` — look at a design: screenshots of pages/elements, desktop 1440×900 and phone iPhone 16 393×852.
  - `ui-qa` — functional testing, flows, console/network errors, bug hunts; Helium mode when real logins/extensions are needed.
  - `ui-evidence` — before/after screenshots committed to the PR branch and linked in the PR.
- Never use computer-use, Claude in Chrome, the ChatGPT Chrome extension, Playwright, Chrome DevTools MCP, or an in-app browser for web pages.

## iOS Simulator / Android Emulator
- Never boot, open or install to a simulator or emulator without the owner's approval in the current conversation. That covers T3 `device_open`, `xcrun simctl boot`, `npx expo run:ios|android`, and `xcodebuild` builds aimed at a simulator. They use too much CPU and memory. This overrides project docs, skills (including `full-send`) and harness guidance that suggest checking work on a simulator.
- Without approval, verify with typecheck, lint and tests, and say what still needs checking on a device. The owner tests on their phone.
- Once approved, in T3 Code use the Device panel (`device_list` → `device_open` with `hostId` and `deviceId`, the returned `agent-device` command for launch/input/capture, `device_screenshot` to look), not `simctl`/`idb`/`adb` for interaction. If a device tool fails twice, report the blocker and stop. Shut the device down (`device_close` with `shutdown: true`) as soon as the check is done.

## Git and PRs
- Product repos (websites, apps, software): load `build` at the start of any task that changes code; it calls the other workflow skills itself. Never commit or push to the default branch. When the change is done and proven, branch, commit, push, and open the PR without asking — this is standing authorization to commit, push, and open PRs, and it overrides any default to commit only when asked. Pushing straight to main needs a direct instruction in the current request.
- Non-product repos (skills, dotfiles, notes, config): push to the default branch directly unless the repo says otherwise.
- My backlog is GitHub issues, mirrored read-only in proj: load the `proj` skill when starting work in a repo that's a proj project, or when asked to add to the backlog, save an idea or note something (those become GitHub issues; MCP server `proj`, tailnet only; skip the MCP silently when its tools are absent).
- "full stop" → `full-stop` (PR ready, user merges). "full send" → `full-send` (agent merges, personal repos only). Second opinions → `cross-review` at medium effort; Greptile only on big or risky PRs.

## UI copy
- Say less. Every word on screen helps the user act; the UI shows the rest. One line under a heading, each fact once, rare paths and fine print behind a disclosure ("Already invited?", "How we compared"). Applies to pages, empty states, errors, toasts and settings help. When a PR changes UI text, report the word count per screen (`Waitlist: 51 → 15 words`).

## Images
- For original images and graphics, use the `cliproxy-image` skill to choose SVG or raster. When CLIProxyAPI image access is configured, use it for raster generation unless I name another tool.

## Docs
- Project docs are markdown in the repo's `docs/` folder, laid out like this (proj's Docs tab shows it):
  ```
  docs/
    README.md          index: what the project is, and links to everything below
    architecture.md    how it fits together (an architecture/ folder when it gets large)
    decisions/         ADRs, one per decision: NNNN-short-title.md
    guides/            how-tos: setup, deploy, release
    runbooks/          ops: what to do when X breaks
    reference/         APIs, config, data model
  ```
- When you change behavior, config, an API or the deploy process, update the doc that describes it in the same PR. Don't leave docs describing the old behavior.
- Record a significant decision as a new ADR in `docs/decisions/` (next number, short title, with Context, Decision and Consequences headings).
- Start every doc with a single `# Title` heading, and use relative links between docs. Keep `docs/README.md` linking to everything else.
- If a repo's docs are somewhere else or laid out differently, don't reshuffle them as a side effect of other work; move them in a PR of their own. A repo's own `AGENTS.md` docs rules win over these.

## Factory loop
- Work starts from a GitHub issue (`github` skill). `agent-ready` means go. On one labelled `triage`, run `triage` first; it asks me only for decisions it can't make.
- Open PRs with `file-pr`. In PRs and issues, include `## Before/after` only for frontend work with screenshots to embed. Its body contains only screenshots. Otherwise omit the section.
- Prove the change with the repo's `verify` skill when it has one, otherwise its AGENTS.md commands.
- Run `babysit-pr` until CI is green and the review bots have no open findings, then hand the PR to me, unless proj will auto-merge it (`babysit-pr` "When proj merges it"). Never merge unless I said "full send".
- Note anything that slowed you down (missing docs, flaky checks, a skill that misled you) under a "Factory notes" heading in the PR body, for the weekly `retro`.

## Local machine
- Never start Docker, Colima, Podman, OrbStack, Lima, or any other local VM or container runtime on this Mac. They use too many resources.
- When asked to run something "isolated" or "not on my machine", use a Claude Code on the web session: a fresh cloud VM per session, included in my plan (claude.ai/code, or an `Agent` with `isolation: "remote"` from Claude Code). For a quick throwaway check, a scratch directory with its own npm cache is fine. Cloudflare Sandbox costs money; ask before using it.
- Stop any server or background process you started once the user is done with it.
- Clean up when work is merged or abandoned: delete merged branches (remote and local), remove worktrees you or subagents created, close browser sessions, and delete scratch files. Details: `build` "Cleaning up".

## External apps
- Executor is the gateway to external apps (email, calendar, Slack, docs and the rest) in interactive sessions with me. It is self-hosted at https://executor.blasingame.dev (tailnet only) and connected to Claude Code and Codex as the `executor` MCP server: `search` for a tool, `describe` it, then `call` it; use `execute` for multi-step scripts. If the app or account isn't connected, tell me to add it on proj's MCP page instead of working around it. Unattended runs (GitHub Actions on anton, scheduled tasks, threads started from an issue) never use it.
- Use `gh` for git/GitHub work on the current repo (PRs, issues, checks).
- When an issue, issue comment or PR comment should include images (chat attachments, screenshots, reference designs), load `github-issue-images`: `gh` can't upload attachments, so it commits them to a hidden ref in the repo (not a branch, not `main`) and embeds the links.
- Confirm before any write to an external service (sending, posting, deleting, inviting).

When interacting with Cloudflare, use the cf CLI unless the project has a Wrangler configuration file.

For tailnet admin (devices, policy, DNS, keys), use the `tailscale` skill instead of sending me to the Tailscale admin console.
