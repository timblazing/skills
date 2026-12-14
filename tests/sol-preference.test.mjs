import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const source = dirname(dirname(fileURLToPath(import.meta.url)));
const agents = ["sol_engineer", "sol_researcher", "sol_reviewer"];

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "sol-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const repo = join(root, "repo");
  const home = join(root, "home");
  mkdirSync(home);
  cpSync(join(source, "install.sh"), join(repo, "install.sh"));
  cpSync(join(source, "config"), join(repo, "config"), { recursive: true });
  mkdirSync(join(repo, "skills/g/alpha"), { recursive: true });
  writeFileSync(join(repo, "skills/g/alpha/SKILL.md"), "---\nname: alpha\n---\n");
  const run = () => spawnSync("bash", [join(repo, "install.sh")], {
    env: { PATH: process.env.PATH, HOME: home, XDG_CONFIG_HOME: join(home, ".config"), CI: "1" }, encoding: "utf8",
  });
  const setSol = (sol) => writeFileSync(join(repo, "config/sol.json"), JSON.stringify(sol));
  return { repo, home, run, setSol };
}

test("changing config/sol.json once updates the Codex specialists, AGENTS.md and the linked preference", (t) => {
  const { repo, home, run, setSol } = fixture(t);
  const first = run();
  assert.equal(first.status, 0, first.stderr);
  for (const name of agents) {
    const toml = readFileSync(join(home, ".codex/agents", `${name}.toml`), "utf8");
    assert.match(toml, /^model = "gpt-6\.2-sol"$/m);
    assert.match(toml, /^model_reasoning_effort = "medium"$/m);
    assert.match(toml, /GPT-6\.2 Sol specialist/);
    assert.ok(!lstatSync(join(home, ".codex/agents", `${name}.toml`)).isSymbolicLink());
  }
  assert.match(readFileSync(join(home, ".codex/AGENTS.md"), "utf8"), /Use GPT-6\.2 Sol Medium for serious engineering/);
  assert.ok(lstatSync(join(home, ".agents/sol.json")).isSymbolicLink());

  // Nothing changed: no agent is rewritten.
  const again = run();
  assert.doesNotMatch(again.stdout, /agents\/sol_|linked|moved/);

  setSol({ model: "gpt-7-sol", label: "GPT-7 Sol", effort: "high" });
  const changed = run();
  assert.equal(changed.status, 0, changed.stderr);
  for (const name of agents) {
    const toml = readFileSync(join(home, ".codex/agents", `${name}.toml`), "utf8");
    assert.match(toml, /^model = "gpt-7-sol"$/m);
    assert.match(toml, /^model_reasoning_effort = "high"$/m);
    assert.match(toml, /GPT-7 Sol specialist/);
  }
  assert.match(readFileSync(join(home, ".codex/AGENTS.md"), "utf8"), /Use GPT-7 Sol Medium/);
  assert.equal(JSON.parse(readFileSync(join(home, ".agents/sol.json"), "utf8")).model, "gpt-7-sol");
});

test("a role's hardcoded effort wins over the preference", (t) => {
  const { repo, home, run } = fixture(t);
  const path = join(repo, "config/codex/agents/sol_reviewer.toml");
  writeFileSync(path, readFileSync(path, "utf8").replace('"{{SOL_EFFORT}}"', '"high"'));
  assert.equal(run().status, 0);
  assert.match(readFileSync(join(home, ".codex/agents/sol_reviewer.toml"), "utf8"), /^model_reasoning_effort = "high"$/m);
  assert.match(readFileSync(join(home, ".codex/agents/sol_engineer.toml"), "utf8"), /^model_reasoning_effort = "medium"$/m);
});

test("a preference without a key fails the install loudly", (t) => {
  const { run, setSol } = fixture(t);
  setSol({ model: "gpt-6.2-sol", label: "GPT-6.2 Sol" });
  const result = run();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /"effort" must be a plain string/);
});

