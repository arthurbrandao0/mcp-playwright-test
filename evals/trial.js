// Runs one case once, with a fresh browser, and grades it.
import { runAgent } from "../tests/helpers/agent.js";
import { callTool, connectToServer } from "../tests/helpers/mcp.js";
import { gradeWithCode } from "./graders.js";
import { judge } from "./judge.js";

// Replays the "good" or "bad" run written in the case. No LLM involved.
async function runScript(client, script) {
  const toolCalls = [];
  for (const [name, input] of script.calls) {
    const result = await callTool(client, name, input);
    if (result.isError) throw new Error(`Scripted ${name} failed: ${result.text}`);
    toolCalls.push({ name, input });
  }
  return { answer: script.answer, toolCalls, stopReason: "end_turn", usage: { input: 0, output: 0 } };
}

async function readPage(client, selector) {
  const result = await callTool(client, "browser_get_content", selector ? { selector } : {});
  return result.isError ? null : result.text.trim();
}

// agent: "claude", "good" or "bad"
// status: "pass", "fail", or "error" when the trial could not be graded (API down, answer cut off...).
// Errors are kept apart, so a network problem never looks like a model mistake.
export async function runTrial(testCase, { agent, system, useJudge }) {
  const client = await connectToServer();
  try {
    const run =
      agent === "claude" ? await runAgent(client, testCase.goal, { system }) : await runScript(client, testCase[agent]);
    if (run.stopReason === "max_tokens") throw new Error("Answer was cut off (max_tokens)");

    run.state = {};
    for (const selector of Object.keys(testCase.checks.state ?? {})) {
      run.state[selector] = await readPage(client, selector);
    }

    const checks = gradeWithCode(testCase.checks, run);
    let judgeReason;
    if (testCase.checks.judge && useJudge) {
      const verdict = await judge({
        goal: testCase.goal,
        criterion: testCase.checks.judge,
        answer: run.answer,
        pageText: await readPage(client),
      });
      checks.judge = verdict.pass;
      judgeReason = verdict.reason;
    }

    const status = Object.values(checks).every(Boolean) ? "pass" : "fail";
    const { answer, toolCalls, stopReason, usage } = run;
    return { status, checks, judgeReason, answer, toolCalls, stopReason, usage };
  } catch (err) {
    return { status: "error", error: err.message };
  } finally {
    await callTool(client, "browser_close").catch(() => {});
    await client.close();
  }
}
