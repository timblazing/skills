# skills

Personal collection of reusable agent skills, minimal global rules, and shared Claude Code permissions, synced across machines via `./install.sh`.

## Setup

```bash
./install.sh
```

What `install.sh` does:
- Symlinks every skill in `skills/` into `~/.agents/skills`, `~/.claude/skills`, and `~/.gemini/config/skills`, and prunes removed skills. Skills the Cloudflare plugin already gives Claude Code are left out of `~/.claude/skills`, so Claude doesn't load them twice; Gemini and Codex still get them.
- Symlinks `config/AGENTS.md` to `~/.agents/AGENTS.md`, `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, and `~/.gemini/AGENTS.md`.
- Symlinks the helpers in `bin/` into `~/.local/bin`. `mac-throttle <command>` runs a heavy command on at most 70% of the cores, one at a time across the Mac.
- Merges `config/claude/settings.json` into `~/.claude/settings.json` while keeping machine-local keys (`model`, `effortLevel`, `theme`, `outputStyle`).

To opt out of specific skills on a machine, list their names (one per line) in `~/.config/agent-skills/skip`.

## Included skills

- **Design** (`skills/design`): `design-workflow` is the entry point for all UI work and picks the rest. `extract-taste`, `create-design-md`, `find-references` ([ibelick/skills](https://github.com/ibelick/skills)); `design-taste-frontend` ([tasteskill](https://github.com/leonxlnx/taste-skill)); `interface-review`, `better-interface` and its `better-*` domain skills ([jakubkrehel/skills](https://github.com/jakubkrehel/skills)); `pick-ui-library`, `fix-layout-shift`, `review-animations` ([emilkowalski/skills](https://github.com/emilkowalski/skills))
- **Frontend** (`skills/frontend`): `agent-browser`, `ui-check` (screenshots), `ui-qa` (flows), `ui-sdk`, `vercel-react-best-practices`
- **Cloudflare:** `skills/cloudflare/*`
- **Homelab:** `arcane`, `beszel`, `tailscale`
- **Workflow** (from [tstack](https://github.com/t3dotgg/tstack), adapted for Claude + Gemini): `full-send`, `full-stop`, `file-pr`, `babysit-pr`, `leaving-pr-comments`, `catch-up`, `cross-review`; plus `next-up` (what to work on next, getting issues agent-ready)
- **Quality:** `second-look` (fresh-eyes critique of anything people will see), `deslop`, `thermo-nuclear-code-quality-review`, `create-verification-skill`, `maintain-verification-skill` ([cursor/plugins](https://github.com/cursor/plugins)); `grill-me`, `grilling`, `improve-codebase-architecture`, `codebase-design`, `domain-modeling` ([mattpocock/skills](https://github.com/mattpocock/skills))

Vendored skills keep their upstream text; local changes sit in a "Clay's setup" section at the end, or are noted in the commit. Upstream licenses are in each group folder.

## Design workflow

New product: inspiration (Screenrove MCP, Doop `search_inspiration`, `find-references`) → `extract-taste` → design system v1 on a Doop canvas → landing page → iterate on the canvas, folding every accepted change back into the system → lock into the repo (`DESIGN.md`, tokens) → remaining pages. Details in `skills/design/design-workflow/SKILL.md`.

MCP servers the workflow uses (configured in T3 Code, the only client in use):
- Doop: `https://doop.design/mcp`
- Screenrove: `https://screenrove.com/mcp?tools=screens` with header `X-Screenrove-Sign-In: 1` (free; sign in once for `get_design`)
- UI Skills: `https://www.ui-skills.com/mcp`, a fallback for a need no installed skill covers
