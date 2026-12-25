import { MajikMoney } from "@thezelijah/majik-money";
import { isPlainRecord } from "@thezelijah/majik-sku";
import { MAJIK_PRODUCT_LIMITS } from "../constants/product.js";
import type { ProductPriceTier, ProductPricing } from "../contracts/product-domain.js";
import { isPositiveSafeInteger } from "../utils/quantities.js";

function readOwnDataValue(record: object, key: string, field: string): unknown {
  let descriptor: PropertyDescriptor | undefined;
  try {
    descriptor = Object.getOwnPropertyDescriptor(record, key);
  } catch {
    throw new TypeError(field + " cannot be inspected safely.");
  }
  if (descriptor === undefined || !("value" in descriptor)) {
    throw new TypeError(field + " must be an own data property.");
  }
  return descriptor.value;
}

/** Validate and sort price tiers by ascending minimum quantity. */
export function normalizePriceTiers(value: unknown): readonly ProductPriceTier[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new TypeError("pricing.tiers must be an array.");
  if (value.length > MAJIK_PRODUCT_LIMITS.priceTiers) {
    throw new RangeError(
      "pricing.tiers exceeds the maximum of " + MAJIK_PRODUCT_LIMITS.priceTiers + " entries."
    );
  }

  const tiers: ProductPriceTier[] = [];
  const seen = new Set<number>();
  for (let index = 0; index < value.length; index += 1) {
    const tierValue = readOwnDataValue(value, String(index), "pricing.tiers[" + index + "]");
    if (!isPlainRecord(tierValue)) {
      throw new TypeError("pricing.tiers[" + index + "] must be a plain object.");
    }
    const minimumQuantity = readOwnDataValue(
      tierValue, "minimumQuantity", "pricing.tiers[" + index + "].minimumQuantity"
    );
    const unitPrice = readOwnDataValue(
      tierValue, "unitPrice", "pricing.tiers[" + index + "].unitPrice"
    );

    if (!isPositiveSafeInteger(minimumQuantity)) {
      throw new TypeError(
        "pricing.tiers[" + index + "].minimumQuantity must be a positive safe integer."
      );
    }
    if (seen.has(minimumQuantity)) {
      throw new RangeError(
        "pricing.tiers contains duplicate minimum quantity " + minimumQuantity + "."
      );
    }
    if (!(unitPrice instanceof MajikMoney)) {
      throw new TypeError("pricing.tiers[" + index + "].unitPrice must be MajikMoney.");
    }

    seen.add(minimumQuantity);
    tiers.push({ minimumQuantity, unitPrice });
  }

  tiers.sort((left, right) => {
    if (left.minimumQuantity < right.minimumQuantity) return -1;
    if (left.minimumQuantity > right.minimumQuantity) return 1;
    return 0;
  });
  return tiers;
}

/** Create a detached pricing value with its tiers in canonical order. */
export function normalizeProductPricing(value: unknown): ProductPricing {
  if (!isPlainRecord(value)) throw new TypeError("pricing must be a plain object.");
  const basePrice = readOwnDataValue(value, "basePrice", "pricing.basePrice");
  if (!(basePrice instanceof MajikMoney)) {
    throw new TypeError("pricing.basePrice must be MajikMoney.");
  }

  const normalized: {
    basePrice: MajikMoney;
    compareAtPrice?: MajikMoney;
    tiers?: readonly ProductPriceTier[];
  } = { basePrice };

  const compareAtDescriptor = Object.getOwnPropertyDescriptor(value, "compareAtPrice");
  if (compareAtDescriptor !== undefined) {
    if (!("value" in compareAtDescriptor)) {
      throw new TypeError("pricing.compareAtPrice must be an own data property.");
    }
    if (compareAtDescriptor.value !== undefined) {
      if (!(compareAtDescriptor.value instanceof MajikMoney)) {
        throw new TypeError("pricing.compareAtPrice must be MajikMoney when provided.");
      }
      normalized.compareAtPrice = compareAtDescriptor.value;
    }
  }

  const tiersDescriptor = Object.getOwnPropertyDescriptor(value, "tiers");
  if (tiersDescriptor !== undefined) {
    if (!("value" in tiersDescriptor)) {
      throw new TypeError("pricing.tiers must be an own data property.");
    }
    const tiers = normalizePriceTiers(tiersDescriptor.value);
    if (tiers !== undefined) normalized.tiers = tiers;
  }
  return normalized;
}

/** Resolve one order-line unit price using the highest matching tier threshold. */
export function selectUnitPrice(pricing: ProductPricing, quantity: number): MajikMoney {
  if (!isPositiveSafeInteger(quantity)) {
    throw new TypeError("quantity must be a positive safe integer.");
  }

  const tiers = pricing.tiers ?? [];
  let low = 0;
  let high = tiers.length - 1;
  let selected: ProductPriceTier | undefined;
  while (low <= high) {
    const middle = low + Math.floor((high - low) / 2);
    const tier = tiers[middle];
    if (tier === undefined) break;
    if (tier.minimumQuantity <= quantity) {
      selected = tier;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return selected?.unitPrice ?? pricing.basePrice;
}
