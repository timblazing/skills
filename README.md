# skills

Personal collection of reusable agent skills, minimal global rules, and shared Claude Code permissions, synced across machines via `./install.sh`.

## Setup

```bash
./install.sh
```

What `install.sh` does:
- Symlinks every skill in `skills/` into `~/.agents/skills`, `~/.claude/skills`, and `~/.gemini/config/skills`, and prunes removed skills. Skills the Cloudflare plugin already gives Claude Code are left out of `~/.claude/skills`, so Claude doesn't load them twice; Gemini and Codex still get them.
- Symlinks `config/AGENTS.md` to `~/.agents/AGENTS.md`, `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, and `~/.gemini/AGENTS.md`.
- Symlinks the helpers in `bin/` into `~/.local/bin`. `mac-throttle <command>` runs a heavy command on at most half the cores, one at a time across the Mac.
- Merges `config/claude/settings.json` into `~/.claude/settings.json` while keeping machine-local keys (`model`, `effortLevel`, `theme`, `outputStyle`).

To opt out of specific skills on a machine, list their names (one per line) in `~/.config/agent-skills/skip`.

## Included skills

- **Workflow:** `pr` (branch to live: PR, risk, Greptile review, merge, deploy; also "full send" and "full stop"), `next-up` (what to work on next, getting issues agent-ready)
- **Design:** `design-workflow` is the entry point for all UI work; it uses `extract-taste`, `create-design-md`, `find-references` ([ibelick/skills](https://github.com/ibelick/skills)) and `dithercn` ([dithercn.dev](https://dithercn.dev))
- **Checking:** `ui-check` (screenshots), `ui-qa` (flows), `agent-browser`, `second-look` (fresh-eyes critique, on request), `deslop` ([cursor/plugins](https://github.com/cursor/plugins))
- **Homelab:** `arcane`, `beszel`, `tailscale`
- **Cloudflare:** `skills/cloudflare/*` (Claude Code gets these from the Cloudflare plugin instead)

`pr` started from [tstack](https://github.com/t3dotgg/tstack). Vendored skills keep their upstream text; local changes are noted in the commit. Upstream licenses are in each group folder.

## Archive

`archive/` holds skills that aren't installed. To bring one back, `git mv` it to the same place under `skills/`, push and run `./install.sh`. The design skills there lean on each other (`better-interface` needs the other `better-*` skills), so bring those back together.

## Design workflow

New product: inspiration (Screenrove MCP, Doop `search_inspiration`, `find-references`) → `extract-taste` → design system v1 on a Doop canvas → landing page → iterate on the canvas, folding every accepted change back into the system → lock into the repo (`DESIGN.md`, tokens) → remaining pages. Details in `skills/design/design-workflow/SKILL.md`.

MCP servers the workflow uses (configured in T3 Code, the only client in use):
- Doop: `https://doop.design/mcp`
- Screenrove: `https://screenrove.com/mcp?tools=screens` with header `Authorization: Bearer <API key>`, made on screenrove.com (T3 Code can't use its OAuth sign-in)
- Shoogle: shadcn registry search for finding ready-made components and blocks to restyle with the project's system
- UI Skills: `https://www.ui-skills.com/mcp`, a fallback for a need no installed skill covers
