import { isPlainRecord } from "@thezelijah/majik-sku";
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
): number {
  let isArray = false;
  try {
    isArray = Array.isArray(entries);
  } catch {
    throw new TypeError(label + " cannot be inspected safely.");
  }
  if (!isArray) {
    throw new TypeError(label + " must be an array.");
  }

  let lengthDescriptor: PropertyDescriptor | undefined;
  try {
    lengthDescriptor = Object.getOwnPropertyDescriptor(entries, "length");
  } catch {
    throw new TypeError(label + " has an unreadable array length.");
  }
  const length: unknown = lengthDescriptor?.value;
  if (typeof length !== "number" || !Number.isSafeInteger(length) || length < 0) {
    throw new TypeError(label + " must have a valid own array length.");
  }
  if (length > maximum) {
    throw new RangeError(label + " exceeds the maximum of " + maximum + " entries.");
  }
  return length;
}

function readArrayEntry<T>(entries: readonly T[], index: number, label: string): T {
  let descriptor: PropertyDescriptor | undefined;
  try {
    descriptor = Object.getOwnPropertyDescriptor(entries, String(index));
  } catch {
    throw new TypeError(label + " cannot be inspected safely.");
  }
  if (descriptor === undefined || !("value" in descriptor)) {
    throw new TypeError(label + " must be an own data property.");
  }
  return descriptor.value as T;
}

function isPlainRecordSafely(value: unknown): value is Record<string, unknown> {
  try {
    return isPlainRecord(value);
  } catch {
    return false;
  }
}

function assertPlainEntry(value: unknown, field: string): asserts value is object {
  if (!isPlainRecordSafely(value)) {
    throw new TypeError(field + " must be a plain entry object.");
  }
}

/** Read only an own data property; never execute caller-supplied accessors. */
function readOwnDataProperty(record: object, property: string, field: string): unknown {
  let descriptor: PropertyDescriptor | undefined;
  try {
    descriptor = Object.getOwnPropertyDescriptor(record, property);
  } catch {
    throw new TypeError(field + " cannot be inspected safely.");
  }
  if (descriptor === undefined || !("value" in descriptor)) {
    throw new TypeError(field + " must be an own data property.");
  }
  return descriptor.value;
}

function normalizeMonths<T extends { readonly month: string }>(
  entries: readonly T[],
  length: number,
  label: string
): readonly T[] {
  const seen = new Set<string>();
  const records: Array<{ entry: T; month: string }> = [];

  for (let index = 0; index < length; index += 1) {
    const field = label + "[" + index + "]";
    const entry = readArrayEntry(entries, index, field);
    assertPlainEntry(entry, field);

    const monthValue = readOwnDataProperty(entry, "month", field + ".month");
    if (typeof monthValue !== "string" || !isValidProductMonth(monthValue)) {
      throw new TypeError(field + ".month must be a canonical YYYY-MM month.");
    }
    if (seen.has(monthValue)) {
      throw new RangeError(label + " contains duplicate month " + monthValue + ".");
    }

    seen.add(monthValue);
    records.push({ entry: entry as T, month: monthValue });
  }

  return records
    .sort((left, right) => left.month < right.month ? -1 : left.month > right.month ? 1 : 0)
    .map(({ entry }) => entry);
}

/** Validate and chronologically normalize a complete monthly sales forecast. */
export function normalizeSalesForecasts(
  entries: readonly ProductSalesForecast[]
): readonly ProductSalesForecast[] {
  const length = assertEntryCollection(
    entries,
    MAJIK_PRODUCT_LIMITS.salesForecasts,
    "salesForecasts"
  );

  for (let index = 0; index < length; index += 1) {
    const field = "salesForecasts[" + index + "]";
    const entry = readArrayEntry(entries, index, field);
    assertPlainEntry(entry, field);

    const expectedUnits = readOwnDataProperty(entry, "expectedUnits", field + ".expectedUnits");
    if (
      typeof expectedUnits !== "number" ||
      !Number.isFinite(expectedUnits) ||
      expectedUnits < 0 ||
      expectedUnits > MAJIK_PRODUCT_LIMITS.maximumQuantity
    ) {
      throw new RangeError(field + ".expectedUnits must be a non-negative finite number within the supported numeric range.");
    }
  }

  return normalizeMonths(entries, length, "salesForecasts");
}

/** Validate and chronologically normalize a complete monthly supply plan. */
export function normalizeSupplyPlans(
  entries: readonly ProductSupplyPlan[]
): readonly ProductSupplyPlan[] {
  const length = assertEntryCollection(
    entries,
    MAJIK_PRODUCT_LIMITS.supplyPlans,
    "supplyPlans"
  );

  for (let index = 0; index < length; index += 1) {
    const field = "supplyPlans[" + index + "]";
    const entry = readArrayEntry(entries, index, field);
    assertPlainEntry(entry, field);

    const plannedUnits = readOwnDataProperty(entry, "plannedUnits", field + ".plannedUnits");
    if (
      typeof plannedUnits !== "number" ||
      !Number.isFinite(plannedUnits) ||
      plannedUnits < 0 ||
      plannedUnits > MAJIK_PRODUCT_LIMITS.maximumQuantity
    ) {
      throw new RangeError(field + ".plannedUnits must be a non-negative finite number within the supported numeric range.");
    }
  }

  return normalizeMonths(entries, length, "supplyPlans");
}

/** Normalize both planning collections independently without conflating their meanings. */
export function normalizeProductPlanning(planning: ProductPlanning): ProductPlanning {
  if (!isPlainRecordSafely(planning)) {
    throw new TypeError("planning must be a plain object.");
  }

  const salesForecasts = readOwnDataProperty(
    planning,
    "salesForecasts",
    "planning.salesForecasts"
  );
  const supplyPlans = readOwnDataProperty(
    planning,
    "supplyPlans",
    "planning.supplyPlans"
  );

  return {
    salesForecasts: normalizeSalesForecasts(salesForecasts as readonly ProductSalesForecast[]),
    supplyPlans: normalizeSupplyPlans(supplyPlans as readonly ProductSupplyPlan[])
  };
}
