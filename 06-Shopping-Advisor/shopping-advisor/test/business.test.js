import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeName,
  parseRamGB,
  searchProduct,
  filterProducts,
  checkStock,
  calculateBundle
} from "../src/business.js";
import { searchProductSchema, filterProductsSchema } from "../src/tools.js";

test("normalizeName ignores case, spacing and punctuation", () => {
  assert.equal(normalizeName("  MacBook   Air! "), "macbook air");
  assert.equal(normalizeName("ASUS-Vivobook"), "asus vivobook");
});

test("parseRamGB reads numeric capacity and tolerates missing RAM", () => {
  assert.equal(parseRamGB("8GB"), 8);
  assert.equal(parseRamGB("16 gb"), 16);
  assert.equal(parseRamGB("32"), 32);
  assert.equal(parseRamGB(undefined), null);
  assert.equal(parseRamGB("DDR5"), null);
});

test("searchProduct finds an existing product with store price", () => {
  const result = searchProduct("MacBook Air");
  assert.equal(result.found, true);
  assert.equal(result.product.price, 90000);
  assert.equal(result.product.currency, "INR");
  assert.equal(result.product.ramGB, 16);
});

test("searchProduct is case-insensitive and supports partial names", () => {
  assert.equal(searchProduct("macbook air").product.id, 3);
  assert.equal(searchProduct("vivobook").product.id, 2);
});

test("searchProduct reports unknown products without guessing", () => {
  const result = searchProduct("ThinkPad X1");
  assert.equal(result.found, false);
  assert.equal(result.reason, "unknown");
  assert.ok(result.candidates.includes("Lenovo IdeaPad"));
});

test("searchProduct reports ambiguous partial names instead of picking one", () => {
  const result = searchProduct("book");
  assert.equal(result.found, false);
  assert.equal(result.reason, "ambiguous");
  assert.deepEqual(result.candidates.sort(), ["ASUS Vivobook", "MacBook Air"]);
});

test("filterProducts applies inclusive maximum price", () => {
  const result = filterProducts({ category: "laptop", maxPrice: 60000 });
  assert.deepEqual(
    result.products.map((p) => p.name).sort(),
    ["ASUS Vivobook", "Dell Inspiron", "Lenovo IdeaPad"]
  );
  // Price exactly equal to the budget is included.
  assert.ok(result.products.some((p) => p.price === 60000));
});

test("filterProducts combines category, budget and minimum RAM", () => {
  const result = filterProducts({ category: "laptop", maxPrice: 60000, minRamGB: 16 });
  assert.deepEqual(result.products.map((p) => p.name), ["ASUS Vivobook", "Dell Inspiron"]);
  assert.equal(result.cheapestInStock.name, "ASUS Vivobook");
  assert.equal(result.inStockCount, 1);
});

test("filterProducts excludes products without RAM when RAM is required", () => {
  const result = filterProducts({ category: "accessories", minRamGB: 8 });
  assert.equal(result.count, 0);
});

test("filterProducts still returns out-of-stock products but flags them", () => {
  const result = filterProducts({ category: "laptop" });
  const dell = result.products.find((p) => p.name === "Dell Inspiron");
  assert.equal(dell.stock, 0);
  assert.equal(dell.inStock, false);
});

test("filterProducts rejects an unavailable RAM requirement gracefully (empty result)", () => {
  const result = filterProducts({ category: "laptop", minRamGB: 64 });
  assert.equal(result.count, 0);
  assert.equal(result.cheapestInStock, null);
});

test("filterProducts rejects invalid budgets and RAM values in JavaScript", () => {
  assert.throws(() => filterProducts({ category: "laptop", maxPrice: -1 }), /non-negative/);
  assert.throws(() => filterProducts({ category: "laptop", maxPrice: Number.POSITIVE_INFINITY }), /finite/);
  assert.throws(() => filterProducts({ category: "laptop", minRamGB: 0 }), /positive/);
  assert.throws(() => filterProducts({}), /category/);
});

test("checkStock reports zero stock as out of stock", () => {
  const result = checkStock("Dell Inspiron");
  assert.equal(result.inStock, false);
  assert.equal(result.availability, "out of stock");
  assert.match(result.note, /Not immediately purchasable/);
});

test("checkStock reports available products with unit count", () => {
  const result = checkStock("ASUS Vivobook");
  assert.equal(result.inStock, true);
  assert.equal(result.stock, 5);
  assert.equal(result.availability, "in stock");
});

test("checkStock on an unknown product does not claim availability", () => {
  const result = checkStock("MacBook Pro");
  assert.equal(result.found, false);
});

test("calculateBundle sums quantities and checks the budget inclusively", () => {
  const result = calculateBundle({
    items: [
      { productName: "Logitech Mouse", quantity: 2 },
      { productName: "Mechanical Keyboard", quantity: 1 }
    ],
    budget: 6500
  });
  assert.equal(result.total, 6500);
  assert.equal(result.withinBudget, true);
  assert.equal(result.remainingBudget, 0);
  assert.equal(result.allItemsAvailable, true);
});

test("calculateBundle flags out-of-stock and unknown items", () => {
  const result = calculateBundle({
    items: [
      { productName: "Dell Inspiron", quantity: 1 },
      { productName: "Mystery Webcam", quantity: 1 }
    ],
    budget: 70000
  });
  assert.equal(result.total, 60000);
  assert.equal(result.allItemsAvailable, false);
  assert.deepEqual(result.unavailableProducts, ["Dell Inspiron"]);
  assert.equal(result.unknownProducts.length, 1);
});

test("calculateBundle validates quantities and budgets", () => {
  assert.throws(() => calculateBundle({ items: [] }), /at least one/);
  assert.throws(
    () => calculateBundle({ items: [{ productName: "MacBook Air", quantity: 0 }] }),
    /positive integer/
  );
  assert.throws(
    () => calculateBundle({ items: [{ productName: "MacBook Air", quantity: 1 }], budget: -5 }),
    /non-negative/
  );
});

test("Zod tool schemas accept valid input and reject invalid input", () => {
  assert.equal(searchProductSchema.safeParse({ productName: "MacBook Air" }).success, true);
  assert.equal(searchProductSchema.safeParse({ productName: "   " }).success, false);
  assert.equal(searchProductSchema.safeParse({}).success, false);

  assert.equal(
    filterProductsSchema.safeParse({ category: "laptop", maxPrice: 0, minRamGB: 16 }).success,
    true
  );
  assert.equal(filterProductsSchema.safeParse({ category: "laptop", maxPrice: -100 }).success, false);
  assert.equal(filterProductsSchema.safeParse({ category: "laptop", minRamGB: 0 }).success, false);
  assert.equal(filterProductsSchema.safeParse({ category: "laptop", maxPrice: "60000" }).success, false);
});

test("calculate_bundle tool coerces numeric quantities and rejects invalid ones", async () => {
  const { calculateBundleTool } = await import("../src/tools.js");
  const output = JSON.parse(
    await calculateBundleTool.invoke({ items: [{ productName: "Logitech Mouse", quantity: "2" }] })
  );
  assert.equal(output.total, 3000);
  await assert.rejects(() => calculateBundleTool.invoke({ items: [] }), /did not match expected schema/);
});
