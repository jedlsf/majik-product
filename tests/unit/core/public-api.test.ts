import { describe, expect, it } from "vitest";
import {
  assertProductMonth,
  isNonNegativeSafeInteger,
  isValidProductMonth
} from "../../../src/index.js";
import {
  assertProductMonth as assertFocusedProductMonth
} from "../../../src/majik-product.js";

describe("package root facade", () => {
  it("exposes the supported shared product utilities", () => {
    expect(isValidProductMonth("2026-12")).toBe(true);
    expect(assertProductMonth("2026-12")).toBe("2026-12");
    expect(isNonNegativeSafeInteger(10)).toBe(true);
  });

  it("exposes the focused product facade", () => {
    expect(assertFocusedProductMonth("2026-12")).toBe("2026-12");
  });
});
