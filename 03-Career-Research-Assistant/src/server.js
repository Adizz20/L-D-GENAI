import "dotenv/config";
import app from "./app.js";

const port = Number(process.env.PORT) || 3000;

app.listen(port, "0.0.0.0", () => {
  console.log(`Career research assistant listening on http://localhost:${port}`);
  if (!process.env.GOOGLE_API_KEY) {
    console.warn("GOOGLE_API_KEY is not set; /career/analyze will return 503 until it is configured.");
  }
  if (!process.env.TAVILY_API_KEY) {
    console.warn("TAVILY_API_KEY is not set; /career/analyze will return 503 until it is configured.");
  }
});
