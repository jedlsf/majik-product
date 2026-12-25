import { CURRENCIES, MajikMoney } from "@thezelijah/majik-money";
import {
  MAJIK_PRODUCT_LIMITS,
  ProductStatus,
  ProductVisibility
} from "../constants/product.js";
import { isValidProductMonth } from "../utils/months.js";
import { isNonNegativeSafeInteger, isPositiveSafeInteger } from "../utils/quantities.js";
import {
  MajikSKUValidationResult
} from "@thezelijah/majik-sku/majik-sku";
import { isPlainRecord, isWithinCharacterLimit } from "@thezelijah/majik-sku";
import { assertSafeProductDataGraph } from "../utils/clone-product-data.js";

/** Stable machine-readable validation codes owned by MajikProduct. */
export const MAJIK_PRODUCT_VALIDATION_CODES = Object.freeze({
  metadataInvalid: "majik-product.metadata.invalid",
  familyIdInvalid: "majik-product.metadata.family_id.invalid",
  attributesInvalid: "majik-product.metadata.attributes.invalid",
  pricingInvalid: "majik-product.pricing.invalid",
  basePriceInvalid: "majik-product.pricing.base_price.invalid",
  compareAtPriceInvalid: "majik-product.pricing.compare_at_price.invalid",
  priceTierInvalid: "majik-product.pricing.tier.invalid",
  priceTierDuplicate: "majik-product.pricing.tier.duplicate",
  priceTierOrder: "majik-product.pricing.tier.order",
  moneyCurrencyMismatch: "majik-product.money.currency_mismatch",
  costingInvalid: "majik-product.costing.invalid",
  costComponentInvalid: "majik-product.costing.component.invalid",
  costComponentDuplicate: "majik-product.costing.component.duplicate",
  inventoryInvalid: "majik-product.inventory.invalid",
  planningInvalid: "majik-product.planning.invalid",
  salesForecastInvalid: "majik-product.planning.sales_forecast.invalid",
  salesForecastDuplicate: "majik-product.planning.sales_forecast.duplicate",
  salesForecastOrder: "majik-product.planning.sales_forecast.order",
  supplyPlanInvalid: "majik-product.planning.supply_plan.invalid",
  supplyPlanDuplicate: "majik-product.planning.supply_plan.duplicate",
  supplyPlanOrder: "majik-product.planning.supply_plan.order",
  statusInvalid: "majik-product.settings.status.invalid",
  visibilityInvalid: "majik-product.settings.visibility.invalid",
  limitExceeded: "majik-product.limit.exceeded"
} as const);

/** Union of stable machine-readable product validation issue codes. */
export type MajikProductValidationCode =
  (typeof MAJIK_PRODUCT_VALIDATION_CODES)[keyof typeof MAJIK_PRODUCT_VALIDATION_CODES];

type IssueInput = {
  readonly code: MajikProductValidationCode;
  readonly field: string;
  readonly message: string;
};

function addIssue(issues: IssueInput[], issue: IssueInput): void {
  if (issues.length < 200) issues.push(issue);
}

function readOwnValue(record: object, key: string): unknown {
  try {
    const descriptor = Object.getOwnPropertyDescriptor(record, key);
    if (descriptor === undefined) return undefined;
    return "value" in descriptor ? descriptor.value : Symbol.for("majik-product.unreadable");
  } catch {
    return Symbol.for("majik-product.unreadable");
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return isPlainRecord(value);
}

/** Product attributes must be bounded JSON values, not arbitrary class instances. */
function isJsonAttributeValue(value: unknown): boolean {
  if (value === null || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value !== "object") return false;

  if (Array.isArray(value)) {
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const length = lengthDescriptor?.value;
    if (typeof length !== "number" || !Number.isSafeInteger(length)) return false;
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (descriptor === undefined || !("value" in descriptor) || !isJsonAttributeValue(descriptor.value)) return false;
    }
    return true;
  }

  if (!isPlainRecord(value)) return false;
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string" || key === "toJSON") return false;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor === undefined || !descriptor.enumerable) continue;
    if (!("value" in descriptor) || !isJsonAttributeValue(descriptor.value)) return false;
  }
  return true;
}

