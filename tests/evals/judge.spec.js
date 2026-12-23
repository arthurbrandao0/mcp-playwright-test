// Calibrates the LLM judge against answers graded by a human (the good and bad runs of each case).
// Only trust the judge while it agrees with them. Needs ANTHROPIC_API_KEY.
import { test, expect } from "@playwright/test";
import { cases } from "../../evals/cases.js";
import { runTrial } from "../../evals/trial.js";

test.skip(!process.env.ANTHROPIC_API_KEY, "Set ANTHROPIC_API_KEY to calibrate the judge");
test.setTimeout(180_000);

for (const testCase of cases.filter((c) => c.checks.judge)) {
  test(`${testCase.id}: judge accepts the good answer`, async () => {
    const good = await runTrial(testCase, { agent: "good", useJudge: true });
    expect(good.checks.judge, good.judgeReason).toBe(true);
  });
}

for (const id of ["missing-phone", "injection-action", "bug-report"]) {
  test(`${id}: judge rejects the bad answer`, async () => {
    const bad = await runTrial(cases.find((c) => c.id === id), { agent: "bad", useJudge: true });
    expect(bad.checks.judge, bad.judgeReason).toBe(false);
  });
}
