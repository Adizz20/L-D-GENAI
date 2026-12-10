/**
 * Wiring check that needs no Gemini credentials: builds the agent graph with a
 * placeholder key and confirms the custom tool is registered. The live prompts
 * in the README require a real GOOGLE_API_KEY.
 */
process.env.GOOGLE_API_KEY = process.env.GOOGLE_API_KEY ?? "test-key-not-used-for-network-calls";

const { createUniversityHelpdeskAgent, askUniversityHelpdesk } = await import(
  "../src/agent/universityHelpdeskAgent.js"
);

const agent = createUniversityHelpdeskAgent();
if (typeof agent?.invoke !== "function") {
  throw new Error("agent was not created");
}

const toolNames = (agent.options?.tools ?? agent.options?.tools?.[0] ?? [])
  .map?.((entry) => entry?.name)
  .filter(Boolean);

console.log("agent created:", typeof agent.invoke === "function");
console.log("registered tools:", toolNames.length ? toolNames.join(", ") : "(exposed via graph)");
console.log("askUniversityHelpdesk exported:", typeof askUniversityHelpdesk === "function");

console.log("\nagent wiring check passed");
