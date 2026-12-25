import {
  assertProductMonth,
  isValidProductMonth,
  Product,
  type ProductMonth
} from "../../src/index.js";

const assertedMonth: ProductMonth = assertProductMonth("2026-12");
const productClass: typeof Product = Product;
let candidate = "2026-12";

if (isValidProductMonth(candidate)) {
  const narrowedMonth: ProductMonth = candidate;
  void narrowedMonth;
}

// @ts-expect-error ProductMonth values must pass the runtime validator first.
const unvalidatedMonth: ProductMonth = "2026-13";

void assertedMonth;
void unvalidatedMonth;

void productClass;
