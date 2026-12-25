# MajikProduct

**A strongly typed product-domain model built directly on MajikSKU and MajikMoney.**

MajikProduct models one independently sellable product or offer per record. It provides a product-specific layer for ecommerce, retail, digital goods, services, ticket tiers, subscriptions, and other offerings.

## Rewrite status

The legacy 1.x implementation is unsupported and has been removed. The V2 rewrite is being delivered in roadmap phases with no backwards-compatibility layer.

- Phases 0–6 are merged, including the V1 product JSON protocol and safe Money-aware serialization.
- Phase 7 consolidates final package verification, tarball consumer tests, documentation/security review, and release readiness in the current pull request.
- The V2 package has not been published. Install it only after the 2.0.0 release is announced.

## One independently sellable product per record

A MajikProduct represents the smallest independently sellable SKU or offer. Different sizes, colours, editions, or ticket tiers with their own commercial state should be separate product records. Use the optional `familyId` to group related records; it does not create a parent product or embedded variants.

Built-in product types are physical, digital, service, ticket, bundle, subscription, and other. The type generic remains extensible so applications can supply their own string-literal classifications.

## Built on MajikSKU and MajikMoney

MajikSKU owns common identity, name, slug, category, SKU code, descriptions, photos, timestamps, lifecycle, visibility, restrictions, common validation, and the base JSON envelope.

MajikProduct extends MajikSKU directly. It preserves MajikSKU's shallow update, validation, timestamp, and rollback behavior with a Money-aware product update boundary, because MajikSKU's generic JSON-data walker cannot inspect Decimal internals inside live MajikMoney instances.

MajikMoney is the only monetary representation used by product pricing, costing, planning, and financial-projection contracts. Values participating in the same product configuration must use the base-price currency. Currency conversion is never implicit.

## Phase 1 quick start

```ts
import { MajikMoney } from "@thezelijah/majik-money";
import {
  assertProductId,
  createMajikProduct,
  ProductType
} from "@thezelijah/majik-product";

const product = createMajikProduct({
  id: assertProductId("product-backpack-black-20l"),
  name: "Everyday Backpack — Black / 20 L",
  category: "Accessories",
  type: ProductType.PHYSICAL,
  familyId: "everyday-backpack",
  price: MajikMoney.fromMajor(2500, "PHP"),
  attributes: {
    colour: "black",
    capacityLitres: 20
  }
});

product.setPrice(MajikMoney.fromMajor(2350, "PHP"));
product.setAttributes({ colour: "black", capacityLitres: 20 });
product.setStatus("active");
product.assertValid();
```

The factory retains the caller-supplied identifier and does not generate IDs. It defaults to draft/private settings, empty typed attributes, empty costing, untracked inventory, and empty sales-forecast/supply-plan collections.

`createProduct` is an alias of `createMajikProduct`.

## Phase 2 pricing and costing

Pricing tiers are normalized into ascending minimum-quantity order. For an order-line quantity, the selected unit price is the highest tier whose threshold is less than or equal to that quantity; otherwise the base price applies. Quote quantities must be positive safe integers. Tier amounts remain `MajikMoney` values in the product's base currency.

Cost components retain caller-supplied IDs and provide a `MajikMoney` unit cost plus a positive finite multiplier quantity. Component totals and aggregate unit cost are derived on demand with `MajikMoney.multiply()` and `MajikMoney.add()`; no subtotal is stored.

