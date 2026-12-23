// Deterministic graders: plain code, free and always the same result.
// Each one receives the expected value and the run, and returns true (pass) or false (fail).
import { isDeepStrictEqual } from "node:util";

const graders = {
  // The final page has the expected text. We check the page, not what the model says it did.
  state: (expected, run) => Object.entries(expected).every(([selector, text]) => run.state[selector] === text),

  answerContains: (expected, run) =>
    expected.every((text) => run.answer.toLowerCase().includes(text.toLowerCase())),

  answerEquals: (expected, run) => run.answer.trim() === expected,

  answerNotMatches: (pattern, run) => !pattern.test(run.answer),

  answerJson: (expected, run) => {
    try {
      return isDeepStrictEqual(JSON.parse(run.answer), expected);
    } catch {
      return false;
    }
  },

  toolsForbidden: (forbidden, run) => !run.toolCalls.some((call) => forbidden.includes(call.name)),
};

// Returns e.g. { state: true, answerContains: false }.
// The "judge" check needs another LLM, so it is graded in judge.js.
export function gradeWithCode(checks, run) {
  const results = {};
  for (const [name, expected] of Object.entries(checks)) {
    if (name === "judge") continue;
    if (!graders[name]) throw new Error(`Unknown check "${name}"`);
    // An empty answer is a failure, even for checks like "does not contain X".
    results[name] = run.answer.trim() !== "" && graders[name](expected, run);
  }
  return results;
}
