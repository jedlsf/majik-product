import { assertNonEmptyString } from "@thezelijah/majik-sku";

/** One calendar month in canonical YYYY-MM form. */
type ProductMonthDigit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";
type ProductMonthNumber =
  | "01" | "02" | "03" | "04" | "05" | "06"
  | "07" | "08" | "09" | "10" | "11" | "12";

export type ProductMonth = `${ProductMonthDigit}${ProductMonthDigit}${ProductMonthDigit}${ProductMonthDigit}-${ProductMonthNumber}`;

const PRODUCT_MONTH_PATTERN = /^[0-9]{4}-(?:0[1-9]|1[0-2])$/;

/** Check whether a value is a canonical, valid calendar month. */
export function isValidProductMonth(value: string): value is ProductMonth {
  if (!PRODUCT_MONTH_PATTERN.test(value)) {
    return false;
  }

  return value.slice(0, 4) !== "0000";
}

/** Validate and return a canonical product month. */
export function assertProductMonth(value: string): ProductMonth {
  assertNonEmptyString(value, "product month");

  if (!isValidProductMonth(value)) {
    throw new TypeError("product month must use the canonical YYYY-MM format and represent a valid month.");
  }

  return value;
}
