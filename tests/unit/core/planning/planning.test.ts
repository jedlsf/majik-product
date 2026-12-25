import { afterEach, describe, expect, it, vi } from "vitest";
import { MajikMoney } from "@thezelijah/majik-money";
import {
  assertProductMonth,
  createMajikProduct,
  ProductType
} from "../../../../src/index.js";

function createProduct(planning?: {
  readonly salesForecasts: readonly {
    readonly month: ReturnType<typeof assertProductMonth>;
    readonly expectedUnits: number;
    readonly averageSellingPrice?: MajikMoney;
  }[];
  readonly supplyPlans: readonly {
    readonly month: ReturnType<typeof assertProductMonth>;
    readonly plannedUnits: number;
  }[];
}) {
  return createMajikProduct({
    id: "planning-test-product",
    name: "Planning Test Product",
    category: "Tests",
    type: ProductType.PHYSICAL,
    price: MajikMoney.fromMajor(100, "PHP"),
    ...(planning === undefined ? {} : { planning })
  });
}

function month(value: string) {
  return assertProductMonth(value);
}

afterEach(() => {
  vi.useRealTimers();
});

describe("MajikProduct sales forecast and supply planning", () => {
  it("normalizes both collections chronologically during initialization", () => {
    const product = createProduct({
      salesForecasts: [
        { month: month("2027-10"), expectedUnits: 2.5 },
        { month: month("2026-12"), expectedUnits: 12 },
        { month: month("2027-02"), expectedUnits: 4 }
      ],
      supplyPlans: [
        { month: month("2027-03"), plannedUnits: 10.5 },
        { month: month("2026-12"), plannedUnits: 8 },
        { month: month("2027-01"), plannedUnits: 5 }
      ]
    });

    expect(product.metadata.planning.salesForecasts.map((entry) => entry.month)).toEqual([
      "2026-12", "2027-02", "2027-10"
    ]);
    expect(product.metadata.planning.supplyPlans.map((entry) => entry.month)).toEqual([
      "2026-12", "2027-01", "2027-03"
    ]);
    expect(product.metadata.planning.salesForecasts[2]?.expectedUnits).toBe(2.5);
    expect(product.metadata.planning.supplyPlans[2]?.plannedUnits).toBe(10.5);
  });

  it("replaces the sales forecast collection in chronological order and preserves supply plans", () => {
    const product = createProduct();
    product.setSupplyPlan([
      { month: month("2027-02"), plannedUnits: 10 }
    ]);

    product.setSalesForecast([
      { month: month("2027-03"), expectedUnits: 3.25 },
      { month: month("2026-12"), expectedUnits: 1.5 },
      {
        month: month("2027-01"),
        expectedUnits: 8,
        averageSellingPrice: MajikMoney.fromMajor(95, "PHP")
      }
    ]);

    expect(product.metadata.planning.salesForecasts.map((entry) => entry.month)).toEqual([
      "2026-12", "2027-01", "2027-03"
    ]);
    expect(product.metadata.planning.supplyPlans).toEqual([
      { month: "2027-02", plannedUnits: 10 }
    ]);
    expect(product.metadata.planning.salesForecasts[1]?.averageSellingPrice?.toMinorString()).toBe("9500");
  });

  it("upserts one sales forecast by month and keeps the collection sorted", () => {
    const product = createProduct();
    product.setSalesForecast([
      { month: month("2027-03"), expectedUnits: 3 },
      { month: month("2027-01"), expectedUnits: 1 }
    ]);

    product.setSalesForecastEntry({
      month: month("2027-02"),
      expectedUnits: 2.5,
      averageSellingPrice: MajikMoney.fromMajor(90, "PHP")
    });
    product.setSalesForecastEntry({
      month: month("2027-01"),
      expectedUnits: 10.75
    });

    expect(product.metadata.planning.salesForecasts).toHaveLength(3);
    expect(product.metadata.planning.salesForecasts.map((entry) => entry.month)).toEqual([
      "2027-01", "2027-02", "2027-03"
    ]);
    expect(product.getSalesForecast(month("2027-01"))?.expectedUnits).toBe(10.75);
    expect(product.getSalesForecast(month("2027-02"))?.expectedUnits).toBe(2.5);
  });

  it("replaces the supply plan collection and preserves sales forecasts", () => {
    const product = createProduct();
    product.setSalesForecast([
      { month: month("2027-01"), expectedUnits: 4.5 }
    ]);

    product.setSupplyPlan([
      { month: month("2027-04"), plannedUnits: 20.25 },
      { month: month("2026-12"), plannedUnits: 3 }
    ]);

    expect(product.metadata.planning.supplyPlans.map((entry) => entry.month)).toEqual([
      "2026-12", "2027-04"
    ]);
    expect(product.metadata.planning.salesForecasts).toEqual([
      { month: "2027-01", expectedUnits: 4.5 }
    ]);
  });

  it("clears either planning collection with an empty replacement", () => {
    const product = createProduct();
    product.setSalesForecastEntry({ month: month("2027-01"), expectedUnits: 1 });
    product.setSupplyPlanEntry({ month: month("2027-01"), plannedUnits: 2 });

    product.setSalesForecast([]);
    expect(product.metadata.planning.salesForecasts).toEqual([]);
    expect(product.metadata.planning.supplyPlans).toHaveLength(1);

    product.setSupplyPlan([]);
    expect(product.metadata.planning.supplyPlans).toEqual([]);
    expect(product.metadata.planning.salesForecasts).toEqual([]);
  });

  it("upserts a supply plan by month and keeps the collection sorted", () => {
    const product = createProduct();
    product.setSupplyPlan([
      { month: month("2027-03"), plannedUnits: 30 },
      { month: month("2027-01"), plannedUnits: 10 }
    ]);

    product.setSupplyPlanEntry({ month: month("2027-02"), plannedUnits: 15.5 });
    product.setSupplyPlanEntry({ month: month("2027-03"), plannedUnits: 35.25 });

    expect(product.metadata.planning.supplyPlans.map((entry) => entry.month)).toEqual([
      "2027-01", "2027-02", "2027-03"
    ]);
    expect(product.getSupplyPlan(month("2027-03"))?.plannedUnits).toBe(35.25);
  });

  it("returns undefined for missing months and detached entries for existing months", () => {
    const product = createProduct();
    product.setSalesForecastEntry({
      month: month("2027-01"),
      expectedUnits: 5
    });
    product.setSupplyPlanEntry({
      month: month("2027-01"),
      plannedUnits: 7
    });

    expect(product.getSalesForecast(month("2027-02"))).toBeUndefined();
    expect(product.getSupplyPlan(month("2027-02"))).toBeUndefined();

    const forecast = product.getSalesForecast(month("2027-01"));
    const supply = product.getSupplyPlan(month("2027-01"));
    expect(forecast).not.toBe(product.metadata.planning.salesForecasts[0]);
    expect(supply).not.toBe(product.metadata.planning.supplyPlans[0]);

    if (forecast !== undefined) {
      (forecast as { expectedUnits: number }).expectedUnits = 999;
    }
    if (supply !== undefined) {
      (supply as { plannedUnits: number }).plannedUnits = 999;
    }
    expect(product.getSalesForecast(month("2027-01"))?.expectedUnits).toBe(5);
    expect(product.getSupplyPlan(month("2027-01"))?.plannedUnits).toBe(7);
  });

  it("validates lookup months at runtime", () => {
    const product = createProduct();
    expect(() => product.getSalesForecast("2027-13" as never)).toThrow(/canonical YYYY-MM/i);
    expect(() => product.getSupplyPlan("2027-00" as never)).toThrow(/canonical YYYY-MM/i);
  });

  it("rejects duplicate months in replacement collections atomically", () => {
    const product = createProduct();
    product.setSalesForecastEntry({ month: month("2027-01"), expectedUnits: 1 });
    product.setSupplyPlanEntry({ month: month("2027-01"), plannedUnits: 2 });
    const previousPlanning = product.metadata.planning;
    const previousTimestamp = product.last_update;

    expect(() => product.setSalesForecast([
      { month: month("2027-02"), expectedUnits: 2 },
      { month: month("2027-02"), expectedUnits: 3 }
    ])).toThrow(/duplicate month/i);
    expect(() => product.setSupplyPlan([
      { month: month("2027-03"), plannedUnits: 3 },
      { month: month("2027-03"), plannedUnits: 4 }
    ])).toThrow(/duplicate month/i);

    expect(product.metadata.planning).toBe(previousPlanning);
    expect(product.last_update).toBe(previousTimestamp);
  });

  it("rejects malformed months and invalid or negative planning quantities", () => {
    const product = createProduct();
    const previousPlanning = product.metadata.planning;

    expect(() => product.setSalesForecast([
      { month: "2027-1" as never, expectedUnits: 1 }
    ])).toThrow(/canonical YYYY-MM/i);
    expect(() => product.setSalesForecast([
      { month: month("2027-01"), expectedUnits: -0.1 }
    ])).toThrow(/non-negative finite number/i);
    expect(() => product.setSalesForecast([
      { month: month("2027-01"), expectedUnits: Number.NaN }
    ])).toThrow(/non-negative finite number/i);
    expect(() => product.setSupplyPlan([
      { month: month("2027-01"), plannedUnits: Number.POSITIVE_INFINITY }
    ])).toThrow(/non-negative finite number/i);
    expect(() => product.setSupplyPlan([
      { month: month("2027-01"), plannedUnits: -1 }
    ])).toThrow(/non-negative finite number/i);

    expect(product.metadata.planning).toBe(previousPlanning);
  });

  it("allows fractional planning quantities without changing integer inventory semantics", () => {
    const product = createProduct();
    product.setSalesForecastEntry({
      month: month("2027-01"),
      expectedUnits: 2.75
    });
    product.setSupplyPlanEntry({
      month: month("2027-01"),
      plannedUnits: 1.25
    });

    expect(product.getSalesForecast(month("2027-01"))?.expectedUnits).toBe(2.75);
    expect(product.getSupplyPlan(month("2027-01"))?.plannedUnits).toBe(1.25);
    expect(product.metadata.inventory).toEqual({ tracking: "untracked" });
    expect(() => product.setInventory({
      tracking: "tracked",
      onHand: 1.25,
      reserved: 0,
      allowBackorder: false
    } as never)).toThrow();
  });

  it("rejects mixed-currency or negative blended selling prices atomically", () => {
    const product = createProduct();
    const previousPlanning = product.metadata.planning;
    const previousTimestamp = product.last_update;

    expect(() => product.setSalesForecast([{
      month: month("2027-01"),
      expectedUnits: 5,
      averageSellingPrice: MajikMoney.fromMajor(90, "USD")
    }])).toThrow(/currency/i);
    expect(() => product.setSalesForecast([{
      month: month("2027-01"),
      expectedUnits: 5,
      averageSellingPrice: MajikMoney.fromMajor(-1, "PHP")
    }])).toThrow();

    expect(product.metadata.planning).toBe(previousPlanning);
    expect(product.last_update).toBe(previousTimestamp);
  });

  it("normalizes planning supplied through the shallow metadata update path", () => {
    const product = createProduct();

    product.updateMetadata({
      planning: {
        salesForecasts: [
          { month: month("2027-03"), expectedUnits: 3 },
          { month: month("2027-01"), expectedUnits: 1 }
        ],
        supplyPlans: [
          { month: month("2027-02"), plannedUnits: 2 },
          { month: month("2026-12"), plannedUnits: 1 }
        ]
      }
    } as never);

    expect(product.metadata.planning.salesForecasts.map((entry) => entry.month)).toEqual([
      "2027-01", "2027-03"
    ]);
    expect(product.metadata.planning.supplyPlans.map((entry) => entry.month)).toEqual([
      "2026-12", "2027-02"
    ]);
  });

  it("rejects direct mutation that breaks chronological order", () => {
    const product = createProduct();
    product.setSalesForecast([
      { month: month("2027-01"), expectedUnits: 1 },
      { month: month("2027-02"), expectedUnits: 2 }
    ]);
    const [first, second] = product.metadata.planning.salesForecasts;
    const mutablePlanning = product.metadata.planning as unknown as {
      salesForecasts: Array<(typeof product.metadata.planning.salesForecasts)[number]>;
    };
    mutablePlanning.salesForecasts = [second!, first!];

    expect(() => product.assertValid()).toThrow(/ascending month/i);
  });

  it("enforces monthly collection resource limits", () => {
    const product = createProduct();
    const tooMany = Array.from({ length: 513 }, (_, index) => {
      const year = 2000 + Math.floor(index / 12);
      const monthNumber = (index % 12) + 1;
      return {
        month: month(year + "-" + String(monthNumber).padStart(2, "0")),
        expectedUnits: 1
      };
    });

    expect(() => product.setSalesForecast(tooMany)).toThrow(/maximum of 512/i);
    expect(() => product.setSupplyPlan(
      tooMany.map(({ month }) => ({ month, plannedUnits: 1 }))
    )).toThrow(/maximum of 512/i);
  });

  it("updates the product timestamp only after successful planning changes", () => {
    const start = new Date("2026-12-25T00:00:00.000Z");
    vi.useFakeTimers();
    vi.setSystemTime(start);
    const product = createProduct();
    const previousTimestamp = product.last_update;

    vi.setSystemTime(new Date(start.getTime() + 1000));
    product.setSalesForecastEntry({
      month: month("2027-01"),
      expectedUnits: 1.5
    });
    expect(product.last_update).not.toBe(previousTimestamp);
  });

  it("rejects accessor-based planning records without invoking getters", () => {
    const product = createProduct();
    let getterCalls = 0;
    const unsafe = Object.defineProperty({}, "month", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return "2027-01";
      }
    });
    Object.defineProperty(unsafe, "expectedUnits", {
      value: 1,
      enumerable: true
    });

    expect(() => product.setSalesForecast([unsafe as never])).toThrow();

    const unsafeEntries: unknown[] = [];
    Object.defineProperty(unsafeEntries, "0", {
      enumerable: true,
      configurable: true,
      get() {
        getterCalls += 1;
        return { month: month("2027-01"), expectedUnits: 1 };
      }
    });

    expect(() => product.setSalesForecast(unsafeEntries as never)).toThrow();
    expect(getterCalls).toBe(0);
  });
});
