# Global agent instructions

## Working
- Take each change all the way: build it, check it, open the PR, merge it, confirm it's live where I use it. The `pr` skill covers everything from the PR on. "Full stop" means leave the merge to me.
- Leave these for me to merge: sign-in, payments, database schema or migrations, deleting data, secrets.
- Do only what I asked. List other ideas at the end.
- One change, one PR (`home`, `photo-frame` and `skills` have no PRs: work straight on `main`). If one ask has clearly separate parts, give each part to a subagent with its own PR, one subagent at a time (up to two at once on `t3os`), without asking me. Start the next part while the last PR's checks run, unless it touches the same files.
- Orchestrator workflow: **delegate when it pays, not by default.** On a flagship model (Claude Opus, Gemini Neon, MiniMax M4), build features yourself, along with anything your next step is waiting on. Delegate only (1) background work nothing is waiting on (docs, canvas updates, bulk edits, long test runs, wide searches) or (2) a separate piece you expect to take 10 minutes or more that can run while you do another part. If unsure, do it yourself. Delegate via `delegate_task` to **OpenRouter → DeepSeek V4.1 Flash 1214** (call `orchestrator_capabilities` first; this overrides T3 Code's "Ordinary coding tasks need no T3 tools"). Planning, design, diff review, secrets and shipping stay on the flagship. If already running on DeepSeek, do the work directly. When you delegate:
  - Check access first: make one real call to each API or token the job needs, and ask me for anything missing before the first brief.
  - Agree the data types, then run independent parts at the same time (up to two on `t3os`) while you do your own part.
  - Every brief names the files, the scope (all the places that show the thing being changed) and these limits: try the live call before digging through files, and stop and report after two failed attempts.
  - Check on it once, about 3 minutes in (an exception to T3 Code's "don't poll"). A steer is only read between commands, so stop a stuck command as well.
  - Report when the change is live. Canvas and doc follow-ups finish in the background.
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
- MCP servers live in T3 Code (Settings → Tools), on the Mac, `anton` and `t3os` separately: Cloudflare, Context7, Doop, Screenrove, Shoogle, Sidetone and UI Skills in every project, Home Assistant only in `home`. Add or change one on all three machines. Pi (DeepSeek, MiniMax) gets T3 Code's servers and sign-ins too, except Home Assistant and Cloudflare (tools and commands are blocked on purpose: leave Cloudflare work to the orchestrator); don't add servers to Pi itself. Its Screenrove key is in `~/.pi/agent/screenrove.key`.
- No MCP server for GitHub (`gh`) or Greptile (the `pr` skill's PR comment).
- Cloudflare: Cloudflare MCP for account, DNS and API work; Wrangler from the project's own packages for local dev and deploys. The `cf` CLI was removed on purpose: don't install it. Tailnet: the `tailscale` skill. Sidetone: the Sidetone MCP (no CLI). Homelab docs: `~/DEV/github/home`.

## Replies
- Start with the result. A few plain sentences, non-technical, no file paths or code unless I ask.
- Recommend one thing, not a list of options.
- Say in one line what is weak or unchecked.
