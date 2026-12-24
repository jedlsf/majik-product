import { assertNonEmptyString } from "@thezelijah/majik-sku";

declare const productMonthBrand: unique symbol;

/** Branded canonical calendar month in YYYY-MM form. */
export type ProductMonth = string & {
  readonly [productMonthBrand]: "ProductMonth";
};

const PRODUCT_MONTH_PATTERN = /^[0-9]{4}-(?:0[1-9]|1[0-2])$/;

/** Check whether a value is a canonical, valid calendar month. */
export function isValidProductMonth(value: string): value is ProductMonth {
  if (!PRODUCT_MONTH_PATTERN.test(value)) {
    return false;
  }

  return value.slice(0, 4) !== "0000";
}

/** Validate and return a branded canonical product month. */
export function assertProductMonth(value: string): ProductMonth {
  assertNonEmptyString(value, "product month");

  if (!isValidProductMonth(value)) {
    throw new TypeError("product month must use the canonical YYYY-MM format and represent a valid month.");
  }

  return value as ProductMonth;
}
