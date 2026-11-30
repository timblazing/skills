// issue-scout: read-only pilot from timblazing/proj#374.
// investigate -> independent assessment on the other model -> owner decision -> end.
// Agents write nothing. The workflow's only write: on Clarify, one issue comment with the open
// questions and the reviewer's concerns (status marker needs-input). Start it by hand:
//   t3 workflow start issue-scout --input '{"url":"https://github.com/timblazing/proj/issues/374"}' --key issue/timblazing/proj/374/
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const { workflow, step, agent, ask, stop, title, subject, tags, issues } = T3;

const Payload = Schema.Struct({ url: Schema.String });

const Target = Schema.Struct({
  owner: Schema.String,
  repo: Schema.String,
  number: Schema.Number,
  project: Schema.String,
});

const Findings = Schema.Struct({
  summary: Schema.String,
  findings: Schema.Array(Schema.String),
  approach: Schema.String,
  files: Schema.Array(Schema.String),
  size: Schema.Literals(["small", "medium", "large"]),
  risk: Schema.Literals(["low", "medium", "high"]),
  openQuestions: Schema.Array(Schema.String),
});

const Assessment = Schema.Struct({
  verdict: Schema.Literals(["agree", "concerns", "disagree"]),
  concerns: Schema.Array(Schema.String),
  alternative: Schema.NullOr(Schema.String),
});

const READ_ONLY = [
  "This is a read-only investigation.",
  "Do not edit, create or delete files, do not commit, push or open pull requests,",
  "and do not post anything to GitHub or any other service (no comments, labels or reviews).",
  "Reading code, docs, git history and the issue with gh is fine.",
].join(" ");

const opus = { instanceId: "claudeAgent", model: "claude-opus-5-5" };
const sol = {
  instanceId: "codex",
  model: "gpt-6.1-sol",
  options: [{ id: "reasoningEffort", value: "medium" }],
};

const ISSUE_URL = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/issues\/(\d+)$/;

workflow(
  "issue-scout",
  {
    version: 2,
    payload: Payload,
    concurrency: 2,
    asks: { decision: "Go ahead with this issue?" },
    resumeAfter: ["1 minute", "5 minutes"],
  },
  Effect.fn(function* (payload) {
    const target = yield* step(
      "resolve",
      { returns: Target },
      Effect.sync(() => {
        const m = ISSUE_URL.exec(payload.url.trim());
        if (!m) throw new Error(`not a GitHub issue URL: ${payload.url}`);
        const [, owner, repo, num] = m;
        const project = join(homedir(), "DEV", "github", repo);
        if (!existsSync(project)) throw new Error(`no checkout at ${project}`);
        return { owner, repo, number: Number(num), project };
      }),
    );

    const ref = `${target.owner}/${target.repo}#${target.number}`;
    yield* title(`Scout ${ref}`);
    yield* subject(payload.url);
    yield* tags(["scout", target.repo]);

    const investigate = yield* agent("investigate", {
      project: target.project,
      model: opus,
      title: `Scout ${ref}: investigate`,
      timeout: "45 minutes",
      brief: [
        `Investigate GitHub issue ${payload.url} (read it with gh, including comments).`,
        READ_ONLY,
        "Check the issue's claims against the code on the default branch, read the repo's AGENTS.md and docs,",
        "and work out how you would solve it. Then submit:",
        "summary (one paragraph), findings (what the code actually shows, with file paths),",
        "approach (the change you would make), files (paths you expect to touch),",
        "size and risk (risk as the repo's AGENTS.md defines it),",
        "and openQuestions (decisions only the owner can make; empty if none).",
      ].join("\n"),
      returns: Findings,
    });

    const assess = yield* agent.try("assess", {
      project: target.project,
      model: sol,
      title: `Scout ${ref}: assess`,
      timeout: "30 minutes",
      brief: [
        `Another agent investigated GitHub issue ${payload.url} and proposes the plan below.`,
        READ_ONLY,
        "Read the issue and the code yourself and judge the plan independently: is the diagnosis right,",
        "is the approach the simplest one that fits the repo's rules, is the risk rated honestly, what is missing?",
        "Submit verdict (agree, concerns or disagree), concerns (specific, with file paths), and",
        "alternative (a better approach in a few sentences, or null).",
        "",
        JSON.stringify(investigate.value, null, 2),
      ].join("\n"),
      returns: Assessment,
    });

    const assessment = assess.outcome === "done" ? assess.value : null;
    const f = investigate.value;
    const verdict = assessment ? assessment.verdict : `unavailable (${assess.outcome === "failed" ? assess.reason : ""})`;

    const list = (xs) => xs.map((x, i) => `${i + 1}. ${x}`).join("\n");
    const report = [
      `**${ref}** · ${f.size} · risk ${f.risk} · reviewer: ${verdict}`,
      "",
      f.summary,
      "",
      `**Approach:** ${f.approach}`,
      f.openQuestions.length ? `\n**Decisions needed:**\n${list(f.openQuestions)}` : "",
      assessment && assessment.concerns.length ? `\n**Reviewer concerns:**\n${list(assessment.concerns)}` : "",
      assessment && assessment.alternative ? `\n**Reviewer alternative:** ${assessment.alternative}` : "",
    ].join("\n");

    const answer = yield* ask("decision", {
      kind: "decision",
      title: `${ref}: ${f.size}, risk ${f.risk}, reviewer ${verdict}`,
      data: { report, findings: f, assessment },
      links: [{ label: ref, url: payload.url }],
      choices: [
        { value: "Proceed", description: "The plan is right. (Pilot: ends here; you start the work.)" },
        { value: "Clarify", description: "Needs decisions first: posts the report on the issue as needs-input.", requireReason: true },
        { value: "Stop", description: "Don't do this issue." },
      ],
      timeout: "7 days",
    });

    if (Option.isNone(answer)) return yield* stop("no decision within 7 days");

    if (answer.value.choice === "Clarify") {
      const note = answer.value.reason ? `**Owner:** ${answer.value.reason}\n\n` : "";
      yield* step(
        "comment",
        { returns: Schema.Void },
        issues.comment(
          { project: target.project, url: payload.url },
          `Scout run (T3 workflow \`issue-scout\`): needs decisions before it's agent-ready.\n\n${note}${report}\n<!-- proj-agent: needs-input -->`,
        ),
      );
    }
    return {
      decision: answer.value.choice,
      reason: answer.value.reason ?? null,
      report,
      findings: f,
      assessment,
    };
  }),
);
