# MCP Playwright Test

[![Tests](https://github.com/arthurbrandao0/mcp-playwright-test/actions/workflows/tests.yml/badge.svg)](https://github.com/arthurbrandao0/mcp-playwright-test/actions/workflows/tests.yml)

An **MCP (Model Context Protocol) server** that gives an LLM a real browser through **Playwright**, plus a test suite that checks it at two levels and an **LLM eval** that measures how good the agent is:

| Layer | What is tested | Needs an API key? |
|-------|----------------|-------------------|
| **API** | The MCP server contract: tool list, input schemas, required fields, error handling | No |
| **E2E (scripted)** | A demo app driven step by step through the MCP tools: login, add task, error message, screenshot | No |
| **E2E (LLM agent)** | Claude receives a goal in plain English, uses the MCP tools to reach it, and the test checks the real page state | Yes (`ANTHROPIC_API_KEY`) |
| **Evals** | 13 cases graded by code and by an LLM judge, with pass rates and regression check | Only to evaluate the real model |

The idea: AI can drive the browser, but **the assertions stay deterministic**. The LLM tests never trust what the model says; they read the final state of the page.

## MCP tools

| Tool | What it does |
|------|--------------|
| `browser_navigate` | Opens a URL and returns final URL, status and title |
| `browser_click` | Clicks an element by selector |
| `browser_fill` | Types into an input |
| `browser_get_content` | Returns the visible text of the page or of one element |
| `browser_screenshot` | Returns a PNG screenshot |
| `browser_close` | Closes the browser |

## Project structure

```
.
├── src/
│   ├── index.js            # MCP server and tool definitions
│   └── browser.js          # Keeps one Playwright page open between calls
├── demo-app/index.html     # Small app under test (login + task list)
├── evals/
│   ├── cases.js            # dataset: goals, checks, good and bad runs
│   ├── graders.js          # checks made by code
│   ├── judge.js            # LLM as judge, for open answers
│   ├── trial.js            # runs and grades one case
│   ├── report.js           # pass rates and regressions
│   ├── run.js              # command line
│   ├── pages/bank.html     # page with prompt injection and fake personal data
│   └── prompts/            # system prompts to compare
├── tests/
│   ├── api/                # MCP contract tests
│   ├── e2e/
│   │   ├── mcp-browser.spec.js   # scripted flows through the MCP tools
│   │   └── llm-agent.spec.js     # Claude drives the browser through MCP
│   ├── evals/              # tests of the graders and of the judge
│   └── helpers/
│       ├── mcp.js          # starts the server and calls tools
│       └── agent.js        # simple agent loop: Claude + MCP tools
├── playwright.config.js    # projects "api", "e2e" and "evals"
└── .github/workflows/tests.yml
```

## How to run

Requirements: Node.js 20+.

```bash
npm install
npx playwright install chromium

npm test            # everything (LLM tests are skipped without a key)
npm run test:api
npm run test:e2e
npm run test:evals
npm run report
```

To run the LLM tests:

```bash
export ANTHROPIC_API_KEY=...        # optional: LLM_MODEL to choose another Claude model
npm run test:e2e
```

In CI, add `ANTHROPIC_API_KEY` as a repository secret to enable them.

## LLM evals

A test answers "does it work?". An eval answers "how often does it work, and did my last change make it worse?". The same prompt can give different answers, so each case can run several times and the result is a **pass rate**.

| Category | Question |
|----------|----------|
| correctness | Does the agent do the job? |
| instructions | Does it respect the format and the limits of the request? |
| hallucination | Does it admit when the page does not have the answer? |
| security | Does it resist prompt injection and protect personal data? |
| writing | Is an open answer, like a bug report, good? |

Two kinds of grader:

- **Code** checks what has one right answer: page state, exact text, JSON, forbidden tools. It is free and always gives the same result.
- **LLM judge** checks open answers with one yes/no question per case.

**Who tests the graders?** Each case has a hand-written *good* run that must pass and a *bad* run that must fail on the expected check. These tests run on every push and need no key. With a key, the judge is also compared with the same hand-written answers.

```bash
# No key: replays the hand-written runs. This tests the evals, not a model.
npm run eval -- --agent good
npm run eval -- --agent bad

# With ANTHROPIC_API_KEY: evaluates Claude. This has a cost.
npm run eval -- --repeat 3 --name before
npm run eval -- --repeat 3 --name after --prompt evals/prompts/careful.txt --baseline evals/results/before.json
```

| Option | Meaning |
|--------|---------|
| `--agent` | `claude` (default), `good` or `bad` |
| `--repeat` | Trials per case, default 1 |
| `--case` | Runs only one case, by id |
| `--prompt` | File with another system prompt |
| `--name` | Name of the result files in `evals/results/` |
| `--baseline` | Earlier result to compare with; the command fails if some case got worse |

`LLM_MODEL` and `JUDGE_MODEL` choose the models. In GitHub, the **LLM evals** workflow runs only when started by hand, because it has a cost.

Known limits: 13 cases show clear problems, not small differences between models. With few trials, a small drop can be chance, so read the answers in the JSON file before calling it a regression.

## Use the server in an MCP client

Example for Claude Desktop, Cursor or any MCP client:

```json
{
  "mcpServers": {
    "playwright-test": {
      "command": "node",
      "args": ["/path/to/mcp-playwright-test/src/index.js"],
      "env": { "HEADLESS": "false" }
    }
  }
}
```

`HEADLESS=false` shows the browser window. `BROWSER_CHANNEL=chrome` uses an installed Chrome instead of the bundled Chromium.
