import { describe, expect, it } from "vitest";
import { MajikMoney } from "@thezelijah/majik-money";
import {
  assertProductMonth,
  calculateGrossMargin,
  calculateMarkupRatio,
  calculateUnitProfit,
  createMajikProduct,
  ProductType
} from "../../../../src/index.js";

function month(value: string) {
  return assertProductMonth(value);
}

function createProduct() {
  const product = createMajikProduct({
    id: "finance-test-product",
    name: "Finance Test Product",
    category: "Tests",
    type: ProductType.PHYSICAL,
    price: MajikMoney.fromMajor(100, "PHP")
  });

  product.setCostComponents([{
    id: "materials",
    name: "Materials",
    unitCost: MajikMoney.fromMajor(30, "PHP"),
    quantity: 1
  }]);

  return product;
}

describe("MajikProduct monthly financial projections", () => {
  it("exposes precise unit profit and ratio calculators with currency-safe zero boundaries", () => {
    const price = MajikMoney.fromMajor(100, "PHP");
    const cost = MajikMoney.fromMajor(30, "PHP");
    const zero = MajikMoney.zero("PHP");

    expect(calculateUnitProfit(price, cost).toMinorString()).toBe("7000");
    expect(calculateGrossMargin(price, cost)).toBeCloseTo(0.7, 12);
    expect(calculateMarkupRatio(price, cost)).toBeCloseTo(7 / 3, 12);
    expect(calculateGrossMargin(zero, zero)).toBe(0);
    expect(calculateMarkupRatio(zero, zero)).toBe(0);

    expect(() => calculateUnitProfit(zero, MajikMoney.zero("USD"))).toThrow(/currency mismatch/i);
    expect(() => calculateGrossMargin(zero, MajikMoney.zero("USD"))).toThrow(/currency mismatch/i);
    expect(() => calculateMarkupRatio(zero, MajikMoney.zero("USD"))).toThrow(/currency mismatch/i);
  });

  it("projects revenue, COGS, gross profit, and margin from the base price", () => {
    const product = createProduct();
    product.setSalesForecastEntry({
      month: month("2027-01"),
      expectedUnits: 10
    });

    const projection = product.getMonthlyProjection(month("2027-01"));

    expect(projection.kind).toBe("estimate");
    expect(projection.expectedUnits).toBe(10);
    expect(projection.averageSellingPrice?.toMinorString()).toBe("10000");
    expect(projection.grossRevenue.toMinorString()).toBe("100000");
    expect(projection.projectedCOGS.toMinorString()).toBe("30000");
    expect(projection.netRevenue.toMinorString()).toBe("100000");
    expect(projection.grossProfit.toMinorString()).toBe("70000");
    expect(projection.grossMargin).toBeCloseTo(0.7, 12);
    expect(projection.netProfit.toMinorString()).toBe("70000");
  });

  it("uses an explicit blended selling price instead of the base price", () => {
    const product = createProduct();
    product.setSalesForecastEntry({
      month: month("2027-01"),
      expectedUnits: 10,
      averageSellingPrice: MajikMoney.fromMajor(85, "PHP")
    });

    const projection = product.getMonthlyProjection(month("2027-01"));

    expect(projection.averageSellingPrice?.toMinorString()).toBe("8500");
    expect(projection.grossRevenue.toMinorString()).toBe("85000");
    expect(projection.projectedCOGS.toMinorString()).toBe("30000");
    expect(projection.grossProfit.toMinorString()).toBe("55000");
  });

  it("does not apply order-quantity price tiers to monthly aggregate forecast units", () => {
    const product = createProduct();
    product.setPricing({
      basePrice: MajikMoney.fromMajor(100, "PHP"),
      tiers: [{
        minimumQuantity: 5,
        unitPrice: MajikMoney.fromMajor(80, "PHP")
      }]
    });
    product.setSalesForecastEntry({
      month: month("2027-01"),
      expectedUnits: 10
    });

    expect(product.getUnitPrice(10).toMinorString()).toBe("8000");
    expect(product.getMonthlyProjection(month("2027-01")).grossRevenue.toMinorString()).toBe("100000");
  });

  it("applies explicit discounts, returns, allowances, expenses, and taxes", () => {
    const product = createProduct();
    product.setSalesForecastEntry({
      month: month("2027-01"),
      expectedUnits: 10
    });

    const projection = product.getMonthlyProjection(month("2027-01"), {
      discounts: MajikMoney.fromMajor(50, "PHP"),
      returns: MajikMoney.fromMajor(20, "PHP"),
      allowances: MajikMoney.fromMajor(30, "PHP"),
      operatingExpenses: MajikMoney.fromMajor(60, "PHP"),
      taxes: MajikMoney.fromMajor(40, "PHP")
    });

    expect(projection.grossRevenue.toMinorString()).toBe("100000");
    expect(projection.discounts.toMinorString()).toBe("5000");
    expect(projection.returns.toMinorString()).toBe("2000");
    expect(projection.allowances.toMinorString()).toBe("3000");
    expect(projection.netRevenue.toMinorString()).toBe("90000");
    expect(projection.projectedCOGS.toMinorString()).toBe("30000");
    expect(projection.grossProfit.toMinorString()).toBe("60000");
    expect(projection.grossMargin).toBeCloseTo(2 / 3, 12);
    expect(projection.operatingExpenses.toMinorString()).toBe("6000");
    expect(projection.taxes.toMinorString()).toBe("4000");
    expect(projection.netProfit.toMinorString()).toBe("50000");
  });

  it("reports supply gaps independently from financial values", () => {
    const product = createProduct();
    product.setSalesForecastEntry({
      month: month("2027-01"),
      expectedUnits: 100
    });
    product.setSupplyPlanEntry({
      month: month("2027-01"),
      plannedUnits: 75
    });

    const shortfall = product.getMonthlyProjection(month("2027-01"));
    expect(shortfall.plannedUnits).toBe(75);
    expect(shortfall.supplyGapUnits).toBe(25);

    product.setSupplyPlanEntry({
      month: month("2027-01"),
      plannedUnits: 125
    });
    expect(product.getMonthlyProjection(month("2027-01")).supplyGapUnits).toBe(0);

    expect(product.getMonthlyProjection(month("2027-02")).plannedUnits).toBeNull();
    expect(product.getMonthlyProjection(month("2027-02")).supplyGapUnits).toBeNull();

    product.setSupplyPlanEntry({
      month: month("2027-03"),
      plannedUnits: 50
    });
    const supplyOnlyMonth = product.getMonthlyProjection(month("2027-03"));
    expect(supplyOnlyMonth.expectedUnits).toBe(0);
    expect(supplyOnlyMonth.plannedUnits).toBe(50);
    expect(supplyOnlyMonth.supplyGapUnits).toBe(0);
    expect(supplyOnlyMonth.grossRevenue.toMinorString()).toBe("0");
  });

  it("returns zero units and zero projected money when no forecast exists", () => {
    const product = createProduct();
    const projection = product.getMonthlyProjection(month("2027-02"));
    const zero = MajikMoney.zero("PHP");

    expect(projection.expectedUnits).toBe(0);
    expect(projection.averageSellingPrice).toBeUndefined();
    expect(projection.grossRevenue.equals(zero)).toBe(true);
    expect(projection.discounts.equals(zero)).toBe(true);
    expect(projection.returns.equals(zero)).toBe(true);
    expect(projection.allowances.equals(zero)).toBe(true);
    expect(projection.netRevenue.equals(zero)).toBe(true);
    expect(projection.projectedCOGS.equals(zero)).toBe(true);
    expect(projection.grossProfit.equals(zero)).toBe(true);
    expect(projection.grossMargin).toBe(0);
    expect(projection.operatingExpenses.equals(zero)).toBe(true);
    expect(projection.taxes.equals(zero)).toBe(true);
    expect(projection.netProfit.equals(zero)).toBe(true);
    expect(projection.grossRevenue.currency.code).toBe("PHP");
  });

  it("uses MajikMoney precision when forecast quantities are fractional", () => {
    const product = createMajikProduct({
      id: "fractional-finance-product",
      name: "Fractional Finance Product",
      category: "Tests",
      type: ProductType.PHYSICAL,
      price: MajikMoney.fromMajor(99.99, "PHP"),
      costing: {
        components: [{
          id: "unit-cost",
          name: "Unit Cost",
          unitCost: MajikMoney.fromMajor(20.2, "PHP"),
          quantity: 1
        }]
      }
    });
    product.setSalesForecastEntry({
      month: month("2027-01"),
      expectedUnits: 1.5
    });

    const projection = product.getMonthlyProjection(month("2027-01"));
    expect(projection.grossRevenue.toMinorString()).toBe("14998");
    expect(projection.projectedCOGS.toMinorString()).toBe("3030");
    expect(projection.grossProfit.toMinorString()).toBe("11968");
  });

  it("validates adjustment values and rejects mixed currencies atomically", () => {
    const product = createProduct();
    product.setSalesForecastEntry({
      month: month("2027-01"),
      expectedUnits: 10
    });

    expect(() => product.getMonthlyProjection(month("2027-01"), {
      discounts: MajikMoney.fromMajor(1, "USD")
    })).toThrow(/currency/i);
    expect(() => product.getMonthlyProjection(month("2027-01"), {
      taxes: MajikMoney.fromMajor(-1, "PHP")
    })).toThrow(/negative/i);
    expect(() => product.getMonthlyProjection(month("2027-01"), {
      operatingExpenses: 10
    } as never)).toThrow(/MajikMoney/i);
    expect(() => product.getMonthlyProjection(month("2027-01"), {
      shipping: MajikMoney.fromMajor(10, "PHP")
    } as never)).toThrow(/unsupported field/i);
  });

  it("rejects accessor-based adjustments without invoking getters", () => {
    const product = createProduct();
    product.setSalesForecastEntry({
      month: month("2027-01"),
      expectedUnits: 10
    });
    let getterCalls = 0;
    const adjustments = Object.defineProperty({}, "discounts", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return MajikMoney.fromMajor(10, "PHP");
      }
    });

    expect(() => product.getMonthlyProjection(
      month("2027-01"),
      adjustments as never
    )).toThrow(/data property/i);
    expect(getterCalls).toBe(0);
  });

  it("exposes gross projection convenience methods", () => {
    const product = createProduct();
    product.setSalesForecastEntry({
      month: month("2027-01"),
      expectedUnits: 10
    });

    expect(product.getProjectedGrossRevenue(month("2027-01")).toMinorString()).toBe("100000");
    expect(product.getProjectedCOGS(month("2027-01")).toMinorString()).toBe("30000");
    expect(product.getProjectedGrossProfit(month("2027-01")).toMinorString()).toBe("70000");
  });

  it("derives fresh projections from current product state instead of caching finance values", () => {
    const product = createProduct();
    product.setSalesForecastEntry({
      month: month("2027-01"),
      expectedUnits: 10
    });
    const first = product.getMonthlyProjection(month("2027-01"));

    product.setPrice(MajikMoney.fromMajor(120, "PHP"));
    product.setCostComponents([{
      id: "materials",
      name: "Materials",
      unitCost: MajikMoney.fromMajor(40, "PHP"),
      quantity: 1
    }]);
    const second = product.getMonthlyProjection(month("2027-01"));

    expect(second).not.toBe(first);
    expect(first.grossRevenue.toMinorString()).toBe("100000");
    expect(second.grossRevenue.toMinorString()).toBe("120000");
    expect(second.projectedCOGS.toMinorString()).toBe("40000");
    expect(second.grossProfit.toMinorString()).toBe("80000");
  });

  it("validates month arguments at runtime", () => {
    const product = createProduct();
    expect(() => product.getMonthlyProjection("2027-13" as never)).toThrow(/canonical YYYY-MM/i);
    expect(() => product.getProjectedGrossRevenue("2027-00" as never)).toThrow(/canonical YYYY-MM/i);
  });
});
