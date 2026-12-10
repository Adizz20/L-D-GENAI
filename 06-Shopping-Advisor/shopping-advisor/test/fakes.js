import { AIMessage, HumanMessage, ToolMessage } from "@langchain/core/messages";
import { z } from "zod";

/**
 * Minimal scripted chat model. It implements the only surface the agent needs:
 * bindTools() -> { invoke(messages) }. This keeps agent-orchestration tests
 * deterministic and free of API keys while exercising the real tool loop.
 *
 * `router(messages, tools)` must return either:
 *   { toolCalls: [{ name, args }] }  or  { text: "..." }
 */
export function createFakeModel(router) {
  let registeredTools = [];
  return {
    bindTools(tools) {
      registeredTools = tools;
      return {
        async invoke(messages) {
          const decision = await router(messages, tools);
          if (decision.toolCalls) {
            return new AIMessage({
              content: "",
              tool_calls: decision.toolCalls.map((call, index) => ({
                ...call,
                id: call.id ?? `call_${index}_${Date.now()}`
              }))
            });
          }
          return new AIMessage({ content: decision.text ?? "" });
        }
      };
    },
    get tools() {
      return registeredTools;
    }
  };
}

/** Create a fake Tavily-like tool so we can prove whether it was used. */
export function createFakeWebSearchTool(calls) {
  return {
    name: "web_search",
    description: "Fake external search for tests.",
    schema: z.object({ query: z.string() }),
    async invoke({ query }) {
      calls.push(query);
      return JSON.stringify({
        query,
        results: [
          {
            title: "ASUS Vivobook 16GB listing",
            url: "https://example.com/asus-vivobook-16gb",
            content: "External listing price INR 52,990. Configuration not confirmed."
          }
        ]
      });
    }
  };
}

/** Tool outputs, in call order, as parsed JSON. */
export function toolResults(messages) {
  return messages.filter((m) => m instanceof ToolMessage).map((m) => JSON.parse(m.content));
}

export { AIMessage, HumanMessage, ToolMessage };
