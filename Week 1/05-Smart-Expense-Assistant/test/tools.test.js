import assert from "node:assert/strict";
import test from "node:test";

import { createExpenseTools } from "../src/agent/tools.js";
import { createExpenseStore } from "../src/expenses/store.js";

function toolsFor(options = {}) {
  const store = createExpenseStore();
  const created = createExpenseTools({ store, ...options });
  const byName = Object.fromEntries(created.tools.map((entry) => [entry.name, entry]));
  return { store, byName };
}

async function parse(result) {
  return JSON.parse(await result);
}

test("all required tools are registered with distinct names", () => {
  const { byName } = toolsFor();
  assert.deepEqual(Object.keys(byName).sort(), [
    "add_expense",
    "get_budget_status",
    "get_category_expenses",
    "get_expense_breakdown",
    "get_total_expenses",
  ]);
});

test("get_total_expenses returns INR 13,500", async () => {
  const { byName } = toolsFor();
  const output = await parse(byName.get_total_expenses.invoke({}));
  assert.equal(output.total, 13500);
  assert.equal(output.currency, "INR");
});

test("get_category_expenses returns INR 2,200 for food", async () => {
  const { byName } = toolsFor();
  const output = await parse(byName.get_category_expenses.invoke({ category: "food" }));
  assert.equal(output.found, true);
  assert.equal(output.amount, 2200);
});

test("get_expense_breakdown names shopping as highest", async () => {
  const { byName } = toolsFor();
  const output = await parse(byName.get_expense_breakdown.invoke({}));
  assert.equal(output.highestCategory, "shopping");
  assert.equal(output.categories[0].amount, 5500);
});

test("get_budget_status handles a proposed INR 8,000 spend", async () => {
  const { byName } = toolsFor();
  const output = await parse(byName.get_budget_status.invoke({ proposedAmount: 8000 }));
  assert.equal(output.remaining, 6500);
  assert.equal(output.shortfall, 1500);
});

test("get_category_expenses schema rejects a missing category", async () => {
  const { byName } = toolsFor();
  await assert.rejects(() => byName.get_category_expenses.invoke({}));
});

test("add_expense refuses without explicit user authorization", async () => {
  const { store, byName } = toolsFor();
  const before = JSON.stringify(store.snapshot());
  const output = await parse(byName.add_expense.invoke({ category: "food", amount: 500 }));
  assert.equal(output.error, "not_authorized");
  assert.equal(JSON.stringify(store.snapshot()), before, "store must be unchanged");
});

test("authorization for a different amount does not carry over", async () => {
  const { store, byName } = toolsFor({ authorization: { confirmed: true, category: "food", amount: 500 } });
  const output = await parse(byName.add_expense.invoke({ category: "food", amount: 900 }));
  assert.equal(output.error, "not_authorized");
  assert.equal(store.getExpenses().length, 10);
});

test("add_expense succeeds with matching authorization and updates totals", async () => {
  const { store, byName } = toolsFor({ authorization: { confirmed: true, category: "Food", amount: 500 } });
  const output = await parse(byName.add_expense.invoke({ category: "food", amount: 500 }));
  assert.equal(output.added.amount, 500);
  assert.equal(output.total, 14000);
  assert.equal(output.remaining, 6000);
  assert.equal(output.inMemoryOnly, true);
  assert.equal(store.getExpenses().length, 11);
});

test("add_expense validates positive finite amounts at the schema boundary", async () => {
  const authorization = { confirmed: true, category: "food", amount: -100 };
  const { store, byName } = toolsFor({ authorization });
  await assert.rejects(() => byName.add_expense.invoke({ category: "food", amount: -100 }));
  await assert.rejects(() => byName.add_expense.invoke({ category: "food", amount: 0 }));
  await assert.rejects(() => byName.add_expense.invoke({ category: "food", amount: Number.NaN }));
  await assert.rejects(() => byName.add_expense.invoke({ category: "   ", amount: 100 }));
  assert.equal(store.getExpenses().length, 10);
});

test("store snapshot is isolated from the starter array", () => {
  const store = createExpenseStore();
  store.getExpenses()[0].amount = 999999;
  assert.equal(store.getExpenses()[0].amount, 999999);
  assert.equal(createExpenseStore().getExpenses()[0].amount, 450);
});
