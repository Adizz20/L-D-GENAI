import assert from "node:assert/strict";
import test from "node:test";

import {
  getBreakdown,
  getBudgetStatus,
  getCategoryTotal,
  getTotal,
} from "../src/expenses/budget.js";
import { MONTHLY_BUDGET, STARTER_EXPENSES } from "../src/expenses/data.js";

test("total expenditure matches the reference value", () => {
  assert.deepEqual(getTotal(STARTER_EXPENSES), { currency: "INR", total: 13500, transactions: 10 });
});

test("category totals match the reference table", () => {
  const expected = { food: 2200, travel: 1800, shopping: 5500, entertainment: 2200, utilities: 1800 };
  for (const [category, amount] of Object.entries(expected)) {
    const result = getCategoryTotal(STARTER_EXPENSES, category);
    assert.equal(result.found, true);
    assert.equal(result.amount, amount, `${category} total`);
  }
});

test("category lookup is case- and whitespace-insensitive", () => {
  assert.equal(getCategoryTotal(STARTER_EXPENSES, "  Food ").amount, 2200);
  assert.equal(getCategoryTotal(STARTER_EXPENSES, "SHOPPING").amount, 5500);
});

test("unknown categories return not-found with available categories, not zero", () => {
  const result = getCategoryTotal(STARTER_EXPENSES, "rent");
  assert.equal(result.found, false);
  assert.equal(result.amount, undefined);
  assert.match(result.message, /No recorded category "rent"/);
  assert.deepEqual(result.availableCategories, [
    "entertainment",
    "food",
    "shopping",
    "travel",
    "utilities",
  ]);
});

test("breakdown groups amounts by category, highest first", () => {
  const breakdown = getBreakdown(STARTER_EXPENSES);
  assert.equal(breakdown.total, 13500);
  assert.equal(breakdown.highestCategory, "shopping");
  assert.deepEqual(
    breakdown.categories.map((entry) => [entry.category, entry.amount, entry.transactions]),
    [
      ["shopping", 5500, 2],
      ["entertainment", 2200, 2],
      ["food", 2200, 3],
      ["travel", 1800, 2],
      ["utilities", 1800, 1],
    ],
  );
  const shareSum = breakdown.categories.reduce((sum, entry) => sum + entry.sharePct, 0);
  assert.ok(Math.abs(shareSum - 100) < 0.01, "shares should sum to 100%");
});

test("budget status reports budget, total and remaining", () => {
  const status = getBudgetStatus(STARTER_EXPENSES, MONTHLY_BUDGET);
  assert.equal(status.budget, 20000);
  assert.equal(status.total, 13500);
  assert.equal(status.remaining, 6500);
  assert.equal(status.overBudget, false);
});

test("proposed spend of INR 8,000 exceeds the balance by INR 1,500", () => {
  const status = getBudgetStatus(STARTER_EXPENSES, MONTHLY_BUDGET, 8000);
  assert.equal(status.canAfford, false);
  assert.equal(status.shortfall, 1500);
  assert.equal(status.remainingAfterProposed, -1500);
});

test("proposed spend within budget fits", () => {
  const status = getBudgetStatus(STARTER_EXPENSES, MONTHLY_BUDGET, 6500);
  assert.equal(status.canAfford, true);
  assert.equal(status.shortfall, 0);
  assert.equal(status.remainingAfterProposed, 0);
});

test("empty data yields zero totals without dividing by zero", () => {
  assert.deepEqual(getTotal([]), { currency: "INR", total: 0, transactions: 0 });
  const breakdown = getBreakdown([]);
  assert.deepEqual(breakdown.categories, []);
  assert.equal(breakdown.highestCategory, null);
  const status = getBudgetStatus([], MONTHLY_BUDGET);
  assert.equal(status.remaining, 20000);
  assert.equal(status.spentPct, 0);
});

test("budget exceeded is reported deterministically", () => {
  const status = getBudgetStatus(STARTER_EXPENSES, 10000);
  assert.equal(status.overBudget, true);
  assert.equal(status.remaining, -3500);
  assert.equal(status.status, "over_budget");
});

test("read-only calculations never mutate the starter array", () => {
  const before = JSON.stringify(STARTER_EXPENSES);
  getTotal(STARTER_EXPENSES);
  getCategoryTotal(STARTER_EXPENSES, "food");
  getBreakdown(STARTER_EXPENSES);
  getBudgetStatus(STARTER_EXPENSES, MONTHLY_BUDGET, 8000);
  assert.equal(JSON.stringify(STARTER_EXPENSES), before);
});
