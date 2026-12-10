import "dotenv/config";
import { createApp } from "./app.js";
import { createDefaultAgent } from "./agent.js";

const PORT = Number(process.env.PORT ?? 3002);

function logToolCall(event) {
  const status = event.ok ? "ok" : "failed";
  const preview = String(event.output ?? "").slice(0, 240);
  console.log(
    `[tool] ${event.name} (${status}, ${event.durationMs}ms) args=${JSON.stringify(event.args)} -> ${preview}`
  );
}

try {
  const agent = createDefaultAgent({ onToolCall: logToolCall });
  console.log(`[ready] shopping advisor tools: ${agent.tools.join(", ")}`);

  const app = createApp({ agent });
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[ready] listening on http://0.0.0.0:${PORT}`);
    console.log(`[ready] POST http://localhost:${PORT}/shopping/chat`);
  });
} catch (error) {
  console.error(`[fatal] ${error.message}`);
  process.exit(1);
}