// bin/check-sol
const checkSol = join(source, "bin/check-sol");
const pref = { model: "gpt-6.2-sol", label: "GPT-6.2 Sol", effort: "medium" };
const efforts = ["low", "medium", "high"];
const model = (id, extra = {}) => ({ id, options: [{ id: "reasoningEffort", values: efforts }], ...extra });
const catalog = (codex) => ({ providers: [codex] });
const codexProvider = (models, constraints = []) => ({ providerInstanceId: "codex", displayName: "Codex", models, constraints });

function check(t, args, { input, config = pref } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "check-sol-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, "sol.json"), JSON.stringify(config));
  const result = spawnSync("python3", ["-I", checkSol, "--config", join(dir, "sol.json"), ...args], { input, encoding: "utf8" });
  return { status: result.status, out: result.stdout + result.stderr };
}
const t3 = (t, doc, extra = []) => check(t, ["--t3", "-", "--host", "anton", ...extra], { input: typeof doc === "string" ? doc : JSON.stringify(doc) });

test("check-sol --t3 passes when the provider lists the model and effort", (t) => {
  const r = t3(t, catalog(codexProvider([model("gpt-6.2-sol")])));
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /OK\s+\[anton\] t3: codex offers gpt-6\.2-sol at medium/);
});

test("check-sol --t3 reports a provider that lacks the model", (t) => {
  const r = t3(t, catalog(codexProvider([model("gpt-6.1-sol")])));
  assert.equal(r.status, 1);
  assert.match(r.out, /does not list gpt-6\.2-sol\. Wait for T3 to offer it/);
});

test("check-sol --t3 reports a disabled or missing provider", (t) => {
  const disabled = t3(t, catalog(codexProvider([model("gpt-6.2-sol")], ["Provider instance is disabled."])));
  assert.equal(disabled.status, 1);
  assert.match(disabled.out, /provider codex is unavailable \(Provider instance is disabled\)\. Enable it/);
  const missing = t3(t, catalog(codexProvider([model("gpt-6.2-sol")])), ["--provider", "codex2"]);
  assert.equal(missing.status, 1);
  assert.match(missing.out, /provider instance codex2 not found \(have: codex\)/);
});

test("check-sol --t3 reports an unsupported effort", (t) => {
  const high = check(t, ["--t3", "-"], { input: JSON.stringify(catalog(codexProvider([model("gpt-6.2-sol")]))), config: { ...pref, effort: "ultra" } });
  assert.equal(high.status, 1);
  assert.match(high.out, /does not support effort ultra \(offers: low, medium, high\)\. Change effort/);
});

test("check-sol --t3 reports unreachable or unreadable input", (t) => {
  for (const input of ["", "not json", JSON.stringify({ error: "host offline" })]) {
    const r = t3(t, input);
    assert.equal(r.status, 1, input);
    assert.match(r.out, /unreachable\/unreadable: /);
  }
  assert.match(t3(t, JSON.stringify({ error: "host offline" })).out, /host offline/);
});

test("check-sol --t3 lists a favorite Sol model as a candidate without failing", (t) => {
  const r = t3(t, catalog(codexProvider([model("gpt-6.2-sol"), model("gpt-6.3-sol", { favorite: true }), model("gpt-6-luna", { favorite: true })])));
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /candidate: gpt-6\.3-sol \(favorite\) — promote by editing config\/sol\.json/);
  assert.doesNotMatch(r.out, /luna/);
  const same = t3(t, catalog(codexProvider([model("gpt-6.2-sol", { favorite: true })])));
  assert.doesNotMatch(same.out, /candidate/);
});

test("check-sol --codex reads the Codex model cache", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "check-sol-cache-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cache = join(dir, "models_cache.json");
  writeFileSync(cache, JSON.stringify({ models: [{ slug: "gpt-6.2-sol", supported_reasoning_levels: [{ effort: "medium" }] }] }));
  assert.equal(check(t, ["--codex", cache]).status, 0);
  assert.match(check(t, ["--codex", cache], { config: { ...pref, effort: "max" } }).out, /does not support effort max/);
  assert.match(check(t, ["--codex", cache], { config: { ...pref, model: "gpt-9-sol" } }).out, /gpt-9-sol is not in/);
  const missing = check(t, ["--codex", join(dir, "nope.json")]);
  assert.equal(missing.status, 1);
  assert.match(missing.out, /unreachable\/unreadable/);
});
