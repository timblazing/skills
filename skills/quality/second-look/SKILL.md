---
name: second-look
description: Fresh-eyes critique of something people will see (page, app screen, document, README, post, email, slides, chart), followed by specific fixes. Use when Clay says "second look", "fresh eyes", "polish this" or gives a vague follow-up like "make it better", and before handing over a new or substantially changed visible result.
---

# Second look

Whoever made something stops seeing its faults. One critic that didn't make it looks at the finished
result, then you fix what it found. This skill is Clay's standing request for that one subagent.

## When to skip

Skip it, without mentioning it, for a small edit to something already approved (a label, a colour, a
spacing value, a bug fix that doesn't change the look), for code nobody sees (use `cross-review`),
and when Clay asked for something quick or rough. When Clay asks for it by name, always run it.

## 1. Gather what the critic needs

- **The result itself:** screenshots from `ui-check` at the sizes people use, or the full text.
  Never your description of it.
- **What it is judged on:** Clay's request in their own words, the approved mockup or reference
  image, and `DESIGN.md` when there is one.

Leave out how it was made, what was hard and what you think of it.

## 2. Ask one fresh critic

One subagent with no history (Claude: the `Agent` tool in the foreground, not a fork; Gemini: its
own subagent tool). If there is none, open the result again yourself, go through the brief below
point by point, and say in the reply that it was a self-check. Brief:

```
You did not make this and have not seen it before. Do not edit anything or start subagents.
Look at: <screenshot paths, file, or the full text>
It was asked for as: "<Clay's words>"
Compare with: <mockup, reference, DESIGN.md, or none>
Audience and moment: <who sees it, on what, trying to do what>
1. In one sentence, what does this say or do at first glance?
2. What doesn't match the request or the reference? Name each difference.
3. What would you cut? Look for extra explanation, repeated facts and labels nobody needs.
4. What is weakest: order, size, spacing, wording, or something missing?
At most 6 findings, worst first. Each one: where, what is wrong, the exact change.
Say "ready" if nothing matters enough to change.
```

## 3. Fix, then look once more

Check each finding yourself. Fix the ones that hold up and drop those that go against Clay's words,
the mockup or `DESIGN.md`. Then look at the result again. Run a second critic only if the first
round changed the layout or structure. **Two rounds at most.**

## Turning a vague follow-up into a specific one

For "make it better", "it's off" or "polish it", pick the line that fits what the critic found, say
which one you picked, and do that:

| It feels | Do this |
| --- | --- |
| Too busy or wordy | Cut a third of the words and any element that doesn't change what someone does next. Keep the layout. |
| Flat, nothing stands out | Pick the one thing to notice first. Make it clearly dominant and quiet everything else. |
| Headings too loud | Take headings down a step and carry the structure with spacing. |
| Generic | Replace each default choice (font, card grid, icon row, stock phrase) with one from the design system or the subject itself. |
| Not like the mockup | List every difference from the mockup, then fix them all in one pass. |
| Cramped on a phone | Rework the phone layout by itself. Leave desktop as it is. |
| Unconvincing (writing) | Lead with the point, swap each claim for a fact or example, delete the closing summary. |

## Report

One or two sentences: what changed because of the second look, and what is still weak or couldn't
be checked. Don't list findings you dropped unless Clay has to decide.
