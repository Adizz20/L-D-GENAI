import { tool } from "langchain";
import { z } from "zod";

import { getBreakdown, getBudgetStatus, getCategoryTotal, getTotal, normalizeCategory } from "../expenses/budget.js";
import { createExpenseStore } from "../expenses/store.js";

/**
 * Tool definitions.
 *
 * Each tool wraps exactly one deterministic business function. Outputs are
 * compact JSON so the model can interpret them without re-doing arithmetic.
 * The store, user authorization and logger are captured per request, so tools
 * are pure with respect to everything else.
 */

const noArgsSchema = z.object({});

/** A confirmation only counts if it names the same category and amount. */
export function isAuthorized(authorization, { category, amount }) {
  return Boolean(
    authorization?.confirmed === true &&
      normalizeCategory(authorization.category) === normalizeCategory(category) &&
      Number(authorization.amount) === Number(amount),
  );
}

/**
 * Build the four required tools plus the optional bonus tool.
 * @param {object} [options]
 * @param {ReturnType<typeof createExpenseStore>} [options.store]
 * @param {{confirmed?: boolean, category?: string, amount?: number}|null} [options.authorization]
 * @param {(entry: {tool: string, input: unknown}) => void} [options.logger]
 */
export function createExpenseTools({ store = createExpenseStore(), authorization = null, logger } = {}) {
  const log = (name, input) => {
    if (typeof logger === "function") logger({ tool: name, input });
  };

  const getTotalExpenses = tool(
    async () => {
      log("get_total_expenses", {});
      return JSON.stringify(getTotal(store.getExpenses()));
    },
    {
      name: "get_total_expenses",
      description:
        "Return the total amount spent this month (INR) plus the number of transactions. Use for questions about overall spending.",
      schema: noArgsSchema,
    },
  );

  const getCategoryExpenses = tool(
    async ({ category }) => {
      log("get_category_expenses", { category });
      return JSON.stringify(getCategoryTotal(store.getExpenses(), category));
    },
    {
      name: "get_category_expenses",
      description:
        "Return the amount spent in one named expense category this month. Unknown categories return found:false plus the categories that do exist — never report zero for them.",
      schema: z.object({
        category: z.string().trim().min(1).describe("Category name to look up, e.g. 'food' or 'shopping'."),
      }),
    },
  );

  const getExpenseBreakdown = tool(
    async () => {
      log("get_expense_breakdown", {});
      return JSON.stringify(getBreakdown(store.getExpenses()));
    },
    {
      name: "get_expense_breakdown",
      description:
        "Return spending grouped by category (amount, transaction count and share of total), sorted highest first. Use for 'where am I spending the most', category comparisons, highest-category questions and data-grounded suggestions.",
      schema: noArgsSchema,
    },
  );

  const getBudgetStatusTool = tool(
    async ({ proposedAmount }) => {
      log("get_budget_status", proposedAmount === undefined ? {} : { proposedAmount });
      return JSON.stringify(
        getBudgetStatus(store.getExpenses(), store.getBudget(), proposedAmount ?? null),
      );
    },
    {
      name: "get_budget_status",
      description:
        "Return the monthly budget, total spent and remaining balance in INR. Pass proposedAmount to also check whether a prospective purchase fits and by how much it exceeds the balance. Use for 'how much is left' and 'can I spend X' questions.",
      schema: z.object({
        proposedAmount: z
          .number()
          .positive()
          .optional()
          .describe("Optional prospective expense amount in INR to test against the remaining budget."),
      }),
    },
  );

  const addExpense = tool(
    async ({ category, amount }) => {
      log("add_expense", { category, amount });

      // Authorization is enforced here, in application code — an instruction to
      // the model is not a permission check.
      if (!isAuthorized(authorization, { category, amount })) {
        return JSON.stringify({
          error: "not_authorized",
          message:
            "Adding an expense requires explicit user confirmation. Ask the user to confirm the category and amount, then have them repeat the request with confirmation.",
          requested: { category: normalizeCategory(category), amount },
        });
      }

      try {
        return JSON.stringify(store.addExpense({ category, amount }));
      } catch (error) {
        return JSON.stringify({ error: "invalid_expense", message: error.message });
      }
    },
    {
      name: "add_expense",
      description:
        "Add one expense to this month's in-memory records after the user has explicitly confirmed it. Rejects non-positive or non-finite amounts. Changes reset when the server restarts.",
      schema: z.object({
        category: z.string().trim().min(1).describe("Expense category, e.g. 'food'."),
        amount: z.number().positive().describe("Positive expense amount in INR."),
      }),
    },
  );

  return {
    store,
    tools: [getTotalExpenses, getCategoryExpenses, getExpenseBreakdown, getBudgetStatusTool, addExpense],
  };
}
