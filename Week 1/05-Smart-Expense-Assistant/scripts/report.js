/**
 * Prerequisite demo: runs the deterministic business functions directly, with
 * no LLM involved, and prints the reference table plus the acceptance checks.
 *
 *   npm run report
 */
import { getBreakdown, getBudgetStatus, getCategoryTotal, getTotal } from "../src/expenses/budget.js";
import { MONTHLY_BUDGET, STARTER_EXPENSES } from "../src/expenses/data.js";

const format = (value) => `INR ${value.toLocaleString("en-IN")}`;

console.log("Expense breakdown (deterministic, no LLM)\n");
const breakdown = getBreakdown(STARTER_EXPENSES);
for (const entry of breakdown.categories) {
  console.log(
    `  ${entry.category.padEnd(15)} ${format(entry.amount).padStart(11)}  ${entry.sharePct.toFixed(1)}%  (${entry.transactions} tx)`,
  );
}
console.log(`  ${"TOTAL".padEnd(15)} ${format(breakdown.total).padStart(11)}`);

const total = getTotal(STARTER_EXPENSES);
const budget = getBudgetStatus(STARTER_EXPENSES, MONTHLY_BUDGET);
const food = getCategoryTotal(STARTER_EXPENSES, "food");
const rent = getCategoryTotal(STARTER_EXPENSES, "rent");
const propose = getBudgetStatus(STARTER_EXPENSES, MONTHLY_BUDGET, 8000);

console.log("\nAcceptance checks\n");
console.log(`  Total spent:            ${format(total.total)}`);
console.log(`  Food:                   ${format(food.amount)}`);
console.log(`  Highest category:       ${breakdown.highestCategory} (${format(breakdown.categories[0].amount)})`);
console.log(`  Remaining budget:       ${format(budget.remaining)} of ${format(budget.budget)}`);
console.log(
  `  Spend another 8,000:    ${propose.canAfford ? "fits" : `exceeds budget by ${format(propose.shortfall)}`}`,
);
console.log(`  Rent:                   ${rent.found ? "found" : "no recorded category"} (known: ${rent.availableCategories.join(", ")})`);
