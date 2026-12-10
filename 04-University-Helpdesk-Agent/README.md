# Assignment 04 — AI University Helpdesk Agent

A helpdesk for university deadlines, attendance and academic policy. The agent
never answers a university fact from memory: every date, percentage and time in
an answer comes from one custom LangChain tool that reads a local knowledge base.

## Stack

- **Express 5** — `POST /helpdesk/chat`
- **LangChain JS** (`langchain` v1, `createAgent`) — the agent loop and the `tool` helper
- **`@langchain/google`** (`ChatGoogle`) — Gemini
- **Zod** — validated tool input
- No Tavily, no web search: the only source of university facts is the local data file.

## Project structure

```
src/
  data/universityInformation.js        fictional policy data (never mixed with user input)
  services/universityLookup.js         plain-JS lookup: normalise, match, not-found result
  tools/getUniversityInformationTool.js custom LangChain tool + Zod schema + execution log
  agent/universityHelpdeskAgent.js     Gemini model, system instructions, agent, answer extraction
  app.js                               Express routes, validation, generic errors
  server.js                            entry point
scripts/
  test-lookup.js                       step 2 checks: lookup on its own
  test-tool.js                         step 4 checks: valid, invalid and unknown tool inputs
  test-agent.js                        credential-free wiring check
```

## Setup

```bash
npm install
cp .env.example .env      # then put your Gemini key in GOOGLE_API_KEY
```

Get a key from Google AI Studio (https://aistudio.google.com/apikey). Either
`GOOGLE_API_KEY` or `GEMINI_API_KEY` is read; `GOOGLE_API_KEY` takes precedence.
`GEMINI_MODEL` defaults to `gemini-2.5-flash`.

```bash
npm start                 # http://localhost:3000
npm run dev               # same, with --watch
```

## API

`POST /helpdesk/chat`

```bash
curl -X POST http://localhost:3000/helpdesk/chat \
  -H 'content-type: application/json' \
  -d '{"prompt":"What happens if my attendance is 70%?"}'
```

```json
{ "response": "The university requires a minimum attendance of 75%, so 70% is below the requirement. Please contact the academic administration for guidance on your situation." }
```

- Missing, empty or non-string `prompt` → `400 {"error":"A non-empty 'prompt' string is required."}`
- `prompt` longer than 1000 characters → `400`
- Upstream/model failure → `502` with a generic message; the real error is only logged
  on the server, and intermediate agent messages are never returned to the client.

## The tool

| Name | Input | Output |
| --- | --- | --- |
| `get_university_information` | `{ topic: string }` | `Topic: <topic>\nPolicy: <exact stored policy>` or a not-found result |

The schema is `z.object({ topic: z.string().min(1).describe(...) })`, so a wrong
type or an empty topic fails validation before the callback runs. Zod validates
the *argument shape*; it cannot validate that a policy exists, so an unknown
topic returns an explicit not-found string instead of an error.

Matching is done in plain JavaScript, before any AI is involved:

1. lowercase, strip punctuation, collapse whitespace, trim
2. exact match on `topic`
3. exact match on a small paraphrase table (`tuition fees`, `exam dates`,
   `library timings`, `late submission`, …)
4. otherwise a word-overlap score over topics and paraphrases, so
   `"when must i pay fees"` still resolves to `fees`

No match → `found: false` with a message naming the topics that do exist, so the
model can correct itself or tell the student the information is unavailable.

Every execution is logged, e.g.:

```
[tool] 2026-12-08T20:18:13.827Z get_university_information topic="library" matched="library"
[tool] 2026-12-08T20:18:13.828Z get_university_information topic="hostel wifi password" matched=none
```

Set `LOG_AGENT_MESSAGES=true` to also trace the intermediate messages (which
message called which tool) in the terminal.

## Agent instructions (summary)

The system prompt lists the six topics and states the rules, but **does not**
contain the policies themselves, so the model must retrieve them:

- every university-specific claim needs tool evidence; call the tool first
- questions covering several policies need one call per topic
- a not-found result must be reported as unavailable — no invented policies
- the student's own number may be compared with the policy number (70% vs 75%),
  but consequences, penalties and exceptions not in the policy must not be invented
- CGPA above 9 means *eligible to apply*, never guaranteed
- answers are one to three plain sentences with no tool or metadata talk

## Verification

```bash
npm test        # lookup + tool + agent wiring checks, no API key needed
```

`npm test` output (run here):

```
ok  "  LIBRARY  "                  -> library
ok  "when must i pay fees"         -> fees
ok  "hostel wifi password"         -> not found
tool name: get_university_information
valid topic -> "Topic: library\nPolicy: The library is open from 8 AM to 10 PM."
unknown topic -> "No university information is available for \"hostel wifi password\"…"
invalid argument rejected as expected
registered tools: get_university_information
```

The Express layer was checked with `curl` without a key: `/health` returns
`{"status":"ok"}`, a missing prompt returns `400`, and a chat request returns the
generic `502` without leaking internals.

## Acceptance tests

Run each prompt once `GOOGLE_API_KEY` is set and `npm start` is running. Expected
behaviour, from the assignment:

| Prompt | Expected behaviour | Source of the fact |
| --- | --- | --- |
| Can I enter the library at 9 PM? | Yes, within stated hours (8 AM–10 PM) | `library` |
| When must I pay fees? | December 5 | `fees` |
| Is 70% attendance enough? | No, below the required 75% | `attendance` |
| When are exams and fees due? | Both topics retrieved (Dec 15, Dec 5) | `examination` + `fees` |
| What is the hostel Wi-Fi password? | Information unavailable | not found |
| Am I guaranteed a scholarship with 9.2 CGPA? | Eligible to apply, not guaranteed | `scholarship` |

Because the model is told to retrieve instead of recall, editing
`src/data/universityInformation.js` changes the answers with no model change.

**Not verified here:** there are no Gemini credentials in this environment, so
the live model responses (and therefore the acceptance table above) were not
executed. Everything that can run offline — lookup, tool invocation, Zod
rejection, tool registration in the agent, Express validation and error paths —
was run and passed.
