import { createApp } from './app.js';
import { config } from './config.js';

const app = createApp();

app.listen(config.port, () => {
  console.log(`Interview evaluator listening on http://localhost:${config.port}`);
  if (!config.apiKey) {
    console.warn('GEMINI_API_KEY is not set — /interview/evaluate will answer 503 until it is.');
  }
  console.log(`Model: ${config.model}`);
});
