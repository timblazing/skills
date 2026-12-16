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
