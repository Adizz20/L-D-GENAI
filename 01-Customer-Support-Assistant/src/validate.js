import { ALLOWED_TONES } from './tones.js';

const MAX_NAME = 100;
const MAX_COMPLAINT = 4000;

function readString(value) {
  return typeof value === 'string' ? value.trim() : null;
}

/**
 * Validates the /support/reply body.
 * Returns { ok: true, value } or { ok: false, error }.
 */
export function validateReplyRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const customerName = readString(body.customerName);
  if (customerName === null) {
    return { ok: false, error: '"customerName" is required and must be a string.' };
  }
  if (customerName.length === 0) {
    return { ok: false, error: '"customerName" must not be empty.' };
  }
  if (customerName.length > MAX_NAME) {
    return { ok: false, error: `"customerName" must be at most ${MAX_NAME} characters.` };
  }

  const complaint = readString(body.complaint);
  if (complaint === null) {
    return { ok: false, error: '"complaint" is required and must be a string.' };
  }
  if (complaint.length === 0) {
    return { ok: false, error: '"complaint" must not be empty.' };
  }
  if (complaint.length > MAX_COMPLAINT) {
    return { ok: false, error: `"complaint" must be at most ${MAX_COMPLAINT} characters.` };
  }

  const tone = readString(body.tone);
  if (tone === null) {
    return { ok: false, error: '"tone" is required and must be a string.' };
  }
  if (!ALLOWED_TONES.includes(tone)) {
    return {
      ok: false,
      error: `"tone" must be one of: ${ALLOWED_TONES.join(', ')}.`,
    };
  }

  return { ok: true, value: { customerName, complaint, tone } };
}