function moneyCurrency(value: unknown): string | undefined {
  if (!(value instanceof MajikMoney)) return undefined;
  try {
    const ownKeys = Reflect.ownKeys(value);
    if (
      ownKeys.length !== 2 ||
      !ownKeys.includes("currency") ||
      !ownKeys.includes("amount")
    ) return undefined;
    const currencyDescriptor = Object.getOwnPropertyDescriptor(value, "currency");
    const amountDescriptor = Object.getOwnPropertyDescriptor(value, "amount");
    if (currencyDescriptor === undefined || !("value" in currencyDescriptor)) return undefined;
    if (amountDescriptor === undefined || !("value" in amountDescriptor)) return undefined;
    if (Object.getOwnPropertyDescriptor(value, "toMinorString") !== undefined) return undefined;
    if (Object.getOwnPropertyDescriptor(value, "isNegative") !== undefined) return undefined;
    const currency = currencyDescriptor.value;
    if (!isPlainRecord(currency)) return undefined;
    const codeDescriptor = Object.getOwnPropertyDescriptor(currency, "code");
    if (codeDescriptor === undefined || !("value" in codeDescriptor)) return undefined;
    const code = codeDescriptor.value;
    if (
      typeof code !== "string" ||
      code.length === 0 ||
      code.trim() !== code ||
      !Object.prototype.hasOwnProperty.call(CURRENCIES, code) ||
      (CURRENCIES[code] as unknown) !== currency
    ) return undefined;
    const amount = MajikMoney.prototype.toMinorString.call(value);
    if (typeof amount !== "string" || !/^-?\d+$/.test(amount)) return undefined;
    return code;
  } catch {
    return undefined;
  }
}

function moneyIssueCode(field: string): MajikProductValidationCode {
  if (field === "metadata.pricing.basePrice") return MAJIK_PRODUCT_VALIDATION_CODES.basePriceInvalid;
  if (field === "metadata.pricing.compareAtPrice") return MAJIK_PRODUCT_VALIDATION_CODES.compareAtPriceInvalid;
  if (field.includes("metadata.pricing.tiers[")) return MAJIK_PRODUCT_VALIDATION_CODES.priceTierInvalid;
  if (field.includes("metadata.planning.salesForecasts[")) return MAJIK_PRODUCT_VALIDATION_CODES.salesForecastInvalid;
  return MAJIK_PRODUCT_VALIDATION_CODES.costComponentInvalid;
}
function validateMoney(
  value: unknown,
  field: string,
  currency: string | undefined,
  issues: IssueInput[]
): void {
  const valueCurrency = moneyCurrency(value);
  if (valueCurrency === undefined) {
    addIssue(issues, {
      code: moneyIssueCode(field),
      field,
      message: "must be a valid MajikMoney instance."
    });
    return;
  }
  if (currency !== undefined && valueCurrency !== currency) {
    addIssue(issues, {
      code: MAJIK_PRODUCT_VALIDATION_CODES.moneyCurrencyMismatch,
      field,
      message: "must use the product base-price currency (" + currency + ")."
    });
  }
  try {
    if (value instanceof MajikMoney && MajikMoney.prototype.isNegative.call(value)) {
      addIssue(issues, {
        code: moneyIssueCode(field),
        field,
        message: "must not be negative."
      });
    }
  } catch {
    addIssue(issues, {
      code: moneyIssueCode(field),
      field,
      message: "could not be inspected safely."
    });
  }
}

function validatePriceTiers(
  tiersValue: unknown,
  currency: string | undefined,
  issues: IssueInput[]
): void {
  if (tiersValue === undefined) return;
  if (!Array.isArray(tiersValue)) {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.pricingInvalid, field: "metadata.pricing.tiers", message: "must be an array." });
    return;
  }
  if (tiersValue.length > MAJIK_PRODUCT_LIMITS.priceTiers) {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.limitExceeded, field: "metadata.pricing.tiers", message: "exceeds the maximum of " + MAJIK_PRODUCT_LIMITS.priceTiers + " entries." });
    return;
  }
  const seen = new Set<number>();
  let previous = 0;
  for (let index = 0; index < tiersValue.length; index += 1) {
    const tier = readOwnValue(tiersValue, String(index));
    if (!isRecord(tier)) {
      addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.priceTierInvalid, field: "metadata.pricing.tiers[" + index + "]", message: "must be a plain object." });
      continue;
    }
    const minimumQuantity = readOwnValue(tier, "minimumQuantity");
    const unitPrice = readOwnValue(tier, "unitPrice");
    if (!isPositiveSafeInteger(minimumQuantity)) {
      addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.priceTierInvalid, field: "metadata.pricing.tiers[" + index + "].minimumQuantity", message: "must be a positive safe integer." });
    } else {
      if (seen.has(minimumQuantity)) {
        addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.priceTierDuplicate, field: "metadata.pricing.tiers[" + index + "].minimumQuantity", message: "must be unique." });
      }
      if (minimumQuantity <= previous) {
        addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.priceTierOrder, field: "metadata.pricing.tiers[" + index + "].minimumQuantity", message: "tiers must be sorted by ascending minimum quantity." });
      }
      seen.add(minimumQuantity);
      previous = minimumQuantity;
    }
    validateMoney(unitPrice, "metadata.pricing.tiers[" + index + "].unitPrice", currency, issues);
  }
}

