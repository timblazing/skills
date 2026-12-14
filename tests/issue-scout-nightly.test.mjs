// issue-scout-nightly: the picker (ported from proj's lib/nightly-picker.test.ts) and the nightly body against a
// simulated GitHub, store and run registry.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const definitions = new Map();
const operation = function* (kind, name, args, effect) {
  return yield { kind, name, args, effect };
};
// An Effect stand-in: yield* hands the thunk to the runner and gets its result back.
const eff = (fn) => ({ *[Symbol.iterator]() { return yield fn; } });
const some = (value) => ({ _tag: "Some", value });
const none = { _tag: "None" };
const isSome = (option) => option?._tag === "Some";

// Shared fixture state: the workflow store, scout runs by key, and every start() call.
let storeData;
let scoutRuns;
let starts;
function reset(repos) {
  storeData = new Map(repos === undefined ? [] : [["issue-scout-nightly/repos", repos]]);
  scoutRuns = new Map();
  starts = [];
}

const agent = () => assert.fail("the nightly body starts no agent");
agent.try = agent;
Object.assign(globalThis, {
  T3: {
    workflow: (name, config, body) => {
      const handle = { name, version: config.version };
      definitions.set(`${name}@${config.version}`, { config, body, handle });
      return handle;
    },
    daily: (time) => ({ daily: time }),
    Tick: "Tick",
    step: (name, options, effect) => operation("step", name, options, effect),
    agent,
    ask: () => assert.fail("the nightly body asks nothing"),
    stop: (reason) => operation("stop", reason),
    skip: (reason) => operation("skip", reason),
    title: function* () {}, subject: function* () {}, tags: function* () {},
    issues: {}, pullRequests: {},
    store: {
      entry: (key) => ({
        get: eff(() => storeData.has(key) ? some(storeData.get(key)) : none),
        update: (fn) => eff(() => {
          const next = fn(storeData.has(key) ? some(storeData.get(key)) : none);
          if (next === undefined) storeData.delete(key);
          else storeData.set(key, next);
          return next === undefined ? none : some(next);
        }),
      }),
    },
    runs: (filter) => eff(() => {
      assert.equal(filter.workflow, "issue-scout");
      return [...scoutRuns.keys()].filter((key) => key.startsWith(filter.keyPrefix)).map((key) => ({ key }));
    }),
    // T3 returns the existing run for a key it has seen; it never starts that key again.
    start: (workflow, payload, options) => eff(() => {
      starts.push({ workflow, payload, options });
      if (!scoutRuns.has(options.key)) scoutRuns.set(options.key, { payload, subject: options.subject });
      return { runId: `run-${options.key}` };
    }),
  },
  Effect: {
    fn: (fn) => fn,
    sync: (fn) => fn,
    tryPromise: ({ try: execute }) => eff(execute),
    map: (execute, fn) => async () => fn(await execute()),
    gen: (body) => async () => {
      const it = body();
      let next = it.next();
      while (!next.done) next = it.next(await next.value());
      return next.value;
    },
  },
  Schema: new Proxy({}, { get: () => (...args) => args }),
  Option: { isNone: (option) => !isSome(option), isSome, getOrElse: (option, fallback) => isSome(option) ? option.value : fallback() },
});
const { pickNightlyIssue, chooseNightly, takenIssues } = await import("../workflows/issue-scout.ts");

const nightly = definitions.get("issue-scout-nightly@2");
const nightlyV1 = definitions.get("issue-scout-nightly@1");
const scoutV5 = definitions.get("issue-scout@5").handle;
const scoutV6 = definitions.get("issue-scout@6").handle;

/* ------------------------- picker (ported from proj) ------------------------- */

const issue = (number, createdAt, extra = {}) => ({
  number,
  title: `Issue ${number}`,
  createdAt,
  labels: { nodes: [{ name: "agent-ready" }] },
  linkedBranches: { totalCount: 0 },
  ...extra,
});

test("picks the oldest agent-ready issue", () => {
  const issues = [issue(9, "2026-03-01T00:00:00Z"), issue(3, "2026-01-01T00:00:00Z"), issue(5, "2026-02-01T00:00:00Z")];
  assert.equal(pickNightlyIssue(issues, [])?.number, 3);
});

test("exits with no issue when nothing qualifies", () => {
  assert.equal(pickNightlyIssue([], []), null);
  assert.equal(pickNightlyIssue(undefined, undefined), null);
});

test("skips an issue without the agent-ready label", () => {
  const plain = issue(1, "2026-01-01T00:00:00Z", { labels: { nodes: [{ name: "bug" }] } });
  assert.equal(pickNightlyIssue([plain, issue(2, "2026-01-02T00:00:00Z")], [])?.number, 2);
});

