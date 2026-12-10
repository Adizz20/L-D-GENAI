import express from "express";
import { validateProfile } from "./validation.js";
import { analyzeCareer } from "./agent.js";
import { ApiError } from "./errors.js";

const app = express();

app.use(express.json({ limit: "32kb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.post("/career/analyze", async (req, res) => {
  const validation = validateProfile(req.body);
  if (!validation.ok) {
    return res.status(400).json({
      error: "Validation failed",
      details: validation.errors,
    });
  }

  try {
    const { response } = await analyzeCareer(validation.value);
    return res.status(200).json({ response });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.status).json({ error: error.message });
    }
    console.error("Unexpected error in /career/analyze:", error);
    return res.status(500).json({ error: "Internal server error." });
  }
});

// Malformed JSON bodies should be a 400, not a 500.
app.use((error, _req, res, _next) => {
  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Request body must be valid JSON." });
  }
  if (error?.type === "entity.too.large") {
    return res.status(413).json({ error: "Request body is too large." });
  }
  console.error("Unhandled middleware error:", error);
  return res.status(500).json({ error: "Internal server error." });
});

export default app;
