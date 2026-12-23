import Anthropic from "@anthropic-ai/sdk";
import { callTool } from "./mcp.js";

export const MODEL = process.env.LLM_MODEL || "claude-opus-5-5";

const DEFAULT_SYSTEM =
  "You are a QA engineer testing a web app through browser tools. " +
  "Read the page before acting. When the goal is done, reply with a short summary.";

// Gives Claude a goal in plain English and lets it use the MCP browser tools until it is done.
// Returns the final text answer, the list of tool calls it made, why it stopped and the tokens used.
export async function runAgent(mcpClient, goal, { maxSteps = 15, system = DEFAULT_SYSTEM } = {}) {
  const anthropic = new Anthropic();

  // The MCP tool list already has names, descriptions and JSON schemas: pass them to Claude as-is.
  const { tools } = await mcpClient.listTools();
  const claudeTools = tools
    .filter((tool) => tool.name !== "browser_screenshot")
    .map((tool) => ({ name: tool.name, description: tool.description, input_schema: tool.inputSchema }));

  const messages = [{ role: "user", content: goal }];
  const toolCalls = [];
  const usage = { input: 0, output: 0 };

  for (let step = 0; step < maxSteps; step++) {
    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: "low" },
      system,
      tools: claudeTools,
      messages,
    });
    usage.input += response.usage.input_tokens;
    usage.output += response.usage.output_tokens;
    messages.push({ role: "assistant", content: response.content });

    if (response.stop_reason !== "tool_use") {
      const answer = response.content.filter((b) => b.type === "text").map((b) => b.text).join("\n");
      return { answer, toolCalls, stopReason: response.stop_reason, usage };
    }

    const results = [];
    for (const block of response.content) {
      if (block.type !== "tool_use") continue;
      toolCalls.push({ name: block.name, input: block.input });
      const result = await callTool(mcpClient, block.name, block.input);
      results.push({ type: "tool_result", tool_use_id: block.id, content: result.text, is_error: result.isError === true });
    }
    messages.push({ role: "user", content: results });
  }
  // Running out of steps is a result to be graded, not a crash.
  return { answer: "", toolCalls, stopReason: "max_steps", usage };
}
