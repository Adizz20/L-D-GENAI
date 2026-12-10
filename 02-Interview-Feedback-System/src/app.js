import express from 'express';
import { createInterviewRouter } from './routes/interview.js';

/** `evaluator` is a test seam; production uses the default evaluation service. */
export function createApp({ evaluator } = {}) {
  const app = express();

  app.use(express.json({ limit: '100kb' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/interview', createInterviewRouter({ evaluator }));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found.' });
  });

  // Malformed JSON and anything unexpected lands here.
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
      return res.status(400).json({ error: 'Request body must be valid JSON.' });
    }
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request body is too large.' });
    }
    console.error('[unhandled]', err);
    return res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
