import { describe, expect, it } from "vitest";
import { MajikMoney } from "@thezelijah/majik-money";
import { createMajikProduct, ProductType } from "../../../../src/index.js";

function createProduct() {
  return createMajikProduct({
    id: "product-costing-test",
    name: "Costed Product",
    category: "Tests",
    type: ProductType.OTHER,
    price: MajikMoney.fromMajor(2500, "PHP")
  });
}

function component(
  id: string,
  amount: number,
  quantity = 1,
  unit?: string
) {
  return {
    id,
    name: id,
    unitCost: MajikMoney.fromMajor(amount, "PHP"),
    quantity,
    ...(unit === undefined ? {} : { unit })
  };
}

describe("MajikProduct costing operations", () => {
  it("returns zero unit cost in the product currency when no components exist", () => {
    const product = createProduct();

    expect(product.unitCost.currency.code).toBe("PHP");
    expect(product.unitCost.toMinorString()).toBe("0");
    expect(product.unitProfit.toMinorString()).toBe("250000");
    expect(product.grossMargin).toBe(1);
    expect(product.markupRatio).toBe(0);
  });

  it("derives component line costs, total unit cost, profit, margin, and markup", () => {
    const product = createProduct();
    product.setCostComponents([
      component("materials", 500, 2, "piece"),
      component("packaging", 100, 1.5, "set")
    ]);

    expect(product.unitCost.toMinorString()).toBe("115000");
    expect(product.unitProfit.toMinorString()).toBe("135000");
    expect(product.grossMargin).toBeCloseTo(0.54, 12);
    expect(product.markupRatio).toBeCloseTo(1350 / 1150, 12);
  });

  it("adds, updates, and removes components while preserving their IDs", () => {
    const product = createProduct();
    product.addCostComponent(component("materials", 500, 1, "piece"));

    product.updateCostComponent("materials", {
      name: "Updated materials",
      unitCost: MajikMoney.fromMajor(600, "PHP"),
      quantity: 2
    });
    expect(product.metadata.costing.components[0]?.id).toBe("materials");
    expect(product.unitCost.toMinorString()).toBe("120000");

    product.updateCostComponent("materials", { unit: undefined });
    expect(product.metadata.costing.components[0]).not.toHaveProperty("unit");

    product.removeCostComponent("materials");
    expect(product.metadata.costing.components).toEqual([]);
    expect(product.unitCost.toMinorString()).toBe("0");
  });

  it("rejects duplicate and missing component identifiers", () => {
    const product = createProduct();
    product.addCostComponent(component("materials", 500));

    expect(() => product.addCostComponent(component("materials", 100))).toThrow();
    expect(() => product.updateCostComponent("missing", { quantity: 2 })).toThrow(/No cost component/);
    expect(() => product.removeCostComponent("missing")).toThrow(/No cost component/);
  });

  it("rejects invalid or mixed-currency component replacements atomically", () => {
    const product = createProduct();
    product.addCostComponent(component("materials", 500, 1));
    const previousCosting = product.metadata.costing;
    const previousTimestamp = product.last_update;

    for (const quantity of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => product.setCostComponents([
        component("materials", 500, quantity)
      ])).toThrow();
    }
    expect(() => product.setCostComponents([{
      id: "usd-cost",
      name: "USD cost",
      unitCost: MajikMoney.fromMajor(10, "USD"),
      quantity: 1
    }])).toThrow();

    expect(product.metadata.costing).toBe(previousCosting);
    expect(product.last_update).toBe(previousTimestamp);
  });

  it("detaches caller-owned component values", () => {
    const product = createProduct();
    const input = [component("materials", 500, 1)];
    product.setCostComponents(input);

    input[0]!.name = "Mutated outside";
    input.push(component("packaging", 100));

    expect(product.metadata.costing.components).toHaveLength(1);
    expect(product.metadata.costing.components[0]?.name).toBe("materials");
  });

  it("returns zero ratios for zero base price and zero unit cost boundaries", () => {
    const product = createProduct();
    product.setPrice(MajikMoney.zero("PHP"));

    expect(product.unitCost.isZero()).toBe(true);
    expect(product.unitProfit.toMinorString()).toBe("0");
    expect(product.grossMargin).toBe(0);
    expect(product.markupRatio).toBe(0);
  });

  it("represents a negative unit profit when costs exceed the base price", () => {
    const product = createProduct();
    product.setCostComponents([component("materials", 3000)]);

    expect(product.unitProfit.toMinorString()).toBe("-50000");
    expect(product.grossMargin).toBeCloseTo(-0.2, 12);
    expect(product.markupRatio).toBeCloseTo(-1 / 6, 12);
  });

  it("rejects unsafe component patch fields without changing state", () => {
    const product = createProduct();
    product.addCostComponent(component("materials", 500));
    const before = product.metadata.costing;

    expect(() => product.updateCostComponent("materials", {
      id: "replacement"
    } as never)).toThrow(/unsupported cost component field/);

    let getterCalls = 0;
    const accessorPatch = Object.defineProperty({}, "name", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return "must not be read";
      }
    });
    expect(() => product.updateCostComponent("materials", accessorPatch as never)).toThrow();
    expect(getterCalls).toBe(0);
    expect(product.metadata.costing).toBe(before);
  });
});
