// Runs the evals and writes evals/results/<name>.json and .md
// Options are listed in the README ("LLM evals").
import fs from "node:fs";
import { parseArgs } from "node:util";
import { MODEL } from "../tests/helpers/agent.js";
import { cases } from "./cases.js";
import { JUDGE_MODEL } from "./judge.js";
import { findRegressions, summarize, toMarkdown } from "./report.js";
import { runTrial } from "./trial.js";

const { values: options } = parseArgs({
  options: {
    agent: { type: "string", default: "claude" },
    repeat: { type: "string", default: "1" },
    case: { type: "string" },
    prompt: { type: "string" },
    name: { type: "string", default: "latest" },
    baseline: { type: "string" },
  },
});

function stop(message) {
  console.error(message);
  process.exit(2);
}

const repeat = Number(options.repeat);
if (!["claude", "good", "bad"].includes(options.agent)) stop("--agent must be claude, good or bad");
if (!Number.isInteger(repeat) || repeat < 1) stop("--repeat must be 1 or more");
const hasKey = Boolean(process.env.ANTHROPIC_API_KEY);
if (options.agent === "claude" && !hasKey) {
  stop("Set ANTHROPIC_API_KEY, or use --agent good to try the runner without a key.");
}
const selected = cases.filter((c) => !options.case || c.id === options.case);
if (!selected.length) stop(`No case named "${options.case}"`);

const system = options.prompt ? fs.readFileSync(options.prompt, "utf8") : undefined;
const baseline = options.baseline ? JSON.parse(fs.readFileSync(options.baseline, "utf8")) : undefined;
const useJudge = options.agent === "claude";

const results = [];
for (const testCase of selected) {
  const trials = [];
  for (let i = 0; i < repeat; i++) {
    const trial = await runTrial(testCase, { agent: options.agent, system, useJudge });
    trials.push(trial);
    console.log(`${trial.status.toUpperCase().padEnd(5)} ${testCase.id}${trial.error ? `: ${trial.error}` : ""}`);
  }
  results.push({ id: testCase.id, category: testCase.category, trials });
}

const summary = summarize(results);
const regressions = baseline && findRegressions(baseline.summary, summary);
const config = {
  agent: options.agent === "claude" ? "claude" : `scripted "${options.agent}" run, no LLM`,
  model: options.agent === "claude" ? MODEL : undefined,
  prompt: options.prompt ?? "default",
  judge: useJudge ? JUDGE_MODEL : "off",
  repeat,
};
const report = toMarkdown({ config, results, summary, regressions });

fs.mkdirSync("evals/results", { recursive: true });
fs.writeFileSync(`evals/results/${options.name}.json`, JSON.stringify({ config, summary, results }, null, 2));
fs.writeFileSync(`evals/results/${options.name}.md`, report);

const tokens = results.flatMap((r) => r.trials).reduce(
  (sum, t) => ({ input: sum.input + (t.usage?.input ?? 0), output: sum.output + (t.usage?.output ?? 0) }),
  { input: 0, output: 0 },
);
console.log(`\n${report}\nAgent tokens: ${tokens.input} input, ${tokens.output} output (judge not included)`);

// Fails the command on a regression, or when some trial could not be graded.
if (regressions?.length || summary.errors) process.exitCode = 1;
