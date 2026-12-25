# MajikProduct Architecture

## Architectural overview

MajikProduct is a domain extension of MajikSKU. The dependency direction is:

```text
Consumer application
       │
       ▼
MajikProduct public facade
       │
       ▼
MajikProduct domain model
       │
       ├── MajikSKU: identity, common metadata, lifecycle, validation, base JSON
       ├── MajikMoney: currency-aware amounts and exact money operations
       └── Product modules
             ├── Pricing
             ├── Costing
             ├── Inventory
             ├── Planning
             ├── Finance
             └── Product protocol / serialization
```

The product layer must not fork or copy the common SKU or money implementations.

## Product identity

One MajikProduct is one independently sellable SKU or offer. Related offerings may share a familyId. The family identifier is grouping metadata, not a parent object. Product IDs are supplied by the caller, consistent with MajikSKU's ownership rule.

## Module ownership

| Module | Owns | Must not own |
| --- | --- | --- |
| core/majik-product.ts | MajikSKU subclass, public getters, composition, cohesive public methods | Duplicated SKU identity/lifecycle logic |
| core/factory/ | Compact input normalization and defaults | Domain calculations |
| core/contracts/ | Product metadata, settings, input, update, DTO and result contracts | Runtime side effects |
| core/constants/ | Product type/status/visibility, protocol version, domain limits | Per-call mutable state |
| core/pricing/ | Price validation, tier normalization, price selection | Money representation |
| core/costing/ | Cost component validation and unit-cost aggregation | Cached totals |
| core/inventory/ | Inventory invariants and pure state transitions | Warehouse or order ledger |
| core/planning/ | Month keys, sales forecasts, supply plans | Actual stock or sales events |
| core/finance/ | Pure product-level derived calculations and monthly projections | Accounting entries or tax rules |
| core/validation/ | Product-specific validation and stable issue codes | Common SKU validation |
| core/serialization/ | Money DTO projection and reconstruction | Implicit schema migrations |
| core/protocol/ | Supported product schema version and parser dispatch | MajikSKU base version ownership |
| core/capabilities/ | Product capability aliases and registry composition | Serializing live runtime capability objects |
| core/utils/ | Shared product helpers with supported public utility barrel | Unrelated domain-specific business behavior |

## Source structure

```text
src/
├── index.ts
├── majik-product.ts
└── core/
    ├── majik-product.ts
    ├── factory/
    │   └── create-majik-product.ts
    ├── capabilities/
    │   └── index.ts
    ├── contracts/
    ├── constants/
    ├── types/
    ├── validation/
    ├── pricing/
    ├── costing/
    ├── inventory/
    ├── planning/
    ├── finance/
    ├── protocol/
    ├── serialization/
    └── utils/
        └── index.ts

tests/
├── unit/core/
│   ├── pricing/
│   ├── costing/
│   ├── inventory/
│   ├── planning/
│   ├── finance/
│   ├── protocol/
│   ├── serialization/
│   └── majik-product.test.ts
└── types/
```

## MajikSKU integration

MajikProduct<TType, TId, TAttributes, TCapability> extends MajikSKU<ProductMetadata<TType, TAttributes>, ProductSettings, TId>.

It inherits common name/slug/category/description/sku/photos/timestamps, typed settings, status, visibility, restriction controls, base validation, and base JSON envelope behavior. MajikProduct keeps the MajikSKU shallow-update contract (shallow merge, validation, timestamp update, and rollback) in a product-owned override because MajikSKU's generic safe-data walker is JSON-only and cannot traverse MajikMoney's internal Decimal object.

The constructor passes MajikSKU a bounded, safe projection of product metadata in which each MajikMoney is represented by its Money DTO, then restores detached live metadata containing the original MajikMoney instances. Product validation temporarily projects metadata for the inherited base validation and combines that result with product-owned validation using MajikSKUValidationResult.combine(). It must not call product validation from the base constructor.

The product capability registry is composed from MajikSKU's public MajikSKUCapabilityRegistry. It supports optional application extensions. Built-in product modules remain explicit typed properties and methods; capabilities do not replace pricing, costing, inventory, or planning contracts. Runtime capability instances are not serialized as part of the product protocol.

## Metadata and mutation

Product metadata extends MajikSKUBaseMetadata<TType> with optional familyId, typed bounded JSON attributes (defaulting to an empty object through the factory), and required product pricing, costing, inventory, and planning objects. The typed contracts establish these structures; Phase 2 implements pricing and costing, Phase 3 implements aggregate inventory transitions, Phase 4 implements monthly planning operations, and Phase 5 adds derived financial projections without storing finance state in metadata.

Mutations replace the affected nested structure after validating a candidate next state. Do not mutate live arrays or nested records directly. Product updates remain shallow like MajikSKU updates, but use the MajikMoney-aware bounded projection before validating and committing the candidate state; failed updates restore the previous references and do not advance last_update.

## Phase 1 implementation boundary

Phase 1 provides the typed product model, caller-owned branded ID helper, built-in classification/settings constants, factory defaults, MajikSKU capability-registry composition, product-owned validation, and atomic replacement methods for product substructures.

The product contracts distinguish pricing tiers from monthly blended selling prices, costing inputs from derived unit costs, tracked/untracked inventory policy from stock movements, and sales forecasts from planned supply. The product schema version is independent of the MajikSKU base version. Phase 6 supplies the product V1 Money-aware DTO, explicit serializer/reconstructor, and strict parser without changing MajikSKU's base envelope.

## Monetary policy

A product has one base-price currency. All prices, compare-at values, price tiers, cost components, and monthly adjustment values must match it. There is no implicit FX conversion.

