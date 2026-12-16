#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { browserSession } from "./browser.js";

const server = new McpServer({
  name: "mcp-playwright-test",
  version: "0.1.0",
});

function formatError(error) {
  const message = error instanceof Error ? error.message : String(error);
  return {
    isError: true,
    content: [{ type: "text", text: `Erro: ${message}` }],
  };
}

server.registerTool(
  "browser_navigate",
  {
    title: "Navegar para URL",
    description:
      "Abre uma URL no navegador Playwright (inicia o Chromium automaticamente se necessário) e retorna URL final, status HTTP e título da página.",
    inputSchema: {
      url: z
        .string()
        .min(1)
        .describe("URL completa para abrir (ex.: https://example.com)"),
      waitUntil: z
        .enum(["load", "domcontentloaded", "networkidle"])
        .optional()
        .default("domcontentloaded")
        .describe("Condição de carregamento da página"),
      timeout: z
        .number()
        .int()
        .positive()
        .optional()
        .default(30000)
        .describe("Timeout em milissegundos"),
    },
  },
  async ({ url, waitUntil, timeout }) => {
    try {
      const page = await browserSession.ensurePage();
      const response = await page.goto(url, { waitUntil, timeout });
      const title = await page.title();
      const finalUrl = page.url();
      const status = response ? response.status() : "N/A";

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              { url: finalUrl, status, title },
              null,
              2
            ),
          },
        ],
      };
    } catch (error) {
      return formatError(error);
    }
  }
);

server.registerTool(
  "browser_click",
  {
    title: "Clicar em elemento",
    description: "Clica em um elemento da página atual usando um seletor Playwright/CSS.",
    inputSchema: {
      selector: z
        .string()
        .min(1)
        .describe("Seletor CSS ou Playwright (ex.: #submit, button:has-text('Entrar'))"),
      timeout: z
        .number()
        .int()
        .positive()
        .optional()
        .default(10000)
        .describe("Timeout em milissegundos"),
    },
  },
  async ({ selector, timeout }) => {
    try {
      const page = browserSession.getActivePage();
      await page.locator(selector).first().click({ timeout });
      const title = await page.title();

      return {
        content: [
          {
            type: "text",
            text: `Clique executado em "${selector}". URL atual: ${page.url()} | Título: ${title}`,
          },
        ],
      };
    } catch (error) {
      return formatError(error);
    }
  }
);

server.registerTool(
  "browser_fill",
  {
    title: "Preencher campo",
    description: "Preenche um campo de texto (input ou textarea) na página atual.",
    inputSchema: {
      selector: z
        .string()
        .min(1)
        .describe("Seletor do input/textarea (ex.: input[name='email'])"),
      value: z.string().describe("Texto a ser preenchido no campo"),
      timeout: z
        .number()
        .int()
        .positive()
        .optional()
        .default(10000)
        .describe("Timeout em milissegundos"),
    },
  },
  async ({ selector, value, timeout }) => {
    try {
      const page = browserSession.getActivePage();
      await page.locator(selector).first().fill(value, { timeout });

      return {
        content: [
          {
            type: "text",
            text: `Campo "${selector}" preenchido com sucesso.`,
          },
        ],
      };
    } catch (error) {
      return formatError(error);
    }
  }
);

server.registerTool(
  "browser_get_content",
  {
    title: "Ler conteúdo da página",
    description:
      "Extrai o texto visível ou HTML da página atual inteira ou de um elemento específico.",
    inputSchema: {
      selector: z
        .string()
        .optional()
        .describe("Seletor opcional para extrair apenas um trecho específico"),
      format: z
        .enum(["text", "html"])
        .optional()
        .default("text")
        .describe("Formato de retorno: texto visível ('text') ou HTML ('html')"),
      maxLength: z
        .number()
        .int()
        .positive()
        .optional()
        .default(20000)
        .describe("Limite máximo de caracteres retornados"),
    },
  },
  async ({ selector, format, maxLength }) => {
    try {
      const page = browserSession.getActivePage();
      let content;

      if (selector) {
        const locator = page.locator(selector).first();
        content =
          format === "html"
            ? await locator.innerHTML()
            : await locator.innerText();
      } else {
        content =
          format === "html"
            ? await page.content()
            : await page.locator("body").innerText();
      }

      const truncated = content.length > maxLength;
      const output = truncated
        ? `${content.slice(0, maxLength)}\n\n[... truncado em ${maxLength} caracteres de ${content.length}]`
        : content;

      return {
        content: [{ type: "text", text: output }],
      };
    } catch (error) {
      return formatError(error);
    }
  }
);

server.registerTool(
  "browser_screenshot",
  {
    title: "Tirar screenshot",
    description:
      "Captura um screenshot PNG da página atual ou de um elemento específico, retornando a imagem no MCP e opcionalmente salvando em disco.",
    inputSchema: {
      fullPage: z
        .boolean()
        .optional()
        .default(false)
        .describe("Capturar a página inteira com scroll"),
      selector: z
        .string()
        .optional()
        .describe("Seletor opcional para capturar apenas um elemento"),
      savePath: z
        .string()
        .optional()
        .describe("Caminho opcional para salvar o PNG em disco"),
    },
  },
  async ({ fullPage, selector, savePath }) => {
    try {
      const page = browserSession.getActivePage();
      const buffer = selector
        ? await page.locator(selector).first().screenshot({ type: "png" })
        : await page.screenshot({ type: "png", fullPage });

      let savedMessage = "";
      if (savePath) {
        const resolvedPath = path.resolve(savePath);
        await fs.mkdir(path.dirname(resolvedPath), { recursive: true });
        await fs.writeFile(resolvedPath, buffer);
        savedMessage = ` Salvo em: ${resolvedPath}`;
      }

      return {
        content: [
          {
            type: "image",
            data: buffer.toString("base64"),
            mimeType: "image/png",
          },
          {
            type: "text",
            text: `Screenshot capturado (${buffer.length} bytes).${savedMessage}`,
          },
        ],
      };
    } catch (error) {
      return formatError(error);
    }
  }
);

server.registerTool(
  "browser_close",
  {
    title: "Fechar navegador",
    description: "Fecha a sessão ativa do navegador Playwright e libera memória.",
    inputSchema: {},
  },
  async () => {
    try {
      const closed = await browserSession.close();
      return {
        content: [
          {
            type: "text",
            text: closed
              ? "Sessão do navegador fechada com sucesso."
              : "Nenhuma sessão de navegador estava aberta.",
          },
        ],
      };
    } catch (error) {
      return formatError(error);
    }
  }
);

async function shutdown() {
  await browserSession.close();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("mcp-playwright-test iniciado via stdio");
}

main().catch(async (error) => {
  console.error("Falha ao iniciar servidor MCP:", error);
  await browserSession.close();
  process.exit(1);
});
