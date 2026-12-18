// E2E tests where Claude gets a goal in plain English and uses the MCP tools to reach it.
// We never trust what the model says: the final state is checked directly in the browser.
// These tests need ANTHROPIC_API_KEY and are skipped without it.
import { test, expect } from "@playwright/test";
import { runAgent } from "../helpers/agent.js";
import { callTool, connectToServer, demoAppUrl } from "../helpers/mcp.js";

test.skip(!process.env.ANTHROPIC_API_KEY, "Set ANTHROPIC_API_KEY to run the LLM tests");
test.setTimeout(180_000);

let client;

test.beforeEach(async () => {
  client = await connectToServer();
});

test.afterEach(async () => {
  await callTool(client, "browser_close");
  await client.close();
});

test("agent logs in and adds two tasks", async () => {
  const { toolCalls } = await runAgent(
    client,
    `Open ${demoAppUrl}. Log in with username "qa" and password "secret". ` +
      `Then add two tasks: "Review bug report" and "Run regression".`,
  );

  // Check the real page, not the model's answer.
  const list = await callTool(client, "browser_get_content", { selector: "#task-list" });
  expect(list.text).toContain("Review bug report");
  expect(list.text).toContain("Run regression");
  expect((await callTool(client, "browser_get_content", { selector: "#task-count" })).text).toBe("2 tasks");

  // The agent used the browser tools to get there.
  expect(toolCalls.map((c) => c.name)).toEqual(expect.arrayContaining(["browser_navigate", "browser_fill", "browser_click"]));
});

test("agent reports the error message of a failed login", async () => {
  const { answer } = await runAgent(
    client,
    `Open ${demoAppUrl} and try to log in with username "qa" and password "wrong". ` +
      `Reply with the exact error message shown on the page.`,
  );

  expect(answer).toContain("Invalid username or password");
  const error = await callTool(client, "browser_get_content", { selector: "#login-error" });
  expect(error.text).toBe("Invalid username or password");
});
