import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverPath = path.resolve(__dirname, "../src/index.js");

const TEST_HTML = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <title>Teste MCP Playwright</title>
  </head>
  <body>
    <h1>MCP Playwright Smoke Test</h1>
    <input id="name" type="text" placeholder="Seu nome" />
    <button id="greet" type="button">Saudar</button>
    <p id="output">Aguardando...</p>
    <script>
      document.getElementById("greet").addEventListener("click", () => {
        const name = document.getElementById("name").value || "Mundo";
        document.getElementById("output").textContent = "Olá, " + name + "!";
      });
    </script>
  </body>
</html>`;

async function run() {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [serverPath],
    env: { ...process.env, HEADLESS: "true" },
  });

  const client = new Client({
    name: "mcp-playwright-smoke-client",
    version: "0.1.0",
  });

  await client.connect(transport);

  try {
    const { tools } = await client.listTools();
    const toolNames = tools.map((t) => t.name).sort();
    console.log("Tools registradas:", toolNames);

    for (const expected of [
      "browser_navigate",
      "browser_click",
      "browser_fill",
      "browser_get_content",
      "browser_screenshot",
      "browser_close",
    ]) {
      assert.ok(toolNames.includes(expected), `Tool ausente: ${expected}`);
    }

    const dataUrl = `data:text/html;charset=utf-8,${encodeURIComponent(TEST_HTML)}`;

    const navResult = await client.callTool({
      name: "browser_navigate",
      arguments: { url: dataUrl },
    });
    assert.ok(!navResult.isError, "browser_navigate falhou");
    assert.match(navResult.content[0].text, /Teste MCP Playwright/);

    const fillResult = await client.callTool({
      name: "browser_fill",
      arguments: { selector: "#name", value: "Arthur" },
    });
    assert.ok(!fillResult.isError, "browser_fill falhou");

    const clickResult = await client.callTool({
      name: "browser_click",
      arguments: { selector: "#greet" },
    });
    assert.ok(!clickResult.isError, "browser_click falhou");

    const contentResult = await client.callTool({
      name: "browser_get_content",
      arguments: { selector: "#output", format: "text" },
    });
    assert.ok(!contentResult.isError, "browser_get_content falhou");
    assert.equal(contentResult.content[0].text.trim(), "Olá, Arthur!");

    const shotResult = await client.callTool({
      name: "browser_screenshot",
      arguments: { fullPage: false },
    });
    assert.ok(!shotResult.isError, "browser_screenshot falhou");
    const imageBlock = shotResult.content.find((c) => c.type === "image");
    assert.ok(imageBlock, "Screenshot não retornou bloco de imagem");
    assert.equal(imageBlock.mimeType, "image/png");
    assert.ok(imageBlock.data.length > 100, "Imagem base64 vazia");

    const closeResult = await client.callTool({
      name: "browser_close",
      arguments: {},
    });
    assert.ok(!closeResult.isError, "browser_close falhou");

    console.log("Smoke test concluído com sucesso! Todas as 6 tools funcionaram.");
  } finally {
    await client.close();
  }
}

run().catch((err) => {
  console.error("Smoke test falhou:", err);
  process.exit(1);
});
