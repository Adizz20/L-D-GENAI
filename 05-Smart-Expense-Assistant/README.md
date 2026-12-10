# Assignment 05 — AI Smart Expense Assistant

A natural-language expense assistant over one simulated month of expenses (INR).
The language model only **routes and phrases**: every figure it can quote comes
from a deterministic JavaScript function surfaced as a LangChain tool.

```
POST /expenses/chat  { "prompt": "Where am I spending the most money and how much budget is left?" }
→ { "response": "Shopping is your highest spending category at INR 5,500. You have spent INR 13,500 of your INR 20,000 budget, leaving INR 6,500." }
```

## Stack

- Node.js 20+, ESM
- Express 5
- `langchain` (`createAgent`) + `@langchain/google` (`ChatGoogle`, Gemini 2.5 Flash)
- `zod` for tool input schemas
- `dotenv` for configuration

## Run it

```bash
npm install
cp .env.example .env        # add GOOGLE_API_KEY from Google AI Studio
npm start                   # http://localhost:3000
```

Without a key, `/expenses/chat` answers `503 agent_unavailable` and `/health`
reports `agentConfigured: false`; the business logic and tests still run.

### Try the references without an API key

```bash
npm run report
```

### Tests

```bash
npm test
```

28 tests cover the business functions, tool schemas, the authorization rule and
the HTTP contract. No network calls and no API key are needed.

## API

`POST /expenses/chat`

| Field | Required | Meaning |
| --- | --- | --- |
| `prompt` | yes | Non-empty string, max 500 characters. |
| `confirmExpense` | no | `{ "category": "food", "amount": 500 }` — the user's explicit authorization to record an expense. |

The success body is `{ "response": "<final natural-language text>" }`. Error
bodies are `{ "error": "<code>", "message": "<safe text>" }` with status 400
(bad input), 502 (agent failure/empty answer) or 503 (no key configured). The
response never includes agent messages, tool traces or credentials.

To demonstrate the bonus tool:

```bash
# 1) The model asks for confirmation instead of writing.
curl -s localhost:3000/expenses/chat -H 'content-type: application/json' \
  -d '{"prompt":"Add INR 500 to food."}'

# 2) The user confirms; the retry carries explicit authorization.
curl -s localhost:3000/expenses/chat -H 'content-type: application/json' \
  -d '{"prompt":"Yes, add INR 500 to food.","confirmExpense":{"category":"food","amount":500}}'
```

## Structure

```
src/
  expenses/data.js      starter records + monthly budget (INR 20,000)
  expenses/budget.js    pure functions: total, category, breakdown, budget status
  expenses/store.js     in-memory month; the only writer is addExpense
  agent/tools.js        Zod schemas + tool() wrappers (5 tools)
  agent/expenseAgent.js createAgent wiring, system prompt, text extraction
  app.js                Express route, validation, authorization, error mapping
  server.js             entry point
scripts/report.js       prints the reference table with no LLM
test/                   28 node:test cases
```

## Tools

| Tool | Schema | Returns |
| --- | --- | --- |
| `get_total_expenses` | `{}` | `{ currency, total, transactions }` |
| `get_category_expenses` | `{ category: string }` | `{ found: true, amount, transactions }` or `{ found: false, message, availableCategories }` |
| `get_expense_breakdown` | `{}` | `{ total, highestCategory, categories: [{ category, amount, transactions, sharePct }] }` sorted highest first |
| `get_budget_status` | `{ proposedAmount?: number }` | `{ budget, total, remaining, spentPct, overBudget, status }` plus `canAfford`, `shortfall`, `remainingAfterProposed` when `proposedAmount` is given |
| `add_expense` (bonus) | `{ category: string, amount: number }` | `{ added, total, remaining, inMemoryOnly, note }` or `{ error: "not_authorized" }` |

All five tools are registered with a single `createAgent` call so one question
can trigger several calls (for example highest category **and** remaining
budget). Tool selection is left entirely to the model: there is no keyword
router in the request path.

## Design decisions

**Deterministic arithmetic.** `budget.js` uses `filter`/`reduce` and a `Map` for
grouping; amounts are rounded to 2 decimals with `round2`. The system prompt
forbids quoting any number not present in a tool result. Suggestions must cite
the actual breakdown.

**Unknown categories.** Consistently *not found* rather than zero: the tool
returns `found: false`, a message and the categories that do exist, so "How much
did I spend on rent?" is answered as "no recorded category", never INR 0.
Category matching trims and lowercases input.

**No accidental mutation.** Read-only functions take the array as an argument
and never write to it. The starter array is cloned into the store, so tests can
also verify the module-level data stays intact.

**Authorization in application code (bonus).** `add_expense` succeeds only when
the request carries `confirmExpense` whose category and amount match the tool
call. That object is built only by the route from the user's own request; the
model's `confirmed` claim or wording is never trusted. Mismatched confirmations
are refused, the store is unchanged, and every successful write returns
`inMemoryOnly: true` with a note that it resets on restart.

**Failures.** Missing prompt → 400 before any model call. Agent errors are
logged server-side and mapped to a generic 502. Empty final text → 502. The
route logs `[tool] name {input}` for demonstration only; nothing is returned to
the client.

## Acceptance tests

| Prompt | Expected | Where it is verified | Result |
| --- | --- | --- | --- |
| How much have I spent? | INR 13,500 | `budget.test.js`, `tools.test.js` | 13,500 ✔ |
| How much did I spend on food? | INR 2,200 | `budget.test.js`, `tools.test.js` | 2,200 ✔ |
| Which category is highest? | Shopping | `budget.test.js` (breakdown), `tools.test.js` | shopping, 5,500 ✔ |
| How much budget remains? | INR 6,500 | `budget.test.js`, `tools.test.js` | 6,500 of 20,000 ✔ |
| Can I spend another INR 8,000? | Exceeds budget by INR 1,500 | `budget.test.js`, `tools.test.js` | shortfall 1,500 ✔ |
| How can I reduce expenses? | Suggestions grounded in breakdown | system prompt + `get_expense_breakdown` | model-side; breakdown data verified ✔ |
| How much did I spend on rent? | No recorded category | `budget.test.js` | `found: false` + available categories ✔ |

The first five and the seventh are deterministic values checked by the test
suite. The suggestion wording and the exact phrasing of natural-language replies
are produced by Gemini at request time; they are constrained by the system prompt
to quote only tool outputs, but no test here runs Gemini, so that phrasing is
unverified in this environment.

Reference table produced by `npm run report`:

```
shopping         INR 5,500   40.7%  (2 tx)
entertainment    INR 2,200   16.3%  (2 tx)
food             INR 2,200   16.3%  (3 tx)
travel           INR 1,800   13.3%  (2 tx)
utilities        INR 1,800   13.3%  (1 tx)
TOTAL            INR 13,500
```

## Limitations

- The agent needs a real `GOOGLE_API_KEY`; nothing in the automated tests calls
  Gemini, so model phrasing was not asserted end-to-end.
- One month of data, one shared in-memory store, no persistence or user
  accounts; added expenses are lost on restart by design.
- Currency is fixed to INR; the budget (20,000) is a constant rather than a
  per-user setting.
