import { MajikMoney } from "@thezelijah/majik-money";
import type { ProductCostComponent } from "../contracts/product-domain.js";
import { MAJIK_PRODUCT_LIMITS } from "../constants/product.js";

/** Calculate one component's per-product line cost using MajikMoney precision. */
export function calculateCostComponentTotal(component: ProductCostComponent): MajikMoney {
  if (
    !Number.isFinite(component.quantity) ||
    component.quantity <= 0 ||
    component.quantity > MAJIK_PRODUCT_LIMITS.maximumQuantity
  ) {
    throw new TypeError("Cost component quantity must be positive, finite, and within the supported numeric range.");
  }
  return component.unitCost.multiply(component.quantity.toString());
}

/** Sum all configured component line costs in the product's base currency. */
export function calculateUnitCost(
  components: readonly ProductCostComponent[],
  currencyCode: string
): MajikMoney {
  let total = MajikMoney.zero(currencyCode);
  for (const component of components) {
    total = total.add(calculateCostComponentTotal(component));
  }
  return total;
}

/** Calculate unit profit; a loss is represented as negative MajikMoney. */
export function calculateUnitProfit(unitPrice: MajikMoney, unitCost: MajikMoney): MajikMoney {
  return unitPrice.subtract(unitCost);
}

/** Return gross margin as a decimal ratio (0.25 means 25%). */
export function calculateGrossMargin(unitPrice: MajikMoney, unitCost: MajikMoney): number {
  const unitProfit = calculateUnitProfit(unitPrice, unitCost);
  if (unitPrice.isZero()) return 0;
  return unitProfit.ratio(unitPrice);
}

/** Return markup as a decimal ratio (0.5 means 50%). */
export function calculateMarkupRatio(unitPrice: MajikMoney, unitCost: MajikMoney): number {
  const unitProfit = calculateUnitProfit(unitPrice, unitCost);
  if (unitCost.isZero()) return 0;
  return unitProfit.ratio(unitCost);
}
