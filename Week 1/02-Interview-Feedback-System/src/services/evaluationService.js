import { getChatModel } from '../model.js';
import { buildMessages } from '../prompts/evaluationPrompt.js';
import { ConfigurationError } from '../config.js';
import { validateFeedback, formatFeedback } from './feedbackValidator.js';

/** Raised when the model returns nothing usable. */
export class EvaluationError extends Error {
  constructor(message, { cause } = {}) {
    super(message, { cause });
    this.name = 'EvaluationError';
  }
}

/** Safe message for any unusable model output. Never includes raw model text. */
const UNUSABLE_OUTPUT = 'The evaluation model returned an unexpected response.';

/**
 * Evaluate one candidate answer and return the final text only.
 *
 * The model output is validated before it is returned: a missing section, an
 * empty value, a malformed score or a verdict that contradicts the score all
 * fail here rather than reaching the client.
 *
 * @param {object} submission validated evaluation request
 * @param {{llm?: {invoke: Function}}} [options] test seam; defaults to the shared client
 * @returns {Promise<string>}
 */
export async function evaluateAnswer(submission, { llm } = {}) {
  const model = llm ?? getChatModel();
  const messages = buildMessages(submission);

  let aiMessage;
  try {
    // Plain invoke: this task needs evaluation, not tools, so no agent.
    aiMessage = await model.invoke(messages);
  } catch (error) {
    if (error instanceof ConfigurationError) throw error;
    throw new EvaluationError('The evaluation model could not be reached.', { cause: error });
  }

  const text = extractText(aiMessage);
  if (!text) {
    throw new EvaluationError('The evaluation model returned an empty response.');
  }

  const result = validateFeedback(text);
  if (!result.ok) {
    // Log the reason only: never the raw completion, prompt or key.
    console.error(`[evaluation] rejected model output: ${result.reason}`);
    throw new EvaluationError(UNUSABLE_OUTPUT);
  }

  return formatFeedback(result.feedback);
}

/**
 * An AIMessage is an object, not a string: `content` may be a string or an
 * array of content parts, and the provider may also expose `text`.
 */
export function extractText(message) {
  if (!message) return '';

  if (typeof message.text === 'string' && message.text.trim()) {
    return message.text.trim();
  }

  const { content } = message;
  if (typeof content === 'string') return content.trim();

  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part.text === 'string') return part.text;
        return '';
      })
      .join('')
      .trim();
  }

  return '';
}
