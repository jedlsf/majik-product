import { describe, expect, it } from "vitest";
import { MajikMoney } from "@thezelijah/majik-money";
import {
  MAJIK_PRODUCT_SCHEMA_VERSION,
  createMajikProduct,
  MajikProduct,
  parseFromJSON,
  parseMajikProductJSON,
  ProductType,
  serializeMajikProduct
} from "../../../../src/index.js";
import { MAJIK_SKU_BASE_SCHEMA_VERSION } from "@thezelijah/majik-sku/majik-sku";

function createProduct() {
  return createMajikProduct({
    id: "protocol-product-001",
    name: "Protocol Product",
    category: "Protocol Tests",
    type: ProductType.PHYSICAL,
    price: MajikMoney.fromMajor(250, "PHP"),
    attributes: {
      colour: "navy",
      tags: ["new", "featured"],
      dimensions: { widthCm: 20, heightCm: 30 }
    },
    familyId: "protocol-family",
    sku: "PROTO-001",
    description: {
      text: "Plain product description",
      html: "<p>Product description</p>",
      seo: "Protocol product"
    },
    photos: ["https://example.test/product.webp"],
    compareAtPrice: MajikMoney.fromMajor(300, "PHP"),
    priceTiers: [
      { minimumQuantity: 5, unitPrice: MajikMoney.fromMajor(225, "PHP") },
      { minimumQuantity: 10, unitPrice: MajikMoney.fromMajor(200, "PHP") }
    ],
    costing: {
      components: [
        {
          id: "materials",
          name: "Materials",
          unitCost: MajikMoney.fromMajor(75, "PHP"),
          quantity: 1.5,
          unit: "piece"
        },
        {
          id: "packaging",
          name: "Packaging",
          unitCost: MajikMoney.fromMajor(5, "PHP"),
          quantity: 1
        }
      ]
    },
    inventory: {
      tracking: "tracked",
      onHand: 100,
      reserved: 12,
      allowBackorder: true,
      backorderLimit: 30
    },
    planning: {
      salesForecasts: [
        {
          month: "2027-01" as never,
          expectedUnits: 20.5,
          averageSellingPrice: MajikMoney.fromMajor(240, "PHP")
        },
        {
          month: "2027-02" as never,
          expectedUnits: 24
        }
      ],
      supplyPlans: [
        { month: "2027-01" as never, plannedUnits: 18.5 },
        { month: "2027-02" as never, plannedUnits: 30 }
      ]
    },
    status: "active",
    visibility: "public",
    system: {
      isRestricted: true,
      restrictedUntil: "2027-12-31T23:59:59.000Z"
    },
    timestamp: "2026-12-20T10:00:00.000Z",
    last_update: "2026-12-24T12:00:00.000Z"
  });
}

function cloneJSON(value: unknown): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
}

