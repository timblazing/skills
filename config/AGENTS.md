# Global agent instructions

## Local machine
- Never start Docker, Colima, Podman, OrbStack, Lima, or any other local VM or container runtime on this Mac.
- Stop any dev server or background process you started once the user is done with it.

## iOS Simulator / Android Emulator
- Never boot, open, or install to a simulator or emulator without approval in the current conversation (`device_open`, `xcrun simctl boot`, `npx expo run:ios|android`, simulator `xcodebuild`).
- Without approval, verify with typecheck, lint, and tests, and note what still needs checking on a device.

## Browser
- Prefer `agent-browser` (headless by default): `ui-check` for screenshots, `ui-qa` for functional testing and flows.
- Never use computer-use, Claude in Chrome, Playwright, or Chrome DevTools MCP for web pages.

## Frontend & design
- Before any UI, front-end or visual design work, load the `design-workflow` skill, and follow the project's `DESIGN.md` when it has one.
- Design systems and page designs live on Doop canvases. UI references come from the Screenrove MCP and Doop `search_inspiration`, never Mobbin.

## External services & homelab
- Confirm before any write to an external service (sending, posting, deleting, inviting, DNS, or Tailscale changes).
- Homelab docs, runbooks, and Tailscale policy live in `timblazing/homelab` (`~/DEV/github/homelab`).
- Use the `cf` CLI for Cloudflare unless the project has a Wrangler config, and the `tailscale` skill for tailnet admin instead of sending the user to consoles.
- Executor (`https://executor.blasingame.dev`, tailnet only) is the MCP gateway for external apps when connected.
