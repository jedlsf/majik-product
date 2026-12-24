import { describe, expect, it } from "vitest";
import {
  assertProductId,
  assertProductMonth,
  createMajikProduct,
  MajikProduct,
  ProductStatus,
  ProductType,
  isNonNegativeSafeInteger,
  isProductId,
  isValidProductMonth
} from "../../../src/index.js";
import {
  assertProductMonth as assertFocusedProductMonth,
  createMajikProduct as createFocusedMajikProduct,
  MajikProduct as FocusedMajikProduct,
  ProductType as FocusedProductType
} from "../../../src/majik-product.js";

describe("package root facade", () => {
  it("exposes the supported shared product utilities", () => {
    expect(isValidProductMonth("2026-12")).toBe(true);
    expect(assertProductMonth("2026-12")).toBe("2026-12");
    expect(isNonNegativeSafeInteger(10)).toBe(true);
    expect(assertProductId("product-public-api")).toBe("product-public-api");
    expect(isProductId(assertProductId("product-public-api"))).toBe(true);
    expect(ProductType.PHYSICAL).toBe("physical");
    expect(ProductStatus.DRAFT).toBe("draft");
    expect(createMajikProduct).toBeDefined();
    expect(MajikProduct).toBeDefined();
  });

  it("exposes the focused product facade", () => {
    expect(assertFocusedProductMonth("2026-12")).toBe("2026-12");
    expect(FocusedProductType.TICKET).toBe("ticket");
    expect(createFocusedMajikProduct).toBe(createMajikProduct);
    expect(FocusedMajikProduct).toBe(MajikProduct);
  });
});
