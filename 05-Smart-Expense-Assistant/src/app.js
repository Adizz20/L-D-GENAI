import express from "express";

import { askExpenseAgent } from "./agent/expenseAgent.js";
import { createExpenseStore } from "./expenses/store.js";

const MAX_PROMPT_LENGTH = 500;

/**
 * Build the HTTP app.
 * @param {object} [options]
 * @param {ReturnType<typeof createExpenseStore>} [options.store] Shared in-memory store.
 * @param {typeof askExpenseAgent} [options.agentRunner] Injectable agent call (tests).
 * @param {string|undefined} [options.apiKey] Google API key; missing => 503.
 */
export function createApp({
  store = createExpenseStore(),
  agentRunner = askExpenseAgent,
  apiKey = process.env.GOOGLE_API_KEY,
} = {}) {
  const app = express();
  app.use(express.json({ limit: "16kb" }));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", agentConfigured: Boolean(apiKey), currency: "INR" });
  });

  app.post("/expenses/chat", async (req, res) => {
    const prompt = req.body?.prompt;

    if (typeof prompt !== "string" || prompt.trim().length === 0) {
      return res.status(400).json({
        error: "invalid_prompt",
        message: "`prompt` must be a non-empty string.",
      });
    }

    if (prompt.length > MAX_PROMPT_LENGTH) {
      return res.status(400).json({
        error: "invalid_prompt",
        message: `\`prompt\` must be at most ${MAX_PROMPT_LENGTH} characters.`,
      });
    }

    let authorization = null;
    if (req.body?.confirmExpense !== undefined) {
      const confirm = req.body.confirmExpense;
      const valid =
        confirm &&
        typeof confirm === "object" &&
        typeof confirm.category === "string" &&
        confirm.category.trim().length > 0 &&
        typeof confirm.amount === "number" &&
        Number.isFinite(confirm.amount) &&
        confirm.amount > 0;

      if (!valid) {
        return res.status(400).json({
          error: "invalid_confirmation",
          message: "`confirmExpense` requires a non-empty `category` and a positive `amount`.",
        });
      }

      // This is the user's explicit authorization for a write. It is the only
      // way add_expense can succeed, and it is checked in application code.
      authorization = { confirmed: true, category: confirm.category.trim(), amount: confirm.amount };
    }

    if (!apiKey) {
      return res.status(503).json({
        error: "agent_unavailable",
        message:
          "The assistant is not configured: set GOOGLE_API_KEY (Google AI Studio) in the environment and restart the server.",
      });
    }

    try {
      const { response, toolCalls } = await agentRunner({
        prompt: prompt.trim(),
        store,
        authorization,
        logger: (entry) => {
          console.log(`[tool] ${entry.tool} ${JSON.stringify(entry.input)}`);
        },
      });

      if (!response) {
        return res.status(502).json({
          error: "empty_response",
          message: "The assistant returned no final text. Please rephrase the question.",
        });
      }

      // Return only the final natural-language text — no agent history.
      return res.json({ response });
    } catch (error) {
      console.error("[agent error]", error?.message ?? error);
      return res.status(502).json({
        error: "agent_error",
        message: "The assistant could not complete that request. Please try again.",
      });
    }
  });

  app.use((_req, res) => {
    res.status(404).json({ error: "not_found" });
  });

  app.use((error, _req, res, _next) => {
    if (error?.type === "entity.parse.failed") {
      return res.status(400).json({ error: "invalid_json", message: "Request body must be valid JSON." });
    }
    console.error("[server error]", error?.message ?? error);
    return res.status(500).json({ error: "internal_error" });
  });

  return app;
}