function validateCosting(
  costingValue: unknown,
  currency: string | undefined,
  issues: IssueInput[]
): void {
  if (!isRecord(costingValue)) {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.costingInvalid, field: "metadata.costing", message: "must be a plain object." });
    return;
  }
  const components = readOwnValue(costingValue, "components");
  if (!Array.isArray(components)) {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.costingInvalid, field: "metadata.costing.components", message: "must be an array." });
    return;
  }
  if (components.length > MAJIK_PRODUCT_LIMITS.costComponents) {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.limitExceeded, field: "metadata.costing.components", message: "exceeds the maximum of " + MAJIK_PRODUCT_LIMITS.costComponents + " entries." });
    return;
  }
  const seen = new Set<string>();
  for (let index = 0; index < components.length; index += 1) {
    const component = readOwnValue(components, String(index));
    const field = "metadata.costing.components[" + index + "]";
    if (!isRecord(component)) {
      addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.costComponentInvalid, field, message: "must be a plain object." });
      continue;
    }
    const id = readOwnValue(component, "id");
    const name = readOwnValue(component, "name");
    const quantity = readOwnValue(component, "quantity");
    if (typeof id !== "string" || id.trim().length === 0 || id.trim() !== id) {
      addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.costComponentInvalid, field: field + ".id", message: "must be a non-empty trimmed string." });
    } else if (!isWithinCharacterLimit(id, MAJIK_PRODUCT_LIMITS.costComponentIdLength)) {
      addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.limitExceeded, field: field + ".id", message: "exceeds the maximum of " + MAJIK_PRODUCT_LIMITS.costComponentIdLength + " characters." });
    } else if (seen.has(id)) {
      addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.costComponentDuplicate, field: field + ".id", message: "must be unique within the product." });
    } else {
      seen.add(id);
    }
    if (typeof name !== "string" || name.trim().length === 0) {
      addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.costComponentInvalid, field: field + ".name", message: "must be a non-empty string." });
    } else if (!isWithinCharacterLimit(name, MAJIK_PRODUCT_LIMITS.costComponentNameLength)) {
      addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.limitExceeded, field: field + ".name", message: "exceeds the maximum of " + MAJIK_PRODUCT_LIMITS.costComponentNameLength + " characters." });
    }
    if (typeof quantity !== "number" || !Number.isFinite(quantity) || quantity <= 0) {
      addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.costComponentInvalid, field: field + ".quantity", message: "must be a positive finite number." });
    } else if (quantity > MAJIK_PRODUCT_LIMITS.maximumQuantity) {
      addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.limitExceeded, field: field + ".quantity", message: "exceeds the maximum supported quantity." });
    }
    validateMoney(readOwnValue(component, "unitCost"), field + ".unitCost", currency, issues);
    const unit = readOwnValue(component, "unit");
    if (unit !== undefined && (typeof unit !== "string" || unit.trim().length === 0)) {
      addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.costComponentInvalid, field: field + ".unit", message: "must be a non-empty string when provided." });
    } else if (typeof unit === "string" && !isWithinCharacterLimit(unit, MAJIK_PRODUCT_LIMITS.costComponentUnitLength)) {
      addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.limitExceeded, field: field + ".unit", message: "exceeds the maximum of " + MAJIK_PRODUCT_LIMITS.costComponentUnitLength + " characters." });
    }
  }
}