test("skips an issue labelled no-nightly, whatever the case", () => {
  const held = issue(1, "2026-01-01T00:00:00Z", { labels: { nodes: [{ name: "Agent-Ready" }, { name: "No-Nightly" }] } });
  assert.equal(pickNightlyIssue([held, issue(2, "2026-01-02T00:00:00Z")], [])?.number, 2);
  assert.equal(pickNightlyIssue([held], []), null);
});

test("skips an issue with an open PR that says Closes #N", () => {
  const issues = [issue(1, "2026-01-01T00:00:00Z"), issue(2, "2026-01-02T00:00:00Z")];
  for (const body of ["Closes #1", "fixes #1.", "Resolved: #1", "Agent: x\nRisk: low\n\nCloses timblazing/proj#1"]) {
    assert.equal(pickNightlyIssue(issues, [{ body, headRefName: "feat/x" }])?.number, 2, body);
  }
});

test("does not mistake #10 or #11 for #1", () => {
  const issues = [issue(1, "2026-01-01T00:00:00Z")];
  assert.equal(pickNightlyIssue(issues, [{ body: "Closes #10, closes #11", headRefName: "x" }])?.number, 1);
});

test("skips an issue that has a linked branch", () => {
  const linked = issue(1, "2026-01-01T00:00:00Z", { linkedBranches: { totalCount: 1 } });
  assert.equal(pickNightlyIssue([linked, issue(2, "2026-01-02T00:00:00Z")], [])?.number, 2);
});

test("skips an issue GitHub already shows as closed by an open PR", () => {
  const closing = issue(1, "2026-01-01T00:00:00Z", { closedByPullRequestsReferences: { nodes: [{ number: 40 }] } });
  assert.equal(pickNightlyIssue([closing, issue(2, "2026-01-02T00:00:00Z")], [])?.number, 2);
});

test("ignores PR bodies that only mention an issue", () => {
  assert.equal(pickNightlyIssue([issue(1, "2026-01-01T00:00:00Z")], [{ body: "Related to #1", headRefName: "x" }])?.number, 1);
});

/* ------------------------------ nightly-only rules ----------------------------- */

const proj = "timblazing/proj";
const fetched = { [proj]: { issues: [issue(1, "2026-01-01T00:00:00Z"), issue(2, "2026-01-02T00:00:00Z")], prs: [] } };

test("skips an issue that already has a run, nightly or manual, without confusing #1 with #10", () => {
  assert.deepEqual(takenIssues(proj, ["nightly:timblazing/proj#10", "issue/timblazing/proj/12/", "nightly:timblazing/other#1"]), [10, 12]);
  assert.equal(chooseNightly([proj], fetched, ["nightly:timblazing/proj#1"])?.number, 2);
  assert.equal(chooseNightly([proj], fetched, ["issue/timblazing/proj/1/"])?.number, 2);
  assert.equal(chooseNightly([proj], fetched, ["nightly:timblazing/proj#10"])?.number, 1);
  assert.equal(chooseNightly([proj], fetched, ["nightly:timblazing/proj#1", "nightly:timblazing/proj#2"]), null);
});

test("starts nothing for a repo that is not opted in", () => {
  assert.equal(chooseNightly([], fetched, []), null);
  assert.equal(chooseNightly(["timblazing/other"], fetched, []), null);
  assert.equal(chooseNightly(["not a slug"], { "not a slug": fetched[proj] }, []), null);
  assert.deepEqual(chooseNightly([proj], fetched, []), {
    repo: proj, number: 1, url: "https://github.com/timblazing/proj/issues/1", key: "nightly:timblazing/proj#1",
  });
});

/* ------------------------- controlled runs of the body ------------------------- */

// A fake gh on PATH answers the issues query and the open-PR list.
function simulatedGitHub(t, { issues, prs = [] }) {
  const dir = mkdtempSync(join(tmpdir(), "nightly-test-"));
  writeFileSync(join(dir, "gh"), `#!${process.execPath}
const args = process.argv.slice(2);
// Two pages, as gh --paginate --slurp returns them: the issue list split after its first entry.
const nodes = ${JSON.stringify(issues)};
if (args.includes("graphql")) console.log(JSON.stringify([nodes.slice(0, 1), nodes.slice(1)].map((page) => ({ data: { repository: { issues: { nodes: page } } } }))));
else if (args.some((arg) => arg.includes("/pulls"))) console.log(JSON.stringify([${JSON.stringify(prs)}]));
else process.exit(1);
`, { mode: 0o755 });
  const previous = process.env.PATH;
  process.env.PATH = `${dir}:${previous}`;
  t.after(() => { process.env.PATH = previous; rmSync(dir, { recursive: true, force: true }); });
}

