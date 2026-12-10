import { tool } from "langchain";
import { z } from "zod";
import { lookupUniversityInformation } from "../services/universityLookup.js";

/**
 * Tool contract (visible to the model):
 *   name:        get_university_information
 *   input:       { topic: string }
 *   output:      the matching policy, or a not-found result
 *
 * The model only sees this metadata. LangChain runs the callback below on the
 * server, so every retrieved fact comes from the local knowledge base.
 */
export const getUniversityInformationTool = tool(
  async ({ topic }) => {
    const result = lookupUniversityInformation(topic);
    const calledAt = new Date().toISOString();

    console.log(
      `[tool] ${calledAt} get_university_information topic=${JSON.stringify(topic)} ` +
        `matched=${result.found ? JSON.stringify(result.topic) : "none"}`,
    );

    return result.message;
  },
  {
    name: "get_university_information",
    description:
      "Look up official university policy for one topic. Use this for every " +
      "question about attendance requirements, examination dates, fee payment " +
      "deadlines, library opening hours, assignment late-submission penalties or " +
      "scholarship eligibility. Pass a short topic such as library, fees, exams, " +
      "attendance, assignments or scholarship. Returns the exact stored policy, or " +
      "a not-found result listing the topics that exist. Call it once per topic " +
      "when a question covers several policies.",
    schema: z.object({
      topic: z
        .string()
        .min(1)
        .describe(
          "The university topic to look up, for example: attendance, examination, " +
            "fees, library, assignments, scholarship. Use a single short topic per call.",
        ),
    }),
  },
);
