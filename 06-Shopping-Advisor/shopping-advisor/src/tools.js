import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { searchProduct, filterProducts, checkStock, calculateBundle } from "./business.js";

/* ------------------------------ Zod schemas ------------------------------ */

export const searchProductSchema = z.object({
  productName: z
    .string()
    .trim()
    .min(1, "productName is required")
    .describe('Exact or partial product name from the store catalogue, e.g. "MacBook Air".')
});

export const filterProductsSchema = z.object({
  category: z
    .string()
    .trim()
    .min(1, "category is required")
    .describe('Catalogue category, e.g. "laptop" or "accessories".'),
  maxPrice: z
    .number()
    .finite()
    .nonnegative()
    .optional()
    .describe("Maximum price in INR, inclusive. Omit for no budget limit."),
  minRamGB: z
    .number()
    .finite()
    .positive()
    .optional()
    .describe("Minimum RAM in GB. Products without a RAM figure are excluded when set.")
});

export const checkStockSchema = z.object({
  productName: z
    .string()
    .trim()
    .min(1, "productName is required")
    .describe("Product whose current store availability should be checked.")
});

export const calculateBundleSchema = z.object({
  items: z
    .array(
      z.object({
        productName: z.string().trim().min(1, "productName is required"),
        quantity: z.coerce.number().int().positive().default(1)
      })
    )
    .min(1, "at least one item is required"),
  budget: z
    .number()
    .finite()
    .nonnegative()
    .optional()
    .describe("Optional total budget in INR, inclusive.")
});

/* -------------------------------- Tools ---------------------------------- */

export const searchProductTool = tool(
  async ({ productName }) => JSON.stringify(searchProduct(productName)),
  {
    name: "search_product",
    description:
      "Look up one product in the internal store catalogue by name and return its store price, category, RAM and stock. Use for questions about a specific product's store price or details. Never use web search for these facts.",
    schema: searchProductSchema
  }
);

export const filterProductsTool = tool(
  async ({ category, maxPrice, minRamGB }) =>
    JSON.stringify(filterProducts({ category, maxPrice, minRamGB })),
  {
    name: "filter_products",
    description:
      "Filter internal store products by category with an optional inclusive maximum price (INR) and optional minimum RAM in GB. Returns matching products with their stock, plus the cheapest in-stock option. Use for budget/spec recommendation questions.",
    schema: filterProductsSchema
  }
);

export const checkStockTool = tool(
  async ({ productName }) => JSON.stringify(checkStock(productName)),
  {
    name: "check_stock",
    description:
      "Check whether one named product is currently available in the internal store and how many units are in stock. Use for availability questions.",
    schema: checkStockSchema
  }
);

export const calculateBundleTool = tool(
  async ({ items, budget }) => JSON.stringify(calculateBundle({ items, budget })),
  {
    name: "calculate_bundle",
    description:
      "Calculate the combined store price of several selected products with quantities and optionally check it against a budget in INR. Validates that products exist and quantities are positive integers.",
    schema: calculateBundleSchema
  }
);

/** The three required custom tools plus the bonus bundle calculator. */
export const customTools = [
  searchProductTool,
  filterProductsTool,
  checkStockTool,
  calculateBundleTool
];