MajikMoney values are immutable. Calculators return new MajikMoney values. Money arithmetic is never performed using native floating-point arithmetic.

## Pricing and costing implementation

The pricing module normalizes accepted tier arrays into ascending threshold order and selects the greatest threshold less than or equal to a positive safe-integer order-line quantity. Base price is the fallback. Duplicate thresholds are rejected before the replacement is committed.

The costing module derives each component line total by multiplying its MajikMoney unit cost by its positive finite quantity through MajikMoney. Unit cost is the sum of those line totals. Unit profit, gross margin, and markup are derived on demand; no line subtotals or financial ratios are cached in metadata. Gross margin and markup are decimal ratios (for example, 0.25 represents 25%).

Product-level methods replace the relevant pricing or costing substructure through the Money-aware update boundary. Failed changes leave the previous metadata and update timestamp intact. The pricing and costing modules do not own order totals, tax, discounts, accounting recognition, or inventory operations.

## Inventory semantics

Tracked inventory uses onHand, reserved, allowBackorder, and optional backorderLimit. Untracked inventory is explicitly discriminated. For untracked products, availableQuantity is null, backorderedQuantity is zero, and isOutOfStock is false. For tracked products, availableQuantity is max(0, onHand - reserved), backorderedQuantity is max(0, reserved - onHand) when backorders are enabled, and isOutOfStock is true when no units are available.

Stock adjustments accept a non-zero signed safe integer and cannot underflow or exceed the safe-integer boundary. Reservation, release, and fulfilment quantities are positive safe integers. A reservation may exceed on-hand stock only when backorders are enabled and the resulting backorder remains within the optional limit. Releasing reservations reduces only reserved units. Fulfilment reduces both on-hand and reserved units and cannot exceed either count. A backordered reservation therefore cannot be fulfilled until stock is replenished.

Each operation derives a detached next inventory object and sends it through the normal product update boundary. Invalid candidates never replace current metadata or advance the update timestamp. Untracked inventory rejects stock operations rather than treating them as no-ops. These operations update aggregate counters only; the integrating application owns transaction identity, persistence, order-level idempotency, warehouse allocation, and multi-location coordination.

## Planning semantics

A sales forecast estimates expected demand. A supply plan estimates expected supply or production. Inventory represents current stock policy and counts. These values have separate interfaces, update methods, validation, and tests; updating a forecast does not alter a supply plan or inventory.

Both planning collections use canonical branded YYYY-MM month values, have one entry per month, and are normalized in ascending chronological order. Replacement methods affect only the selected collection; per-month entry methods upsert the matching month; lookups return detached entries or undefined. Empty replacements clear the selected collection.

Forecast expectedUnits and supply plannedUnits must be finite and non-negative but may be fractional for modelling. Tracked inventory quantities and stock transitions remain safe integers. The optional forecast averageSellingPrice is a blended monthly price in the product's base currency, not an order-line quantity-tier quote. Collection limits and currency validation are enforced before the candidate planning state is committed.

## Financial semantics

Financial values are derived on demand from product pricing, costs, and one month's sales forecast. No projection, subtotal, margin, or net result is cached in metadata. The public unit profit and gross margin calculators use MajikMoney; the class also exposes unitCost, unitProfit, grossMargin, and markupRatio as derived values.

A monthly projection multiplies forecast expectedUnits by the forecast's blended averageSellingPrice, falling back to the product base price. It never applies order-quantity price tiers to the month's aggregate volume. Projected COGS multiplies the current unit cost by forecast expected units through MajikMoney. Gross revenue is before adjustments; discounts, returns, and allowances reduce net revenue; gross profit is net revenue less projected COGS; operating expenses and explicit tax amounts are then deducted to produce net profit. Gross margin is a decimal ratio of gross profit to net revenue, or zero when net revenue is zero.

All adjustments are explicit non-negative MajikMoney amounts in the product base currency. Tax amounts are supplied by the consuming application; MajikProduct does not calculate tax rates or apply tax recognition/compliance rules. Adjustments are scenario inputs, not persisted product state.

Supply coverage is kept separate from the financial totals. When a supply plan exists, supplyGapUnits is max(0, expectedUnits - plannedUnits). When no supply plan exists, plannedUnits and supplyGapUnits are null to distinguish missing planning information from zero planned supply.

Monthly results carry kind: "estimate". These projections are not recorded sales, stock movements, tax calculations, cash receipts, ledger entries, financial statements, or actual accounting results.

## Protocol and serialization boundaries

MajikProduct owns `schemaVersion`; MajikSKU owns `baseSchemaVersion`. MajikProduct overrides `toJSON()` to produce the V1 product envelope while preserving the inherited base fields. It explicitly projects only known product Money fields through `serialization/product-money.ts` and builds metadata DTOs through `serialization/product-metadata.ts`. The final DTO is checked through the MajikSKU-compatible bounded safe-data boundary; inherited `serialize()` then emits the JSON text.

The V1 parser lives under `protocol/`. It validates the input graph without executing getters, enforces exact known record keys and dense bounded arrays, verifies the two independent schema versions, reconstructs each allowed Money DTO through MajikMoney, creates a MajikProduct, and runs full inherited/product validation. It does not recursively coerce arbitrary objects into Money values.

The product interchange format excludes runtime capability objects and derived finance projections. Unsupported future/base versions and the legacy 1.x shape are rejected. Product metadata attributes are bounded JSON data; the reserved `toJSON` key is disallowed because the shared safe JSON serializer intentionally omits it.

## Public imports

Consumers import only:

- @thezelijah/majik-product
- @thezelijah/majik-product/majik-product
- @thezelijah/majik-product/utils

The package ./utils mapping points at dist/core/utils/index.js and its declaration. Internal source folders are not contractual import paths.
