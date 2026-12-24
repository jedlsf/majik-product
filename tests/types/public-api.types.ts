import {
  assertProductMonth,
  type ProductMonth
} from "../../src/index.js";

const validMonth: ProductMonth = "2026-12";
const assertedMonth: ProductMonth = assertProductMonth("2026-12");

// @ts-expect-error Product months require a canonical month between 01 and 12.
const invalidMonth: ProductMonth = "2026-13";

void validMonth;
void assertedMonth;
void invalidMonth;
