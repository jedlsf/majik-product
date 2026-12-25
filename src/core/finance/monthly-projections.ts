import { MajikMoney } from "@thezelijah/majik-money";
import { isPlainRecord } from "@thezelijah/majik-sku";
import type {
  ProductMonthlyProjection,
  ProductMonthlyProjectionAdjustments,
  ProductSalesForecast,
  ProductSupplyPlan
} from "../contracts/product-domain.js";
import type { ProductMonth } from "../utils/months.js";

interface NormalizedAdjustments {
  readonly discounts: MajikMoney;
  readonly returns: MajikMoney;
  readonly allowances: MajikMoney;
  readonly operatingExpenses: MajikMoney;
  readonly taxes: MajikMoney;
}

const ADJUSTMENT_FIELDS = new Set([
  "discounts",
  "returns",
  "allowances",
  "operatingExpenses",
  "taxes"
]);

function isPlainRecordSafely(value: unknown): value is Record<string, unknown> {
  try {
    return isPlainRecord(value);
  } catch {
    return false;
  }
}

function readOwnDataProperty(record: object, key: string): unknown {
  let descriptor: PropertyDescriptor | undefined;
  try {
    descriptor = Object.getOwnPropertyDescriptor(record, key);
  } catch {
    throw new TypeError("Projection adjustment " + key + " cannot be inspected safely.");
  }
  if (descriptor === undefined || !descriptor.enumerable || !("value" in descriptor)) {
    throw new TypeError("Projection adjustment " + key + " must be an enumerable own data property.");
  }
  return descriptor.value;
}

function assertAdjustmentMoney(
  value: unknown,
  field: string,
  currencyCode: string
): MajikMoney {
  if (!(value instanceof MajikMoney)) {
    throw new TypeError(field + " must be a MajikMoney instance.");
  }

  const currencyDescriptor = Object.getOwnPropertyDescriptor(value, "currency");
  if (currencyDescriptor === undefined || !("value" in currencyDescriptor)) {
    throw new TypeError(field + " must contain a readable MajikMoney currency.");
  }

  const currency: unknown = currencyDescriptor.value;
  if (typeof currency !== "object" || currency === null) {
    throw new TypeError(field + " must contain a valid MajikMoney currency.");
  }
  const codeDescriptor = Object.getOwnPropertyDescriptor(currency, "code");
  if (codeDescriptor === undefined || !("value" in codeDescriptor)) {
    throw new TypeError(field + " must contain a readable currency code.");
  }
  const code: unknown = codeDescriptor.value;
  if (typeof code !== "string" || code.length === 0 || code.trim() !== code) {
    throw new TypeError(field + " must contain a valid currency code.");
  }

  if (
    Object.getOwnPropertyDescriptor(value, "toMinorString") !== undefined ||
    Object.getOwnPropertyDescriptor(value, "isNegative") !== undefined
  ) {
    throw new TypeError(field + " must not override MajikMoney methods.");
  }

  const amount = MajikMoney.prototype.toMinorString.call(value);
  if (typeof amount !== "string" || !/^-?\d+$/.test(amount)) {
    throw new TypeError(field + " must contain a valid finite MajikMoney amount.");
  }
  if (code !== currencyCode) {
    throw new RangeError(field + " must use the product base-price currency (" + currencyCode + ").");
  }
  if (MajikMoney.prototype.isNegative.call(value)) {
    throw new RangeError(field + " must not be negative.");
  }
  return value;
}

function normalizeAdjustments(
  adjustments: ProductMonthlyProjectionAdjustments | undefined,
  currencyCode: string
): NormalizedAdjustments {
  const zero = (): MajikMoney => MajikMoney.zero(currencyCode);
  const normalized: {
    discounts: MajikMoney;
    returns: MajikMoney;
    allowances: MajikMoney;
    operatingExpenses: MajikMoney;
    taxes: MajikMoney;
  } = {
    discounts: zero(),
    returns: zero(),
    allowances: zero(),
    operatingExpenses: zero(),
    taxes: zero()
  };

  if (adjustments === undefined) return normalized;
  if (!isPlainRecordSafely(adjustments)) {
    throw new TypeError("adjustments must be a plain object.");
  }

  let keys: PropertyKey[];
  try {
    keys = Reflect.ownKeys(adjustments);
  } catch {
    throw new TypeError("adjustments contains unreadable properties.");
  }

  for (const key of keys) {
    if (typeof key !== "string" || !ADJUSTMENT_FIELDS.has(key)) {
      throw new TypeError("adjustments contains an unsupported field: " + String(key) + ".");
    }
    const value = readOwnDataProperty(adjustments, key);
    normalized[key as keyof NormalizedAdjustments] = assertAdjustmentMoney(
      value,
      "adjustments." + key,
      currencyCode
    );
  }

  return normalized;
}

/**
 * Derive one monthly projection from product inputs without persisting or caching
 * any calculated values. Money arithmetic is delegated entirely to MajikMoney.
 */
export function calculateMonthlyProjection(input: {
  readonly month: ProductMonth;
  readonly forecast: ProductSalesForecast | undefined;
  readonly supplyPlan: ProductSupplyPlan | undefined;
  readonly basePrice: MajikMoney;
  readonly unitCost: MajikMoney;
  readonly adjustments?: ProductMonthlyProjectionAdjustments;
}): ProductMonthlyProjection {
  const currencyCode = input.basePrice.currency.code;
  const adjustments = normalizeAdjustments(input.adjustments, currencyCode);
  const forecast = input.forecast;
  const expectedUnits = forecast?.expectedUnits ?? 0;
  const averageSellingPrice = forecast === undefined
    ? undefined
    : forecast.averageSellingPrice ?? input.basePrice;
  const zero = MajikMoney.zero(currencyCode);

  const grossRevenue = averageSellingPrice === undefined
    ? zero
    : averageSellingPrice.multiply(expectedUnits.toString());
  const projectedCOGS = forecast === undefined
    ? zero
    : input.unitCost.multiply(expectedUnits.toString());

  const netRevenue = grossRevenue
    .subtract(adjustments.discounts)
    .subtract(adjustments.returns)
    .subtract(adjustments.allowances);
  const grossProfit = netRevenue.subtract(projectedCOGS);
  const grossMargin = netRevenue.isZero() ? 0 : grossProfit.ratio(netRevenue);
  const netProfit = grossProfit
    .subtract(adjustments.operatingExpenses)
    .subtract(adjustments.taxes);

  const plannedUnits = input.supplyPlan?.plannedUnits ?? null;
  const supplyGapUnits = plannedUnits === null
    ? null
    : Math.max(0, expectedUnits - plannedUnits);

  return {
    kind: "estimate",
    month: input.month,
    expectedUnits,
    plannedUnits,
    supplyGapUnits,
    ...(averageSellingPrice === undefined ? {} : { averageSellingPrice }),
    grossRevenue,
    discounts: adjustments.discounts,
    returns: adjustments.returns,
    allowances: adjustments.allowances,
    netRevenue,
    projectedCOGS,
    grossProfit,
    grossMargin,
    operatingExpenses: adjustments.operatingExpenses,
    taxes: adjustments.taxes,
    netProfit
  };
}
