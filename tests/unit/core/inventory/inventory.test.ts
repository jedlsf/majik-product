import { afterEach, describe, expect, it, vi } from "vitest";
import { MajikMoney } from "@thezelijah/majik-money";
import { createMajikProduct, ProductType } from "../../../../src/index.js";
import type { TrackedProductInventory } from "../../../../src/index.js";

function createProduct(inventory: TrackedProductInventory = {
  tracking: "tracked",
  onHand: 10,
  reserved: 0,
  allowBackorder: false
}) {
  return createMajikProduct({
    id: "inventory-transition-test",
    name: "Inventory Product",
    category: "Tests",
    type: ProductType.PHYSICAL,
    price: MajikMoney.fromMajor(100, "PHP"),
    inventory
  });
}

afterEach(() => {
  vi.useRealTimers();
});

describe("MajikProduct inventory transitions", () => {
  it("returns null availability and no stock warnings for untracked inventory", () => {
    const product = createProduct();
    product.setInventory({ tracking: "untracked" });

    expect(product.availableQuantity).toBeNull();
    expect(product.backorderedQuantity).toBe(0);
    expect(product.isOutOfStock).toBe(false);
    expect(() => product.adjustStock(1)).toThrow(/tracked inventory/i);
    expect(() => product.reserveStock(1)).toThrow(/tracked inventory/i);
    expect(() => product.releaseReservedStock(1)).toThrow(/tracked inventory/i);
    expect(() => product.fulfillReservedStock(1)).toThrow(/tracked inventory/i);
  });

  it("derives availability, backorders, and out-of-stock state", () => {
    const product = createProduct({
      tracking: "tracked",
      onHand: 8,
      reserved: 3,
      allowBackorder: false
    });

    expect(product.availableQuantity).toBe(5);
    expect(product.backorderedQuantity).toBe(0);
    expect(product.isOutOfStock).toBe(false);

    product.setInventory({
      tracking: "tracked",
      onHand: 4,
      reserved: 4,
      allowBackorder: false
    });
    expect(product.availableQuantity).toBe(0);
    expect(product.isOutOfStock).toBe(true);
  });

  it("derives limited backorders separately from available stock", () => {
    const product = createProduct({
      tracking: "tracked",
      onHand: 3,
      reserved: 5,
      allowBackorder: true,
      backorderLimit: 2
    });

    expect(product.availableQuantity).toBe(0);
    expect(product.backorderedQuantity).toBe(2);
    expect(product.isOutOfStock).toBe(true);
  });

  it("applies positive and negative stock adjustments", () => {
    const product = createProduct({
      tracking: "tracked",
      onHand: 10,
      reserved: 2,
      allowBackorder: false
    });

    product.adjustStock(5);
    expect(product.metadata.inventory).toMatchObject({ onHand: 15, reserved: 2 });
    expect(product.availableQuantity).toBe(13);

    product.adjustStock(-3);
    expect(product.metadata.inventory).toMatchObject({ onHand: 12, reserved: 2 });
    expect(product.availableQuantity).toBe(10);
  });

  it("rejects stock underflow and reductions that violate the backorder policy", () => {
    const product = createProduct({
      tracking: "tracked",
      onHand: 5,
      reserved: 4,
      allowBackorder: false
    });
    const previousInventory = product.metadata.inventory;
    const previousTimestamp = product.last_update;

    expect(() => product.adjustStock(-2)).toThrow(/backorders are disabled/i);
    expect(() => product.adjustStock(-6)).toThrow(/non-negative safe integer/i);
    expect(product.metadata.inventory).toBe(previousInventory);
    expect(product.last_update).toBe(previousTimestamp);
  });

  it("allows stock reductions that create backorders only within policy", () => {
    const product = createProduct({
      tracking: "tracked",
      onHand: 8,
      reserved: 8,
      allowBackorder: true,
      backorderLimit: 2
    });

    product.adjustStock(-2);
    expect(product.metadata.inventory).toMatchObject({ onHand: 6, reserved: 8 });
    expect(product.backorderedQuantity).toBe(2);
    expect(() => product.adjustStock(-1)).toThrow(/backorderLimit/i);
    expect(product.metadata.inventory).toMatchObject({ onHand: 6, reserved: 8 });
  });

  it("increases stock to resolve an existing backorder", () => {
    const product = createProduct({
      tracking: "tracked",
      onHand: 3,
      reserved: 5,
      allowBackorder: true,
      backorderLimit: 2
    });

    product.adjustStock(3);
    expect(product.metadata.inventory).toMatchObject({ onHand: 6, reserved: 5 });
    expect(product.backorderedQuantity).toBe(0);
    expect(product.availableQuantity).toBe(1);
  });

  it("reserves stock and enforces disabled, enabled, and limited backorders", () => {
    const noBackorders = createProduct({
      tracking: "tracked",
      onHand: 5,
      reserved: 3,
      allowBackorder: false
    });
    noBackorders.reserveStock(2);
    expect(noBackorders.metadata.inventory).toMatchObject({ reserved: 5 });
    expect(() => noBackorders.reserveStock(1)).toThrow(/backorders are disabled/i);

    const unlimited = createProduct({
      tracking: "tracked",
      onHand: 2,
      reserved: 1,
      allowBackorder: true
    });
    unlimited.reserveStock(5);
    expect(unlimited.metadata.inventory).toMatchObject({ reserved: 6 });
    expect(unlimited.backorderedQuantity).toBe(4);

    const limited = createProduct({
      tracking: "tracked",
      onHand: 5,
      reserved: 5,
      allowBackorder: true,
      backorderLimit: 2
    });
    limited.reserveStock(2);
    expect(limited.backorderedQuantity).toBe(2);
    expect(() => limited.reserveStock(1)).toThrow(/backorderLimit/i);
    expect(limited.metadata.inventory).toMatchObject({ reserved: 7 });
  });

  it("releases reservations without changing stock and prevents release underflow", () => {
    const product = createProduct({
      tracking: "tracked",
      onHand: 5,
      reserved: 4,
      allowBackorder: false
    });

    product.releaseReservedStock(2);
    expect(product.metadata.inventory).toMatchObject({ onHand: 5, reserved: 2 });
    expect(() => product.releaseReservedStock(3)).toThrow(/more units than are currently reserved/i);
    expect(product.metadata.inventory).toMatchObject({ onHand: 5, reserved: 2 });
  });

  it("fulfils reserved units by decreasing both on-hand and reserved quantities", () => {
    const product = createProduct({
      tracking: "tracked",
      onHand: 10,
      reserved: 7,
      allowBackorder: false
    });

    product.fulfillReservedStock(3);
    expect(product.metadata.inventory).toMatchObject({ onHand: 7, reserved: 4 });
    expect(product.availableQuantity).toBe(3);
  });

  it("allows partial fulfilment while retaining the remaining backorder", () => {
    const product = createProduct({
      tracking: "tracked",
      onHand: 3,
      reserved: 5,
      allowBackorder: true,
      backorderLimit: 2
    });

    product.fulfillReservedStock(3);
    expect(product.metadata.inventory).toMatchObject({ onHand: 0, reserved: 2 });
    expect(product.backorderedQuantity).toBe(2);
    expect(() => product.fulfillReservedStock(1)).toThrow(/more units than are currently on hand/i);
  });

  it("rejects fulfilment beyond reserved or available physical stock atomically", () => {
    const product = createProduct({
      tracking: "tracked",
      onHand: 3,
      reserved: 2,
      allowBackorder: false
    });
    const previousInventory = product.metadata.inventory;
    const previousTimestamp = product.last_update;

    expect(() => product.fulfillReservedStock(3)).toThrow(/more units than are currently reserved/i);
    expect(product.metadata.inventory).toBe(previousInventory);

    const backorderedProduct = createProduct({
      tracking: "tracked",
      onHand: 1,
      reserved: 2,
      allowBackorder: true,
      backorderLimit: 1
    });
    expect(() => backorderedProduct.fulfillReservedStock(2)).toThrow(/more units than are currently on hand/i);
    expect(backorderedProduct.metadata.inventory).toMatchObject({ onHand: 1, reserved: 2 });
    expect(product.last_update).toBe(previousTimestamp);
  });

  it("rejects zero, fractional, negative, infinite, and unsafe transition quantities", () => {
    const product = createProduct();
    for (const quantity of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => product.reserveStock(quantity)).toThrow();
      expect(() => product.releaseReservedStock(quantity)).toThrow();
      expect(() => product.fulfillReservedStock(quantity)).toThrow();
    }
    for (const delta of [0, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => product.adjustStock(delta)).toThrow();
    }
  });

  it("rejects arithmetic overflow at the safe-integer boundary", () => {
    const product = createProduct({
      tracking: "tracked",
      onHand: Number.MAX_SAFE_INTEGER,
      reserved: 0,
      allowBackorder: false
    });
    expect(() => product.adjustStock(1)).toThrow(/non-negative safe integer/i);

    const reservationProduct = createProduct({
      tracking: "tracked",
      onHand: Number.MAX_SAFE_INTEGER,
      reserved: Number.MAX_SAFE_INTEGER,
      allowBackorder: true
    });
    expect(() => reservationProduct.reserveStock(1)).toThrow(/non-negative safe integer/i);
  });

  it("replaces inventory atomically when a policy is invalid", () => {
    const product = createProduct();
    const previousInventory = product.metadata.inventory;
    const previousTimestamp = product.last_update;

    expect(() => product.setInventory({
      tracking: "tracked",
      onHand: 4,
      reserved: 5,
      allowBackorder: false
    })).toThrow();

    expect(product.metadata.inventory).toBe(previousInventory);
    expect(product.last_update).toBe(previousTimestamp);
  });

  it("updates the product timestamp only after successful inventory transitions", () => {
    const start = new Date("2026-12-25T00:00:00.000Z");
    vi.useFakeTimers();
    vi.setSystemTime(start);
    const product = createProduct();
    const previousTimestamp = product.last_update;

    vi.setSystemTime(new Date(start.getTime() + 1000));
    product.reserveStock(1);
    expect(product.last_update).not.toBe(previousTimestamp);
  });

  it("rejects reads and operations when direct mutation has corrupted the live inventory", () => {
    const product = createProduct();
    (product.metadata.inventory as { tracking: "tracked"; onHand: number; reserved: number; allowBackorder: boolean }).onHand = -1;

    expect(() => product.availableQuantity).toThrow();
    expect(() => product.reserveStock(1)).toThrow();
  });
});
