import express from "express";
import { z } from "zod";

const chatRequestSchema = z.object({
  prompt: z.string().trim().min(1, "prompt must be a non-empty string").max(2000)
});

/**
 * Create the Express app.
 * @param {{ agent: { invoke: (prompt: string) => Promise<string> }, logger?: Console }} deps
 */
export function createApp({ agent, logger = console }) {
  if (!agent || typeof agent.invoke !== "function") {
    throw new Error("createApp requires an agent with an invoke(prompt) method");
  }

  const app = express();
  app.use(express.json({ limit: "64kb" }));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", tools: agent.tools ?? [] });
  });

  app.post("/shopping/chat", async (req, res) => {
    const parsed = chatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Invalid request body",
        details: parsed.error.issues.map((issue) => ({
          field: issue.path.join(".") || "prompt",
          message: issue.message
        }))
      });
    }

    const { prompt } = parsed.data;
    try {
      const response = await agent.invoke(prompt);
      if (typeof response !== "string" || response.trim() === "") {
        logger.error("[error] agent produced no final text");
        return res.status(502).json({ error: "The advisor could not produce an answer. Please try again." });
      }
      return res.json({ response: response.trim() });
    } catch (error) {
      logger.error("[error]", error?.message ?? error);
      return res.status(502).json({
        error: "The advisor is temporarily unavailable. Please try again.",
        detail: error?.message ?? "unknown upstream error"
      });
    }
  });

  app.use((req, res) => {
    res.status(404).json({ error: `No route for ${req.method} ${req.path}` });
  });

  return app;
}
