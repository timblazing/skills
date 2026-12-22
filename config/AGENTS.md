# Global agent instructions

## Working
- For a big or loosely described ask, first say in a sentence or two what the goal is, what the result will be judged on and how you'll check it. Then do it without stopping to ask between parts, splitting it up as the next rule says.
- If the ask has several separate parts, spans different areas of a project, or needs more than one PR, coordinate it: split it into parts of one PR each and give each part to a subagent. This is my standing request for subagents, so don't ask. Run one subagent at a time (two or three only for quick read-only lookups), in the foreground. Give each the goal, the files or area, what must not change and the checks to run, and have it report back in a few lines. Look over its diff yourself before merging. Once a part's PR is open, start the next part from the latest main while the checks and deploy run, and merge the first when they pass. If the next part touches the same files or builds on that PR, wait until it's merged. Do single-part jobs and small edits yourself. If you can't start subagents, or your own thread auto-compacts twice, finish the part you're on and give me one ready-to-paste prompt for everything that's left.
- Do what I asked. Anything I didn't mention stays as it was. List other work worth doing at the end and leave it alone.
- Run the checks that cover what you changed, once, and the full suite once at the end. Don't benchmark, compare old and new, or re-run passing checks unless I ask. For a risky change (migration, auth, data deletion) or a bug that's hard to reproduce, check as much as you need. If I say quick or rough, one check is enough.
- When I gave a mockup, screenshot or issue, compare the result with it point by point before saying it's done, and tell me what doesn't match.
- Done means I can see it where I use it. If it isn't live yet, say that first, with the one thing it's waiting on.
- Before handing over something new or substantially changed that people will see (page, screen, document, post), run the `second-look` skill. Skip it for small edits.
- Ask me only what you can't look up or safely decide: one batch, through the question tool, your recommendation first.
- Do independent thinking. Check what bots, reviewers and other agents claim before acting on it.
- If something is still weak or you couldn't check it, say so in one line at the end.
- In my own repos (`timblazing/*`), merge your own PR yourself once its checks pass on the latest commit and nothing is unresolved, then confirm it deployed. Don't ask me first. Leave it for me, and say why, when it changes a database schema or migration, touches sign-in or auth, or deletes data; when the repo has no checks; when it's labelled `no-automerge` or I said "full stop". Unattended runs (GitHub Actions, nightly) leave merging to the project's auto-merge setting.
- A project's own rules on testing, deploying or merging win over these.

## Local machine
- Never start Docker, Colima, Podman, OrbStack, Lima, or any other local VM or container runtime on this Mac.
- Stop any dev server or background process you started once the user is done with it.
- Run every iOS build on the Mac (`xcodebuild`, Theos `make`, or a script that calls them) through `~/.local/bin/mac-throttle <command>`. It caps the build at half the cores and lets only one run at a time; a second one waits, so don't kill it or work around it.

## iOS Simulator / Android Emulator
- Never boot, open, or install to a simulator or emulator without approval in the current conversation (`device_open`, `xcrun simctl boot`, `npx expo run:ios|android`, simulator `xcodebuild`).
- Without approval, verify with typecheck, lint, and tests, and note what still needs checking on a device.

## Browser
- Prefer `agent-browser` (headless by default): `ui-check` for screenshots, `ui-qa` for functional testing and flows.
- Never use computer-use, Claude in Chrome, Playwright, or Chrome DevTools MCP for web pages, even when a skill says to. Performance audits use `agent-browser vitals` and `agent-browser trace`.

## Frontend & design
- Before any UI, front-end or visual design work, load the `design-workflow` skill, and follow the project's `DESIGN.md` when it has one.
- Design systems and page designs live on Doop canvases. UI references come from Screenrove (`tools.screenrove.*`) and Doop `tools.doop.search_inspiration`, never Mobbin.

## External services & homelab
- Confirm before any write to an external service (sending, posting, deleting, inviting, DNS, or Tailscale changes).
- Homelab docs, runbooks, and Tailscale policy live in `timblazing/homelab` (`~/DEV/github/homelab`).
- Use the `cf` CLI for Cloudflare unless the project has a Wrangler config, and the `tailscale` skill for tailnet admin instead of sending the user to consoles.
- Executor (`https://executor.blasingame.dev`, tailnet only) is the MCP gateway for external apps, including Doop, Screenrove and ui-skills: reach them as `tools.doop.*`, `tools.screenrove.*` and `tools["ui-skills"].*` through Executor's `call` (an array runs in parallel) or `execute` (for chained calls). Use `search`/`describe` only for a path you don't know.

## Responses
- Lead with the answer or result in the first sentence. No preamble, no closing recap.
- Default to a few sentences of plain prose. Use headers, bullets or tables only when the content truly needs them.
- Stay non-technical unless I ask: skip file paths, line links, code details and how you found things.
- Give a recommendation, not a survey of options. One short reason per point.
- Go into full detail only when I ask for it.
