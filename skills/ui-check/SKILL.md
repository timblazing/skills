---
name: ui-check
description: Visually check frontend work by taking headless screenshots of pages or elements (local dev server, preview, or prod) and looking at the images. Use after UI changes, or when asked to "check the design", "look at the page", "screenshot this", "how does it look on mobile/phone", "check dark mode", or verify layout/styling. Screenshots only — for clicking through flows, forms, or bug hunts use ui-qa; for PR before/after images use ui-evidence.
---

# UI check (screenshots, not browsing)

Goal: see the UI with as few browser steps as possible. Capture images, read them, fix, re-capture. Don't explore the app.

Everything runs headless through `agent-browser` — no window opens, nothing steals focus. Never use computer-use, Claude in Chrome, Chrome DevTools MCP, Playwright, or an in-app browser for this.

Before capture, apply the [frontend proof and authorization guidance](../workflow/build/references/frontend.md#proof).

## Standards

| Check | Size | Command flag |
|---|---|---|
| Desktop | 1440×900 @1x | `--desktop` (default) |
| Phone | iPhone 16, 393×852 @1x, mobile UA | `--phone` |
| Both | — | `--both` |
| Dark mode | `prefers-color-scheme: dark` | `--dark` |

Use 1x for checks (small images, fast to read). `--hidpi` (2x desktop / 3x phone) is only for images humans will see — see ui-evidence.

**Render where the owner looks.** Off macOS (anton, cloud boxes), `shot.sh` runs on the owner's Mac over SSH (`UI_SHOT_MAC`, default `clayblasingame@mac` on the tailnet) and copies the PNGs back, so pages render in Apple's system font (SF Pro) like the owner's Mac and iPhone. On Linux, `-apple-system` falls back to another font and text wraps differently. `--local` forces this machine. If the Mac doesn't answer, the script shoots locally and prints a note; say in your report that fonts may differ. `--keep-open` (multi-step states below) always runs locally. It's still Chrome, not Safari: safe-area insets and Safari-only quirks need the owner's phone.

## Capture

```bash
SHOT=~/.agents/skills/ui-check/scripts/shot.sh
$SHOT http://localhost:3000/pricing --both            # desktop + phone
$SHOT http://localhost:3000/pricing --phone --dark
$SHOT http://localhost:3000 --el ".hero"               # one element (CSS selector)
$SHOT http://localhost:3000 --full                     # full scroll height (only when needed)
```

The script prints saved paths (default `<repo>/.ui-shots/`, git-excluded automatically). Then **Read each PNG** and judge it against the intent of the change: spacing, alignment, overflow/clipping, wrapping, contrast, broken images, phone layout.

Prefer `--el` close-ups when checking a specific component — far cheaper than full pages. Use `--full` only when the issue is below the fold.

## When the state needs navigation (modal open, tab selected, logged in)

Drive the minimum steps in the same session, then screenshot:

```bash
export AGENT_BROWSER_SESSION="$(agent-browser session id --scope worktree --prefix ui)"
$SHOT http://localhost:3000/settings --phone --keep-open   # sets viewport + loads page, leaves it open
agent-browser snapshot -i                                  # interactive refs only
agent-browser click @e7                                    # e.g. open the dialog
agent-browser screenshot '[role=dialog]' "$PWD/.ui-shots/settings-dialog-phone.png"
agent-browser close
```

If a later step needs real logins or extensions, switch to ui-qa's Helium mode.

## Rules

- Give `agent-browser screenshot` an absolute path. It resolves relative paths from its daemon's working directory, not your shell's, and saves nowhere you'll find it without an error.
- Other widths (a breakpoint between phone and desktop): `--size 1120x800`.
- A site that 403s headless Chrome (ESPN does, for images and APIs): export `AGENT_BROWSER_USER_AGENT` set to a normal desktop Chrome UA before shooting.

- Find the dev server URL from the project (`package.json` scripts, terminal output, `.env`), and only start a server if none is running — leave servers you didn't start alone.
- Parallel agents run dev servers too, so a 200 from a port proves nothing. When you start one, pin the port (Vite `--strictPort`), then check your server's PID owns it (`lsof -nP -iTCP:<port> -sTCP:LISTEN`) before shooting. `next start` shows up as `next-server`, so find a stale one by its port, not by `pkill -f "next start"`.
- Next 16 `next dev`: open `http://localhost:<port>`, since a page opened at `127.0.0.1` never hydrates (dev resources are blocked cross-origin). If it hits EMFILE watcher errors or hangs on first compile, restart it with `WATCHPACK_POLLING=true`.
- `--full` captures only the first viewport when the page scrolls inside a container (app shells with a sidebar inset). Content that animates in on intersection (charts) or a WebGL canvas below the fold shoots blank. For both, scroll the element into view with `agent-browser scrollintoview <selector>` and take a viewport or `--el` shot.
- Wait for real content: if a shot shows a spinner/skeleton, re-run with `--wait 2000`.
- WebGPU/three.js canvas renders black → re-run in a session opened with `--webgpu` (see `agent-browser skills get core`).
- Touch media queries (`pointer: coarse`, `hover: none`) are not emulated; mention it if a design depends on them.
- Report what you saw with the image paths. Don't paste base64 or describe pixels you didn't look at.
- Unknown command or launch failure → `agent-browser doctor`.
