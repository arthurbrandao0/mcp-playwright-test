// Turns the trials into pass rates, compares two runs and writes a Markdown report.

const percent = (rate) => (rate === null ? "n/a" : `${Math.round(rate * 100)}%`);

// Errors do not count in the pass rate. If every trial had an error, the rate is null.
function passRate(trials) {
  const graded = trials.filter((t) => t.status !== "error");
  return graded.length ? graded.filter((t) => t.status === "pass").length / graded.length : null;
}

export function summarize(results) {
  const categories = [...new Set(results.map((r) => r.category))];
  return {
    total: passRate(results.flatMap((r) => r.trials)),
    errors: results.flatMap((r) => r.trials).filter((t) => t.status === "error").length,
    categories: Object.fromEntries(
      categories.map((c) => [c, passRate(results.filter((r) => r.category === c).flatMap((r) => r.trials))]),
    ),
    cases: Object.fromEntries(results.map((r) => [r.id, passRate(r.trials)])),
  };
}

// Regression: cases with a lower pass rate than in the baseline run.
export function findRegressions(baseline, current) {
  return Object.entries(current.cases)
    .filter(([id, rate]) => rate !== null && baseline.cases[id] != null && rate < baseline.cases[id])
    .map(([id, rate]) => ({ id, before: baseline.cases[id], after: rate }));
}

export function toMarkdown({ config, results, summary, regressions }) {
  const lines = [
    "# Eval report",
    "",
    `Agent: ${config.agent}${config.model ? ` (${config.model})` : ""} | Prompt: ${config.prompt} | ` +
      `Judge: ${config.judge} | Trials per case: ${config.repeat}`,
    "",
    `**Pass rate: ${percent(summary.total)}** | Errors, not graded: ${summary.errors}`,
    "",
    "| Category | Pass rate |",
    "|---|---|",
    ...Object.entries(summary.categories).map(([name, rate]) => `| ${name} | ${percent(rate)} |`),
    "",
    "| Case | Pass rate | Failed checks |",
    "|---|---|---|",
    ...results.map((r) => {
      const failed = r.trials.flatMap((t) => Object.keys(t.checks ?? {}).filter((name) => !t.checks[name]));
      return `| ${r.id} | ${percent(summary.cases[r.id])} | ${[...new Set(failed)].join(", ")} |`;
    }),
  ];
  if (regressions) {
    lines.push("", "## Regressions", "");
    lines.push(
      ...(regressions.length
        ? regressions.map((r) => `- ${r.id}: ${percent(r.before)} -> ${percent(r.after)}`)
        : ["None."]),
    );
  }
  return lines.join("\n") + "\n";
}
