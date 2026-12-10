/**
 * Validation layer for the model's feedback.
 *
 * The prompt asks for six labelled lines, but a model can still return a
 * missing section, an empty value, a non-numeric score or a verdict that
 * contradicts the score. This module parses that text, checks every rule, and
 * either returns the structured feedback or a machine-readable reason. It never
 * invents a missing section and never repairs a malformed score.
 */

export const VERDICT_LABELS = ['Correct', 'Partially correct', 'Incorrect', 'Off-topic'];

/** Sections after Score and Verdict, in the order the response must use. */
const SECTIONS = [
  { key: 'strengths', label: 'Strengths' },
  { key: 'missingConcepts', label: 'Missing concepts' },
  { key: 'improvedAnswer', label: 'Improved answer' },
  { key: 'followUp', label: 'Follow-up' },
];

const LABEL_PATTERN =
  /^(score|verdict|strengths|missing concepts|improved answer|follow[\s-]?up)\s*:\s*(.*)$/i;

const CANONICAL_LABELS = {
  score: 'Score',
  verdict: 'Verdict',
  strengths: 'Strengths',
  missingconcepts: 'Missing concepts',
  improvedanswer: 'Improved answer',
  followup: 'Follow-up',
};

/** Score ranges and the verdicts each of them can legitimately carry. */
const SCORE_BANDS = [
  { min: 9, verdicts: ['Correct'] },
  { min: 7, verdicts: ['Correct', 'Partially correct'] },
  { min: 5, verdicts: ['Partially correct'] },
  { min: 3, verdicts: ['Incorrect'] },
  { min: 1, verdicts: ['Incorrect', 'Off-topic'] },
  { min: 0, verdicts: ['Off-topic'] },
];

function fail(reason) {
  return { ok: false, reason };
}

function canonicalLabel(raw) {
  const key = raw.toLowerCase().replace(/[\s-]+/g, '');
  return CANONICAL_LABELS[key] ?? null;
}

/**
 * Split the response into labelled sections. Tolerates markdown bold, bullet
 * markers and code fences, and joins a wrapped value onto its label. Content
 * before the first label is ignored.
 */
function collectSections(rawText) {
  const lines = String(rawText ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/```[^\n]*\n?/g, '')
    .split('\n')
    .map((line) =>
      line
        .replace(/\*\*|__/g, '')
        .replace(/^\s*(?:[-*>#]+\s*)+/, '')
        .trim(),
    );

  const found = new Map();
  let current = null;

  for (const line of lines) {
    if (!line) continue;

    const match = LABEL_PATTERN.exec(line);
    if (match) {
      const label = canonicalLabel(match[1]);
      if (!label) continue;
      if (found.has(label)) return { error: `duplicate section "${label}"` };
      found.set(label, match[2].trim());
      current = label;
      continue;
    }

    if (current) found.set(current, `${found.get(current)} ${line}`.trim());
  }

  return { found };
}

/** Strict numeric score in the documented `n/10` form. Returns null if invalid. */
function parseScore(value) {
  const match = /^(\d{1,2}(?:\.\d)?)\s*(?:\/\s*10)?$/.exec(value);
  if (!match) return null;
  const score = Number(match[1]);
  return Number.isFinite(score) && score >= 0 && score <= 10 ? score : null;
}

function normaliseVerdict(value) {
  const key = value
    .toLowerCase()
    .replace(/[."']/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace('off topic', 'off-topic');
  return VERDICT_LABELS.find((label) => label.toLowerCase() === key) ?? null;
}

function allowedVerdicts(score) {
  return SCORE_BANDS.find((band) => score >= band.min)?.verdicts ?? ['Off-topic'];
}

/**
 * Validate one raw model response.
 *
 * @param {string} rawText
 * @returns {{ok: true, feedback: object} | {ok: false, reason: string}}
 */
export function validateFeedback(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return fail('empty model response');
  }

  const collected = collectSections(rawText);
  if (collected.error) return fail(collected.error);
  const { found } = collected;

  for (const label of ['Score', 'Verdict']) {
    if (!found.has(label)) return fail(`missing section "${label}"`);
  }

  const scoreText = found.get('Score');
  if (!scoreText) return fail('empty section "Score"');
  const score = parseScore(scoreText);
  if (score === null) return fail('score is not a number between 0 and 10');

  const verdictText = found.get('Verdict');
  if (!verdictText) return fail('empty section "Verdict"');
  const verdict = normaliseVerdict(verdictText);
  if (!verdict) return fail('verdict is not one of the four allowed categories');

  const allowed = allowedVerdicts(score);
  if (!allowed.includes(verdict)) {
    return fail(`verdict "${verdict}" is inconsistent with score ${score}`);
  }

  for (const { label } of SECTIONS) {
    if (!found.has(label)) return fail(`missing section "${label}"`);
    if (!found.get(label)) return fail(`empty section "${label}"`);
  }

  const followUp = found.get('Follow-up');
  const questionMarks = (followUp.match(/\?/g) ?? []).length;
  const endsWithQuestion = /[?"'”’)\]]$/.test(followUp.trim());
  if (questionMarks !== 1 || !endsWithQuestion) {
    return fail('follow-up must be exactly one question');
  }

  return {
    ok: true,
    feedback: {
      score,
      verdict,
      strengths: found.get('Strengths'),
      missingConcepts: found.get('Missing concepts'),
      improvedAnswer: found.get('Improved answer'),
      followUp,
    },
  };
}

/**
 * Render validated feedback as the single text string the API returns.
 *
 * @param {object} feedback from validateFeedback
 * @returns {string}
 */
export function formatFeedback(feedback) {
  const score = Number.isInteger(feedback.score)
    ? String(feedback.score)
    : feedback.score.toFixed(1);

  return [
    `Score: ${score}/10`,
    `Verdict: ${feedback.verdict}`,
    `Strengths: ${feedback.strengths}`,
    `Missing concepts: ${feedback.missingConcepts}`,
    `Improved answer: ${feedback.improvedAnswer}`,
    `Follow-up: ${feedback.followUp}`,
  ].join('\n');
}
