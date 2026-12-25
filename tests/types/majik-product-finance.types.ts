import { MajikMoney } from "@thezelijah/majik-money";
import {
  assertProductMonth,
  calculateGrossMargin,
  calculateMarkupRatio,
  calculateUnitProfit,
  createMajikProduct,
  ProductType
} from "../../src/index.js";
import type {
  ProductMonthlyProjection,
  ProductMonthlyProjectionAdjustments
} from "../../src/index.js";

const january = assertProductMonth("2027-01");
const adjustments: ProductMonthlyProjectionAdjustments = {
  discounts: MajikMoney.fromMajor(10, "PHP"),
  returns: MajikMoney.fromMajor(2, "PHP"),
  allowances: MajikMoney.fromMajor(3, "PHP"),
  operatingExpenses: MajikMoney.fromMajor(5, "PHP"),
  taxes: MajikMoney.fromMajor(1, "PHP")
};

const product = createMajikProduct({
  id: "finance-type-contract",
  name: "Finance Type Product",
  category: "Tests",
  type: ProductType.PHYSICAL,
  price: MajikMoney.fromMajor(100, "PHP")
});

const projection: ProductMonthlyProjection = product.getMonthlyProjection(
  january,
  adjustments
);
const grossRevenue: MajikMoney = product.getProjectedGrossRevenue(january);
const cogs: MajikMoney = product.getProjectedCOGS(january);
const grossProfit: MajikMoney = product.getProjectedGrossProfit(january);

void projection;
void grossRevenue;
void cogs;
void grossProfit;

const unitProfit: MajikMoney = calculateUnitProfit(
  MajikMoney.fromMajor(100, "PHP"),
  MajikMoney.fromMajor(60, "PHP")
);
const grossMargin: number = calculateGrossMargin(
  MajikMoney.fromMajor(100, "PHP"),
  MajikMoney.fromMajor(60, "PHP")
);
const markupRatio: number = calculateMarkupRatio(
  MajikMoney.fromMajor(100, "PHP"),
  MajikMoney.fromMajor(60, "PHP")
);

void unitProfit;
void grossMargin;
void markupRatio;
