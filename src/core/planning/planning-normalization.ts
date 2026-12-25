import { MAJIK_PRODUCT_LIMITS } from "../constants/product.js";
import type {
  ProductPlanning,
  ProductSalesForecast,
  ProductSupplyPlan
} from "../contracts/product-domain.js";
import { isValidProductMonth } from "../utils/months.js";

function assertEntryCollection<T>(
  entries: readonly T[],
  maximum: number,
  label: string
): void {
  if (!Array.isArray(entries)) {
    throw new TypeError(label + " must be an array.");
  }
  if (entries.length > maximum) {
    throw new RangeError(label + " exceeds the maximum of " + maximum + " entries.");
  }
}

function normalizeMonths<T extends { readonly month: string }>(
  entries: readonly T[],
  label: string
): readonly T[] {
  const seen = new Set<string>();
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    if (entry === undefined || typeof entry !== "object" || entry === null) {
      throw new TypeError(label + "[" + index + "] must be a plain entry object.");
    }
    if (typeof entry.month !== "string" || !isValidProductMonth(entry.month)) {
      throw new TypeError(label + "[" + index + "].month must be a canonical YYYY-MM month.");
    }
    if (seen.has(entry.month)) {
      throw new RangeError(label + " contains duplicate month " + entry.month + ".");
    }
    seen.add(entry.month);
  }
  return [...entries].sort((left, right) => left.month < right.month ? -1 : left.month > right.month ? 1 : 0);
}

/** Validate and chronologically normalize a complete monthly sales forecast. */
export function normalizeSalesForecasts(
  entries: readonly ProductSalesForecast[]
): readonly ProductSalesForecast[] {
  assertEntryCollection(entries, MAJIK_PRODUCT_LIMITS.salesForecasts, "salesForecasts");
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    if (
      entry === undefined ||
      typeof entry.expectedUnits !== "number" ||
      !Number.isFinite(entry.expectedUnits) ||
      entry.expectedUnits < 0
    ) {
      throw new RangeError("salesForecasts[" + index + "].expectedUnits must be a non-negative finite number.");
    }
  }
  return normalizeMonths(entries, "salesForecasts");
}

/** Validate and chronologically normalize a complete monthly supply plan. */
export function normalizeSupplyPlans(
  entries: readonly ProductSupplyPlan[]
): readonly ProductSupplyPlan[] {
  assertEntryCollection(entries, MAJIK_PRODUCT_LIMITS.supplyPlans, "supplyPlans");
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    if (
      entry === undefined ||
      typeof entry.plannedUnits !== "number" ||
      !Number.isFinite(entry.plannedUnits) ||
      entry.plannedUnits < 0
    ) {
      throw new RangeError("supplyPlans[" + index + "].plannedUnits must be a non-negative finite number.");
    }
  }
  return normalizeMonths(entries, "supplyPlans");
}

/** Normalize both planning collections independently without conflating their meanings. */
export function normalizeProductPlanning(planning: ProductPlanning): ProductPlanning {
  if (typeof planning !== "object" || planning === null || Array.isArray(planning)) {
    throw new TypeError("planning must be a plain object.");
  }
  return {
    salesForecasts: normalizeSalesForecasts(planning.salesForecasts),
    supplyPlans: normalizeSupplyPlans(planning.supplyPlans)
  };
}
