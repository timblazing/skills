---
name: design-workflow
description: Clay's frontend design workflow and the entry point for every UI task. Use it first whenever work touches what an interface looks like or how it feels, in any project or stack, whether a new product, landing page, design system, page, screen, component, restyle, polish pass or "this looks off". It decides whether to create a design system (inspiration, extract-taste, a Doop canvas, iterate, lock into DESIGN.md) or build with the project's existing one, and which design skill to load next.
---

# Design workflow

Design the system first, then the pages. A project gets one design system, iterated on a Doop
canvas until Clay likes it, then locked into the repo. Every page after that is built from it.
Fixing one page at a time without a system is the habit this replaces.

## 0. Find the project's system

Look, in this order: `DESIGN.md` at the repo root (or the app's root in a monorepo); a design line in
the project's `AGENTS.md` or `CLAUDE.md` naming a Doop canvas; a `taste/` folder.

- **A system exists:** mode B.
- **No system, and the work starts a product, a site or a new look:** mode A. It takes several
  rounds with Clay.
- **No system, and the work is a small change** to an existing UI: mode C.

Before any other step, say the mode and what decided it in one line, such as "Mode B: `DESIGN.md`
and the Doop canvas in `AGENTS.md`". Every mode, every time: it shows Clay the workflow ran.

## Mode A: create the system

Doop is the canvas (not Paper, not Figma). Doop, Screenrove and ui-skills are reached through Executor
(`call`/`execute` with `tools.doop.*`, `tools.screenrove.*`, `tools["ui-skills"].*`). Before the first
Doop call, read its guide: `tools.doop.get_guide({ topic: "doop-instructions" })`, and follow it
throughout. Executor doesn't surface Doop's HUMAN FEEDBACK blocks on its own: check
`tools.doop.get_comments` before each round. To see a screenshot, follow Executor's `code-mode` skill.

1. **Inspiration.** Use what Clay gives (URLs, images, apps). If nothing yet, offer 3 to 6
   candidates and let Clay pick:
   - real product screens, flows and a product's measured design guide: Screenrove
     (`tools.screenrove.search_screens`, `get_design`, `pick_reference` when Clay is present);
   - landing and marketing pages: `tools.doop.search_inspiration`;
   - a moodboard leaping across fields from one reference: `find-references`.

   Not Mobbin. One source per candidate system; never blend several into one.
2. **Extract.** Run `extract-taste` on each chosen source: measured values in
   `taste/<slug>/`. Several candidates can run in parallel threads.
3. **System v1 in Doop.** One canvas per candidate, named `<project> · <source> system`:
   - the canvas's `:root` values become tokens (`create_tokens`), named by role
     (`--color-ground`, `--color-ink`, `--font-sans`, `--radius-control`…), not `--taste-*`;
   - the Feels, Rules, Swaps and Avoid lines become a style guide named `system`
     (`set_guidelines`);
   - the element pieces become components (`create_components`, primitives first);
   - one `Design system` frame shows palette, type scale and components together, composed from
     the tokens and components;
   - `save_decision`: which source and why.

   Clay picks one candidate. Leave the others in place as an archive.
4. **Landing v1.** On the chosen canvas, frame `Landing v1`, built only from the tokens,
   components and style guide plus a plain description of the product. Add no style adjectives:
   the system carries the look. A v1 close to the source is expected; iteration makes it Clay's.
5. **Iterate.** Clay comments on the canvas or in chat. Each round:
   - read open comments (`get_comments`) and any HUMAN FEEDBACK;
   - make a new frame `Landing v2` (then v3…) next to the last one; never overwrite, so the
     progression stays visible. Asked for alternatives ("hero with the product on the right"),
     put each in its own frame side by side;
   - fold every accepted change back into the system: tokens (`set_tokens`), the `system` style
     guide, components (`update_component`), and a `save_decision` with Clay's words and the
     reason. "No pill above heroes" is a system rule, not a page edit;
   - reply to and resolve the comments handled.

   Repeat until Clay says the system is done. Build no other pages before then. Mobile and tablet
   versions of the landing page are frames on the same canvas.
6. **Lock into the repo.**
   - Export tokens (`get_tokens`, `tailwind` for Tailwind v4, otherwise `css`) into the project's
     global stylesheet.
   - Port the components the code needs into the project's component layer.
   - Run `create-design-md` (repository mode) for `DESIGN.md`.
   - Add to the project's `AGENTS.md` (create it if missing; `CLAUDE.md` imports it):
     `UI work follows DESIGN.md. Design system canvas: <Doop canvas URL>. Measured source: taste/<slug>.`
   - If Clay wants the system reusable for other projects, `publish_library` it in Doop.
7. **Build the remaining pages** in mode B.

## Mode B: build with the system

**Before writing code**, read the system. Skip none of these, even for a one-line change:

1. `DESIGN.md` and the tokens in code.
2. When a Doop canvas is linked: its `system` style guide (`get_guidelines`), its components, and
   the frames on its screens page (`get_canvas`), noting any frame that shows a page you will change.
3. When only a `taste/` canvas exists: extract-taste's "Building with a taste".

**While building:**

- Use tokens only. A value the system lacks (a new colour, size or radius) is added to the system
  (tokens in code, `DESIGN.md`, Doop `create_tokens`), and the reply says so. No one-off hexes.
- A taste change Clay asks for in code ("rounder corners", "less grey") is a system change: update
  the token and `DESIGN.md`, and the canvas when linked, not one component.
- A page type with no precedent in the system (first pricing page, first dashboard): design it as
  a frame on the canvas, get Clay's OK, then code it. Smaller additions go straight to code.

**After the code change**, before reporting done:

1. Check the result: `ui-check` screenshots at desktop and phone widths (and dark mode if the
   system has it); `ui-qa` for flows and forms. Put the screenshot next to the approved mockup or
   frame and fix every difference.
2. New page, new screen or a substantial redesign: run `second-look` on the screenshots. Skip it for
   smaller changes.
3. Bring the canvas in step with the live pages. Every frame that shows a changed page gets the
   same change: renamed titles, removed or added sections, new copy (`edit_frame_html` for small
   edits, `update_frame` to rename). Then `get_frame_screenshot` it.
4. Update `DESIGN.md` when the change touched a rule it states.
5. Say in the reply what changed in the canvas and `DESIGN.md`, or that neither needed a change.

## Mode C: small change without a system

Match what is already there; don't invent a direction. Load the one narrow skill the change needs
(table below). If the UI has no coherent system at all, offer mode A in one line and carry on.
`design-taste-frontend` runs here only when Clay wants a page now without a system first.

## Which skill for what

| Need | Use |
| --- | --- |
| Inspiration | `tools.screenrove.*` (screens, flows, design guides), `tools.doop.search_inspiration` (marketing pages), `find-references` (moodboard) |
| Capture a look from a site, image or app | `extract-taste` |
| Design system canvas, iteration, comments, versions | `tools.doop.*` via Executor |
| Write the system into the repo | `create-design-md` |
| A page with no system, quickly | `design-taste-frontend` |
| Fresh-eyes check of a finished page or screen, "make it better" | `second-look` |
| Review a whole screen or flow | `better-interface` |
| Ready-made React pieces on coss ui, in a project that uses it | `devl`, where installed; the project's system still sets the look |
| One domain: layout, typography, colour, surfaces, motion, copy, accessibility | `better-layout`, `better-typography`, `better-colors`, `better-ui`, `better-motion`, `better-writing`, `better-accessibility` |
| Review a diff or PR for interface problems | `interface-review` (Clay invokes it) |
| Review animations | `review-animations` (Clay invokes it) |
| Content jumping as it loads | `fix-layout-shift` |
| Choosing a library (components, charts, toasts…) | `pick-ui-library` (Clay invokes it) |
| React or Next.js performance | `vercel-react-best-practices` |
| A project already on `@ui-sdk` | `ui-sdk` |
| Screenshots / clicking through flows | `ui-check` / `ui-qa` |
| Nothing installed fits | UI Skills MCP: `list_skills`, then `get_skill`. Use it for this task, don't install it, and tell Clay if it is worth adding to the skills repo. |

Load one skill, two for two clear angles; never more than three at once. `better-interface` is the exception: it
loads its own set.

## Always

- **Say less in UI copy.** After drafting a screen's copy, count its words, then cut until every
  line changes what the user does next: one sentence under a heading at most; each fact once;
  trust the UI to explain itself; rare paths and fine print behind a disclosure or link; keep the
  content, cut the explanation around it. Report before → after word counts when changing
  existing copy.
- **Never ship the source.** Its name, words, logos, photos and illustrations stay out of the
  product; only its measured values and rules carry over.
- **Look before reporting.** Doop frames: `get_frame_screenshot` after each significant edit. Code:
  `ui-check`.
