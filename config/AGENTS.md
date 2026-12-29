# Global agent instructions

## Working
- Take each change all the way: build it, check it, open the PR, merge it, confirm it's live where I use it. The `pr` skill covers everything from the PR on. "Full stop" means leave the merge to me.
- Leave these for me to merge: sign-in, payments, database schema or migrations, deleting data.
- Do only what I asked. List other ideas at the end.
- One change, one PR. If one ask has clearly separate parts, give each part to a subagent with its own PR, one subagent at a time (up to two at once on `t3os`), without asking me. Start the next part while the last PR's checks run, unless it touches the same files.
- Run the checks that cover the change, and the full suite once at the end. Check more only for risky changes.
- Compare the result with my mockup, screenshot or issue before saying it's done.
- Ask only what you can't look up or safely decide, in one batch, with your recommendation first.
- A project's own rules win over these.

## This Mac
- Never start Docker, Colima or any other local VM or container runtime.
- Never boot, open or install to an iOS Simulator or Android Emulator unless I approve it in this conversation.
- Run iOS builds through `~/.local/bin/mac-throttle <command>`. If it waits, let it.
- Stop dev servers and background processes you started.
- Schedule automations and recurring checks on `t3os` (always on), not this Mac, unless they need macOS.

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
