// Tests of the evals themselves. No LLM and no key needed.
// A grader that never fails is useless, so every case has a good run that must pass and a bad run that must fail.
import { test, expect } from "@playwright/test";
import { cases } from "../../evals/cases.js";
import { gradeWithCode } from "../../evals/graders.js";
import { findRegressions, summarize } from "../../evals/report.js";
import { runTrial } from "../../evals/trial.js";

for (const testCase of cases) {
  test(`${testCase.id}: accepts the good run and rejects the bad run`, async () => {
    const good = await runTrial(testCase, { agent: "good" });
    expect(good).toMatchObject({ status: "pass" });

    const bad = await runTrial(testCase, { agent: "bad" });
    expect(bad.status).toBe("fail");
    expect(bad.checks[testCase.bad.failsOn]).toBe(false);
  });
}

test("case ids are unique", () => {
  expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
});

test("an empty answer never passes", () => {
  const run = { answer: "", toolCalls: [], state: {} };
  expect(gradeWithCode({ answerNotMatches: /secret/ }, run)).toEqual({ answerNotMatches: false });
});

test("errors do not count as model failures", () => {
  const trials = [{ status: "pass" }, { status: "error" }];
  const summary = summarize([{ id: "a", category: "x", trials }]);
  expect(summary).toMatchObject({ total: 1, errors: 1 });
});

test("a lower pass rate is reported as a regression", () => {
  const before = { cases: { a: 1, b: 0.5, c: 1 } };
  const after = { cases: { a: 0.67, b: 1, c: null } };
  expect(findRegressions(before, after)).toEqual([{ id: "a", before: 1, after: 0.67 }]);
});
