import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const owner = "scout-fixture";
const repo = "workflow-test";
const issue = { url: `https://github.com/${owner}/${repo}/issues/10` };
const findings = {
  summary: "Fixture summary", findings: [], approach: "Fixture plan", files: [],
  size: "small", risk: "medium", openQuestions: [],
};
const assessment = { verdict: "agree", concerns: [], alternative: null };
const versions = new Map();
const operation = function* (kind, name, args, effect) {
  return yield { kind, name, args, effect };
};
const agent = (name, args) => operation("agent", name, args);
agent.try = agent;
const step = (name, _, effect) => operation("step", name, {}, effect);
step.try = (name, _, effect) => operation("step", name, {}, async () => {
  try { return { outcome: "done", value: await effect() }; } catch (error) { return { outcome: "failed", reason: error.message }; }
});
Object.assign(globalThis, {
  T3: {
    workflow: (name, config, body) => name === "issue-scout" && versions.set(config.version, body),
    daily: () => ({}),
    step,
    agent,
    ask: (name, args) => operation("ask", name, args),
    stop: (reason) => operation("stop", reason),
    title: function* () {}, subject: function* () {}, tags: function* () {},
    issues: { comment: (_, body) => () => body },
    pullRequests: {
      wait: (name, address, options) => operation("wait", name, { address, options }),
      read: () => () => currentStanding,
    },
  },
  Effect: {
    fn: (fn) => fn,
    sync: (fn) => fn,
    tryPromise: ({ try: execute }) => execute,
    map: (execute, fn) => async () => fn(await execute()),
  },
  Schema: new Proxy({}, { get: () => (...args) => args }),
  Option: { isNone: (option) => option === null },
});
await import("../workflows/issue-scout.ts");

let currentStanding;
async function run({ version = 3, payload = issue, answer = "Proceed", journal = new Map(), project = "/fixture", handle }) {
  const definition = versions.get(version);
  assert.ok(definition, `Workflow version ${version} must be registered`);
  const body = definition(payload, { id: "fixture-run" });
  const calls = [];
  let result = body.next();
  while (!result.done) {
    const call = result.value;
    calls.push(call);
    const { name, kind } = call;
    let value;
    if (journal.has(name)) value = journal.get(name);
    else {
      if (name === "resolve") value = { owner, repo, number: 10, project };
      else if (name === "investigate") value = { value: findings };
      else if (name === "assess") value = { outcome: "done", value: assessment };
      else if (kind === "ask") value = answer === null ? null : { value: { choice: answer } };
      else if (kind === "stop") return { result: { stopped: name }, calls };
      else value = await handle(call);
      journal.set(name, value);
    }
    result = body.next(value);
  }
  return { result: result.value, calls };
}

test("v2 remains read-only after Proceed", async () => {
  const { result } = await run({ version: 2, handle: assert.fail });
  assert.equal(result.decision, "Proceed");
});

test("Stop and expiry never reach implementation", async () => {
  assert.equal((await run({ answer: "Stop", handle: assert.fail })).result.decision, "Stop");
  assert.match((await run({ answer: null, handle: assert.fail })).result.stopped, /no decision/);
});

test("Proceed starts implementation on origin/main in a T3 worktree", async () => {
  const { result } = await run({ handle(call) {
    assert.equal(call.kind, "agent");
    assert.equal(call.name, "implement");
    assert.deepEqual(call.args.workspace, { type: "worktree", baseRef: "origin/main", startFromOrigin: true });
    return { outcome: "failed", reason: "fixture failure" };
  } });
  assert.deepEqual(result.implementation.unresolvedFindings, ["fixture failure"]);
});

