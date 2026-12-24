# MajikProduct

**A strongly typed product-domain library for pricing, costing, inventory, planning, and financial modelling.**

MajikProduct builds on [MajikSKU](https://github.com/jedlsf/majik-sku), extending its shared SKU foundation into a practical model for independently sellable products and offers. It is designed for ecommerce, retail, digital products, services, ticket tiers, and product-level financial projections.

> **V2 rewrite in progress:** This README describes the approved V2 architecture and target API. The V2 implementation is not yet available in the current published 1.x package. The current source and package API will be replaced; backwards compatibility with the legacy implementation is intentionally not a goal.

## What MajikProduct is for

- Model one independently sellable product or offering per record.
- Use a shared family identifier to group related sizes, colours, editions, or ticket tiers.
- Configure base prices and quantity-based price tiers.
- Model cost components and derive unit cost, profit, markup, and margin.
- Track on-hand stock, reservations, availability, and explicitly permitted backorders.
- Keep expected sales, planned supply, and actual stock separate.
- Calculate monthly revenue, COGS, profit, and scenario projections.
- Serialize products through a versioned, money-aware protocol.

## Built on MajikSKU and MajikMoney

MajikSKU supplies common identity, descriptions, typed metadata/settings, lifecycle controls, validation, safe updates, and a versioned base JSON envelope.

MajikMoney supplies currency-aware amounts and arithmetic. MajikProduct does not introduce a competing money type or perform implicit foreign-exchange conversion.

## Installation target

```bash
npm install @thezelijah/majik-product
```

The target V2 package depends on:

- @thezelijah/majik-sku
- @thezelijah/majik-money

Install the published package only when the V2 release is available. Until then, the code examples below describe the planned API.

## Quick start

```ts
import { MajikMoney } from "@thezelijah/majik-money";
import {
  createProduct,
  ProductType,
  MajikProduct
} from "@thezelijah/majik-product";

const product = createProduct({
  id: "product-backpack-black-20l",
  name: "Everyday Backpack — Black / 20 L",
  category: "Accessories",
  type: ProductType.PHYSICAL,
  familyId: "everyday-backpack",
  price: MajikMoney.fromMajor(2500, "PHP")
});

product.addCostComponent({
  id: "materials",
  name: "Materials",
  unitCost: MajikMoney.fromMajor(700, "PHP"),
  quantity: 1
});

product.addCostComponent({
  id: "packaging",
  name: "Packaging",
  unitCost: MajikMoney.fromMajor(100, "PHP"),
  quantity: 1
});

product.setInventory({
  tracking: "tracked",
  onHand: 100,
  reserved: 0,
  allowBackorder: false
});

const quotePrice = product.getUnitPrice(5);
const unitCost = product.unitCost;
const unitProfit = product.unitProfit;

product.assertValid();

const serialized = product.serialize();
const restored = MajikProduct.parseFromJSON(serialized);
```

## One product per sellable SKU

A product is the smallest independently sellable product record. Different options with their own price, costs, or stock should be separate products. Use familyId to group related records without embedding child variants inside a parent.

```text
Everyday Backpack (family)
├── Black / 20 L      → MajikProduct
├── Black / 30 L      → MajikProduct
├── Blue / 20 L       → MajikProduct
└── Blue / 30 L       → MajikProduct

Concert Admission (family)
├── General Admission → MajikProduct
├── VIP               → MajikProduct
└── Meet & Greet      → MajikProduct
```

Built-in types include physical, digital, service, ticket, bundle, subscription, and other. Applications can define additional string-literal product types.

## Product capabilities

### Pricing

A product has a base unit price and may include compare-at pricing and quantity tiers. Tier selection uses the requested order-line quantity, not the aggregate sales quantity for a month.

### Costing

Cost components contain a unit cost and quantity. Line subtotals and product unit cost are derived. All cost values must use the product currency.

### Inventory

Inventory can be tracked or untracked. Tracked inventory models on-hand and reserved units, availability, and explicit backorder permission/limits. Aggregate state transitions do not replace an order or warehouse ledger.

### Planning

Sales forecasts estimate expected demand. Supply plans estimate future supply or production. Inventory is the current stock policy and count. These are deliberately separate data models.

### Financial modelling

The library derives unit profitability and monthly projected gross revenue, COGS, gross profit, and margin. Optional explicit adjustments can model net revenue and net profit. Results are projections, not actual accounting records.

## Protocol and serialization

MajikProduct owns protocol V1 through MAJIK_PRODUCT_SCHEMA_VERSION. The MajikSKU base envelope has its own independent version. Money values are serialized using MajikMoney's JSON format.

The new parser rejects unsupported versions and does not accept the old MajikProduct 1.x JSON representation. See [Protocol V1](./docs/PROTOCOL.md).

## Public imports

- @thezelijah/majik-product — complete public API.
- @thezelijah/majik-product/majik-product — focused product model and contracts.
- @thezelijah/majik-product/utils — supported product utilities.

Internal src/core/** paths are not public imports.

## Documentation

- [Documentation index](./docs/README.md)
- [Masterplan](./MASTERPLAN.md)
- [Roadmap](./ROADMAP.md)
- [Architecture](./docs/ARCHITECTURE.md)
- [API reference](./docs/API_REFERENCE.md)
- [Protocol V1](./docs/PROTOCOL.md)
- [Implementation checklist](./CHECKLIST.md)
- [V2 design specification](./docs/superpowers/specs/2026-12-25-majik-product-v2-design.md)
- [V2 implementation plan](./docs/superpowers/plans/2026-12-25-majik-product-v2-rewrite.md)

## Development

The planned verification commands are:

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run check
```

Vitest unit tests live under tests/unit. Compile-time public API tests live under tests/types.

No CI workflows are planned unless explicitly requested.

## Authorship

Created and maintained independently by **Zelijah**.

- GitHub: https://github.com/jedlsf
- Repository: https://github.com/jedlsf/majik-product
- Website: https://thezelijah.world
