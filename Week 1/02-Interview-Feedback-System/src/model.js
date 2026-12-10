import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { config, ConfigurationError } from './config.js';

/**
 * The model is a long-lived, reusable client: it is created once and shared by
 * every request. It is created lazily so the app can boot (and validate input)
 * even when no API key is configured yet.
 *
 * @type {ChatGoogleGenerativeAI | null}
 */
let chatModel = null;

export function getChatModel() {
  if (chatModel) return chatModel;

  if (!config.apiKey) {
    throw new ConfigurationError(
      'GEMINI_API_KEY is not set. Copy .env.example to .env and add your key.',
    );
  }

  chatModel = new ChatGoogleGenerativeAI({
    apiKey: config.apiKey,
    model: config.model,
    temperature: config.temperature,
    maxRetries: 2,
  });

  return chatModel;
}

/** Test helper: forget the cached client (e.g. after changing configuration). */
export function resetChatModel() {
  chatModel = null;
}
