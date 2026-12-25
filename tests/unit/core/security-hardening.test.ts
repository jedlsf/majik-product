import { describe, expect, it } from "vitest";
import { MajikMoney } from "@thezelijah/majik-money";
import type { MajikSKUCapability } from "@thezelijah/majik-sku/capabilities";
import {
  createMajikProduct,
  MAJIK_PRODUCT_LIMITS,
  MajikProduct,
  ProductType
} from "../../../src/index.js";

function createInput(capabilities?: readonly MajikSKUCapability[]) {
  return {
    id: "security-product",
    name: "Security Product",
    category: "Security",
    type: ProductType.PHYSICAL,
    price: MajikMoney.fromMajor(100, "PHP"),
    ...(capabilities === undefined ? {} : { capabilities })
  };
}

function createProduct() {
  return createMajikProduct(createInput());
}

function withUnexpectedArrayProperty(): readonly MajikSKUCapability[] {
  const capabilities = [{ key: "security.example" }] as unknown as MajikSKUCapability[];
  Object.defineProperty(capabilities, "unexpected", {
    value: true,
    enumerable: true,
    configurable: true
  });
  return capabilities;
}

describe("MajikProduct adversarial security boundaries", () => {
  it("freezes the public class API against prototype and constructor replacement", () => {
    expect(Object.isFrozen(MajikProduct)).toBe(true);
    expect(Object.isFrozen(MajikProduct.prototype)).toBe(true);

    const updateDescriptor = Object.getOwnPropertyDescriptor(MajikProduct.prototype, "update");
    expect(updateDescriptor?.writable).toBe(false);
    expect(updateDescriptor?.configurable).toBe(false);

    expect(() => {
      Object.defineProperty(MajikProduct.prototype, "update", {
        value: () => {
          throw new Error("replaced");
        }
      });
    }).toThrow();
  });


  it("locks stable identity and runtime marker fields on each instance", () => {
    const product = createProduct();

    for (const key of ["id", "timestamp", "__type", "__object"] as const) {
      const descriptor = Object.getOwnPropertyDescriptor(product, key);
      expect(descriptor?.writable).toBe(false);
      expect(descriptor?.configurable).toBe(false);
      expect(Reflect.set(product, key, "tampered")).toBe(false);
    }

    const registry = product.capabilities;
    const registryDescriptor = Object.getOwnPropertyDescriptor(product, "capabilities");
    expect(registryDescriptor?.writable).toBe(false);
    expect(registryDescriptor?.configurable).toBe(false);
    expect(Reflect.set(product, "capabilities", {})).toBe(false);
    expect(product.capabilities).toBe(registry);
  });

  it("rejects capability arrays with unexpected own properties in the factory", () => {
    expect(() => createMajikProduct(createInput(withUnexpectedArrayProperty()))).toThrow(/capabilities/i);
  });

  it("rejects capability arrays with unexpected own properties in direct construction", () => {
    const source = createProduct();
    expect(() => new MajikProduct({
      id: "security-direct-construction",
      name: "Security Direct Construction",
      metadata: source.metadata,
      settings: source.settings,
      capabilities: withUnexpectedArrayProperty()
    })).toThrow(/capabilities/i);
  });

  it("rejects capability array accessors without invoking them", () => {
    let calls = 0;
    const capabilities = [] as MajikSKUCapability[];
    Object.defineProperty(capabilities, "0", {
      enumerable: true,
      configurable: true,
      get() {
        calls += 1;
        return { key: "security.accessor" };
      }
    });
    Object.defineProperty(capabilities, "length", { value: 1 });

    expect(() => createMajikProduct(createInput(capabilities))).toThrow(/capabilities/i);
    expect(calls).toBe(0);
  });

  it("bounds product-owned cost component identifiers, labels, and unit names", () => {
    const product = createProduct();
    const previousCosting = product.metadata.costing;
    const unitCost = MajikMoney.fromMajor(1, "PHP");

    expect(() => product.setCosting({
      components: [{
        id: "i".repeat(MAJIK_PRODUCT_LIMITS.costComponentIdLength + 1),
        name: "Materials",
        unitCost,
        quantity: 1
      }]
    })).toThrow(/id/i);

    expect(() => product.setCosting({
      components: [{
        id: "materials",
        name: "n".repeat(MAJIK_PRODUCT_LIMITS.costComponentNameLength + 1),
        unitCost,
        quantity: 1
      }]
    })).toThrow(/name/i);

    expect(() => product.setCosting({
      components: [{
        id: "materials",
        name: "Materials",
        unit: "u".repeat(MAJIK_PRODUCT_LIMITS.costComponentUnitLength + 1),
        unitCost,
        quantity: 1
      }]
    })).toThrow(/unit/i);

    expect(product.metadata.costing).toBe(previousCosting);
  });

  it("rejects cost and planning quantities beyond the safe numeric domain", () => {
    const product = createProduct();
    const excessiveQuantity = MAJIK_PRODUCT_LIMITS.maximumQuantity + 1;

    expect(() => product.setCosting({
      components: [{
        id: "materials",
        name: "Materials",
        unitCost: MajikMoney.fromMajor(1, "PHP"),
        quantity: excessiveQuantity
      }]
    })).toThrow(/quantity/i);

    expect(() => product.setPlanning({
      salesForecasts: [{ month: "2027-01" as never, expectedUnits: excessiveQuantity }],
      supplyPlans: []
    })).toThrow(/expectedUnits/i);

    expect(() => product.setPlanning({
      salesForecasts: [],
      supplyPlans: [{ month: "2027-01" as never, plannedUnits: excessiveQuantity }]
    })).toThrow(/plannedUnits/i);
  });
});
