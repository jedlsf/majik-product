import { describe, expect, it } from "vitest";
import { MajikSKU } from "@thezelijah/majik-sku/majik-sku";
import { MajikMoney } from "@thezelijah/majik-money";
import {
  createMajikProduct,
  createProduct,
  ProductStatus,
  ProductType,
  ProductVisibility
} from "../../../src/index.js";
import type { MajikSKUCapability } from "@thezelijah/majik-sku/capabilities";

interface InventoryCapability extends MajikSKUCapability<
  { readonly warehouseId: string },
  "majik.product.inventory"
> {
  readonly availableUnits: number;
}

function createProductFixture() {
  return createMajikProduct({
    id: "product-backpack-black-20l",
    name: "Everyday Backpack",
    category: "Accessories",
    type: ProductType.PHYSICAL,
    price: MajikMoney.fromMajor(2500, "PHP"),
    attributes: { colour: "black", capacityLitres: 20 }
  });
}

describe("MajikProduct Phase 1 foundation", () => {
  it("extends MajikSKU and preserves its common identity and lifecycle API", () => {
    const product = createProductFixture();

    expect(product).toBeInstanceOf(MajikSKU);
    expect(product.id).toBe("product-backpack-black-20l");
    expect(product.name).toBe("Everyday Backpack");
    expect(product.category).toBe("Accessories");
    expect(product.type).toBe(ProductType.PHYSICAL);
    expect(product.status).toBe(ProductStatus.DRAFT);
    expect(product.visibility).toBe(ProductVisibility.PRIVATE);
    expect(product.metadata.pricing.basePrice.toMinorString()).toBe("250000");
    expect(product.metadata.inventory).toEqual({ mode: "untracked" });
    expect(product.metadata.costing.components).toEqual([]);
    expect(product.metadata.planning).toEqual({
      salesForecasts: [],
      supplyPlans: []
    });
  });

  it("retains MajikSKU description, restriction, timestamps, and shallow update behavior", () => {
    const product = createProductFixture();

    product
      .setDescriptionText("A practical everyday backpack.")
      .setStatus(ProductStatus.ACTIVE)
      .setVisibility(ProductVisibility.PUBLIC)
      .restrict("2027-01-01T00:00:00.000Z");

    expect(product.seo).toBe("A practical everyday backpack.");
    expect(product.isRestricted).toBe(true);
    expect(product.settings.system?.restrictedUntil).toBe("2027-01-01T00:00:00.000Z");
    expect(product.validateSelf().valid).toBe(true);
  });

  it("validates product metadata together with inherited SKU validation", () => {
    const product = createProductFixture();
    const invalidAttributes: Record<string, unknown> = {};
    invalidAttributes.self = invalidAttributes;
    Object.assign(product.metadata, { attributes: invalidAttributes });
    product.settings.status = "" as typeof product.settings.status;

    const result = product.validateSelf();

    expect(result.valid).toBe(false);
    expect(result.issues.some((issue) => issue.field === "settings.status")).toBe(true);
    expect(result.issues.some((issue) => issue.field.startsWith("metadata.attributes"))).toBe(true);
    expect(() => product.assertValid()).toThrow();
  });

  it("rejects invalid price changes atomically and preserves the prior product state", () => {
    const product = createProductFixture();
    const previousPricing = product.metadata.pricing;
    const previousTimestamp = product.last_update;
    const negativePrice = MajikMoney.fromMajor(-1, "PHP");

    expect(() => product.setPrice(negativePrice)).toThrow();
    expect(product.metadata.pricing).toBe(previousPricing);
    expect(product.last_update).toBe(previousTimestamp);
  });

  it("rejects mixed-currency product prices through metadata updates", () => {
    const product = createProductFixture();
    product.setPricing({
      basePrice: MajikMoney.fromMajor(2500, "PHP"),
      compareAtPrice: MajikMoney.fromMajor(3000, "PHP")
    });

    expect(() => product.updateMetadata({
      pricing: { basePrice: MajikMoney.fromMajor(10, "USD") }
    })).toThrow();
    expect(product.metadata.pricing.basePrice.currency.code).toBe("PHP");
  });

  it("updates typed product attributes without replacing unrelated metadata", () => {
    const product = createProductFixture();
    const previousInventory = product.metadata.inventory;

    product.setAttributes({ colour: "blue", capacityLitres: 30 });

    expect(product.metadata.attributes).toEqual({
      colour: "blue",
      capacityLitres: 30
    });
    expect(product.metadata.inventory).toBe(previousInventory);
  });

  it("creates a product through the concise factory alias", () => {
    expect(createProduct({
      id: "product-digital-guide",
      name: "Digital Guide",
      category: "Downloads",
      type: ProductType.DIGITAL,
      price: MajikMoney.fromMajor(19, "USD")
    })).toMatchObject({
      __type: "MajikProduct",
      id: "product-digital-guide"
    });
  });

  it("integrates the MajikSKU capability registry without serializing runtime capabilities", () => {
    const inventory: InventoryCapability = {
      key: "majik.product.inventory",
      config: { warehouseId: "warehouse-001" },
      availableUnits: 12
    };
    const product = createMajikProduct({
      id: "product-capable",
      name: "Capable Product",
      category: "Examples",
      type: ProductType.OTHER,
      price: MajikMoney.fromMajor(10, "PHP"),
      capabilities: [inventory]
    });

    expect(product.capabilities.get("majik.product.inventory")).toBe(inventory);
    expect(product.capabilities.list()).toEqual([inventory]);
    expect(product.capabilities.has("majik.product.inventory")).toBe(true);
    expect(product.toBaseJSON()).not.toHaveProperty("capabilities");
  });

  it("rejects duplicate capability keys during initialization", () => {
    const capability: InventoryCapability = {
      key: "majik.product.inventory",
      config: { warehouseId: "warehouse-001" },
      availableUnits: 12
    };

    expect(() => createMajikProduct({
      id: "product-duplicate-capabilities",
      name: "Duplicate Capability Product",
      category: "Examples",
      type: ProductType.OTHER,
      price: MajikMoney.fromMajor(10, "PHP"),
      capabilities: [capability, capability]
    })).toThrow("already registered");
  });
});
