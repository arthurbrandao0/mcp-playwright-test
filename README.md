# mcp-playwright-test

Servidor **MCP (Model Context Protocol)** de teste em **JavaScript (Node.js ESM)** com **Playwright** para automação básica de navegador via `stdio`.

## Ferramentas disponíveis

| Tool | Descrição |
| :--- | :--- |
| `browser_navigate` | Abre uma URL no Chromium (inicia o navegador automaticamente) e retorna URL final, status e título. |
| `browser_click` | Clica em um elemento usando seletor CSS ou Playwright. |
| `browser_fill` | Preenche um `input` ou `textarea` com o valor informado. |
| `browser_get_content` | Extrai texto visível (`text`) ou HTML (`html`) da página inteira ou de um seletor específico. |
| `browser_screenshot` | Captura screenshot PNG (retorna imagem no MCP e opcionalmente salva em disco). |
| `browser_close` | Fecha a sessão ativa do navegador e libera recursos. |

## Instalação

```bash
npm install
npm run install-browsers
```

## Execução e teste

Para validar todas as ferramentas ponta a ponta via cliente MCP:

```bash
npm test
```

Para iniciar o servidor MCP manualmente (transporte `stdio`):

```bash
npm start
```

> **Dica:** por padrão o Chromium roda em modo headless (`HEADLESS=true`). Para ver a janela do navegador durante os testes, defina `HEADLESS=false`.

## Configuração em clientes MCP

Exemplo para adicionar no seu arquivo de configuração MCP (ex.: Antigravity, Claude Desktop ou Cursor):

```json
{
  "mcpServers": {
    "playwright-test": {
      "command": "node",
      "args": ["C:/caminho/para/mcp-playwright-test/src/index.js"],
      "env": {
        "HEADLESS": "true"
      }
    }
  }
}
```
