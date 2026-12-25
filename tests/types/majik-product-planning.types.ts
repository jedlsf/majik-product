import { MajikMoney } from "@thezelijah/majik-money";
import {
  assertProductMonth,
  createMajikProduct,
  ProductType
} from "../../src/index.js";
import type {
  ProductPlanning,
  ProductSalesForecast,
  ProductSupplyPlan
} from "../../src/index.js";

const january = assertProductMonth("2027-01");
const forecast: ProductSalesForecast = {
  month: january,
  expectedUnits: 2.5,
  averageSellingPrice: MajikMoney.fromMajor(90, "PHP")
};
const supply: ProductSupplyPlan = {
  month: january,
  plannedUnits: 1.75
};
const planning: ProductPlanning = {
  salesForecasts: [forecast],
  supplyPlans: [supply]
};

const product = createMajikProduct({
  id: "planning-type-contract",
  name: "Planning Type Product",
  category: "Tests",
  type: ProductType.PHYSICAL,
  price: MajikMoney.fromMajor(100, "PHP"),
  planning
});

const salesResult: ProductSalesForecast | undefined = product.getSalesForecast(january);
const supplyResult: ProductSupplyPlan | undefined = product.getSupplyPlan(january);

product
  .setPlanning(planning)
  .setSalesForecast([forecast])
  .setSalesForecastEntry({ month: assertProductMonth("2027-02"), expectedUnits: 3.25 })
  .setSupplyPlan([supply])
  .setSupplyPlanEntry({ month: assertProductMonth("2027-02"), plannedUnits: 4.5 });

void salesResult;
void supplyResult;
