// The only facts the assistant is allowed to state. Keep this separate from
// customer input so policy can be updated without touching the prompt logic.
export const COMPANY_POLICIES = [
  'Returns are accepted within seven days of delivery.',
  'Refunds take five to seven business days after approval.',
  'Damaged products are eligible for replacement after verification.',
  'Orders may be cancelled only before shipment.',
];

export const POLICY_BLOCK = COMPANY_POLICIES.map((policy) => `- ${policy}`).join('\n');
