import { Router } from 'express';
import { evaluateAnswer, EvaluationError } from '../services/evaluationService.js';
import { ConfigurationError } from '../config.js';

export const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'];
const REQUIRED_FIELDS = ['topic', 'difficulty', 'question', 'candidateAnswer'];

function asTrimmedString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Validate the body before any model call. Returns `{ value }` or `{ errors }`.
 * Whitespace-only strings count as empty.
 */
export function validateSubmission(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: ['Request body must be a JSON object.'] };
  }

  const errors = [];
  const value = {};

  for (const field of REQUIRED_FIELDS) {
    const trimmed = asTrimmedString(body[field]);
    if (!trimmed) {
      errors.push(`"${field}" is required and must be a non-empty string.`);
    }
    value[field] = trimmed;
  }

  // difficulty is the one field with an allowed set; normalise its casing.
  if (value.difficulty) {
    const normalised = value.difficulty.toLowerCase();
    if (!DIFFICULTIES.includes(normalised)) {
      errors.push(`"difficulty" must be one of: ${DIFFICULTIES.join(', ')}.`);
    } else {
      value.difficulty = normalised;
    }
  }

  if (body.referenceAnswer !== undefined && body.referenceAnswer !== null) {
    if (typeof body.referenceAnswer !== 'string') {
      errors.push('"referenceAnswer" must be a string when provided.');
    } else if (body.referenceAnswer.trim()) {
      value.referenceAnswer = body.referenceAnswer.trim();
    }
  }

  return errors.length ? { errors } : { value };
}

/**
 * Build the interview router. `evaluator` defaults to the real service and is
 * only overridden by tests.
 *
 * @param {{evaluator?: Function}} [options]
 */
export function createInterviewRouter({ evaluator = evaluateAnswer } = {}) {
  const router = Router();

  router.post('/evaluate', async (req, res, next) => {
    const { value, errors } = validateSubmission(req.body);
    if (errors) {
      return res.status(400).json({ error: 'Invalid request.', details: errors });
    }

    try {
      const response = await evaluator(value);
      return res.status(200).json({ response });
    } catch (error) {
      if (error instanceof ConfigurationError) {
        return res.status(503).json({ error: error.message });
      }
      if (error instanceof EvaluationError) {
        req.log?.error?.(error);
        return res.status(502).json({ error: error.message });
      }
      return next(error);
    }
  });

  return router;
}

const router = createInterviewRouter();

export default router;
