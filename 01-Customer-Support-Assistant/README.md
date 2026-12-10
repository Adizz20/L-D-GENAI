# Assignment 01 — Customer Support Assistant

A policy-grounded customer-support reply generator for an online store. It accepts a customer's name, complaint and preferred tone, then uses Google Gemini to draft a concise reply based only on the supplied company policies.

## Core features
- Four explicit company policies covering returns, refunds, damaged products and cancellations.
- Three supported tones: professional, friendly and apologetic.
- Input validation before calling the model.
- Prompt separation between company policy and customer-provided text, with instructions to treat the complaint as untrusted data.
- Express API with health check and safe error responses.

## Stack
Node.js (ES modules), Express, Google GenAI SDK, dotenv and Google Gemini.

## API
- `GET /health`
- `POST /support/reply`

Example request:
```json
{
  "customerName": "Alex",
  "complaint": "My item arrived damaged. Can I get a replacement?",
  "tone": "apologetic"
}
```

## Run
```bash
npm install
cp .env.example .env
# Add GEMINI_API_KEY to .env
npm start
```

The response is returned as `{ "response": "..." }`. The app does not promise refunds, replacements or other actions beyond the policies in `src/policies.js`.