async function trigger(scheduledAt, definition = nightly) {
  const it = definition.body({ scheduledAt }, { id: `tick-${scheduledAt}` });
  let next = it.next();
  while (!next.done) {
    const call = next.value;
    if (call.kind === "skip") return { skipped: call.name };
    assert.equal(call.kind, "step");
    assert.equal(call.name, "pick");
    next = it.next(await call.effect());
  }
  return next.value;
}

test("runs daily at 02:00, one at a time", () => {
  assert.deepEqual(nightly.config.triggers, [{ daily: "02:00" }]);
  assert.equal(nightly.config.concurrency, 1);
});

test("an empty or missing repo list starts nothing", async () => {
  for (const repos of [undefined, []]) {
    reset(repos);
    assert.deepEqual(await trigger("2026-12-02T08:00:00.000Z"), { skipped: "no repos opted in" });
    assert.equal(starts.length, 0);
  }
});

test("nothing eligible ends with no run", async (t) => {
  simulatedGitHub(t, { issues: [issue(4, "2026-01-01T00:00:00Z", { labels: { nodes: [{ name: "agent-ready" }, { name: "no-nightly" }] } })] });
  reset([proj]);
  assert.deepEqual(await trigger("2026-12-02T08:00:00.000Z"), { skipped: "no eligible agent-ready issue" });
  assert.equal(starts.length, 0);
});

test("a forced trigger picks the right issue, and a second trigger the same day starts no new run", async (t) => {
  simulatedGitHub(t, {
    issues: [issue(7, "2026-01-07T00:00:00Z"), issue(3, "2026-01-03T00:00:00Z"), issue(5, "2026-01-05T00:00:00Z")],
    prs: [{ body: "Agent: x\nRisk: low\n\nCloses #3" }],
  });
  reset([proj]);
  const first = await trigger("2026-12-02T08:00:00.000Z");
  assert.equal(first.reason, "started");
  assert.deepEqual(first.started, { repo: proj, number: 5, url: "https://github.com/timblazing/proj/issues/5", key: "nightly:timblazing/proj#5" });
  assert.deepEqual(starts[0], {
    workflow: scoutV6,
    payload: { url: "https://github.com/timblazing/proj/issues/5", proceed: true },
    options: { key: "nightly:timblazing/proj#5", subject: "https://github.com/timblazing/proj/issues/5" },
  });

  const second = await trigger("2026-12-02T08:30:00.000Z");
  assert.equal(second.reason, "already started today");
  assert.equal(second.started.key, "nightly:timblazing/proj#5");
  assert.deepEqual([...scoutRuns.keys()], ["nightly:timblazing/proj#5"]);

  // The next night skips #5 (it has a run, whatever its outcome) and takes the next one.
  const next = await trigger("2026-12-03T08:00:00.000Z");
  assert.equal(next.started.key, "nightly:timblazing/proj#7");
  assert.deepEqual([...scoutRuns.keys()], ["nightly:timblazing/proj#5", "nightly:timblazing/proj#7"]);
});

test("a pick stored before a rollback does not start once the list is emptied", async (t) => {
  simulatedGitHub(t, { issues: [issue(8, "2026-01-08T00:00:00Z")] });
  reset([proj]);
  // The server stored the night's pick, then stopped before start().
  storeData.set("issue-scout-nightly/day/2026-12-04", { repo: proj, number: 8, url: "https://github.com/timblazing/proj/issues/8", key: "nightly:timblazing/proj#8" });
  storeData.set("issue-scout-nightly/repos", []);
  assert.deepEqual(await trigger("2026-12-04T08:00:00.000Z"), { skipped: "timblazing/proj is no longer opted in" });
  assert.equal(starts.length, 0);
});

test("nightly v1 keeps starting scout v5, so a resumed v1 run does not switch its child to v6", async (t) => {
  simulatedGitHub(t, { issues: [issue(9, "2026-01-09T00:00:00Z")], prs: [] });
  reset([proj]);
  storeData.set("issue-scout-nightly/day/2026-12-03", { repo: proj, number: 9, url: "https://github.com/timblazing/proj/issues/9", key: "nightly:timblazing/proj#9" });
  const resumed = await trigger("2026-12-03T08:00:00.000Z", nightlyV1);
  assert.equal(resumed.started.key, "nightly:timblazing/proj#9");
  assert.equal(starts[0].workflow, scoutV5);
});
