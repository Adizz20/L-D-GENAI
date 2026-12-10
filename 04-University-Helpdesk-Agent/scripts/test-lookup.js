import assert from "node:assert/strict";
import { lookupUniversityInformation } from "../src/services/universityLookup.js";

const cases = [
  { input: "library", expectTopic: "library" },
  { input: "  LIBRARY  ", expectTopic: "library" },
  { input: "Library timings", expectTopic: "library" },
  { input: "when must i pay fees", expectTopic: "fees" },
  { input: "exam dates", expectTopic: "examination" },
  { input: "attendance requirement", expectTopic: "attendance" },
  { input: "late submission penalty", expectTopic: "assignments" },
  { input: "merit scholarship", expectTopic: "scholarship" },
];

for (const { input, expectTopic } of cases) {
  const result = lookupUniversityInformation(input);
  assert.equal(result.found, true, `expected a match for ${JSON.stringify(input)}`);
  assert.equal(result.topic, expectTopic, `wrong topic for ${JSON.stringify(input)}`);
  console.log(`ok  ${JSON.stringify(input).padEnd(30)} -> ${result.topic}`);
}

for (const input of ["hostel wifi password", "parking permit", "", "   "]) {
  const result = lookupUniversityInformation(input);
  assert.equal(result.found, false, `expected no match for ${JSON.stringify(input)}`);
  assert.match(result.message, /No university information is available/);
  console.log(`ok  ${JSON.stringify(input).padEnd(30)} -> not found`);
}

console.log("\nlookup tests passed");