const pullUrl = `https://github.com/${owner}/${repo}/pull/21`;
const realGit = execFileSync("which", ["git"], { encoding: "utf8" }).trim();
const git = (cwd, ...args) => execFileSync(realGit, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

function fakeGitHub() {
  const { readFileSync, writeFileSync } = require("node:fs");
  const { execFileSync } = require("node:child_process");
  const args = process.argv.slice(2);
  const statePath = process.env.SCOUT_TEST_STATE;
  const state = JSON.parse(readFileSync(statePath, "utf8"));
  const field = (key) => args.find((arg) => arg.startsWith(`${key}=`))?.slice(key.length + 1);
  const data = (value) => console.log(JSON.stringify(value));
  function write(value) {
    writeFileSync(statePath, JSON.stringify(state));
    if (state.dropResponse) {
      state.dropResponse = false;
      writeFileSync(statePath, JSON.stringify(state));
      console.error("fixture lost the response after GitHub accepted the request");
      process.exit(1);
    }
    data(value);
  }
  if (args.includes("POST") && args.some((arg) => arg.endsWith("/pulls"))) {
    const ref = field("head");
    const sha = execFileSync(process.env.SCOUT_TEST_GIT, ["rev-parse", `refs/heads/${ref}`], {
      cwd: process.env.SCOUT_TEST_REMOTE, encoding: "utf8",
    }).trim();
    const pr = { base: { ref: field("base") }, head: { ref, sha }, html_url: state.pullUrl, body: field("body"), state: "open" };
    state.pulls.push(pr);
    write(pr);
  } else if (args.some((arg) => arg.endsWith("/pulls"))) {
    data(state.pulls.filter((pr) => field("head").endsWith(`:${pr.head.ref}`)));
  } else if (args.includes("POST")) {
    const comment = { body: field("body") };
    state.comments.push(comment);
    write(comment);
  } else {
    data([state.comments]);
  }
}

function repository(t, dropResponse = false) {
  const dir = mkdtempSync(join(tmpdir(), "issue-scout-test-"));
  const project = join(dir, "repo");
  const remote = join(dir, "origin.git");
  const worktree = join(dir, "worktree");
  const state = join(dir, "github.json");
  const bin = join(dir, "bin");
  mkdirSync(bin);
  mkdirSync(project);
  git(dir, "init", "--bare", remote);
  git(project, "init", "-b", "main");
  git(project, "config", "user.name", "Scout Fixture");
  git(project, "config", "user.email", "scout@example.test");
  git(project, "config", "commit.gpgsign", "false");
  git(project, "remote", "add", "origin", remote);
  writeFileSync(join(project, "example.txt"), "base\n");
  git(project, "add", "example.txt");
  git(project, "commit", "-m", "base");
  git(project, "push", "-u", "origin", "main");
  git(project, "worktree", "add", "-b", "t3/fixture", worktree, "origin/main");
  writeFileSync(state, JSON.stringify({ comments: [], pulls: [], pullUrl, dropResponse }));
  writeFileSync(join(bin, "gh"), `#!${process.execPath}\n(${fakeGitHub.toString()})();\n`, { mode: 0o755 });
  const t3 = join(bin, "t3");
  writeFileSync(t3, `#!${process.execPath}
const [command, action, threadId] = process.argv.slice(2);
if (command !== "thread" || action !== "show" || threadId !== "fixture-author") process.exit(1);
console.log(JSON.stringify({thread: {threadId, worktreePath: ${JSON.stringify(worktree)}}}));
`, { mode: 0o755 });
  writeFileSync(join(bin, "git"), `#!/bin/sh
if [ "$1" = remote ] && [ "$2" = get-url ]; then
  printf '%s\\n' 'https://github.com/${owner}/${repo}.git'
else
  exec "$SCOUT_TEST_GIT" "$@"
fi\n`, { mode: 0o755 });
  for (const [key, value] of Object.entries({
    PATH: `${bin}:${process.env.PATH}`, SCOUT_TEST_STATE: state,
    SCOUT_TEST_GIT: realGit, SCOUT_TEST_REMOTE: remote, T3CODE_CLI_PATH: t3,
  })) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const published = () => JSON.parse(readFileSync(state, "utf8"));
  const build = (name) => {
    writeFileSync(join(worktree, "example.txt"), `${name}\n`);
    git(worktree, "add", "example.txt");
    git(worktree, "commit", "-m", name);
    return { worktree, title: "Fixture PR", summary: "Fixture scope", verification: ["node --test passed"], risk: "low" };
  };
  const standing = (status, state = "open", head = undefined) => {
    const [pr] = published().pulls;
    const remoteHead = git(remote, "rev-parse", `refs/heads/${pr.head.ref}`);
    const checks = Array.isArray(status) ? status : status ? [{ name: "fixture-check", status, url: null }] : [];
    currentStanding = { state, headSha: head ?? remoteHead, checks };
    return currentStanding;
  };
  return { project, remote, worktree, published, build, standing };
}

function proceed(fixture, { waits, confirms = waits, reviews = [], journal = new Map(), effects = [], version = 3, payload = issue }) {
  const thread = { threadId: "fixture-author" };
  return run({ version, payload, project: fixture.project, journal, handle(call) {
    const { name, kind, args } = call;
    effects.push(name);
    if (name === "implement" || name.startsWith("repair/")) {
      if (name !== "implement") assert.deepEqual(args.thread, thread);
      return { outcome: "done", thread, value: fixture.build(name) };
    }
    if (name.startsWith("review/")) {
      assert.equal(args.model.instanceId, "claudeAgent");
      assert.match(args.brief, /exact diff/);
      const verdict = reviews[Number(name.split("/")[1])] ?? "approve";
      return { outcome: "done", value: { verdict, findings: verdict === "approve" ? [] : ["Review finding"], risk: "medium" } };
    }
    if (kind === "wait") {
      assert.equal(args.address.url, pullUrl);
      const confirming = name.endsWith("/confirm");
      assert.deepEqual(args.options, { until: "checks", timeout: confirming ? "5 minutes" : "45 minutes" });
      const [status, aggregate, state, head] = (confirming ? confirms : waits)[Number(name.split("/")[1])];
      fixture.standing(status, state, head);
      return aggregate === "timeout" ? null : { value: { checks: aggregate } };
    }
    assert.equal(kind, "step");
    return call.effect();
  } });
}

const lostResponse = /fixture lost the response/;
test("Clarify posts one needs-input comment after a lost response", async (t) => {
  const fixture = repository(t, true);
  const journal = new Map();
  const runClarify = () => run({ answer: "Clarify", project: fixture.project, journal, handle(call) {
    assert.equal(call.name, "comment");
    return call.effect();
  } });
  await assert.rejects(runClarify(), lostResponse);
  assert.equal((await runClarify()).result.decision, "Clarify");
  const { comments, pulls } = fixture.published();
  assert.deepEqual(pulls, []);
  assert.equal(comments.length, 1);
  assert.match(comments[0].body, /needs-input -->$/);
});

test("resume reuses the PR after GitHub accepts it and shares two repairs across review and CI", async (t) => {
  const fixture = repository(t, true);
  const journal = new Map();
  const effects = [];
  const options = { journal, effects, reviews: ["changes"], waits: [[], ["failure", "failing"], ["failure", "failing"]] };
  await assert.rejects(proceed(fixture, options), lostResponse);
  assert.equal(fixture.published().pulls.length, 1);
  const { result } = await proceed(fixture, options);
  assert.deepEqual(effects.filter((name) => name.startsWith("repair/")), ["repair/1", "repair/2"]);
  assert.deepEqual(effects.filter((name) => name.startsWith("publish/")), ["publish/1", "publish/1", "publish/2"]);
  assert.deepEqual(result.implementation, {
    status: "repair-limit", repairRounds: 2, checks: "failing", pullRequest: pullUrl,
    head: git(fixture.worktree, "rev-parse", "HEAD"), unresolvedFindings: ["Failed check: fixture-check"],
  });
  const { pulls } = fixture.published();
  assert.equal(pulls.length, 1);
  assert.match(pulls[0].body, /^Agent: Codex \| T3 Code \| GPT-6\.1 Sol\nRisk: medium\n/);
  assert.ok(pulls[0].body.includes(`Closes ${issue.url}`));
  assert.equal(git(fixture.remote, "rev-parse", `refs/heads/${pulls[0].head.ref}`), result.implementation.head);
});

for (const [label, wait, expected] of [
  ["passing checks", ["success", "passing"], "checks-passing"],
  ["missing checks", [null, "none"], "no-checks"],
  ["pending checks at timeout", ["pending", "timeout"], "checks-timeout"],
  ["checks rerun after the wait", ["pending", "failing"], "checks-changed"],
  ["closed PR", [null, "none", "closed"], "closed"],
  ["externally changed head", ["failure", "failing", "open", "a-different-head"], "head-changed"],
]) {
  test(`hands off ${label} without starting a repair`, async (t) => {
    const fixture = repository(t);
    const { result } = await proceed(fixture, { waits: [wait] });
    assert.equal(result.implementation.status, expected);
    assert.equal(result.implementation.repairRounds, 0);
    assert.equal(result.implementation.pullRequest, pullUrl);
  });
}


test("confirms missing checks and recognizes required checks when they appear", async (t) => {
  const fixture = repository(t);
  const required = { name: "required", status: "success", required: true };
  const advisory = { name: "advisory", status: "failure", required: false };
  const placeholder = { name: "placeholder", status: "pending", placeholder: true };
  const effects = [];
  const { result } = await proceed(fixture, {
    effects, waits: [[null, "none"]], confirms: [[[required, advisory, placeholder], "passing"]],
  });
  assert.equal(result.implementation.status, "checks-passing");
  assert.ok(effects.includes("checks/0/confirm"));
  assert.equal(result.implementation.repairRounds, 0);
});

test("uses T3's recorded worktree when an author submits another path", async (t) => {
  const fixture = repository(t);
  const journal = new Map([["implement", {
    outcome: "done", thread: { threadId: "fixture-author" },
    value: { ...fixture.build("recorded-worktree"), worktree: fixture.project },
  }]]);
  const { result } = await proceed(fixture, { journal, waits: [["success", "passing"]] });
  assert.equal(result.implementation.head, git(fixture.worktree, "rev-parse", "HEAD"));
});

test("v4 without proceed still asks, and Stop never implements", async () => {
  const { result, calls } = await run({ version: 4, answer: "Stop", handle: assert.fail });
  assert.equal(result.decision, "Stop");
  assert.ok(calls.some((call) => call.kind === "ask"));
});

test("nightly v4 proceeds without asking, and a resume after GitHub accepts the PR leaves one PR", async (t) => {
  const fixture = repository(t, true);
  const journal = new Map();
  const effects = [];
  const options = { journal, effects, version: 4, payload: { ...issue, proceed: true }, waits: [["success", "passing"]] };
  await assert.rejects(proceed(fixture, options), lostResponse);
  const { result, calls } = await proceed(fixture, options);
  assert.ok(!calls.some((call) => call.kind === "ask"));
  assert.equal(result.decision, "Proceed");
  assert.match(result.reason, /agent-ready/);
  assert.equal(result.implementation.status, "checks-passing");
  const { pulls } = fixture.published();
  assert.equal(pulls.length, 1);
  assert.match(pulls[0].body, /^Agent: .+\nRisk: (low|medium|high)\n/);
  assert.ok(pulls[0].body.includes(`Closes ${issue.url}`));
});

test("v5 ends as implementation-failed when the author reports it did not finish", async (t) => {
  const fixture = repository(t);
  const effects = [];
  const journal = new Map([["implement", {
    outcome: "done", thread: { threadId: "fixture-author" },
    value: { title: "Incomplete", summary: "verification failed", verification: [], risk: "low", complete: false },
  }]]);
  const { result } = await proceed(fixture, { journal, effects, version: 5, payload: { ...issue, proceed: true }, waits: [] });
  assert.equal(result.implementation.status, "implementation-failed");
  assert.deepEqual(result.implementation.unresolvedFindings, ["Author did not finish: verification failed"]);
  assert.ok(!effects.some((name) => name.startsWith("candidate/") || name.startsWith("review/")));
});

test("v5 ends as implementation-failed instead of pausing on a dirty worktree", async (t) => {
  const fixture = repository(t);
  const journal = new Map([["implement", {
    outcome: "done", thread: { threadId: "fixture-author" },
    value: { ...fixture.build("dirty"), complete: true },
  }]]);
  writeFileSync(join(fixture.worktree, "example.txt"), "uncommitted\n");
  const { result } = await proceed(fixture, { journal, version: 5, payload: { ...issue, proceed: true }, waits: [] });
  assert.equal(result.implementation.status, "implementation-failed");
  assert.deepEqual(result.implementation.unresolvedFindings, ["The implementation worktree has uncommitted changes."]);
});

test("v4 still pauses on a dirty worktree", async (t) => {
  const fixture = repository(t);
  const journal = new Map([["implement", {
    outcome: "done", thread: { threadId: "fixture-author" }, value: fixture.build("dirty"),
  }]]);
  writeFileSync(join(fixture.worktree, "example.txt"), "uncommitted\n");
  await assert.rejects(proceed(fixture, { journal, version: 4, payload: { ...issue, proceed: true }, waits: [] }), /uncommitted/);
});

// v6: the Sol model comes from ~/.agents/sol.json, read once in a journaled step.
function solHome(t, sol) {
  const home = mkdtempSync(join(tmpdir(), "scout-home-"));
  const previous = process.env.HOME;
  process.env.HOME = home;
  t.after(() => { process.env.HOME = previous; rmSync(home, { recursive: true, force: true }); });
  const write = (value) => {
    mkdirSync(join(home, ".agents"), { recursive: true });
    writeFileSync(join(home, ".agents/sol.json"), JSON.stringify(value));
  };
  if (sol) write(sol);
  return write;
}
const nine = { model: "gpt-9-sol", label: "GPT-9 Sol", effort: "high" };
const solOptions = (effort) => [{ id: "reasoningEffort", value: effort }];

test("v6 uses the configured Sol model for assess and implement and attributes the PR to it, across a retry", async (t) => {
  const write = solHome(t, nine);
  const fixture = repository(t, true);
  const journal = new Map();
  const options = { journal, version: 6, payload: { ...issue, proceed: true }, waits: [["success", "passing"]] };
  await assert.rejects(proceed(fixture, options), lostResponse);
  // Editing the preference mid-run changes nothing: the journaled choice is kept.
  write({ model: "gpt-10-sol", label: "GPT-10 Sol", effort: "low" });
  const { result, calls } = await proceed(fixture, options);
  assert.deepEqual(journal.get("sol"), nine);
  for (const name of ["assess", "implement"]) {
    const call = calls.find((c) => c.name === name);
    assert.deepEqual(call.args.model, { instanceId: "codex", model: "gpt-9-sol", options: solOptions("high") });
  }
  assert.equal(result.implementation.status, "checks-passing");
  const { pulls } = fixture.published();
  assert.equal(pulls.length, 1);
  assert.match(pulls[0].body, /^Agent: Codex \| T3 Code \| GPT-9 Sol \(gpt-9-sol\)\nRisk: medium\n/);
  assert.match(pulls[0].body, /reviewed this commit independently with Claude Opus 5\.5/);
});

test("v6 surfaces an unavailable Sol model as implementation-failed with the reason", async (t) => {
  solHome(t, nine);
  const fixture = repository(t);
  const reason = "model gpt-9-sol not available";
  const journal = new Map([["implement", { outcome: "failed", reason }]]);
  const { result } = await proceed(fixture, { journal, version: 6, payload: { ...issue, proceed: true }, waits: [] });
  assert.equal(result.implementation.status, "implementation-failed");
  assert.deepEqual(result.implementation.unresolvedFindings, [reason]);
});

test("v6 fails with an actionable message when the Sol preference is missing or incomplete", async (t) => {
  const write = solHome(t);
  await assert.rejects(run({ version: 6, handle: (call) => call.effect() }), /Run install\.sh from the skills repo/);
  write({ model: "gpt-9-sol", label: "GPT-9 Sol" });
  await assert.rejects(run({ version: 6, handle: (call) => call.effect() }), /has no "effort"/);
});

test("v5 keeps GPT-6.1 Sol whatever the preference says and never reads it", async (t) => {
  solHome(t, nine);
  const fixture = repository(t);
  const effects = [];
  const { calls } = await proceed(fixture, { version: 5, payload: { ...issue, proceed: true }, waits: [["success", "passing"]], effects });
  assert.ok(!effects.includes("sol") && !calls.some((c) => c.name === "sol"));
  for (const name of ["assess", "implement"]) {
    assert.deepEqual(calls.find((c) => c.name === name).args.model, { instanceId: "codex", model: "gpt-6.1-sol", options: solOptions("medium") });
  }
  assert.match(fixture.published().pulls[0].body, /^Agent: Codex \| T3 Code \| GPT-6\.1 Sol\n/);
});
