import assert from "node:assert/strict";
import { getUniversityInformationTool } from "../src/tools/getUniversityInformationTool.js";

console.log("tool name:", getUniversityInformationTool.name);
console.log("tool description:", getUniversityInformationTool.description);

const library = await getUniversityInformationTool.invoke({ topic: "library" });
assert.match(library, /8 AM to 10 PM/);
console.log("valid topic ->", JSON.stringify(library));

const combined = await getUniversityInformationTool.invoke({ topic: "fees" });
assert.match(combined, /December 5/);

const unknown = await getUniversityInformationTool.invoke({ topic: "hostel wifi password" });
assert.match(unknown, /No university information is available/);
assert.doesNotMatch(unknown, /password is/i);
console.log("unknown topic ->", JSON.stringify(unknown));

await assert.rejects(
  () => getUniversityInformationTool.invoke({ topic: 42 }),
  (error) => {
    console.log("invalid argument rejected as expected:", error.name);
    return true;
  },
);

// Zod validates the shape of the argument; it does not validate that a policy
// exists, which is why an unknown topic returns a not-found string instead.
await assert.rejects(() => getUniversityInformationTool.invoke({}));

console.log("\ntool tests passed");
