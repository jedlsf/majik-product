import { MajikMoney } from "@thezelijah/majik-money";
import {
  createMajikProduct,
  ProductType
} from "../../src/index.js";
import type {
  ProductInventory,
  TrackedProductInventory,
  UntrackedProductInventory
} from "../../src/index.js";

const untracked: UntrackedProductInventory = { tracking: "untracked" };
const tracked: TrackedProductInventory = {
  tracking: "tracked",
  onHand: 12,
  reserved: 2,
  allowBackorder: true,
  backorderLimit: 3
};
const inventory: ProductInventory = tracked;

const product = createMajikProduct({
  id: "inventory-type-contract",
  name: "Inventory Type Product",
  category: "Tests",
  type: ProductType.PHYSICAL,
  price: MajikMoney.fromMajor(50, "PHP"),
  inventory
});

const availability: number | null = product.availableQuantity;
const backordered: number = product.backorderedQuantity;
const outOfStock: boolean = product.isOutOfStock;

product
  .setInventory(untracked)
  .setInventory(tracked)
  .adjustStock(5)
  .adjustStock(-2)
  .reserveStock(3)
  .releaseReservedStock(1)
  .fulfillReservedStock(2);

void availability;
void backordered;
void outOfStock;
