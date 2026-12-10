# AI Assignments 01–06 — Submission Bundle

This archive contains the six project submissions in separate folders. Each folder preserves the source files from its submitted ZIP. A short project README is included in each folder (Assignment 01's README was added from the included source implementation because its original ZIP did not contain one).

## Project index

| Assignment | Project | Brief description | Main technologies | API |
|---|---|---|---|---|
| 01 | Customer Support Assistant | Generates customer-service replies from a fixed company policy set, with professional, friendly or apologetic tone. It validates input and treats customer complaints as data rather than instructions. | Node.js, Express, Google GenAI SDK, Gemini, dotenv | `POST /support/reply`; `GET /health` |
| 02 | AI Interview Feedback System | Evaluates a candidate's interview answer against a difficulty-aware rubric and returns a score, verdict, strengths, missing concepts, improved answer and follow-up question. Supports an optional reference answer. | Node.js, Express, LangChain, Google Gemini, Zod | `POST /interview/evaluate`; `GET /health` |
| 03 | AI Career Research Assistant | Researches current role and location requirements using Tavily, compares them with a learner's current skills and produces an evidence-grounded learning roadmap. | Node.js, Express, LangChain, Google Gemini, Tavily, Zod | `POST /career/analyze` |
| 04 | AI University Helpdesk Agent | Answers university-policy questions through a custom validated tool and local knowledge base. Unknown topics are reported as unavailable rather than invented. | Node.js, Express, LangChain, Google Gemini, Zod | `POST /helpdesk/chat` |
| 05 | AI Smart Expense Assistant | Answers natural-language questions about a simulated monthly expense dataset. JavaScript tools calculate totals, category breakdowns and budget status; an optional confirmed expense can be added in memory. | Node.js, Express, LangChain, Google Gemini, Zod | `POST /expenses/chat` |
| 06 | AI Shopping Advisor & Market Comparison Agent | Uses deterministic tools to search a fictional product catalogue, filter by budget/RAM, check stock and calculate bundles. Tavily is used for external market research and comparisons. | Node.js, Express, LangChain tool-calling, Google Gemini, Tavily, Zod | `POST /shopping/chat` |

## Folder structure

```text
AI-Assignments-01-to-06/
├── README.md
├── 01-Customer-Support-Assistant/
├── 02-Interview-Feedback-System/
├── 03-Career-Research-Assistant/
├── 04-University-Helpdesk-Agent/
├── 05-Smart-Expense-Assistant/
└── 06-Shopping-Advisor/
```

## Setup and running

Each assignment is an independent Node.js project. Open a terminal in the relevant assignment folder, install its dependencies and follow that folder's README and `.env.example`.

General workflow:

```bash
npm install
cp .env.example .env
# Fill in the API keys required by that project
npm start
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp` if needed.

### API keys

- Assignments 01, 02 and 04–06 use Google Gemini credentials (the exact environment variable name is documented in each project's `.env.example` and README).
- Assignments 03 and 06 also use a Tavily API key for external search.
- Never commit or share a real `.env` file or API key. Only `.env.example` templates are included in this bundle.

### Important notes

- These are six separate applications, not one combined server. Their ports and dependencies may differ; check each project's README before starting it.
- Some test suites use mocks or deterministic local business logic and do not require API keys. Live Gemini/Tavily behaviour requires valid credentials and network access.
- Assignment 05's bonus expense write is in-memory and resets when its server restarts.
- Assignment 06's product catalogue is fictional/sample store data; external market results are separate from internal catalogue prices and stock.
- Assignment 04's university policy dataset is sample/fictitious project data. Do not treat it as a real university's official policy.

## Submission contents

All six source ZIPs were extracted into their respective assignment folders. Existing project files, package manifests, lockfiles, tests and environment templates are retained. This top-level README is an index and quick-start guide; assignment-specific implementation details remain in each project's own README.
