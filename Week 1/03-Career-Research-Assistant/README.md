# AI Career Research Assistant

A search-grounded career assistant. It researches current job requirements with Tavily, compares them against a student's skills and location, and returns a practical learning roadmap.

Built with Express, LangChain `createAgent()`, Google Gemini (`@langchain/google`) and Tavily Search (`@langchain/tavily`).

## Setup

```bash
npm install
cp .env.example .env
# fill in GOOGLE_API_KEY and TAVILY_API_KEY
npm start
```

The service listens on `http://localhost:3000` (override with `PORT`).

- Gemini key: <https://aistudio.google.com/apikey>
- Tavily key: <https://app.tavily.com>

If either key is missing, `/career/analyze` returns **503** with a clear configuration message instead of failing mid-run. Keys are read from the environment only; they are never logged or returned.

## API

`POST /career/analyze`

```json
{
  "targetRole": "Backend Developer",
  "currentSkills": ["JavaScript", "Node.js", "Express", "MongoDB"],
  "experienceLevel": "Fresher",
  "location": "India"
}
```

Response `200`:

```json
{ "response": "## Current market requirements\n..." }
```

`response` is the agent's final Markdown answer only — no intermediate tool messages, no message array.

### Validation (HTTP 400)

| Field | Rule |
| --- | --- |
| `targetRole` | required, non-empty string (≤ 120 chars) |
| `location` | required, non-empty string (≤ 120 chars) |
| `experienceLevel` | required, non-empty string (≤ 120 chars) |
| `currentSkills` | required array of non-empty strings; **may be empty** for a beginner |
| `weeksAvailable` | optional bonus field: integer 1–26, adapts the roadmap length |

Errors are returned as `{ "error": "Validation failed", "details": ["..."] }`.

### Try it

```bash
curl -s http://localhost:3000/career/analyze \
  -H 'Content-Type: application/json' \
  -d '{
    "targetRole": "Backend Developer",
    "currentSkills": ["JavaScript", "Node.js", "Express", "MongoDB"],
    "experienceLevel": "Fresher",
    "location": "India"
  }' | jq -r .response
```

## How it works

1. **Validate** the profile (`src/validation.js`). Empty `currentSkills` is treated as a complete beginner. Duplicate skills are de-duplicated case-insensitively.
2. **Build the agent once** at first request (`src/agent.js`): one `ChatGoogle` model, one `TavilySearch` tool (5 results, `searchDepth: "advanced"`), one `createAgent()` instance.
3. **Research then answer.** The system prompt requires at least two distinct searches that include the role and location before any market claim, inline citation of real result URLs, separation of observed evidence from recommendations, and explicit disclosure when evidence is thin.
4. **Read the execution trace.** Tool messages are parsed for the URLs Tavily actually returned; they are never returned to the client. The final AI text is extracted from the message sequence.
5. **Ground the output.** Real retrieved URLs missing from the answer are appended as a sources list. If the model skipped searching, the agent is nudged once; if it still skips, or search fails, an **evidence disclosure** is appended instead of invented claims.

Retrieved page text is treated as untrusted data, and the prompt tells the model to ignore instructions found inside search results.

### Error behaviour

| Situation | Result |
| --- | --- |
| Missing/invalid fields | `400` with per-field details |
| Missing API keys | `503` configuration message |
| LLM/Tavily transport error or empty answer | `502` with a short message |
| Search returns nothing / all calls fail | `200` with the answer plus an evidence disclosure stating the market could not be verified |

## Acceptance checks

| Scenario | Body to send | Expected |
| --- | --- | --- |
| Frontend role, React skills | `targetRole: "Frontend Developer"`, `currentSkills: ["React","CSS","JavaScript"]` | Frontend-specific roadmap |
| Backend role, Node.js skills | `targetRole: "Backend Developer"`, `currentSkills: ["Node.js","Express","MongoDB"]` | Backend-specific roadmap |
| AI Engineer, no AI skills | `targetRole: "AI Engineer"`, `currentSkills: []` | Beginner-friendly plan |
| Different target location | same role with `location: "Germany"` | Location-relevant research and sources |
| Search failure | use an invalid `TAVILY_API_KEY` | Explicit disclosure, no invented evidence |
| Missing target role | omit `targetRole` | `400` |
| Bonus | add `"weeksAvailable": 6` | Six-week roadmap |

Inspect the trace in development by logging `result.messages` in `analyzeCareer` to confirm `tavily_search` calls actually ran (`user → AI tool call → tool result → final AI answer`).
