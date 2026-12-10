import "dotenv/config";

import { createApp } from "./app.js";

const port = Number(process.env.PORT ?? 3000);
const app = createApp();

app.listen(port, "0.0.0.0", () => {
  console.log(`Expense assistant listening on http://localhost:${port}`);
  console.log(`POST /expenses/chat  {"prompt":"How much have I spent?"}`);
});
