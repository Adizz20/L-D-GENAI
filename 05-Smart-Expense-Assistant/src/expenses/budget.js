/**
 * Deterministic budget logic. Every number reported by the assistant must come
 * from one of these functions — the language model never does arithmetic.
 */

export const CURRENCY = "INR";

/** Round to 2 decimals to avoid floating-point noise in currency output. */
export function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function normalizeCategory(category) {
  return String(category ?? "").trim().toLowerCase();
}

/**
 * Total expenditure across every record.
 * @param {Array<{category: string, amount: number}>} expenses
 */
export function getTotal(expenses) {
  const total = expenses.reduce((sum, expense) => sum + expense.amount, 0);
  return { currency: CURRENCY, total: round2(total), transactions: expenses.length };
}

/**
 * Expenditure for one category. Matching is trimmed + case-insensitive.
 * Unknown categories return an explicit not-found result (never a silent zero).
 */
export function getCategoryTotal(expenses, rawCategory) {
  const category = normalizeCategory(rawCategory);
  const matches = expenses.filter((expense) => normalizeCategory(expense.category) === category);
  const availableCategories = listCategories(expenses);

  if (matches.length === 0) {
    return {
      currency: CURRENCY,
      category,
      found: false,
      message: `No recorded category "${category}" in this month's expenses.`,
      availableCategories,
    };
  }

  return {
    currency: CURRENCY,
    category,
    found: true,
    amount: round2(matches.reduce((sum, expense) => sum + expense.amount, 0)),
    transactions: matches.length,
  };
}

/** Sorted, de-duplicated list of categories that actually have records. */
export function listCategories(expenses) {
  return [...new Set(expenses.map((expense) => normalizeCategory(expense.category)))].sort();
}

/**
 * Spending grouped by category, highest first. Groups by accumulating amounts,
 * not by counting records.
 */
export function getBreakdown(expenses) {
  const groups = new Map();

  for (const expense of expenses) {
    const category = normalizeCategory(expense.category);
    const current = groups.get(category) ?? { amount: 0, transactions: 0 };
    current.amount += expense.amount;
    current.transactions += 1;
    groups.set(category, current);
  }

  const total = round2(expenses.reduce((sum, expense) => sum + expense.amount, 0));

  const categories = [...groups.entries()]
    .map(([category, group]) => ({
      category,
      amount: round2(group.amount),
      transactions: group.transactions,
      sharePct: total === 0 ? 0 : round2((group.amount / total) * 100),
    }))
    .sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category));

  return {
    currency: CURRENCY,
    total,
    highestCategory: categories[0]?.category ?? null,
    categories,
  };
}

/**
 * Budget vs expenditure. `proposedAmount` answers "can I spend another X?"
 * using exact arithmetic and the current remaining balance.
 */
export function getBudgetStatus(expenses, budget, proposedAmount = null) {
  const total = round2(expenses.reduce((sum, expense) => sum + expense.amount, 0));
  const remaining = round2(budget - total);

  const status = {
    currency: CURRENCY,
    budget: round2(budget),
    total,
    remaining,
    spentPct: budget === 0 ? 0 : round2((total / budget) * 100),
    overBudget: remaining < 0,
    status: remaining < 0 ? "over_budget" : "within_budget",
  };

  if (proposedAmount !== null && proposedAmount !== undefined) {
    const proposed = round2(proposedAmount);
    status.proposedAmount = proposed;
    status.canAfford = proposed <= remaining;
    status.shortfall = proposed > remaining ? round2(proposed - remaining) : 0;
    status.remainingAfterProposed = round2(remaining - proposed);
  }

  return status;
}
