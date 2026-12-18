# MCP Playwright Test

[![Tests](https://github.com/arthurbrandao0/mcp-playwright-test/actions/workflows/tests.yml/badge.svg)](https://github.com/arthurbrandao0/mcp-playwright-test/actions/workflows/tests.yml)

An **MCP (Model Context Protocol) server** that gives an LLM a real browser through **Playwright**, plus a test suite that checks it at two levels:

| Layer | What is tested | Needs an API key? |
|-------|----------------|-------------------|
| **API** | The MCP server contract: tool list, input schemas, required fields, error handling | No |
| **E2E (scripted)** | A demo app driven step by step through the MCP tools: login, add task, error message, screenshot | No |
| **E2E (LLM agent)** | Claude receives a goal in plain English, uses the MCP tools to reach it, and the test checks the real page state | Yes (`ANTHROPIC_API_KEY`) |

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
├── tests/
│   ├── api/                # MCP contract tests
│   ├── e2e/
│   │   ├── mcp-browser.spec.js   # scripted flows through the MCP tools
│   │   └── llm-agent.spec.js     # Claude drives the browser through MCP
│   └── helpers/
│       ├── mcp.js          # starts the server and calls tools
│       └── agent.js        # simple agent loop: Claude + MCP tools
├── playwright.config.js    # projects "api" and "e2e"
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
npm run report
```

To run the LLM tests:

```bash
export ANTHROPIC_API_KEY=...        # optional: LLM_MODEL to choose another Claude model
npm run test:e2e
```

In CI, add `ANTHROPIC_API_KEY` as a repository secret to enable them.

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
