import { MajikMoney } from "@thezelijah/majik-money";
import {
  createMajikProduct,
  type ProductCostComponent,
  type ProductCostComponentUpdate,
  type ProductPriceTier
} from "../../src/index.js";

const product = createMajikProduct({
  id: "product-pricing-costing-types",
  name: "Type Test Product",
  category: "Tests",
  type: "custom-offer",
  price: MajikMoney.fromMajor(100, "PHP")
});

const tier: ProductPriceTier = {
  minimumQuantity: 10,
  unitPrice: MajikMoney.fromMajor(90, "PHP")
};
const component: ProductCostComponent = {
  id: "materials",
  name: "Materials",
  unitCost: MajikMoney.fromMajor(20, "PHP"),
  quantity: 1
};
const update: ProductCostComponentUpdate = {
  unitCost: MajikMoney.fromMajor(22, "PHP"),
  quantity: 1.5,
  unit: undefined
};

product
  .setPricing({ basePrice: product.price, tiers: [tier] })
  .addPriceTier({ minimumQuantity: 20, unitPrice: MajikMoney.fromMajor(80, "PHP") })
  .removePriceTier(10)
  .addCostComponent(component)
  .updateCostComponent("materials", update)
  .removeCostComponent("materials")
  .setCostComponents([component]);

const quotedPrice: MajikMoney = product.getUnitPrice(5);
const unitCost: MajikMoney = product.unitCost;
const unitProfit: MajikMoney = product.unitProfit;
const grossMargin: number = product.grossMargin;
const markupRatio: number = product.markupRatio;

void quotedPrice;
void unitCost;
void unitProfit;
void grossMargin;
void markupRatio;
