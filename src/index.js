#!/usr/bin/env node
// MCP server that lets an LLM (or any MCP client) control a browser with Playwright.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { browserSession } from "./browser.js";

const server = new McpServer({ name: "mcp-playwright-test", version: "1.0.0" });

const text = (message) => ({ content: [{ type: "text", text: message }] });
const error = (err) => ({
  isError: true,
  content: [{ type: "text", text: `Error: ${err instanceof Error ? err.message : err}` }],
});

// Wraps each tool so any exception becomes an MCP error result instead of crashing the server.
function addTool(name, description, inputSchema, handler) {
  server.registerTool(name, { description, inputSchema }, async (args) => {
    try {
      return await handler(args);
    } catch (err) {
      return error(err);
    }
  });
}

addTool(
  "browser_navigate",
  "Open a URL and return the final URL, HTTP status and page title.",
  { url: z.string().min(1).describe("Full URL, e.g. https://example.com") },
  async ({ url }) => {
    const page = await browserSession.ensurePage();
    const response = await page.goto(url, { waitUntil: "domcontentloaded" });
    return text(
      JSON.stringify({ url: page.url(), status: response?.status() ?? null, title: await page.title() }),
    );
  },
);

addTool(
  "browser_click",
  "Click an element on the current page.",
  { selector: z.string().min(1).describe("CSS or Playwright selector, e.g. #submit or text=Sign in") },
  async ({ selector }) => {
    const page = browserSession.getActivePage();
    await page.locator(selector).first().click({ timeout: 5000 });
    return text(`Clicked "${selector}".`);
  },
);

addTool(
  "browser_fill",
  "Type a value into an input or textarea on the current page.",
  {
    selector: z.string().min(1).describe("Selector of the input, e.g. #username"),
    value: z.string().describe("Text to type"),
  },
  async ({ selector, value }) => {
    const page = browserSession.getActivePage();
    await page.locator(selector).first().fill(value, { timeout: 5000 });
    return text(`Filled "${selector}".`);
  },
);

addTool(
  "browser_get_content",
  "Return the visible text of the page, or of one element when a selector is given.",
  { selector: z.string().optional().describe("Optional selector to read only one element") },
  async ({ selector }) => {
    const page = browserSession.getActivePage();
    const content = await page.locator(selector ?? "body").first().innerText({ timeout: 5000 });
    return text(content);
  },
);

addTool(
  "browser_screenshot",
  "Take a PNG screenshot of the current page.",
  {},
  async () => {
    const page = browserSession.getActivePage();
    const buffer = await page.screenshot({ type: "png" });
    return { content: [{ type: "image", data: buffer.toString("base64"), mimeType: "image/png" }] };
  },
);

addTool("browser_close", "Close the browser.", {}, async () => {
  const closed = await browserSession.close();
  return text(closed ? "Browser closed." : "No browser was open.");
});

async function shutdown() {
  await browserSession.close();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

await server.connect(new StdioServerTransport());
console.error("mcp-playwright-test running on stdio");