```ts
import { MajikMoney } from "@thezelijah/majik-money";
import {
  assertProductId,
  createMajikProduct,
  ProductType
} from "@thezelijah/majik-product";

const product = createMajikProduct({
  id: assertProductId("product-backpack-black-20l"),
  name: "Everyday Backpack",
  category: "Accessories",
  type: ProductType.PHYSICAL,
  price: MajikMoney.fromMajor(2500, "PHP")
});

product
  .setPricing({
    basePrice: MajikMoney.fromMajor(2500, "PHP"),
    tiers: [
      { minimumQuantity: 10, unitPrice: MajikMoney.fromMajor(2200, "PHP") },
      { minimumQuantity: 5, unitPrice: MajikMoney.fromMajor(2350, "PHP") }
    ]
  })
  .addCostComponent({
    id: "materials",
    name: "Materials",
    unitCost: MajikMoney.fromMajor(500, "PHP"),
    quantity: 1
  });

const quotedUnitPrice = product.getUnitPrice(7);
const unitCost = product.unitCost;
const unitProfit = product.unitProfit;
const grossMargin = product.grossMargin; // decimal ratio, e.g. 0.4
const markupRatio = product.markupRatio; // decimal ratio, e.g. 1.0
```

Tier arrays are sorted when accepted; duplicate thresholds are rejected. Cost component IDs are unique and stable. Missing component/tier removals are reported, invalid replacements are atomic, and derived metrics always reflect the current configuration. Gross margin and markup are ratios, not percentages multiplied by 100.

## Phase 1 product state

The Phase 1 contracts define:

- **Pricing:** a MajikMoney base price, optional compare-at price, and typed quantity-price tiers.
- **Costing:** caller-identified cost components with MajikMoney unit costs and quantities.
- **Inventory:** a discriminated tracked/untracked policy. Tracked state contains on-hand and reserved quantities plus backorder policy.
- **Planning:** separate monthly sales forecasts and supply plans. An optional forecast average selling price represents a blended selling price, not a quantity-tier quote.
- **Attributes:** typed, bounded JSON-compatible data.
- **Settings:** the built-in draft/active/archived/discontinued lifecycle and private/public/unlisted visibility values.

Phase 1 defines and validates the product structures and atomic replacement methods. Phase 2 adds normalized quantity-tier selection, component line-cost aggregation, and on-demand unit profitability metrics. Phase 3 implements tracked inventory availability, backorder calculations, stock adjustments, reservations, releases, and fulfilment. Phase 4 adds chronological sales forecast and supply plan replacement, per-month upsert, and lookup operations. Phase 5 adds uncached monthly financial projections and explicit scenario adjustments. Phase 6 adds the V1 money-aware product JSON envelope, safe parsing, and round-trip behavior.

## Phase 3 inventory

Inventory is either explicitly untracked or tracked. For untracked products, `availableQuantity` is `null`, `backorderedQuantity` is `0`, and `isOutOfStock` is `false`. For tracked products, availability is `max(0, onHand - reserved)`; backorders are `max(0, reserved - onHand)` when backorders are enabled.

Stock transitions accept safe-integer quantities. `adjustStock(delta)` uses a non-zero signed delta, `reserveStock(quantity)` increases the reserved count, `releaseReservedStock(quantity)` reduces it, and `fulfillReservedStock(quantity)` reduces both on-hand and reserved stock. Every transition validates the candidate state before replacing inventory. Backorder permission and the optional `backorderLimit` are enforced, and rejected transitions leave inventory and timestamps unchanged.

```ts
product.setInventory({
  tracking: "tracked",
  onHand: 25,
  reserved: 0,
  allowBackorder: false
});

product
  .reserveStock(4)
  .fulfillReservedStock(2)
  .releaseReservedStock(2)
  .adjustStock(10);

const available = product.availableQuantity; // 33
const backordered = product.backorderedQuantity; // 0
const outOfStock = product.isOutOfStock; // false
```

These methods update aggregate counters only. They do not provide an order-level reservation ledger, idempotency, warehouse allocation, or multi-location stock management. The consuming application remains responsible for transaction identity, persistence, and coordination.

## Phase 4 sales forecasts and supply plans

Sales forecasts and supply plans are separate monthly planning collections. Both use canonical `YYYY-MM` months, allow one entry per month, and are normalized into ascending chronological order. Replacing one collection does not modify the other.

Forecast quantities (`expectedUnits`) and planned supply quantities (`plannedUnits`) must be finite and non-negative, but may be fractional for modelling. They are not stock counts; tracked inventory continues to require safe integers. A forecast may specify `averageSellingPrice` as a blended selling price in the product base currency. It is not a quantity-tier quote.

