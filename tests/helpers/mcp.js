import path from "node:path";
import { pathToFileURL } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

// URL of the local demo app used as the system under test.
export const demoAppUrl = pathToFileURL(path.resolve("demo-app/index.html")).href;

// Starts the MCP server as a child process and connects a client to it.
export async function connectToServer() {
  const client = new Client({ name: "test-client", version: "1.0.0" });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [path.resolve("src/index.js")],
      env: { ...process.env, HEADLESS: "true" },
      stderr: "ignore",
    }),
  );
  return client;
}

// Calls a tool and returns its first text block (or the whole result for images).
export async function callTool(client, name, args = {}) {
  const result = await client.callTool({ name, arguments: args });
  return { ...result, text: result.content.find((c) => c.type === "text")?.text ?? "" };
}
