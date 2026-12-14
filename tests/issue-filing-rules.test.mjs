// Guards the issue-filing rules (#14): agents file `agent-ready` with an agent
// brief by default, and `triage` only with open questions.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const repo = dirname(dirname(fileURLToPath(import.meta.url)));
const brief = join(repo, "skills/workflow/triage/AGENT-BRIEF.md");

function markdown(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return markdown(path);
    return path.endsWith(".md") ? [path] : [];
  });
}

test("every skill that files issues links the one brief template", () => {
  for (const file of [
    "skills/proj/SKILL.md",
    "skills/workflow/plan/SKILL.md",
    "skills/workflow/triage/SKILL.md",
    "skills/workflow/github/references/issues.md",
  ]) {
    const text = readFileSync(join(repo, file), "utf8");
    const link = text.match(/\]\(([^)]*AGENT-BRIEF\.md)\)/);
    assert.ok(link, `${file} links AGENT-BRIEF.md`);
    assert.equal(resolve(dirname(join(repo, file)), link[1]), brief, `${file} link resolves`);
  }
  assert.ok(existsSync(brief));
  const template = readFileSync(brief, "utf8");
  for (const field of ["**Acceptance criteria:**", "**Agent decides:**", "## Open questions"]) {
    assert.ok(template.includes(field), `template has ${field}`);
  }
});

test("no skill files `--label triage` without the open-questions rule beside it", () => {
  const offenders = [];
  for (const file of markdown(join(repo, "skills"))) {
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((line, i) => {
      if (!/gh issue create[^\n]*--label triage/.test(line)) return;
      const nearby = lines.slice(Math.max(0, i - 10), i + 11).join("\n");
      if (!nearby.includes("Open questions")) offenders.push(`${file}:${i + 1}`);
    });
  }
  assert.deepEqual(offenders, []);
});

test("plan's approval gate no longer parks interactive plans in triage", () => {
  const plan = readFileSync(join(repo, "skills/workflow/plan/SKILL.md"), "utf8");
  assert.doesNotMatch(plan, /Needs approval: every ticket gets `triage`/);
  assert.match(plan, /Needs approval, interactive session:[\s\S]*file every ticket `agent-ready`/);
});
