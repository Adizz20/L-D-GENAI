import express from "express";
import { askUniversityHelpdesk } from "./agent/universityHelpdeskAgent.js";

const MAX_PROMPT_LENGTH = 1000;

export const app = express();

app.use(express.json({ limit: "16kb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.post("/helpdesk/chat", async (req, res) => {
  const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";

  if (!prompt) {
    return res.status(400).json({ error: "A non-empty 'prompt' string is required." });
  }
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return res
      .status(400)
      .json({ error: `The 'prompt' must be ${MAX_PROMPT_LENGTH} characters or fewer.` });
  }

  try {
    const response = await askUniversityHelpdesk(prompt);

    if (!response) {
      console.error("[helpdesk] agent returned an empty final message");
      return res.status(502).json({ error: "The helpdesk agent returned no answer. Please try again." });
    }

    return res.json({ response });
  } catch (error) {
    // Details stay in the server log; the client only gets a generic message.
    console.error("[helpdesk] request failed:", error?.message ?? error);
    return res
      .status(502)
      .json({ error: "The helpdesk agent is unavailable right now. Please try again later." });
  }
});

app.use((_req, res) => {
  res.status(404).json({ error: "Not found." });
});

app.use((error, _req, res, _next) => {
  console.error("[helpdesk] middleware error:", error?.message ?? error);
  res.status(400).json({ error: "Invalid request body." });
});

export default app;