function validateInventory(inventoryValue: unknown, issues: IssueInput[]): void {
  if (!isRecord(inventoryValue)) {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.inventoryInvalid, field: "metadata.inventory", message: "must be a plain object." });
    return;
  }
  const tracking = readOwnValue(inventoryValue, "tracking");
  if (tracking === "untracked") return;
  if (tracking !== "tracked") {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.inventoryInvalid, field: "metadata.inventory.tracking", message: "must be 'tracked' or 'untracked'." });
    return;
  }
  const onHand = readOwnValue(inventoryValue, "onHand");
  const reserved = readOwnValue(inventoryValue, "reserved");
  const allowBackorder = readOwnValue(inventoryValue, "allowBackorder");
  if (!isNonNegativeSafeInteger(onHand)) {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.inventoryInvalid, field: "metadata.inventory.onHand", message: "must be a non-negative safe integer." });
  }
  if (!isNonNegativeSafeInteger(reserved)) {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.inventoryInvalid, field: "metadata.inventory.reserved", message: "must be a non-negative safe integer." });
  }
  if (typeof allowBackorder !== "boolean") {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.inventoryInvalid, field: "metadata.inventory.allowBackorder", message: "must be a boolean." });
  }
  const backorderLimit = readOwnValue(inventoryValue, "backorderLimit");
  if (backorderLimit !== undefined && !isPositiveSafeInteger(backorderLimit)) {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.inventoryInvalid, field: "metadata.inventory.backorderLimit", message: "must be a positive safe integer when provided." });
  }
  if (isNonNegativeSafeInteger(onHand) && isNonNegativeSafeInteger(reserved)) {
    const backordered = Math.max(0, reserved - onHand);
    if (backordered > 0 && allowBackorder === false) {
      addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.inventoryInvalid, field: "metadata.inventory.reserved", message: "cannot exceed on-hand stock when backorders are disabled." });
    }
    if (backordered > 0 && isPositiveSafeInteger(backorderLimit) && backordered > backorderLimit) {
      addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.inventoryInvalid, field: "metadata.inventory.backorderLimit", message: "must cover the current backordered quantity." });
    }
  }
}

function validatePlanning(planningValue: unknown, currency: string | undefined, issues: IssueInput[]): void {
  if (!isRecord(planningValue)) {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.planningInvalid, field: "metadata.planning", message: "must be a plain object." });
    return;
  }
  const sales = readOwnValue(planningValue, "salesForecasts");
  const supply = readOwnValue(planningValue, "supplyPlans");
  if (!Array.isArray(sales)) {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.planningInvalid, field: "metadata.planning.salesForecasts", message: "must be an array." });
  } else if (sales.length > MAJIK_PRODUCT_LIMITS.salesForecasts) {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.limitExceeded, field: "metadata.planning.salesForecasts", message: "exceeds the maximum of " + MAJIK_PRODUCT_LIMITS.salesForecasts + " entries." });
  } else {
    const seen = new Set<string>();
    let previousMonth: string | undefined;
    for (let index = 0; index < sales.length; index += 1) {
      const entry = readOwnValue(sales, String(index));
      const field = "metadata.planning.salesForecasts[" + index + "]";
      if (!isRecord(entry)) {
        addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.salesForecastInvalid, field, message: "must be a plain object." });
        continue;
      }
      const month = readOwnValue(entry, "month");
      const units = readOwnValue(entry, "expectedUnits");
      if (typeof month !== "string" || !isValidProductMonth(month)) {
        addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.salesForecastInvalid, field: field + ".month", message: "must be a canonical YYYY-MM month." });
      } else {
        if (seen.has(month)) {
          addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.salesForecastDuplicate, field: field + ".month", message: "must be unique within sales forecasts." });
        }
        if (previousMonth !== undefined && month < previousMonth) {
          addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.salesForecastOrder, field: field + ".month", message: "sales forecasts must be sorted by ascending month." });
        }
        seen.add(month);
        previousMonth = month;
      }
      if (typeof units !== "number" || !Number.isFinite(units) || units < 0) {
        addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.salesForecastInvalid, field: field + ".expectedUnits", message: "must be a non-negative finite number." });
      } else if (units > MAJIK_PRODUCT_LIMITS.maximumQuantity) {
        addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.limitExceeded, field: field + ".expectedUnits", message: "exceeds the maximum supported quantity." });
      }
      const averageSellingPrice = readOwnValue(entry, "averageSellingPrice");
      if (averageSellingPrice !== undefined) validateMoney(averageSellingPrice, field + ".averageSellingPrice", currency, issues);
    }
  }
  if (!Array.isArray(supply)) {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.planningInvalid, field: "metadata.planning.supplyPlans", message: "must be an array." });
  } else if (supply.length > MAJIK_PRODUCT_LIMITS.supplyPlans) {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.limitExceeded, field: "metadata.planning.supplyPlans", message: "exceeds the maximum of " + MAJIK_PRODUCT_LIMITS.supplyPlans + " entries." });
  } else {
    const seen = new Set<string>();
    let previousMonth: string | undefined;
    for (let index = 0; index < supply.length; index += 1) {
      const entry = readOwnValue(supply, String(index));
      const field = "metadata.planning.supplyPlans[" + index + "]";
      if (!isRecord(entry)) {
        addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.supplyPlanInvalid, field, message: "must be a plain object." });
        continue;
      }
      const month = readOwnValue(entry, "month");
      const units = readOwnValue(entry, "plannedUnits");
      if (typeof month !== "string" || !isValidProductMonth(month)) {
        addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.supplyPlanInvalid, field: field + ".month", message: "must be a canonical YYYY-MM month." });
      } else {
        if (seen.has(month)) {
          addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.supplyPlanDuplicate, field: field + ".month", message: "must be unique within supply plans." });
        }
        if (previousMonth !== undefined && month < previousMonth) {
          addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.supplyPlanOrder, field: field + ".month", message: "supply plans must be sorted by ascending month." });
        }
        seen.add(month);
        previousMonth = month;
      }
      if (typeof units !== "number" || !Number.isFinite(units) || units < 0) {
        addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.supplyPlanInvalid, field: field + ".plannedUnits", message: "must be a non-negative finite number." });
      } else if (units > MAJIK_PRODUCT_LIMITS.maximumQuantity) {
        addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.limitExceeded, field: field + ".plannedUnits", message: "exceeds the maximum supported quantity." });
      }
    }
  }
}

