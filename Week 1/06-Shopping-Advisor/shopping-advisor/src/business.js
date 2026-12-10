import { products } from "./catalogue.js";

/** Normalize a product name for tolerant matching: lowercase, alphanumerics only. */
export function normalizeName(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Parse "8GB" / "16 gb" / "16" into a numeric GB value.
 * Returns null when no capacity can be read (e.g. accessories).
 */
export function parseRamGB(ram) {
  if (typeof ram === "number") return Number.isFinite(ram) ? ram : null;
  if (typeof ram !== "string") return null;
  const match = ram.match(/(\d+(?:\.\d+)?)\s*gb/i) ?? ram.match(/^(\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

/** Plain, model-friendly view of a product (no internal-only fields hidden). */
export function toPublicProduct(product) {
  return {
    id: product.id,
    name: product.name,
    category: product.category,
    price: product.price,
    currency: "INR",
    stock: product.stock,
    inStock: product.stock > 0,
    ramGB: parseRamGB(product.ram),
    ram: product.ram ?? null
  };
}

/**
 * Exact-ish product lookup. Normalized equality wins; otherwise a unique
 * partial match (either direction) is accepted. Ambiguous partial matches are
 * reported instead of guessed.
 */
export function searchProduct(productName) {
  const query = normalizeName(productName);
  if (!query) {
    return { found: false, reason: "missing-name", message: "A product name is required." };
  }

  const exact = products.filter((p) => normalizeName(p.name) === query);
  if (exact.length === 1) {
    return { found: true, matchType: "exact", product: toPublicProduct(exact[0]) };
  }

  const partial = products.filter((p) => {
    const name = normalizeName(p.name);
    return name.includes(query) || query.includes(name);
  });

  if (partial.length === 1) {
    return { found: true, matchType: "partial", product: toPublicProduct(partial[0]) };
  }
  if (partial.length > 1) {
    return {
      found: false,
      reason: "ambiguous",
      message: `Multiple products match "${productName}". Ask the shopper which one they mean.`,
      candidates: partial.map((p) => p.name)
    };
  }
  return {
    found: false,
    reason: "unknown",
    message: `No product named "${productName}" exists in the store catalogue.`,
    candidates: products.map((p) => p.name)
  };
}

/**
 * Filter the catalogue by category and optional inclusive max price / minimum RAM.
 * Products that do not declare RAM are excluded when minRamGB is supplied.
 * Out-of-stock products are returned but flagged, never silently dropped.
 */
export function filterProducts({ category, maxPrice, minRamGB } = {}) {
  const wantedCategory = normalizeName(category);
  if (!wantedCategory) {
    throw new Error("category is required");
  }
  if (maxPrice !== undefined && (!Number.isFinite(maxPrice) || maxPrice < 0)) {
    throw new Error("maxPrice must be a non-negative finite number");
  }
  if (minRamGB !== undefined && (!Number.isFinite(minRamGB) || minRamGB <= 0)) {
    throw new Error("minRamGB must be a positive finite number");
  }

  const results = products
    .filter((p) => normalizeName(p.category) === wantedCategory)
    .filter((p) => (maxPrice === undefined ? true : p.price <= maxPrice))
    .filter((p) => {
      if (minRamGB === undefined) return true;
      const ram = parseRamGB(p.ram);
      return ram !== null && ram >= minRamGB;
    })
    .map(toPublicProduct)
    .sort((a, b) => a.price - b.price);

  const inStock = results.filter((p) => p.inStock);

  return {
    category: category.trim().toLowerCase(),
    filters: {
      maxPrice: maxPrice ?? null,
      minRamGB: minRamGB ?? null,
      maxPriceInclusive: true
    },
    count: results.length,
    products: results,
    inStockCount: inStock.length,
    cheapestInStock: inStock.length > 0 ? inStock[0] : null
  };
}

/** Availability for one exact product name. */
export function checkStock(productName) {
  const lookup = searchProduct(productName);
  if (!lookup.found) return lookup;

  const { product } = lookup;
  return {
    found: true,
    name: product.name,
    stock: product.stock,
    inStock: product.inStock,
    availability: product.inStock ? "in stock" : "out of stock",
    note: product.inStock
      ? `Immediately purchasable: ${product.stock} unit(s) available.`
      : "Not immediately purchasable: currently out of stock."
  };
}

/**
 * Bonus tool: combined price of a selected bundle plus optional budget check.
 * Validates every product and quantity before doing arithmetic.
 */
export function calculateBundle({ items, budget } = {}) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("items must contain at least one product");
  }
  if (budget !== undefined && (!Number.isFinite(budget) || budget < 0)) {
    throw new Error("budget must be a non-negative finite number");
  }

  const lines = [];
  const unknown = [];
  const unavailable = [];

  for (const item of items) {
    if (!item || typeof item.productName !== "string") {
      throw new Error("each item needs a productName");
    }
    const quantity = item.quantity ?? 1;
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new Error(`quantity for "${item.productName}" must be a positive integer`);
    }

    const lookup = searchProduct(item.productName);
    if (!lookup.found) {
      unknown.push({ productName: item.productName, reason: lookup.reason, message: lookup.message });
      continue;
    }

    const { product } = lookup;
    const lineTotal = product.price * quantity;
    lines.push({
      productName: product.name,
      unitPrice: product.price,
      quantity,
      lineTotal,
      currency: product.currency,
      inStock: product.inStock,
      stock: product.stock
    });
    if (!product.inStock) unavailable.push(product.name);
  }

  const total = lines.reduce((sum, line) => sum + line.lineTotal, 0);

  return {
    items: lines,
    unknownProducts: unknown,
    unavailableProducts: unavailable,
    total,
    currency: "INR",
    budget: budget ?? null,
    withinBudget: budget === undefined ? null : total <= budget,
    remainingBudget: budget === undefined ? null : budget - total,
    allItemsAvailable: unavailable.length === 0 && unknown.length === 0,
    note:
      unavailable.length > 0
        ? `Out of stock (not immediately purchasable): ${unavailable.join(", ")}.`
        : "All selected products are in stock."
  };
}
