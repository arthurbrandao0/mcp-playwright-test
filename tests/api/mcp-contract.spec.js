// API tests for the MCP server itself: the tool list, the schemas and the error handling.
import { test, expect } from "@playwright/test";
import { callTool, connectToServer } from "../helpers/mcp.js";

let client;

test.beforeEach(async () => {
  client = await connectToServer();
});

test.afterEach(async () => {
  await client.close();
});

test("lists the six browser tools", async () => {
  const { tools } = await client.listTools();

  expect(tools.map((t) => t.name).sort()).toEqual([
    "browser_click",
    "browser_close",
    "browser_fill",
    "browser_get_content",
    "browser_navigate",
    "browser_screenshot",
  ]);
});

test("every tool has a description and an object input schema", async () => {
  const { tools } = await client.listTools();

  for (const tool of tools) {
    expect(tool.description, tool.name).toBeTruthy();
    expect(tool.inputSchema.type, tool.name).toBe("object");
  }
});

test("required parameters are declared in the schema", async () => {
  const { tools } = await client.listTools();
  const byName = Object.fromEntries(tools.map((t) => [t.name, t.inputSchema]));

  expect(byName.browser_navigate.required).toEqual(["url"]);
  expect(byName.browser_fill.required).toEqual(expect.arrayContaining(["selector", "value"]));
  expect(byName.browser_get_content.required ?? []).not.toContain("selector");
});

test("returns an error when a tool is called before opening a page", async () => {
  const result = await callTool(client, "browser_click", { selector: "#login-button" });

  expect(result.isError).toBe(true);
  expect(result.text).toContain("No page is open");
});

test("rejects a call with a missing required parameter", async () => {
  const result = await client
    .callTool({ name: "browser_navigate", arguments: {} })
    .catch((err) => ({ isError: true, content: [{ type: "text", text: err.message }] }));

  expect(result.isError).toBe(true);
});

test("rejects an unknown tool", async () => {
  const result = await client
    .callTool({ name: "browser_fly", arguments: {} })
    .catch((err) => ({ isError: true, content: [{ type: "text", text: err.message }] }));

  expect(result.isError).toBe(true);
});

test("closing with no browser open is safe", async () => {
  const result = await callTool(client, "browser_close");

  expect(result.isError).toBeFalsy();
  expect(result.text).toBe("No browser was open.");
});
