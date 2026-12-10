// Allowed tone values mapped to guidance for the model.
export const TONES = {
  professional:
    'Professional: calm, courteous and businesslike. No slang, no exclamation marks.',
  friendly:
    'Friendly: warm and approachable, conversational but still respectful and concise.',
  apologetic:
    'Apologetic: lead with a sincere apology and express empathy before stating policy.',
};

export const ALLOWED_TONES = Object.keys(TONES);
