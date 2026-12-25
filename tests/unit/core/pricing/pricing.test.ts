import { describe, expect, it } from "vitest";
import { MajikMoney } from "@thezelijah/majik-money";
import { createMajikProduct, ProductType } from "../../../../src/index.js";

function createProduct() {
  return createMajikProduct({
    id: "product-tier-pricing-test",
    name: "Tiered Product",
    category: "Tests",
    type: ProductType.OTHER,
    price: MajikMoney.fromMajor(100, "PHP")
  });
}

describe("MajikProduct pricing operations", () => {
  it("uses the base price when no tier applies", () => {
    const product = createProduct();

    expect(product.getUnitPrice(1).toMinorString()).toBe("10000");
    expect(product.getUnitPrice(250).toMinorString()).toBe("10000");
  });

  it("normalizes unsorted tiers and selects the highest matching threshold", () => {
    const product = createMajikProduct({
      id: "product-tier-pricing-normalization",
      name: "Tiered Product",
      category: "Tests",
      type: ProductType.OTHER,
      price: MajikMoney.fromMajor(100, "PHP"),
      priceTiers: [
        { minimumQuantity: 10, unitPrice: MajikMoney.fromMajor(70, "PHP") },
        { minimumQuantity: 5, unitPrice: MajikMoney.fromMajor(85, "PHP") },
        { minimumQuantity: 20, unitPrice: MajikMoney.fromMajor(60, "PHP") }
      ]
    });

    expect(product.metadata.pricing.tiers?.map((tier) => tier.minimumQuantity)).toEqual([5, 10, 20]);
    expect(product.getUnitPrice(4).toMinorString()).toBe("10000");
    expect(product.getUnitPrice(5).toMinorString()).toBe("8500");
    expect(product.getUnitPrice(9).toMinorString()).toBe("8500");
    expect(product.getUnitPrice(10).toMinorString()).toBe("7000");
    expect(product.getUnitPrice(100).toMinorString()).toBe("6000");
  });

  it("normalizes tier additions and removals without changing the base price", () => {
    const product = createProduct();

    product
      .addPriceTier({ minimumQuantity: 20, unitPrice: MajikMoney.fromMajor(60, "PHP") })
      .addPriceTier({ minimumQuantity: 5, unitPrice: MajikMoney.fromMajor(85, "PHP") });

    expect(product.metadata.pricing.tiers?.map((tier) => tier.minimumQuantity)).toEqual([5, 20]);
    expect(product.price.toMinorString()).toBe("10000");

    product.removePriceTier(5);
    expect(product.metadata.pricing.tiers?.map((tier) => tier.minimumQuantity)).toEqual([20]);
    expect(product.getUnitPrice(10).toMinorString()).toBe("10000");
    expect(product.getUnitPrice(20).toMinorString()).toBe("6000");
  });

  it("rejects duplicate thresholds atomically", () => {
    const product = createProduct();
    product.addPriceTier({
      minimumQuantity: 5,
      unitPrice: MajikMoney.fromMajor(90, "PHP")
    });
    const previousPricing = product.metadata.pricing;
    const previousTimestamp = product.last_update;

    expect(() => product.addPriceTier({
      minimumQuantity: 5,
      unitPrice: MajikMoney.fromMajor(80, "PHP")
    })).toThrow(/duplicate minimum quantity/i);

    expect(product.metadata.pricing).toBe(previousPricing);
    expect(product.last_update).toBe(previousTimestamp);
  });

  it("rejects invalid order-line quantities", () => {
    const product = createProduct();
    for (const quantity of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => product.getUnitPrice(quantity)).toThrow();
    }
  });

  it("rejects removal of invalid or missing tier thresholds", () => {
    const product = createProduct();

    expect(() => product.removePriceTier(0)).toThrow();
    expect(() => product.removePriceTier(5)).toThrow(/No price tier exists/);
  });

  it("normalizes replacement pricing and preserves optional comparison price", () => {
    const product = createProduct();
    const compareAtPrice = MajikMoney.fromMajor(120, "PHP");

    product.setPricing({
      basePrice: MajikMoney.fromMajor(100, "PHP"),
      compareAtPrice,
      tiers: [
        { minimumQuantity: 10, unitPrice: MajikMoney.fromMajor(75, "PHP") },
        { minimumQuantity: 2, unitPrice: MajikMoney.fromMajor(90, "PHP") }
      ]
    });

    expect(product.metadata.pricing.compareAtPrice).toBe(compareAtPrice);
    expect(product.metadata.pricing.tiers?.map((tier) => tier.minimumQuantity)).toEqual([2, 10]);
  });

  it("rejects mixed-currency tier prices without mutating the existing pricing", () => {
    const product = createProduct();
    product.addPriceTier({
      minimumQuantity: 5,
      unitPrice: MajikMoney.fromMajor(90, "PHP")
    });
    const previousPricing = product.metadata.pricing;

    expect(() => product.addPriceTier({
      minimumQuantity: 10,
      unitPrice: MajikMoney.fromMajor(80, "USD")
    })).toThrow();

    expect(product.metadata.pricing).toBe(previousPricing);
  });
});
