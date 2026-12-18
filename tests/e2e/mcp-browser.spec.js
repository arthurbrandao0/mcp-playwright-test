// E2E tests that drive the demo app through the MCP tools, step by step, like a scripted client.
import { test, expect } from "@playwright/test";
import { callTool, connectToServer, demoAppUrl } from "../helpers/mcp.js";

let client;

test.beforeEach(async () => {
  client = await connectToServer();
  const result = await callTool(client, "browser_navigate", { url: demoAppUrl });
  expect(JSON.parse(result.text).title).toBe("QA Demo App");
});

test.afterEach(async () => {
  await callTool(client, "browser_close");
  await client.close();
});

async function login(username, password) {
  await callTool(client, "browser_fill", { selector: "#username", value: username });
  await callTool(client, "browser_fill", { selector: "#password", value: password });
  await callTool(client, "browser_click", { selector: "#login-button" });
}

test("logs in and adds a task", async () => {
  await login("qa", "secret");
  expect((await callTool(client, "browser_get_content", { selector: "#welcome" })).text).toBe("Welcome, qa!");

  await callTool(client, "browser_fill", { selector: "#new-task", value: "Write test plan" });
  await callTool(client, "browser_click", { selector: "#add-task" });

  expect((await callTool(client, "browser_get_content", { selector: "#task-list" })).text).toContain("Write test plan");
  expect((await callTool(client, "browser_get_content", { selector: "#task-count" })).text).toBe("1 task");
});

test("shows an error for a wrong password", async () => {
  await login("qa", "wrong");

  const error = await callTool(client, "browser_get_content", { selector: "#login-error" });
  expect(error.text).toBe("Invalid username or password");
});

test("returns a PNG screenshot", async () => {
  const result = await client.callTool({ name: "browser_screenshot", arguments: {} });
  const image = result.content.find((c) => c.type === "image");

  expect(image.mimeType).toBe("image/png");
  expect(Buffer.from(image.data, "base64").subarray(1, 4).toString()).toBe("PNG");
});

test("returns an error for a selector that does not exist", async () => {
  const result = await callTool(client, "browser_click", { selector: "#does-not-exist" });

  expect(result.isError).toBe(true);
});
