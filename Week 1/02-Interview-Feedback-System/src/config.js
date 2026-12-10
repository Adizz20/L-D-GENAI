import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT) || 3000,
  apiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '',
  model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  // Low temperature keeps the rubric anchored. It reduces variation; it does not
  // make grading deterministic, which is fine because this is guidance, not a grade.
  temperature: 0.2,
};

export class ConfigurationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConfigurationError';
  }
}