describe("MajikProduct V1 protocol and serialization", () => {
  it("projects the independent product and base schema versions", () => {
    const product = createProduct();
    const dto = product.toJSON();

    expect(dto.schemaVersion).toBe(MAJIK_PRODUCT_SCHEMA_VERSION);
    expect(dto.baseSchemaVersion).toBe(MAJIK_SKU_BASE_SCHEMA_VERSION);
    expect(dto.__type).toBe("MajikProduct");
    expect(dto.__object).toBe("json");
    expect(dto.id).toBe("protocol-product-001");
    expect(dto.metadata.category).toBe(dto.category);
    expect(dto.metadata.type).toBe(dto.type);
  });

  it("projects every live MajikMoney field into the canonical Money DTO", () => {
    const dto = createProduct().toJSON();

    expect(dto.metadata.pricing.basePrice).toEqual({
      __type: "MajikMoney",
      amount: "25000",
      currency: "PHP"
    });
    expect(dto.metadata.pricing.compareAtPrice).toEqual({
      __type: "MajikMoney",
      amount: "30000",
      currency: "PHP"
    });
    expect(dto.metadata.pricing.tiers?.[0]?.unitPrice).toEqual({
      __type: "MajikMoney",
      amount: "22500",
      currency: "PHP"
    });
    expect(dto.metadata.costing.components[0]?.unitCost).toEqual({
      __type: "MajikMoney",
      amount: "7500",
      currency: "PHP"
    });
    expect(dto.metadata.planning.salesForecasts[0]?.averageSellingPrice).toEqual({
      __type: "MajikMoney",
      amount: "24000",
      currency: "PHP"
    });

    expect(dto.metadata.pricing.basePrice).not.toBeInstanceOf(MajikMoney);
    expect(dto.metadata.costing.components[0]?.unitCost).not.toBeInstanceOf(MajikMoney);
  });

  it("serializes through MajikSKU's safe JSON boundary", () => {
    const product = createProduct();
    const serialized = product.serialize();
    const parsed = JSON.parse(serialized) as Record<string, unknown>;

    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.baseSchemaVersion).toBe(MAJIK_SKU_BASE_SCHEMA_VERSION);
    expect(serialized).toBe(serializeMajikProduct(product));
    expect(serialized.length).toBeGreaterThan(0);
  });

  it("round-trips all supported product metadata, settings, and money values", () => {
    const product = createProduct();
    const restored = parseMajikProductJSON(product.serialize());

    expect(restored).toBeInstanceOf(MajikProduct);
    expect(restored.__type).toBe("MajikProduct");
    expect(restored.id).toBe(product.id);
    expect(restored.name).toBe(product.name);
    expect(restored.slug).toBe(product.slug);
    expect(restored.timestamp).toBe(product.timestamp);
    expect(restored.last_update).toBe(product.last_update);
    expect(restored.metadata.familyId).toBe("protocol-family");
    expect(restored.metadata.sku).toBe("PROTO-001");
    expect(restored.metadata.description).toEqual(product.metadata.description);
    expect(restored.metadata.photos).toEqual(["https://example.test/product.webp"]);
    expect(restored.metadata.attributes).toEqual({
      colour: "navy",
      tags: ["new", "featured"],
      dimensions: { widthCm: 20, heightCm: 30 }
    });
    expect(restored.metadata.pricing.basePrice).toBeInstanceOf(MajikMoney);
    expect(restored.metadata.pricing.basePrice.toMinorString()).toBe("25000");
    expect(restored.metadata.pricing.compareAtPrice).toBeInstanceOf(MajikMoney);
    expect(restored.metadata.pricing.tiers?.[0]?.unitPrice).toBeInstanceOf(MajikMoney);
    expect(restored.metadata.costing.components[0]?.unitCost).toBeInstanceOf(MajikMoney);
    expect(restored.metadata.inventory).toEqual({
      tracking: "tracked",
      onHand: 100,
      reserved: 12,
      allowBackorder: true,
      backorderLimit: 30
    });
    expect(restored.metadata.planning.salesForecasts[0]?.averageSellingPrice).toBeInstanceOf(MajikMoney);
    expect(restored.settings).toEqual(product.settings);
    expect(restored.toJSON()).toEqual(product.toJSON());
    expect(restored.assertValid()).toBe(restored);
  });

  it("accepts a plain parsed object and the parseFromJSON alias", () => {
    const dto = createProduct().toJSON();
    const fromObject = parseMajikProductJSON(dto);
    const fromAlias = parseFromJSON(JSON.stringify(dto));

    expect(fromObject.id).toBe("protocol-product-001");
    expect(fromAlias.metadata.pricing.basePrice).toBeInstanceOf(MajikMoney);
    expect(fromAlias.toJSON()).toEqual(dto);
  });

  it("rejects an unsupported product schema version", () => {
    const dto = cloneJSON(createProduct().toJSON());
    dto.schemaVersion = 99;
    expect(() => parseMajikProductJSON(dto)).toThrow(/schemaVersion.*unsupported/i);
  });

  it("rejects an unsupported MajikSKU base schema version independently", () => {
    const dto = cloneJSON(createProduct().toJSON());
    dto.baseSchemaVersion = 99;
    expect(() => parseMajikProductJSON(dto)).toThrow(/baseSchemaVersion.*unsupported/i);
  });

  it("rejects wrong discriminators, missing fields, and unknown envelope keys", () => {
    const dto = cloneJSON(createProduct().toJSON());
    dto.__type = "LegacyProduct";
    expect(() => parseMajikProductJSON(dto)).toThrow(/__type/i);

    const missing = cloneJSON(createProduct().toJSON());
    delete missing.metadata;
    expect(() => parseMajikProductJSON(missing)).toThrow(/metadata.*required/i);

    const extra = cloneJSON(createProduct().toJSON());
    extra.legacyPrice = 200;
    expect(() => parseMajikProductJSON(extra)).toThrow(/unsupported property/i);
  });

  it("rejects the unsupported legacy 1.x serialized shape", () => {
    expect(() => parseMajikProductJSON({
      __type: "MajikProduct",
      id: "legacy-product",
      srp: 250,
      metadata: {}
    })).toThrow(/schemaVersion|unsupported property|required/i);
  });

  it("rejects malformed Money DTOs and unsupported currencies", () => {
    const malformedAmount = cloneJSON(createProduct().toJSON());
    const metadata = malformedAmount.metadata as Record<string, unknown>;
    const pricing = metadata.pricing as Record<string, unknown>;
    pricing.basePrice = { __type: "MajikMoney", amount: "1.25", currency: "PHP" };
    expect(() => parseMajikProductJSON(malformedAmount)).toThrow(/canonical integer string/i);

    const missingType = cloneJSON(createProduct().toJSON());
    const missingTypeMetadata = missingType.metadata as Record<string, unknown>;
    const missingTypePricing = missingTypeMetadata.pricing as Record<string, unknown>;
    missingTypePricing.basePrice = { amount: "25000", currency: "PHP" };
    expect(() => parseMajikProductJSON(missingType)).toThrow(/exactly|__type/i);

    const unsupportedCurrency = cloneJSON(createProduct().toJSON());
    const unsupportedMetadata = unsupportedCurrency.metadata as Record<string, unknown>;
    const unsupportedPricing = unsupportedMetadata.pricing as Record<string, unknown>;
    unsupportedPricing.basePrice = { __type: "MajikMoney", amount: "25000", currency: "ZZZ" };
    expect(() => parseMajikProductJSON(unsupportedCurrency)).toThrow(/supported MajikMoney currency/i);
  });

  it("rejects mixed-currency Money values after reconstruction", () => {
    const dto = cloneJSON(createProduct().toJSON());
    const metadata = dto.metadata as Record<string, unknown>;
    const costing = metadata.costing as Record<string, unknown>;
    const components = costing.components as Array<Record<string, unknown>>;
    components[0]!.unitCost = { __type: "MajikMoney", amount: "7500", currency: "USD" };

    expect(() => parseMajikProductJSON(dto)).toThrow(/currency/i);
  });

  it("rejects reserved toJSON keys in JSON-compatible product attributes", () => {
    const product = createProduct();
    expect(() => product.setAttributes({
      nested: { toJSON: "would be omitted by safe serialization" }
    } as never)).toThrow(/invalid|attributes/i);

    const dto = cloneJSON(createProduct().toJSON());
    const metadata = dto.metadata as Record<string, unknown>;
    const attributes = metadata.attributes as Record<string, unknown>;
    attributes.toJSON = "unsupported";
    expect(() => parseMajikProductJSON(dto)).toThrow(/toJSON/i);
  });

  it("refuses to serialize unknown nested metadata and settings fields", () => {
    const metadataProduct = createProduct();
    const mutableMetadata = metadataProduct.metadata as unknown as {
      costing: { components: Array<Record<string, unknown>> };
    };
    mutableMetadata.costing.components[0]!.unexpected = "not in V1";
    expect(() => metadataProduct.toJSON()).toThrow(/unsupported property/i);

    const settingsProduct = createProduct();
    const mutableSettings = settingsProduct.settings as unknown as {
      system: Record<string, unknown>;
    };
    mutableSettings.system.unexpected = true;
    expect(() => settingsProduct.toJSON()).toThrow(/unsupported property/i);
  });

  it("rejects inconsistent duplicate base fields", () => {
    const dto = cloneJSON(createProduct().toJSON());
    dto.category = "Different Category";
    expect(() => parseMajikProductJSON(dto)).toThrow(/category.*does not match/i);
  });

  it("rejects accessors without invoking getters", () => {
    const dto = cloneJSON(createProduct().toJSON());
    const metadata = dto.metadata as Record<string, unknown>;
    const pricing = metadata.pricing as Record<string, unknown>;
    let getterCalls = 0;
    Object.defineProperty(pricing, "basePrice", {
      enumerable: true,
      configurable: true,
      get() {
        getterCalls += 1;
        return { __type: "MajikMoney", amount: "25000", currency: "PHP" };
      }
    });

    expect(() => parseMajikProductJSON(dto)).toThrow();
    expect(getterCalls).toBe(0);
  });

  it("rejects cycles and oversized JSON graphs", () => {
    const cyclic = cloneJSON(createProduct().toJSON());
    const attributes = cyclic.metadata as Record<string, unknown>;
    const attributeObject = attributes.attributes as Record<string, unknown>;
    attributeObject.cycle = cyclic;
    expect(() => parseMajikProductJSON(cyclic)).toThrow(/circular|bounded, accessor-free JSON data graph/i);

    const oversized = cloneJSON(createProduct().toJSON());
    const oversizedMetadata = oversized.metadata as Record<string, unknown>;
    const oversizedAttributes = oversizedMetadata.attributes as Record<string, unknown>;
    oversizedAttributes.entries = Array.from({ length: 513 }, (_, index) => index);
    expect(() => parseMajikProductJSON(oversized)).toThrow(/maximum|exceeds/i);
  });

  it("rejects malformed arrays and unsupported nested fields", () => {
    const sparse = cloneJSON(createProduct().toJSON());
    const metadata = sparse.metadata as Record<string, unknown>;
    const costing = metadata.costing as Record<string, unknown>;
    costing.components = [];
    Object.defineProperty(costing.components, "1", {
      enumerable: true,
      configurable: true,
      get() {
        throw new Error("getter should not be called");
      }
    });
    expect(() => parseMajikProductJSON(sparse)).toThrow();

    const unknown = cloneJSON(createProduct().toJSON());
    const unknownMetadata = unknown.metadata as Record<string, unknown>;
    const unknownInventory = unknownMetadata.inventory as Record<string, unknown>;
    unknownInventory.warehouse = "WH-1";
    expect(() => parseMajikProductJSON(unknown)).toThrow(/unsupported property/i);
  });

  it("rejects malformed JSON text and oversized text before parsing", () => {
    expect(() => parseMajikProductJSON("{not-json")).toThrow(/valid JSON text/i);
    expect(() => parseMajikProductJSON(" ".repeat(2 * 1024 * 1024 + 1))).toThrow(/aggregate payload size/i);
  });

  it("does not serialize invalid live product state", () => {
    const product = createProduct();
    const metadata = product.metadata as unknown as { planning: { salesForecasts: unknown[] } };
    metadata.planning.salesForecasts.push({ month: "2027-01", expectedUnits: -1 });

    expect(() => product.toJSON()).toThrow();
    expect(() => serializeMajikProduct(product)).toThrow();
  });
});
