import "dotenv/config";
import app from "./app.js";

const port = Number(process.env.PORT) || 3000;

app.listen(port, () => {
  console.log(`[helpdesk] listening on http://localhost:${port}`);
  if (!process.env.GOOGLE_API_KEY && !process.env.GEMINI_API_KEY) {
    console.warn("[helpdesk] warning: no GOOGLE_API_KEY / GEMINI_API_KEY set; chat requests will fail.");
  }
});
