import type {
  ProductInventory,
  TrackedProductInventory
} from "../contracts/product-domain.js";
import {
  assertNonNegativeSafeInteger,
  assertPositiveSafeInteger,
  isNonNegativeSafeInteger
} from "../utils/quantities.js";

function requireTrackedInventory(inventory: ProductInventory): TrackedProductInventory {
  if (inventory.tracking !== "tracked") {
    throw new TypeError("Inventory operations require tracked inventory.");
  }
  return inventory;
}

function validateTrackedInventory(inventory: TrackedProductInventory): void {
  assertNonNegativeSafeInteger(inventory.onHand, "onHand");
  assertNonNegativeSafeInteger(inventory.reserved, "reserved");
  if (typeof inventory.allowBackorder !== "boolean") {
    throw new TypeError("allowBackorder must be a boolean.");
  }
  if (inventory.backorderLimit !== undefined) {
    assertPositiveSafeInteger(inventory.backorderLimit, "backorderLimit");
  }

  const backordered = Math.max(0, inventory.reserved - inventory.onHand);
  if (backordered > 0 && !inventory.allowBackorder) {
    throw new RangeError("Reserved quantity cannot exceed on-hand stock when backorders are disabled.");
  }
  if (
    backordered > 0 &&
    inventory.backorderLimit !== undefined &&
    backordered > inventory.backorderLimit
  ) {
    throw new RangeError("The resulting backordered quantity exceeds backorderLimit.");
  }
}

/** Return null when stock is not tracked; otherwise return unreserved on-hand units. */
export function getAvailableQuantity(inventory: ProductInventory): number | null {
  if (inventory.tracking === "untracked") return null;
  return Math.max(0, inventory.onHand - inventory.reserved);
}

/** Return the outstanding backorder count; untracked inventory has no backorders. */
export function getBackorderedQuantity(inventory: ProductInventory): number {
  if (inventory.tracking === "untracked" || !inventory.allowBackorder) return 0;
  return Math.max(0, inventory.reserved - inventory.onHand);
}

/** Untracked products are not considered out of stock because no stock ceiling applies. */
export function getIsOutOfStock(inventory: ProductInventory): boolean {
  if (inventory.tracking === "untracked") return false;
  return inventory.onHand <= inventory.reserved;
}

/** Apply a signed safe-integer receipt or stock reduction to on-hand units. */
export function adjustInventoryStock(
  inventoryValue: ProductInventory,
  delta: number
): TrackedProductInventory {
  const inventory = requireTrackedInventory(inventoryValue);
  validateTrackedInventory(inventory);
  if (!Number.isSafeInteger(delta) || delta === 0) {
    throw new RangeError("delta must be a non-zero safe integer.");
  }

  const onHand = inventory.onHand + delta;
  if (!isNonNegativeSafeInteger(onHand)) {
    throw new RangeError("Stock adjustment must leave onHand as a non-negative safe integer.");
  }

  const next: TrackedProductInventory = { ...inventory, onHand };
  validateTrackedInventory(next);
  return next;
}

/** Reserve units and enforce both backorder permission and the optional backorder cap. */
export function reserveInventoryStock(
  inventoryValue: ProductInventory,
  quantity: number
): TrackedProductInventory {
  const inventory = requireTrackedInventory(inventoryValue);
  validateTrackedInventory(inventory);
  assertPositiveSafeInteger(quantity, "quantity");

  const reserved = inventory.reserved + quantity;
  if (!isNonNegativeSafeInteger(reserved)) {
    throw new RangeError("Reservation must leave reserved as a non-negative safe integer.");
  }

  const next: TrackedProductInventory = { ...inventory, reserved };
  validateTrackedInventory(next);
  return next;
}

/** Release previously reserved units without changing on-hand stock. */
export function releaseInventoryStock(
  inventoryValue: ProductInventory,
  quantity: number
): TrackedProductInventory {
  const inventory = requireTrackedInventory(inventoryValue);
  validateTrackedInventory(inventory);
  assertPositiveSafeInteger(quantity, "quantity");
  if (quantity > inventory.reserved) {
    throw new RangeError("Cannot release more units than are currently reserved.");
  }

  const next: TrackedProductInventory = {
    ...inventory,
    reserved: inventory.reserved - quantity
  };
  validateTrackedInventory(next);
  return next;
}

/** Fulfil reserved units by decreasing both reserved and on-hand quantities. */
export function fulfillInventoryStock(
  inventoryValue: ProductInventory,
  quantity: number
): TrackedProductInventory {
  const inventory = requireTrackedInventory(inventoryValue);
  validateTrackedInventory(inventory);
  assertPositiveSafeInteger(quantity, "quantity");
  if (quantity > inventory.reserved) {
    throw new RangeError("Cannot fulfil more units than are currently reserved.");
  }
  if (quantity > inventory.onHand) {
    throw new RangeError("Cannot fulfil more units than are currently on hand.");
  }

  const next: TrackedProductInventory = {
    ...inventory,
    onHand: inventory.onHand - quantity,
    reserved: inventory.reserved - quantity
  };
  validateTrackedInventory(next);
  return next;
}
