# Installation Guide

This guide covers installation and common application patterns using the published package interface. Examples use TypeScript and the root package entry point.

## Requirements

- Node.js with npm.
- A TypeScript project using ES modules / NodeNext, or a JavaScript project that supports ES modules.
- Access to the npm package version you intend to use.

MajikProduct 2.0.0 depends on MajikSKU and MajikMoney. Install MajikMoney explicitly because your application creates and passes live MajikMoney values.

## Install the packages

~~~bash
npm install @thezelijah/majik-product @thezelijah/majik-money
~~~

In a TypeScript project, use a strict configuration with modern ECMAScript output and NodeNext module resolution. A minimal tsconfig.json can look like this:

~~~json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "exactOptionalPropertyTypes": true,
    "outDir": "dist"
  },
  "include": ["src/**/*.ts"]
}
~~~

## Create your first product

A product represents one independently sellable item or offer. The application supplies the product ID.

~~~ts
import { MajikMoney } from "@thezelijah/majik-money";
import {
  assertProductId,
  createMajikProduct,
  ProductType
} from "@thezelijah/majik-product";

const product = createMajikProduct({
  id: assertProductId("coffee-beans-1kg"),
  name: "Coffee Beans — 1 kg",
  category: "Coffee",
  type: ProductType.PHYSICAL,
  price: MajikMoney.fromMajor("850.00", "PHP"),
  attributes: {
    roast: "medium",
    weightGrams: 1000,
    origin: "Benguet"
  }
});

product.setStatus("active");
product.assertValid();
~~~

The factory defaults new products to draft and private. It creates empty costing and planning collections and uses untracked inventory unless you provide a tracked policy.

## Add product costs and calculate margin

Add one component for each cost that contributes to one finished product. Quantity can represent a multiplier such as kilograms, metres, hours, or packaging units.

~~~ts
product.setCostComponents([
  {
    id: "coffee",
    name: "Green coffee beans",
    unitCost: MajikMoney.fromMajor("420.00", "PHP"),
    quantity: 1
  },
  {
    id: "packaging",
    name: "Bag and label",
    unitCost: MajikMoney.fromMajor("18.00", "PHP"),
    quantity: 1
  },
  {
    id: "production",
    name: "Roasting and packing",
    unitCost: MajikMoney.fromMajor("35.00", "PHP"),
    quantity: 1
  }
]);

const unitCost = product.unitCost;
const unitProfit = product.unitProfit;
const grossMargin = product.grossMargin;

console.log(unitCost.toMajorString());
console.log(unitProfit.toMajorString());
console.log(grossMargin); // decimal ratio, e.g. 0.4 means 40%
~~~

Every amount must use the product's base currency. MajikMoney performs currency arithmetic; the product model does not convert currencies.

## Set wholesale or volume pricing

Price tiers apply to one order line. The highest minimum quantity not greater than the requested quantity wins.

~~~ts
product.setPricing({
  basePrice: MajikMoney.fromMajor("850.00", "PHP"),
  tiers: [
    {
      minimumQuantity: 10,
      unitPrice: MajikMoney.fromMajor("810.00", "PHP")
    },
    {
      minimumQuantity: 25,
      unitPrice: MajikMoney.fromMajor("775.00", "PHP")
    }
  ]
});

const priceForEight = product.getUnitPrice(8);
const priceForTwelve = product.getUnitPrice(12);
const priceForThirty = product.getUnitPrice(30);
~~~

Tier thresholds and quote quantities must be positive safe integers. Duplicate tier thresholds are rejected, and the collection is sorted when it is accepted.

## Track store inventory

To use stock methods, first configure tracked inventory.

~~~ts
product.setInventory({
  tracking: "tracked",
  onHand: 120,
  reserved: 0,
  allowBackorder: false
});

product.reserveStock(5);
product.fulfillReservedStock(3);
product.adjustStock(20);

console.log(product.availableQuantity); // 135
console.log(product.backorderedQuantity); // 0
console.log(product.isOutOfStock); // false
~~~

These methods update aggregate on-hand and reserved counts. They do not store order IDs, reservation history, locations, or transaction idempotency. Your application must coordinate stock changes with its order and warehouse systems.

For products where stock quantity does not apply, leave inventory untracked. In that state availableQuantity is null and isOutOfStock is false. Stock transition methods reject untracked inventory.

## Store monthly forecasts and supply plans

Forecast and supply data are separate. Forecasts describe expected demand; supply plans describe intended production or replenishment. Neither is a record of actual sales or stock.

~~~ts
import {
  assertProductMonth
} from "@thezelijah/majik-product";