/** Validate product-owned metadata and settings without invoking data getters. */
export function validateProduct(
  metadataValue: unknown,
  settingsValue: unknown
): MajikSKUValidationResult {
  const issues: IssueInput[] = [];
  if (!isRecord(metadataValue)) {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.metadataInvalid, field: "metadata", message: "must be a plain object." });
    return new MajikSKUValidationResult(issues);
  }

  let metadataGraphSafe = true;
  try {
    assertSafeProductDataGraph(metadataValue, "product metadata");
  } catch (error) {
    metadataGraphSafe = false;
    addIssue(issues, {
      code: MAJIK_PRODUCT_VALIDATION_CODES.attributesInvalid,
      field: "metadata",
      message: error instanceof Error ? error.message : "contains unsafe product data."
    });
  }

  if (!metadataGraphSafe) return new MajikSKUValidationResult(issues);

  const familyId = readOwnValue(metadataValue, "familyId");
  if (familyId !== undefined && (typeof familyId !== "string" || familyId.trim().length === 0 || familyId.trim() !== familyId || !isWithinCharacterLimit(familyId, MAJIK_PRODUCT_LIMITS.familyIdLength))) {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.familyIdInvalid, field: "metadata.familyId", message: "must be a non-empty trimmed string when provided." });
  }
  const attributes = readOwnValue(metadataValue, "attributes");
  if (!isRecord(attributes) || !isJsonAttributeValue(attributes)) {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.attributesInvalid, field: "metadata.attributes", message: "must contain only bounded JSON-compatible values." });
  }

  const pricing = readOwnValue(metadataValue, "pricing");
  if (!isRecord(pricing)) {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.pricingInvalid, field: "metadata.pricing", message: "must be a plain object." });
  }
  const basePrice = isRecord(pricing) ? readOwnValue(pricing, "basePrice") : undefined;
  const baseCurrency = moneyCurrency(basePrice);
  validateMoney(basePrice, "metadata.pricing.basePrice", undefined, issues);
  if (isRecord(pricing)) {
    const compareAtPrice = readOwnValue(pricing, "compareAtPrice");
    if (compareAtPrice !== undefined) validateMoney(compareAtPrice, "metadata.pricing.compareAtPrice", baseCurrency, issues);
    validatePriceTiers(readOwnValue(pricing, "tiers"), baseCurrency, issues);
  }

  validateCosting(readOwnValue(metadataValue, "costing"), baseCurrency, issues);
  validateInventory(readOwnValue(metadataValue, "inventory"), issues);
  validatePlanning(readOwnValue(metadataValue, "planning"), baseCurrency, issues);

  if (!isRecord(settingsValue)) {
    addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.metadataInvalid, field: "settings", message: "must be a plain object." });
  } else {
    const status = readOwnValue(settingsValue, "status");
    const visibility = readOwnValue(settingsValue, "visibility");
    if (!Object.values(ProductStatus).includes(status as ProductStatus)) {
      addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.statusInvalid, field: "settings.status", message: "must be a supported product status." });
    }
    if (!Object.values(ProductVisibility).includes(visibility as ProductVisibility)) {
      addIssue(issues, { code: MAJIK_PRODUCT_VALIDATION_CODES.visibilityInvalid, field: "settings.visibility", message: "must be a supported product visibility." });
    }
  }

  return new MajikSKUValidationResult(issues);
}

