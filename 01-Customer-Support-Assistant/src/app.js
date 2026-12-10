import express from 'express';
import { generateReply } from './gemini.js';
import { buildReplyPrompt } from './prompt.js';
import { validateReplyRequest } from './validate.js';

/**
 * Creates the Express app. `generate` is injectable so tests can run without
 * calling the model; production uses the Gemini client.
 */
export function createApp({ generate = generateReply } = {}) {
  const app = express();

  app.use(express.json({ limit: '32kb' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/support/reply', async (req, res) => {
    // Validate before spending a model call.
    const validated = validateReplyRequest(req.body);
    if (!validated.ok) {
      return res.status(400).json({ error: validated.error });
    }

    const prompt = buildReplyPrompt(validated.value);

    try {
      const response = await generate(prompt);
      const text = typeof response === 'string' ? response.trim() : '';

      if (!text) {
        return res
          .status(502)
          .json({ error: 'The support reply could not be generated. Please try again.' });
      }

      return res.status(200).json({ response: text });
    } catch (error) {
      console.error('[support/reply] model call failed:', error.message);
      return res
        .status(502)
        .json({ error: 'The support reply could not be generated. Please try again.' });
    }
  });

  app.use((req, res) => {
    res.status(404).json({ error: `No route for ${req.method} ${req.path}` });
  });

  // Express reports malformed JSON as a body-parser error.
  app.use((error, _req, res, _next) => {
    if (error?.type === 'entity.parse.failed' || error instanceof SyntaxError) {
      return res.status(400).json({ error: 'Request body must be valid JSON.' });
    }
    if (error?.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request body is too large.' });
    }
    console.error('[app] unhandled error:', error);
    return res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
