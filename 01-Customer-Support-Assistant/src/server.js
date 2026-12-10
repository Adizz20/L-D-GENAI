import 'dotenv/config';
import { createApp } from './app.js';

const port = Number.parseInt(process.env.PORT ?? '3000', 10);

if (!process.env.GEMINI_API_KEY) {
  console.warn(
    'GEMINI_API_KEY is not set. Requests to /support/reply will fail with HTTP 502 until it is configured.',
  );
}

console.log(`Using Gemini model: ${process.env.GEMINI_MODEL || 'gemini-2.5-flash'}`);

createApp().listen(port, '0.0.0.0', () => {
  console.log(`Support API listening on http://localhost:${port}`);
  console.log('POST /support/reply');
});
