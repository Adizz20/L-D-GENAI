import { GoogleGenAI } from '@google/genai';

// A single client is created once per process and reused across requests.
let client = null;

export function getGeminiClient() {
  if (client) return client;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '') {
    throw new Error('GEMINI_API_KEY is not configured.');
  }

  client = new GoogleGenAI({ apiKey });
  return client;
}

export function getModelName() {
  return process.env.GEMINI_MODEL || 'gemini-2.5-flash';
}

/**
 * Sends a prompt to Gemini and returns the trimmed reply text.
 * Throws if the SDK call fails or the model returns nothing usable.
 */
export async function generateReply(prompt) {
  const ai = getGeminiClient();

  const result = await ai.models.generateContent({
    model: getModelName(),
    contents: prompt,
    config: { temperature: 0.4 },
  });

  const text = (result.text ?? '').trim();
  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }

  return text;
}