product.setSalesForecast([
  {
    month: assertProductMonth("2027-01"),
    expectedUnits: 100,
    averageSellingPrice: MajikMoney.fromMajor("825.00", "PHP")
  },
  {
    month: assertProductMonth("2027-02"),
    expectedUnits: 125
  }
]);

product.setSupplyPlan([
  {
    month: assertProductMonth("2027-01"),
    plannedUnits: 110
  },
  {
    month: assertProductMonth("2027-02"),
    plannedUnits: 120
  }
]);

const januaryForecast = product.getSalesForecast(assertProductMonth("2027-01"));
const januarySupply = product.getSupplyPlan(assertProductMonth("2027-01"));
~~~

MajikProduct does not produce forecasts. Your forecasting process or user supplies the expected quantities. The SDK validates and organizes the monthly values.

## Build a monthly product estimate

The projection combines the month's forecast, the current product cost, optional supply plan, and explicit monetary adjustments.

~~~ts
const january = product.getMonthlyProjection(
  assertProductMonth("2027-01"),
  {
    discounts: MajikMoney.fromMajor("500.00", "PHP"),
    returns: MajikMoney.fromMajor("100.00", "PHP"),
    allowances: MajikMoney.fromMajor("0.00", "PHP"),
    operatingExpenses: MajikMoney.fromMajor("1500.00", "PHP"),
    taxes: MajikMoney.fromMajor("250.00", "PHP")
  }
);

console.log(january.grossRevenue.toMajorString());
console.log(january.netRevenue.toMajorString());
console.log(january.projectedCOGS.toMajorString());
console.log(january.grossProfit.toMajorString());
console.log(january.netProfit.toMajorString());
console.log(january.supplyGapUnits);
~~~

The result has kind set to estimate. It is recalculated when requested and is not stored in product metadata. Discounts, returns, allowances, operating expenses, and taxes must be non-negative MajikMoney values in the product's base currency. Taxes are supplied as amounts by your application; MajikProduct does not calculate tax rates.

This is a product-level estimate. It is not actual accounting data and is not, on its own, a company-wide cash runway calculation. A company runway model also needs company cash balances, operating costs, other revenue, liabilities, timing, and other business inputs that are outside this SDK.

## Model a catalog with sizes or colours

Use one product record for each independently sellable option. Use familyId to group related records for catalog presentation.

~~~ts
const blackBackpack = createMajikProduct({
  id: assertProductId("backpack-black-20l"),
  name: "Everyday Backpack — Black / 20 L",
  category: "Backpacks",
  type: ProductType.PHYSICAL,
  price: MajikMoney.fromMajor("2500.00", "PHP"),
  familyId: "everyday-backpack",
  attributes: { colour: "black", capacityLitres: 20 }
});

const oliveBackpack = createMajikProduct({
  id: assertProductId("backpack-olive-20l"),
  name: "Everyday Backpack — Olive / 20 L",
  category: "Backpacks",
  type: ProductType.PHYSICAL,
  price: MajikMoney.fromMajor("2500.00", "PHP"),
  familyId: "everyday-backpack",
  attributes: { colour: "olive", capacityLitres: 20 }
});
~~~

familyId is only a grouping identifier. It does not create a parent record, synchronize variant stock, or share prices between records.

## Save and restore a product

~~~ts
import {
  parseMajikProductJSON,
  serializeMajikProduct
} from "@thezelijah/majik-product";

const json = serializeMajikProduct(product, 2);

// Store the text in your own database, file, or transport.
const restoredProduct = parseMajikProductJSON(json);
~~~

The V1 parser validates the known envelope and reconstructs supported Money fields as live MajikMoney instances. It rejects unsupported schema versions and unknown fields. See [Protocol V1](./docs/PROTOCOL.md) for the wire-format details.

## Use a focused import

The complete API is available from the root package. The focused entry point contains the product-domain API, and the utility entry point exposes month and quantity helpers.

~~~ts
import { createMajikProduct } from "@thezelijah/majik-product/majik-product";
import { assertProductMonth } from "@thezelijah/majik-product/utils";
~~~

## Application responsibilities

MajikProduct is deliberately limited to a single product domain model. A production application still needs to design and implement:

- Database persistence, migrations, transactions, and concurrency control.
- Customer accounts, carts, orders, returns, payment capture, and refunds.
- Order-level stock reservations, idempotency, warehouses, and multi-location inventory.
- Forecast generation, demand signals, and planning policy.
- Tax rules, compliance, accounting, and company-wide cash-flow / runway modelling.
- Authentication, authorization, audit history, APIs, webhooks, and third-party integrations.

See the [API Reference](./API_REFERENCE.md) for the complete public interface.