import { MONTHLY_BUDGET, STARTER_EXPENSES, cloneExpenses } from "./data.js";
import { getBudgetStatus, normalizeCategory, round2 } from "./budget.js";

/**
 * In-memory store for one month of expenses.
 *
 * Read-only tools never touch it. `addExpense` is the single writer, and it is
 * only reachable through an authorized `add_expense` tool call. Everything here
 * lives in process memory, so any added expense resets when the server restarts.
 */
export function createExpenseStore({ expenses = STARTER_EXPENSES, monthlyBudget = MONTHLY_BUDGET } = {}) {
  let records = cloneExpenses(expenses);
  let budget = monthlyBudget;

  return {
    getExpenses() {
      return records;
    },
    getBudget() {
      return budget;
    },
    /** Test/demo helper; also useful after an unauthorized mutation attempt. */
    snapshot() {
      return { currency: "INR", monthlyBudget: budget, expenses: records.map((record) => ({ ...record })) };
    },
    addExpense({ category, amount }) {
      const normalized = normalizeCategory(category);
      if (!normalized) throw new Error("Category is required.");
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("Amount must be a positive number.");

      const nextId = records.reduce((max, record) => Math.max(max, record.id), 0) + 1;
      const record = { id: nextId, category: normalized, amount: round2(amount) };
      records = [...records, record];

      return {
        added: record,
        ...getBudgetStatus(records, budget),
        inMemoryOnly: true,
        note: "This expense is stored in server memory only; it resets when the server restarts.",
      };
    },
  };
}
