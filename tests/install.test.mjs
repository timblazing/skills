import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const source = dirname(dirname(fileURLToPath(import.meta.url)));

// A throwaway copy of the repo (installer, config, two skills) and a fake HOME.
function fixture() {
  const root = mkdtempSync(join(tmpdir(), "install-test-"));
  const repo = join(root, "repo");
  const home = join(root, "home");
  mkdirSync(home);
  cpSync(join(source, "install.sh"), join(repo, "install.sh"));
  cpSync(join(source, "config"), join(repo, "config"), { recursive: true });
  for (const name of ["alpha", "beta"]) addSkill(repo, name);
  const run = () => execFileSync("bash", [join(repo, "install.sh")], {
    env: { PATH: process.env.PATH, HOME: home, XDG_CONFIG_HOME: join(home, ".config"), CI: "1" },
    encoding: "utf8",
  });
  return { root, repo, home, run };
}

function addSkill(repo, name) {
  mkdirSync(join(repo, "skills", "group", name), { recursive: true });
  writeFileSync(join(repo, "skills", "group", name, "SKILL.md"), `---\nname: ${name}\n---\n`);
}

const isLink = (p) => { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } };

test("links skills and global AGENTS.md for Antigravity", (t) => {
  const { root, repo, home, run } = fixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  run();

  for (const name of ["alpha", "beta"]) {
    const link = join(home, ".gemini/config/skills", name);
    assert.equal(readlinkSync(link), `../../../.agents/skills/${name}`);
    assert.equal(realpathSync(join(link, "SKILL.md")), realpathSync(join(repo, "skills/group", name, "SKILL.md")));
  }
  const rules = join(home, ".gemini/AGENTS.md");
  assert.equal(readlinkSync(rules), "../.agents/AGENTS.md");
  assert.equal(readFileSync(rules, "utf8"), readFileSync(join(repo, "config/AGENTS.md"), "utf8"));
});

test("re-running is idempotent, backs up user files and prunes removed or skipped skills", (t) => {
  const { root, repo, home, run } = fixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));

  // A user's own file sitting where the rules link goes is backed up, not lost.
  mkdirSync(join(home, ".gemini/config"), { recursive: true });
  writeFileSync(join(home, ".gemini/AGENTS.md"), "my rules\n");
  // An older installer link at ~/.gemini/config/AGENTS.md is pruned.
  symlinkSync("../../.agents/AGENTS.md", join(home, ".gemini/config/AGENTS.md"));
  run();
  const backups = readdirSync(join(home, ".agents/backups"));
  assert.equal(backups.length, 1);
  assert.equal(readFileSync(join(home, ".agents/backups", backups[0], "config/AGENTS.md"), "utf8"), "my rules\n");
  assert.ok(isLink(join(home, ".gemini/AGENTS.md")));
  assert.ok(!isLink(join(home, ".gemini/config/AGENTS.md")) && !existsSync(join(home, ".gemini/config/AGENTS.md")));

  // A user-owned ~/.gemini/config/AGENTS.md is left alone.
  writeFileSync(join(home, ".gemini/config/AGENTS.md"), "local override\n");
  assert.doesNotMatch(run(), /linked|moved|pruned|unlinked/);
  assert.equal(readFileSync(join(home, ".gemini/config/AGENTS.md"), "utf8"), "local override\n");

  rmSync(join(repo, "skills/group/beta"), { recursive: true });
  mkdirSync(join(home, ".config/agent-skills"), { recursive: true });
  writeFileSync(join(home, ".config/agent-skills/skip"), "alpha\n");
  run();
  for (const dir of [".gemini/config/skills", ".claude/skills", ".agents/skills"]) {
    assert.ok(!isLink(join(home, dir, "alpha")), `${dir}/alpha skipped`);
    assert.ok(!existsSync(join(home, dir, "beta")) && !isLink(join(home, dir, "beta")), `${dir}/beta pruned`);
  }
});