```ts
import { MajikMoney } from "@thezelijah/majik-money";
import {
  assertProductMonth,
  createMajikProduct,
  ProductType
} from "@thezelijah/majik-product";

const product = createMajikProduct({
  id: "product-monthly-planning",
  name: "Monthly Planning Product",
  category: "Examples",
  type: ProductType.PHYSICAL,
  price: MajikMoney.fromMajor(100, "PHP")
});

product
  .setSalesForecast([
    {
      month: assertProductMonth("2027-02"),
      expectedUnits: 120.5,
      averageSellingPrice: MajikMoney.fromMajor(95, "PHP")
    },
    {
      month: assertProductMonth("2027-01"),
      expectedUnits: 100
    }
  ])
  .setSalesForecastEntry({
    month: assertProductMonth("2027-03"),
    expectedUnits: 140.25
  })
  .setSupplyPlan([
    { month: assertProductMonth("2027-01"), plannedUnits: 90 },
    { month: assertProductMonth("2027-02"), plannedUnits: 130.5 }
  ]);

const februaryForecast = product.getSalesForecast(assertProductMonth("2027-02"));
const januarySupply = product.getSupplyPlan(assertProductMonth("2027-01"));
```

`setSalesForecast(entries)` and `setSupplyPlan(entries)` replace their respective collections. `setSalesForecastEntry(entry)` and `setSupplyPlanEntry(entry)` insert or replace the entry for the same month. `getSalesForecast(month)` and `getSupplyPlan(month)` return detached entries or `undefined`. Invalid months, duplicate months in replacement arrays, negative/non-finite quantities, resource-limit violations, and mixed/negative blended prices are rejected atomically. Empty arrays clear a collection.

## Phase 5 product-level financial modelling

Monthly projections are derived from the forecast for one calendar month and the product's current cost configuration. They are never cached in product metadata and are explicitly labelled as estimates.

```ts
import { MajikMoney } from "@thezelijah/majik-money";
import {
  assertProductMonth,
  createMajikProduct,
  ProductType
} from "@thezelijah/majik-product";

const product = createMajikProduct({
  id: "monthly-projection-example",
  name: "Monthly Projection Example",
  category: "Examples",
  type: ProductType.PHYSICAL,
  price: MajikMoney.fromMajor(100, "PHP")
});
product.setCostComponents([{
  id: "unit-cost",
  name: "Unit Cost",
  unitCost: MajikMoney.fromMajor(30, "PHP"),
  quantity: 1
}]);

const month = assertProductMonth("2027-01");
product.setSalesForecastEntry({
  month,
  expectedUnits: 100,
  averageSellingPrice: MajikMoney.fromMajor(95, "PHP")
});
product.setSupplyPlanEntry({ month, plannedUnits: 80 });

const january = product.getMonthlyProjection(month, {
  discounts: MajikMoney.fromMajor(100, "PHP"),
  returns: MajikMoney.fromMajor(50, "PHP"),
  allowances: MajikMoney.fromMajor(25, "PHP"),
  operatingExpenses: MajikMoney.fromMajor(500, "PHP"),
  taxes: MajikMoney.fromMajor(250, "PHP")
});

const grossRevenue = product.getProjectedGrossRevenue(month);
const projectedCOGS = product.getProjectedCOGS(month);
const grossProfit = product.getProjectedGrossProfit(month);
const expectedSupplyGap = january.supplyGapUnits; // 20
```

The effective monthly selling price is the forecast's `averageSellingPrice`, falling back to the product base price. Monthly aggregate units never trigger order-quantity price tiers. `MajikMoney` performs all money multiplication, addition, and subtraction; every adjustment must be a non-negative amount in the product base currency.

Discounts, returns, and allowances reduce net revenue. Projected COGS is based on expected units and current unit cost. Gross profit is net revenue less projected COGS; operating expenses and explicit tax amounts are then deducted to derive net profit. Taxes are supplied as amounts by the consuming application: MajikProduct does not infer tax rates, recognition rules, or compliance treatment.

