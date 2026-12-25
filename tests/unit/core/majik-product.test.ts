import { describe, expect, it } from "vitest";
import { MajikSKU } from "@thezelijah/majik-sku/majik-sku";
import { MajikMoney } from "@thezelijah/majik-money";
import {
  assertProductMonth,
  createMajikProduct,
  createProduct,
  MajikProduct,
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
    expect(product.metadata.inventory).toEqual({ tracking: "untracked" });
    expect(product.metadata.costing.components).toEqual([]);
    expect(product.metadata.planning).toEqual({
      salesForecasts: [],
      supplyPlans: []
    });
  });

  it("detaches initial metadata and settings passed to direct construction", () => {
    const source = createProductFixture();
    const product = new MajikProduct({
      id: "product-direct-construction",
      name: "Directly Constructed Product",
      metadata: source.metadata,
      settings: source.settings
    });

    Object.assign(source.metadata, { attributes: { colour: "changed outside" } });
    Object.assign(source.settings, { visibility: ProductVisibility.PUBLIC });

    expect(product.metadata.attributes.colour).toBe("black");
    expect(product.settings.visibility).toBe(ProductVisibility.PRIVATE);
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
    expect(result.issues.some((issue) => issue.field === "metadata")).toBe(true);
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
    product.setCosting({
      components: [{
        id: "materials",
        name: "Materials",
        unitCost: MajikMoney.fromMajor(500, "PHP"),
        quantity: 1
      }]
    });

    expect(() => product.updateMetadata({
      pricing: { basePrice: MajikMoney.fromMajor(10, "USD") }
    })).toThrow();
    expect(product.metadata.pricing.basePrice.currency.code).toBe("PHP");
    expect(product.metadata.costing.components[0]?.unitCost.currency.code).toBe("PHP");
  });

  it("rejects non-JSON attribute values instead of coercing them", () => {
    const product = createProductFixture();
    const previousAttributes = product.metadata.attributes;

    expect(() => product.setAttributes({ createdAt: new Date() } as never)).toThrow();
    expect(() => product.setAttributes({ optionalValue: undefined } as never)).toThrow();

    expect(product.metadata.attributes).toBe(previousAttributes);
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

  it("detaches caller-owned replacement objects from live product metadata", () => {
    const product = createProductFixture();
    const component = {
      id: "materials",
      name: "Materials",
      unitCost: MajikMoney.fromMajor(500, "PHP"),
      quantity: 1
    };
    const costing = { components: [component] };

    product.setCosting(costing);
    component.name = "Mutated outside product";
    costing.components.push({
      id: "packaging",
      name: "Packaging",
      unitCost: MajikMoney.fromMajor(100, "PHP"),
      quantity: 1
    });

    expect(product.metadata.costing.components).toHaveLength(1);
    expect(product.metadata.costing.components[0]?.name).toBe("Materials");
  });

  it("detaches metadata passed through the inherited shallow update API", () => {
    const product = createProductFixture();
    const attributes = { colour: "blue", capacityLitres: 20 };

    product.updateMetadata({ attributes });
    attributes.colour = "changed later";

    expect(product.metadata.attributes.colour).toBe("blue");
  });
  it("rejects invalid tracked-inventory replacement without mutating current state", () => {
    const product = createProductFixture();
    const previousInventory = product.metadata.inventory;

    expect(() => product.setInventory({
      tracking: "tracked",
      onHand: 1,
      reserved: 2,
      allowBackorder: false
    })).toThrow();

    expect(product.metadata.inventory).toBe(previousInventory);
  });

  it("rejects duplicate costing component identifiers", () => {
    const product = createProductFixture();
    const previousCosting = product.metadata.costing;
    const component = {
      id: "materials",
      name: "Materials",
      unitCost: MajikMoney.fromMajor(100, "PHP"),
      quantity: 1
    };

    expect(() => product.setCosting({
      components: [component, { ...component, name: "Duplicate materials" }]
    })).toThrow();
    expect(product.metadata.costing).toBe(previousCosting);
  });

  it("normalizes unsorted quantity-price thresholds", () => {
    const product = createProductFixture();

    product.setPricing({
      basePrice: MajikMoney.fromMajor(2500, "PHP"),
      tiers: [
        { minimumQuantity: 10, unitPrice: MajikMoney.fromMajor(2200, "PHP") },
        { minimumQuantity: 5, unitPrice: MajikMoney.fromMajor(2300, "PHP") }
      ]
    });

    expect(product.metadata.pricing.tiers?.map((tier) => tier.minimumQuantity)).toEqual([5, 10]);
    expect(product.getUnitPrice(4).toMinorString()).toBe("250000");
    expect(product.getUnitPrice(5).toMinorString()).toBe("230000");
    expect(product.getUnitPrice(10).toMinorString()).toBe("220000");
  });

  it("keeps sales forecasts and supply plans separate and rejects duplicate months", () => {
    const product = createProductFixture();
    const month = assertProductMonth("2027-01");

    expect(() => product.setPlanning({
      salesForecasts: [
        { month, expectedUnits: 10 },
        { month, expectedUnits: 20 }
      ],
      supplyPlans: [{ month, plannedUnits: 30 }]
    })).toThrow();
    expect(product.metadata.planning.salesForecasts).toEqual([]);
    expect(product.metadata.planning.supplyPlans).toEqual([]);
  });

  it("clears family grouping without changing the independently sellable product ID", () => {
    const product = createMajikProduct({
      id: "product-family-member",
      name: "Family Member",
      category: "Examples",
      type: ProductType.OTHER,
      familyId: "related-products",
      price: MajikMoney.fromMajor(10, "PHP")
    });

    product.setFamilyId();

    expect(product.familyId).toBeUndefined();
    expect(product.id).toBe("product-family-member");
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

  it("rejects factory accessors without invoking user getters", () => {
    let getterCalls = 0;
    const input = {
      id: "product-getter-input",
      name: "Getter Input",
      category: "Examples",
      type: ProductType.OTHER
    } as Record<string, unknown>;
    Object.defineProperty(input, "price", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return MajikMoney.fromMajor(10, "PHP");
      }
    });

    expect(() => createMajikProduct(input as never)).toThrow();
    expect(getterCalls).toBe(0);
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
