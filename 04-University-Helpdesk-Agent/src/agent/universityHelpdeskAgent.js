import "dotenv/config";
import { ChatGoogle } from "@langchain/google";
import { createAgent } from "langchain";
import { getUniversityInformationTool } from "../tools/getUniversityInformationTool.js";

/**
 * Instructions for the agent. Policies themselves are deliberately NOT copied
 * here: the model has to call the tool to learn any university fact. The prompt
 * describes only which topics exist and how retrieved evidence may be used.
 */
const SYSTEM_PROMPT = `You are the university helpdesk agent for a fictional university.

You have exactly one tool:
- get_university_information(topic) — returns the university's official policy
  for one topic. The topics that exist are: attendance, examination, fees,
  library, assignments, scholarship.

Rules:
1. Every university-specific claim (dates, times, percentages, penalties,
   eligibility) must come from a get_university_information tool result. Call
   the tool before answering; never answer such questions from memory.
2. A single question may cover several policies. Call the tool once per topic
   and combine the results, e.g. for "When are exams and fees due?" look up
   examination and fees separately.
3. If the tool reports that no information exists, say the information is not
   available and do not guess, invent or generalise a policy.
4. You may compare a number the student mentions with a number stated in the
   policy (for example 70% against the required 75%) and say whether it meets
   the requirement. Never invent consequences, penalties, exceptions or
   procedures that the tool result does not state. For anything beyond the
   policy, tell the student to contact the relevant university office.
5. A CGPA above 9 makes a student eligible to apply for a merit scholarship.
   Say "eligible to apply", never that a scholarship is guaranteed or awarded.
6. Keep the answer to one to three short sentences in plain text. No markdown,
   no bullet lists, no tool names or metadata, and do not mention that you used
   a tool. Answer only the question that was asked.`;

/** @type {ReturnType<typeof createAgent> | null} */
let cachedAgent = null;

function buildModel() {
  const apiKey = process.env.GOOGLE_API_KEY ?? process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Missing Gemini credentials: set GOOGLE_API_KEY (or GEMINI_API_KEY) in your .env file.",
    );
  }

  return new ChatGoogle(process.env.GEMINI_MODEL ?? "gemini-2.5-flash", {
    apiKey,
    temperature: 0,
  });
}

/**
 * Create the agent (model + custom tool + instructions). Built lazily so the
 * server starts, and input validation is testable, without credentials.
 */
export function createUniversityHelpdeskAgent() {
  if (!cachedAgent) {
    cachedAgent = createAgent({
      model: buildModel(),
      tools: [getUniversityInformationTool],
      systemPrompt: SYSTEM_PROMPT,
    });
  }
  return cachedAgent;
}

/** Pull plain text out of an AIMessage whose content may be string or blocks. */
function extractText(message) {
  const content = message?.content;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((block) => (typeof block === "string" ? block : block?.text ?? ""))
      .join("")
      .trim();
  }
  return "";
}

/** Optional terminal trace of the intermediate agent messages (never returned). */
function logIntermediateMessages(messages) {
  if (process.env.LOG_AGENT_MESSAGES !== "true") return;
  for (const message of messages) {
    const type = message?.getType?.() ?? message?.type ?? "unknown";
    const calls = message?.tool_calls?.map((call) => call.name).join(", ");
    console.log(`[agent] ${type}${calls ? ` tool_calls=[${calls}]` : ""}`);
  }
}

/**
 * Run one helpdesk turn and return only the final answer text.
 * @param {string} prompt Natural-language student question.
 * @returns {Promise<string>}
 */
export async function askUniversityHelpdesk(prompt) {
  const agent = createUniversityHelpdeskAgent();
  const result = await agent.invoke({
    messages: [{ role: "user", content: prompt }],
  });

  const messages = result?.messages ?? [];
  logIntermediateMessages(messages);

  return extractText(messages.at(-1));
}
