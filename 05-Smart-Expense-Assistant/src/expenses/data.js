/**
 * Starter data for one simulated month. All amounts are in INR.
 * Read-only tools never mutate this array; see `store.js` for the mutable copy.
 */
export const MONTHLY_BUDGET = 20000;

export const STARTER_EXPENSES = [
  { id: 1, category: "food", amount: 450 },
  { id: 2, category: "travel", amount: 1200 },
  { id: 3, category: "shopping", amount: 2500 },
  { id: 4, category: "food", amount: 800 },
  { id: 5, category: "entertainment", amount: 1500 },
  { id: 6, category: "travel", amount: 600 },
  { id: 7, category: "food", amount: 950 },
  { id: 8, category: "shopping", amount: 3000 },
  { id: 9, category: "utilities", amount: 1800 },
  { id: 10, category: "entertainment", amount: 700 },
];

export const CURRENCY = "INR";

export function cloneExpenses(expenses = STARTER_EXPENSES) {
  return expenses.map((expense) => ({ ...expense }));
}