A missing forecast produces zero expected units and zero forecast-derived monetary totals in the product currency. Supply coverage is reported separately: `plannedUnits` and `supplyGapUnits` are `null` when no supply plan exists, rather than treating missing plan data as zero capacity. When a plan exists, the gap is `max(0, expectedUnits - plannedUnits)`.

The focused and root public facades also export `calculateUnitProfit`, `calculateGrossMargin`, and `calculateMarkupRatio` for standalone unit-level calculations. Ratio results are decimal values, and mixed currencies are rejected even at zero-value boundaries.

Convenience methods `getProjectedGrossRevenue(month)`, `getProjectedCOGS(month)`, and `getProjectedGrossProfit(month)` return `MajikMoney`. The existing `unitProfit`, `grossMargin`, and `markupRatio` properties remain derived from the current product price and unit cost.

## Phase 6 product protocol V1 and serialization

MajikProduct owns `schemaVersion`; MajikSKU owns `baseSchemaVersion`. Both values are included in the product envelope and validated independently.

```ts
import { MajikMoney } from "@thezelijah/majik-money";
import {
  createMajikProduct,
  parseMajikProductJSON,
  ProductType,
  serializeMajikProduct
} from "@thezelijah/majik-product";

const product = createMajikProduct({
  id: "protocol-example",
  name: "Protocol Example",
  category: "Examples",
  type: ProductType.PHYSICAL,
  price: MajikMoney.fromMajor(100, "PHP")
});

const dto = product.toJSON();                 // MajikProductJSON V1
const serialized = serializeMajikProduct(product);
const restored = parseMajikProductJSON(serialized);

// Money fields are rehydrated as live MajikMoney instances.
const restoredBasePrice = restored.metadata.pricing.basePrice;
```

`toJSON()` explicitly projects the known pricing, cost, and forecast Money fields into canonical `MajikMoney` DTOs. `serialize()` and `serializeMajikProduct()` validate the complete product before producing bounded JSON text. `parseMajikProductJSON()` and `parseFromJSON()` accept JSON text or a plain data object, verify both schema versions, reconstruct all Money values, and run full product validation.

The parser rejects unknown fields, malformed Money DTOs, unsupported currencies or versions, accessors, cycles, sparse arrays, and oversized data. The legacy 1.x serialized shape is not supported. Runtime capabilities and derived financial projections are not serialized.

## Public imports

- `@thezelijah/majik-product` — complete public API.
- `@thezelijah/majik-product/majik-product` — focused product-domain API.
- `@thezelijah/majik-product/utils` — shared product utility helpers.

Internal `src/core/**` paths are not public imports.

## Development

Run from the repository root:

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run test:package
npm run check:docs
npm run check
```

Vitest runtime tests live under `tests/unit`. Compile-time public API tests live under `tests/types`. The package verification script packs and extracts the tarball, imports all three supported entry points, and compiles a consumer against the published declarations.

No CI workflows are added unless explicitly requested.

## Documentation

- [Documentation index](./docs/README.md)
- [Masterplan](./MASTERPLAN.md)
- [Roadmap](./ROADMAP.md)
- [Architecture](./docs/ARCHITECTURE.md)
- [API reference](./docs/API_REFERENCE.md)
- [Protocol V1 target](./docs/PROTOCOL.md)
- [Implementation checklist](./CHECKLIST.md)
- [V2 design specification](./docs/superpowers/specs/2026-12-25-majik-product-v2-design.md)
- [V2 implementation plan](./docs/superpowers/plans/2026-12-25-majik-product-v2-rewrite.md)
- [Security policy](./SECURITY.md)
- [2.0.0 release notes draft](./RELEASE_NOTES.md)

## Authorship

Created and maintained independently by **Zelijah**.

- GitHub: https://github.com/jedlsf
- Repository: https://github.com/jedlsf/majik-product
- Website: https://thezelijah.world
