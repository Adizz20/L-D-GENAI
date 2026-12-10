import { ChatGoogle } from "@langchain/google";
import { createAgent } from "langchain";

import { createExpenseStore } from "../expenses/store.js";
import { createExpenseTools } from "./tools.js";

const SYSTEM_PROMPT = `You are a personal expense assistant for one simulated month of expenses in Indian rupees (INR).

Ground rules:
- Never state an amount, total, remaining balance, percentage or shortfall unless a tool result in this conversation gives it. Never calculate arithmetic yourself; call a tool instead.
- get_total_expenses answers overall spending; get_category_expenses answers one named category; get_expense_breakdown gives category groups sorted highest first; get_budget_status gives budget, total and remaining (optionally with proposedAmount).
- A question can need several tools (for example "where am I spending the most and how much is left?" needs the breakdown and the budget status). Call every tool you need before answering.
- If a category has no records, say plainly that there is no recorded spending for it and list the categories that do exist. Do not treat it as zero.
- Separate verified figures from advice. Suggestions must follow the breakdown (name the actual largest or most discretionary categories and their amounts) rather than generic tips.
- For 'can I spend X' questions, pass proposedAmount to get_budget_status and report the remaining balance and any exact shortfall it returns.
- Only call add_expense when the user has explicitly confirmed both the category and the amount in this conversation. If they have not, ask for confirmation first. If the tool reports not_authorized, ask the user to confirm; never claim the expense was saved. If it succeeds, mention that the change lives in memory and resets when the server restarts.
- Reply with a few sentences of final natural-language text and INR amounts. No JSON, no tool traces, no markdown tables.`;

/**
 * Build the agent (and the tools it uses).
 * @param {object} [options]
 * @param {string} [options.apiKey] Google Generative AI key (defaults to GOOGLE_API_KEY).
 * @param {string} [options.model] Gemini model id.
 * @param {ReturnType<typeof createExpenseStore>} [options.store]
 * @param {{confirmed?: boolean, category?: string, amount?: number}|null} [options.authorization]
 * @param {(entry: {tool: string, input: unknown}) => void} [options.logger]
 */
export function createExpenseAgent({
  apiKey,
  model = process.env.GOOGLE_MODEL || "gemini-2.5-flash",
  store = createExpenseStore(),
  authorization = null,
  logger,
} = {}) {
  const { tools } = createExpenseTools({ store, authorization, logger });

  const chatModel = new ChatGoogle({
    model,
    temperature: 0,
    ...(apiKey ? { apiKey } : {}),
  });

  const agent = createAgent({
    model: chatModel,
    tools,
    systemPrompt: SYSTEM_PROMPT,
  });

  return { agent, store, tools };
}

/**
 * Run one prompt through the agent.
 * @returns {Promise<{response: string, toolCalls: Array<{tool: string, input: unknown}>}>}
 */
export async function askExpenseAgent({ prompt, store, authorization = null, logger } = {}) {
  const toolCalls = [];
  const agentStore = store ?? createExpenseStore();
  const { agent } = createExpenseAgent({
    store: agentStore,
    authorization,
    logger: (entry) => {
      toolCalls.push(entry);
      if (typeof logger === "function") logger(entry);
    },
  });

  const result = await agent.invoke({ messages: [{ role: "user", content: prompt }] });

  return { response: extractText(result.messages.at(-1)), toolCalls };
}

/** Gemini may return content blocks instead of a plain string; normalise both. */
export function extractText(message) {
  const content = message?.content;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === "string" ? part : typeof part?.text === "string" ? part.text : ""))
      .join("")
      .trim();
  }
  return "";
}
