# skills

Personal collection of reusable agent skills, minimal global rules, and shared Claude Code permissions, synced across machines via `./install.sh`.

## Setup

```bash
./install.sh
```

What `install.sh` does:
- Symlinks every skill in `skills/` into `~/.agents/skills`, `~/.claude/skills`, and `~/.gemini/config/skills`, and prunes removed skills.
- Symlinks `config/AGENTS.md` to `~/.agents/AGENTS.md`, `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, and `~/.gemini/AGENTS.md`.
- Merges `config/claude/settings.json` into `~/.claude/settings.json` while keeping machine-local keys (`model`, `effortLevel`, `theme`, `outputStyle`).

To opt out of specific skills on a machine, list their names (one per line) in `~/.config/agent-skills/skip`.

## Included skills

- **Browser & UI:** `agent-browser`, `ui-check`, `ui-qa`, `frontend-design`, `design-taste-frontend`, `vercel-react-best-practices`, `ui-sdk`
- **Cloudflare:** `skills/cloudflare/*`
- **Homelab:** `arcane`, `beszel`, `tailscale`
- **Workflow** (from [tstack](https://github.com/t3dotgg/tstack), adapted for Claude + Gemini): `full-send`, `full-stop`, `file-pr`, `babysit-pr`, `leaving-pr-comments`, `catch-up`, `cross-review`
- **Quality:** `deslop`, `thermo-nuclear-code-quality-review`, `create-verification-skill`, `maintain-verification-skill` ([cursor/plugins](https://github.com/cursor/plugins)); `grill-me`, `grilling`, `improve-codebase-architecture`, `codebase-design`, `domain-modeling` ([mattpocock/skills](https://github.com/mattpocock/skills))
- **Design review:** `interface-review`, `better-interface` and its `better-*` domain skills ([jakubkrehel/skills](https://github.com/jakubkrehel/skills)); `pick-ui-library`, `fix-layout-shift`, `review-animations` ([emilkowalski/skills](https://github.com/emilkowalski/skills))

Vendored skills keep their upstream text; local changes sit in a "Clay's setup" section at the end, or are noted in the commit. Upstream licenses are in each group folder.
