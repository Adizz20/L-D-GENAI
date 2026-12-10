import { availableTopics, universityInformation } from "../data/universityInformation.js";

/**
 * Words that add no meaning when matching a requested topic against the
 * knowledge base ("library hours", "exam dates", ...). They are ignored when
 * scoring, so the interesting noun decides the match.
 */
const IGNORED_WORDS = new Set([
  "a", "an", "and", "are", "at", "be", "by", "can", "do", "does", "for", "from",
  "how", "i", "in", "is", "it", "my", "of", "on", "or", "the", "to", "what",
  "when", "where", "which", "who", "will", "with",
  "date", "dates", "day", "days", "deadline", "deadlines", "info", "information",
  "hour", "hours", "open", "opening", "close", "closing", "close", "time", "times",
  "timing", "timings", "policy", "policies", "rule", "rules", "university",
  "schedule", "start", "starts", "begin", "begins",
]);

/**
 * Everyday paraphrases that map onto a stored topic. Values are matched after
 * normalisation, so they are written as plain lowercase words.
 */
const TOPIC_ALIASES = {
  attendance: ["attendance", "attendence", "present", "presence", "absent", "absence", "bunk"],
  examination: [
    "examination", "examinations", "exam", "exams", "end term", "endterm",
    "end term examination", "end term exams", "test", "tests",
  ],
  fees: [
    "fees", "fee", "tuition", "tuition fee", "tuition fees", "fee payment",
    "fee deadline", "payment", "pay fees", "pay the fees", "semester fee",
  ],
  library: ["library", "library hours", "library timings", "reading room"],
  assignments: [
    "assignments", "assignment", "homework", "submission", "late submission",
    "late submissions", "project submission",
  ],
  scholarship: [
    "scholarship", "scholarships", "merit scholarship", "merit", "cgpa",
    "scholarship eligibility", "financial aid",
  ],
};

/** Lowercase, drop punctuation and collapse repeated whitespace. */
export function normalizeTopic(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const normalizedRecords = universityInformation.map((entry) => ({
  ...entry,
  normalizedTopic: normalizeTopic(entry.topic),
  normalizedAliases: (TOPIC_ALIASES[entry.topic] ?? []).map(normalizeTopic),
}));

const normalizedAliases = new Map(
  Object.entries(TOPIC_ALIASES).flatMap(([topic, aliases]) =>
    aliases.map((alias) => [normalizeTopic(alias), topic]),
  ),
);

function meaningfulWords(value) {
  return normalizeTopic(value)
    .split(" ")
    .filter((word) => word.length > 2 && !IGNORED_WORDS.has(word));
}

/**
 * Look a topic up in the university knowledge base.
 *
 * Matching order: exact topic, known paraphrase, then a word-overlap score so
 * that inputs such as "library timings" or "fee payment deadline" still hit.
 *
 * @param {string} topic Topic requested by the caller, in any casing.
 * @returns {{ found: boolean, topic: string|null, information: string|null, availableTopics: string[], message: string }}
 */
export function lookupUniversityInformation(topic) {
  const normalized = normalizeTopic(topic);

  let match = normalizedRecords.find((entry) => entry.normalizedTopic === normalized);

  if (!match && normalizedAliases.has(normalized)) {
    const aliasedTopic = normalizedAliases.get(normalized);
    match = normalizedRecords.find((entry) => entry.normalizedTopic === aliasedTopic);
  }

  if (!match && normalized) {
    const requestedWords = meaningfulWords(normalized);
    if (requestedWords.length > 0) {
      let best = { score: 0, entry: null };
      for (const entry of normalizedRecords) {
        const candidates = [entry.normalizedTopic, ...entry.normalizedAliases];
        const score = candidates.reduce((total, candidate) => {
          const candidateWords = meaningfulWords(candidate);
          const overlap = requestedWords.filter(
            (word) => candidateWords.includes(word) || candidate.includes(word),
          ).length;
          return Math.max(total, overlap);
        }, 0);
        if (score > best.score) best = { score, entry };
      }
      if (best.score > 0) match = best.entry;
    }
  }

  if (!match) {
    return {
      found: false,
      topic: null,
      information: null,
      availableTopics,
      message:
        `No university information is available for "${String(topic ?? "").trim()}". ` +
        `This topic is not in the university knowledge base. ` +
        `Available topics: ${availableTopics.join(", ")}.`,
    };
  }

  return {
    found: true,
    topic: match.topic,
    information: match.information,
    availableTopics,
    message: `Topic: ${match.topic}\nPolicy: ${match.information}`,
  };
}
