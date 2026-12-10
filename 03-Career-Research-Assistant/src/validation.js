/**
 * Request validation for POST /career/analyze.
 *
 * All profile fields are required. `currentSkills` must be an array of strings,
 * but it may be empty: an empty array represents a beginner with no skills yet.
 * `weeksAvailable` is an optional bonus field that adapts the roadmap length.
 */

const MAX_SKILLS = 50;
const MAX_TEXT_LENGTH = 120;
const MAX_WEEKS = 26;

export function validateProfile(body) {
  const errors = [];

  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return {
      ok: false,
      errors: ["Request body must be a JSON object."],
    };
  }

  const targetRole = readRequiredString(body, "targetRole", errors);
  const location = readRequiredString(body, "location", errors);
  const experienceLevel = readRequiredString(body, "experienceLevel", errors);
  const currentSkills = readSkills(body, errors);
  const weeksAvailable = readWeeksAvailable(body, errors);

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      targetRole,
      location,
      experienceLevel,
      currentSkills,
      weeksAvailable,
    },
  };
}

function readRequiredString(body, field, errors) {
  const value = body[field];

  if (value === undefined || value === null) {
    errors.push(`"${field}" is required and must be a non-empty string.`);
    return undefined;
  }

  if (typeof value !== "string") {
    errors.push(`"${field}" must be a string.`);
    return undefined;
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    errors.push(`"${field}" must not be empty.`);
    return undefined;
  }

  if (trimmed.length > MAX_TEXT_LENGTH) {
    errors.push(`"${field}" must be at most ${MAX_TEXT_LENGTH} characters.`);
    return undefined;
  }

  return trimmed;
}

function readSkills(body, errors) {
  const value = body.currentSkills;

  if (value === undefined || value === null) {
    errors.push('"currentSkills" is required and must be an array of strings (an empty array is allowed).');
    return undefined;
  }

  if (!Array.isArray(value)) {
    errors.push('"currentSkills" must be an array of strings.');
    return undefined;
  }

  if (value.length > MAX_SKILLS) {
    errors.push(`"currentSkills" may contain at most ${MAX_SKILLS} skills.`);
    return undefined;
  }

  const invalidIndex = value.findIndex((skill) => typeof skill !== "string" || skill.trim().length === 0);
  if (invalidIndex !== -1) {
    errors.push(`"currentSkills[${invalidIndex}]" must be a non-empty string.`);
    return undefined;
  }

  // De-duplicate case-insensitively while preserving the user's wording.
  const seen = new Set();
  const skills = [];
  for (const skill of value) {
    const trimmed = skill.trim();
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      skills.push(trimmed);
    }
  }

  return skills;
}

function readWeeksAvailable(body, errors) {
  const value = body.weeksAvailable;

  if (value === undefined || value === null) {
    return undefined;
  }

  if (typeof value !== "number" || !Number.isInteger(value)) {
    errors.push('"weeksAvailable" must be an integer between 1 and ' + MAX_WEEKS + ".");
    return undefined;
  }

  if (value < 1 || value > MAX_WEEKS) {
    errors.push(`"weeksAvailable" must be between 1 and ${MAX_WEEKS}.`);
    return undefined;
  }

  return value;
}
