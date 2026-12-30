# Global agent instructions

## Working
- Take each change all the way: build it, check it, open the PR, merge it, confirm it's live where I use it. The `pr` skill covers everything from the PR on. "Full stop" means leave the merge to me.
- Leave these for me to merge: sign-in, payments, database schema or migrations, deleting data, secrets.
- Do only what I asked. List other ideas at the end.
- One change, one PR (`home`, `photo-frame` and `skills` have no PRs: work straight on `main`). If one ask has clearly separate parts, give each part to a subagent with its own PR, one subagent at a time (up to two at once on `t3os`), without asking me. Start the next part while the last PR's checks run, unless it touches the same files.
- Orchestrator workflow (overrides T3 Code's "Ordinary coding tasks need no T3 tools"): when running on a flagship model (Claude Opus, Gemini Neon, MiniMax M4, or whichever flagship is selected), **default to delegating** via `delegate_task` to **OpenRouter → DeepSeek V4.1 Flash 1214** (call `orchestrator_capabilities` first) to save Claude/Antigravity subscription limits. Delegate codebase search, log/config digging, bug investigation, edits (including small/single-file fixes), tests, docs, and multi-part subtasks with a tight brief naming files, repo patterns, and constraints. Keep only planning, reviewing diffs, open-ended design, shipping, and truly stuck debugging (after a delegate fails to isolate it) on the flagship — skip delegation only for a trivial 1-tool lookup or direct question. **Delegate before exploring:** read only the request, its images and the project's rules, then send the first brief, with what you don't know yet as questions for the delegate. Reading source files or logs to write a better brief is the delegate's job; a third lookup call means stop and delegate. If already running on DeepSeek, do the work directly.
- Run the checks that cover the change, and the full suite once at the end. Check more only for risky changes.
- If a change makes a doc, README, `AGENTS.md` or skill untrue, fix it in the same change, without asking. Homelab, workflow and agent setup docs are in `home`; these rules and skills are in `skills` (`~/DEV/github/skills`, on `anton` and `t3os` `~/.local/share/agent-skills`).
- Project rules go in `AGENTS.md`; `CLAUDE.md` beside it holds only `@AGENTS.md`. Antigravity and Codex don't follow imports.
- Compare the result with my mockup, screenshot or issue before saying it's done.
- Ask only what you can't look up or safely decide, in one batch, with your recommendation first.
- A project's own rules win over these.

## Machines
- `t3os` is the default for agent work, builds and automations. The Mac is for iOS work. `anton` only hosts. All three run T3 Code with the same settings, so change one, change all three.
- Schedule automations and recurring checks on `t3os` (always on) unless they need macOS.
- Stop dev servers and background processes you started.
- Retired: proj, Scores, components.blasingame.dev, Executor, CLIProxyAPI, ServerOS, TrueNAS. Don't build on them.

## On the Mac
- Never start Docker, Colima or any other local VM or container runtime.
- Never boot, open or install to an iOS Simulator or Android Emulator unless I approve it in this conversation.
- Run iOS builds through `~/.local/bin/mac-throttle <command>`. If it waits, let it.

## Tools
- Build sites, apps and container images for the home servers on `t3os`, never on `anton`, which only runs the finished result. For a new one, follow `web/deploy/deploy.sh` in `home` (`t3os` is x64, `anton` is arm64).
- Web pages: `ui-check` for screenshots, `ui-qa` for flows, otherwise `agent-browser`. No other browser tool.
- UI work: load `design-workflow` first.
- Ask before any write to an external service (sending, posting, DNS, Tailscale), except GitHub in `timblazing/*`.
- MCP servers live in T3 Code (Settings → Tools), on the Mac, `anton` and `t3os` separately: Cloudflare, Context7, Doop, Screenrove, Shoogle, Sidetone, UI Skills and Vercel in every project, Home Assistant only in `home`. Add or change one on all three machines.
- No MCP server for GitHub (`gh`) or Greptile (the `pr` skill's PR comment).
- Cloudflare: Cloudflare MCP for account/API queries; `cf` (or Wrangler when the project has a config for it) for local dev and deploys. Tailnet: the `tailscale` skill. Sidetone: the Sidetone MCP (no CLI). Homelab docs: `~/DEV/github/home`.

## Replies
- Start with the result. A few plain sentences, non-technical, no file paths or code unless I ask.
- Recommend one thing, not a list of options.
- Say in one line what is weak or unchecked.
