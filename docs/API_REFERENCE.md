# MajikProduct API Reference

This reference describes the merged Phase 0–6 implementation. Phase 7 adds package verification and release-readiness tooling without changing the product domain or protocol. The legacy 1.x API and serialized shape are unsupported.

## Package entry points

| Import | Contents |
| --- | --- |
| `@thezelijah/majik-product` | Complete product API and utility exports |
| `@thezelijah/majik-product/majik-product` | Focused product-domain API |
| `@thezelijah/majik-product/utils` | Shared product utility functions |

## Product class

`MajikProduct<TType, TId, TAttributes, TCapability>` extends:

```ts
MajikSKU<
  ProductMetadata<TType, TAttributes>,
  ProductSettings,
  TId
>
```

The class inherits common identity, name, slug, category, SKU code, description, photos, timestamps, status, visibility, restrictions, base validation, and the MajikSKU base JSON projection. Its update override preserves MajikSKU's shallow-merge, validation, timestamp, and rollback contract while using a MajikMoney-aware bounded data projection; MajikSKU's generic JSON walker cannot inspect Decimal internals inside live Money instances.

The generic parameters preserve:

| Parameter | Meaning |
| --- | --- |
| `TType extends string` | Built-in or application-defined product type |
| `TId extends string` | Caller-supplied ID type |
| `TAttributes extends ProductAttributes` | Typed JSON-compatible attribute object |
| `TCapability extends MajikSKUCapability` | Registered runtime capability descriptor |

One instance represents one independently sellable SKU or offer. An optional `familyId` groups related products without introducing a parent/child variant model.

### Product-owned properties

| Property | Type | Meaning |
| --- | --- | --- |
| `__type` | `"MajikProduct"` | Runtime discriminator |
| `price` | `MajikMoney` | Shortcut for `metadata.pricing.basePrice` |
| `unitCost` | `MajikMoney` | Derived sum of component line costs |
| `unitProfit` | `MajikMoney` | Base unit price less derived unit cost |
| `grossMargin` | `number` | Decimal ratio; 0.25 represents 25% |
| `markupRatio` | `number` | Decimal ratio; 0.5 represents 50% |
| `availableQuantity` | `number \| null` | Available unreserved units; null for untracked inventory |
| `backorderedQuantity` | `number` | Reservations beyond on-hand stock when backorders are enabled |
| `isOutOfStock` | `boolean` | True when tracked inventory has no available units |
| `familyId` | `string \| undefined` | Optional family grouping key |
| `capabilities` | `MajikSKUCapabilityRegistry<TCapability>` | Runtime-only optional capabilities |

The runtime capability registry is not included in product metadata or the inherited base JSON projection.

### Product methods

| Method | Behavior |
| --- | --- |
| `setPricing(pricing)` | Replace the complete pricing substructure and validate it |
| `setPrice(price)` | Replace the base price while retaining existing comparison price and tiers |
| `getUnitPrice(quantity)` | Resolve the unit price for a positive safe-integer order-line quantity |
| `addPriceTier(tier)` | Add a tier and normalize the collection by ascending threshold |
| `removePriceTier(minimumQuantity)` | Remove the tier with the matching threshold; throws when missing |
| `addCostComponent(component)` | Add a uniquely identified cost component |
| `updateCostComponent(id, patch)` | Update component fields without changing its ID; `unit: undefined` clears the label |
| `removeCostComponent(id)` | Remove a component by ID; throws when missing |
| `setCostComponents(components)` | Replace the complete component collection |
| `setAttributes(attributes)` | Replace the typed JSON attributes with a detached safe projection |
| `setFamilyId(familyId?)` | Set or clear the optional family grouping identifier |
| `setCosting(costing)` | Replace costing configuration; does not calculate unit cost |
| `setInventory(inventory)` | Replace tracked/untracked inventory policy |
| `adjustStock(delta)` | Apply a signed non-zero safe-integer stock adjustment |
| `reserveStock(quantity)` | Reserve a positive safe-integer quantity |
| `releaseReservedStock(quantity)` | Release a positive safe-integer quantity from reservations |
| `fulfillReservedStock(quantity)` | Fulfil reserved stock by decreasing both on-hand and reserved counts |
| `setPlanning(planning)` | Replace and chronologically normalize both planning collections |
| `setSalesForecast(entries)` | Replace the sales forecast collection, preserving supply plans |
| `setSalesForecastEntry(entry)` | Insert or replace a sales forecast for the same month |
| `getSalesForecast(month)` | Return a detached forecast entry or `undefined` |
| `setSupplyPlan(entries)` | Replace the supply plan collection, preserving sales forecasts |
| `setSupplyPlanEntry(entry)` | Insert or replace a supply plan for the same month |
| `getSupplyPlan(month)` | Return a detached supply-plan entry or `undefined` |
| `getMonthlyProjection(month, adjustments?)` | Derive an uncached monthly financial estimate |
| `toJSON()` | Return a typed MajikProduct V1 DTO with explicit Money JSON values |
| `serialize(space?)` | Validate and serialize the V1 DTO through MajikSKU's bounded safe JSON boundary |
| `getProjectedGrossRevenue(month)` | Return forecast gross revenue as `MajikMoney` |
| `getProjectedCOGS(month)` | Return projected cost of goods sold as `MajikMoney` |
| `getProjectedGrossProfit(month)` | Return projected gross profit as `MajikMoney` |
| `updateProduct(update)` | Apply a MajikSKU-compatible shallow update with validation and rollback |
| `validateSelf()` | Combine inherited SKU validation and product-specific validation |
| `assertValid()` | Inherited throwing validation entry point |

Nested metadata objects are replaced rather than recursively merged. A rejected update leaves the previous state intact through the MajikSKU-compatible rollback behavior implemented at the product boundary.

## Factory

`createMajikProduct(input)` creates a product with caller-owned identity and conservative defaults. `createProduct(input)` is an alias. The class is also exported as `Product` from both the root and focused entry points.

Required input:

| Field | Type |
| --- | --- |
| `id` | Caller-supplied string identifier |
| `name` | Product name |
| `category` | Product category |
| `type` | Built-in or application-defined string product type |
| `price` | `MajikMoney` base unit price |

Optional input includes `familyId`, typed `attributes`, `sku`, description, photos, compare-at price, price tiers, costing, inventory, planning, lifecycle/visibility settings, common system settings, slug, timestamps, and runtime capabilities.

Factory defaults:

- status: `draft`;
- visibility: `private`;
- attributes: empty object;
- costing: no components;
- inventory: `{ tracking: "untracked" }`;
- planning: empty `salesForecasts` and `supplyPlans`.

The factory never generates or finalizes IDs.

## Product contracts

### Classification and identity

- `ProductType`: physical, digital, service, ticket, bundle, subscription, and other.
- `ProductStatus`: draft, active, archived, discontinued.
- `ProductVisibility`: private, public, unlisted.
- `ProductId`: branded product identifier.
- `assertProductId(value)`: validates and brands a non-empty, trimmed ID no longer than 256 characters.
- `isProductId(value)`: runtime type guard.
- Custom product types remain supported through the class and factory generic.

### Metadata

`ProductMetadata<TType, TAttributes>` extends `MajikSKUBaseMetadata<TType>` with:

- optional `familyId`;
- typed JSON-compatible `attributes` (factory default: empty object);
- required `pricing`, `costing`, `inventory`, and `planning` substructures.

### Monetary and domain structures

- `ProductPricing`: `basePrice`, optional `compareAtPrice`, and optional `tiers` of positive minimum quantities and MajikMoney unit prices.
- `ProductCosting`: cost components with caller-supplied IDs, names, MajikMoney unit costs, positive finite quantities, and optional unit labels.
- `ProductCostComponentUpdate`: a partial component patch; the component ID is immutable and `unit: undefined` clears the optional unit label.
- `ProductInventory`: `{ tracking: "untracked" }` or tracked state with on-hand, reserved, backorder permission, and optional limit.
- `ProductPlanning`: separate sales forecasts and supply plans, both keyed by branded canonical `ProductMonth` values.
- `ProductSalesForecast`: expected units and optional blended average selling price.
- `ProductSupplyPlan`: planned units for a calendar month.
- `ProductMonthlyProjectionAdjustments`: optional non-negative MajikMoney amounts for discounts, returns, allowances, operating expenses, and taxes.
- `ProductMonthlyProjection`: derived estimate containing monthly quantities, supply coverage, revenue, COGS, profit, margin, and adjustment totals.
- `ProductSettingsJSON`: readonly V1 settings DTO.
- `MajikProductJSON<TType, TId, TAttributes>`: V1 wire envelope with independent product/base schema versions and Money DTO fields.
- `MajikProductMoneyJSON`: canonical Money DTO with `__type: "MajikMoney"`, a minor-unit integer string, and a supported currency code.
- `ProductMetadataJSON` and nested `ProductPricingJSON`, `ProductCostingJSON`, and `ProductPlanningJSON`: typed plain-data DTO contracts for serialized product metadata.

Phase 2 adds tier normalization and selection, cost-component CRUD, and derived unit cost/profit/margin/markup. Phase 3 adds inventory availability, backorder calculations, and validated stock transitions. Phase 4 adds monthly planning replacement, upsert, lookup, and chronological normalization. Phase 5 adds monthly finance estimates and explicit modelling adjustments.

## Phase 2 pricing and costing

- `getUnitPrice(quantity)` requires a positive safe integer and selects the highest tier threshold not greater than the order-line quantity. It falls back to the base price.
- Tier arrays are normalized to ascending order on initialization and when pricing is replaced. Duplicate thresholds are rejected.
- `unitCost` sums component line totals. Each line total uses `MajikMoney.multiply(quantity.toString())`; aggregation uses `MajikMoney.add()`.
- `unitProfit` is base unit price minus unit cost and can be negative.
- `grossMargin` is `(price - cost) / price`; it returns zero when price is zero.
- `markupRatio` is `(price - cost) / cost`; it returns zero when cost is zero.
- Gross margin and markup are decimal ratios, not percentage values. For example, `0.25` represents 25%.
- Price, tier, and cost amounts must use the product base-price currency. No implicit currency conversion is performed.
- All cost and profitability values are derived on demand; no subtotals or ratio caches are stored.

## Phase 3 inventory

- `availableQuantity` is `null` for untracked inventory and otherwise `max(0, onHand - reserved)`.
- `backorderedQuantity` is zero for untracked inventory and when backorders are disabled; otherwise it is `max(0, reserved - onHand)`.
- `isOutOfStock` is false for untracked inventory and true when tracked inventory has no unreserved on-hand units.
- `adjustStock(delta)` accepts a non-zero signed safe integer. The resulting on-hand count must remain a non-negative safe integer and any backorder must comply with policy.
- `reserveStock(quantity)`, `releaseReservedStock(quantity)`, and `fulfillReservedStock(quantity)` require positive safe integers.
- Reservations may exceed on-hand stock only when `allowBackorder` is true and the resulting backorder does not exceed `backorderLimit`, when configured.
- Release decreases only reserved units and cannot release more than the current reservation count.
- Fulfilment decreases both on-hand and reserved counts. It cannot fulfil more than either count, so outstanding backorders must wait for stock replenishment.
- All transitions validate the proposed replacement before committing. Failed transitions preserve inventory and `last_update`; successful transitions use the existing product timestamp update boundary.
- Stock operations reject untracked inventory. These methods update aggregate counters only and do not provide order-level idempotency, transaction records, warehouse allocation, or multi-location inventory.

## Phase 4 sales forecasts and supply plans

- Both collections use branded canonical `ProductMonth` values in strict `YYYY-MM` form. Year-month strings sort lexicographically in chronological order.
- `setPlanning(planning)` normalizes sales forecasts and supply plans independently during replacement.
- `setSalesForecast(entries)` replaces only the forecast collection; `setSupplyPlan(entries)` replaces only the supply collection.
- `setSalesForecastEntry(entry)` and `setSupplyPlanEntry(entry)` upsert by month: an existing entry for that month is replaced, otherwise inserted.
- `getSalesForecast(month)` and `getSupplyPlan(month)` validate the lookup month and return detached entries or `undefined`.
- Collections are sorted by ascending month and contain at most one entry for each month. Duplicate months in replacement input are rejected.
- `expectedUnits` and `plannedUnits` must be finite and non-negative; fractional values are valid. This does not change the safe-integer requirement for tracked inventory.
- `averageSellingPrice` is optional and represents a blended monthly sales price, not a quantity-tier quote. It must be non-negative MajikMoney in the product base currency.
- Resource limits are enforced independently for sales forecasts and supply plans. Invalid replacements leave planning state and `last_update` unchanged.
- An empty array clears the corresponding collection. Planning does not alter inventory, and supply plans are not interpreted as actual receipts.

## Phase 5 financial modelling

The following standalone calculators are exported from the focused and root public facades:

- `calculateUnitProfit(unitPrice, unitCost): MajikMoney`
- `calculateGrossMargin(unitPrice, unitCost): number`
- `calculateMarkupRatio(unitPrice, unitCost): number`

The class also exposes the derived `unitCost`, `unitProfit`, `grossMargin`, and `markupRatio` properties. These are calculated from current product state on each read.

### Monthly projection methods

- `getMonthlyProjection(month, adjustments?)` returns `ProductMonthlyProjection`, carrying `kind: "estimate"`.
- `getProjectedGrossRevenue(month)`, `getProjectedCOGS(month)`, and `getProjectedGrossProfit(month)` return `MajikMoney` convenience results without scenario adjustments.

### Projection rules

- A forecast's expected units are multiplied by its blended `averageSellingPrice`; when absent, the product base price is used.
- Monthly aggregate volume never invokes quantity-tier pricing. Tiers remain order-line quotes.
- Projected COGS is current unit cost multiplied by expected units using MajikMoney arithmetic.
- Discounts, returns, and allowances reduce gross revenue to net revenue. Gross profit is net revenue less projected COGS.
- Operating expenses and explicit tax amounts are deducted from gross profit to calculate net profit. Taxes are supplied as amounts by the consuming application; no tax rate or compliance rule is inferred.
- Every adjustment must be a non-negative `MajikMoney` amount in the product base currency. Plain numbers, negative amounts, mixed currencies, accessors, and unsupported adjustment keys are rejected.
- Gross margin is a decimal ratio of gross profit to net revenue, or zero when net revenue is zero.
- A month without a forecast has zero expected units and zero forecast-derived monetary totals in the product currency. Explicit adjustments, when supplied, remain separate scenario inputs.
- `plannedUnits` and `supplyGapUnits` are `null` when the month has no supply-plan entry. Otherwise the gap is `max(0, expectedUnits - plannedUnits)`.
- Monthly projections are recomputed from current state. They are not stored in product metadata and must not be treated as actual sales, stock movements, ledger entries, tax calculations, or accounting statements.

## Phase 6 product protocol V1

### Public serialization and parsing API

- `MajikProduct.toJSON()` returns `MajikProductJSON<TType, TId, TAttributes>`.
- `MajikProduct.serialize(space?)` is inherited from MajikSKU and calls the product V1 `toJSON()` override after full validation.
- `serializeMajikProduct(product, space?)` is the named serialization convenience function.
- `parseMajikProductJSON(input)` parses JSON text or a plain data object and returns a `MajikProduct<string, ProductId, ProductAttributes>`.
- `parseFromJSON(input)` is an alias for `parseMajikProductJSON(input)`.

### Envelope and Money rules

The V1 envelope contains `schemaVersion: 1` and `baseSchemaVersion: 1` as independent markers, plus the inherited MajikSKU fields and complete supported product metadata/settings. The root discriminator is `__type: "MajikProduct"` and `__object: "json"`.

Every supported Money field is serialized as an exact DTO with:

- `__type: "MajikMoney"`;
- `amount`: a canonical integer string in minor units;
- `currency`: a supported currency code.

Parsing reconstructs each known Money field through `MajikMoney.parseFromJSON()`, then performs complete MajikProduct validation. It does not accept live Money instances in place of wire DTOs.

The parser fails closed for unsupported product/base versions, missing or unknown fields, mismatched duplicate root/metadata fields, malformed or mixed-currency Money, accessors, cycles, sparse arrays, unsupported values, and resource-limit violations. The legacy 1.x shape has no compatibility parser. Runtime capabilities and derived finance projections are excluded from the protocol.

## Validation

`MAJIK_PRODUCT_VALIDATION_CODES` exposes stable product-owned issue codes. Product validation:

- composes with `super.validateSelf()` through `MajikSKUValidationResult.combine()`;
- validates product metadata and settings without invoking accessors;
- requires valid MajikMoney amounts and consistent currencies;
- rejects invalid price-tier thresholds/order, duplicate cost IDs, malformed inventory state, duplicate/invalid/unsorted planning months, invalid forecast/supply quantities, invalid blended selling prices, invalid typed attributes, and unsupported lifecycle/visibility values;
- applies centralized limits to tiers, cost components, forecasts, supply plans, and runtime capabilities.

The base and product schema versions are independent. `MAJIK_PRODUCT_SCHEMA_VERSION` is `1`; the V1 DTO, explicit Money-aware serialization, strict parser, and round-trip behavior are implemented in Phase 6.

## Shared utilities

Import from `@thezelijah/majik-product/utils` or the package root.

| Export | Description |
| --- | --- |
| `ProductMonth` | Branded canonical `YYYY-MM` calendar month |
| `isValidProductMonth(value)` | Type guard; rejects year `0000` and non-canonical input |
| `assertProductMonth(value)` | Validate and return a branded product month |
| `isNonNegativeSafeInteger(value)` | Type guard for a non-negative safe integer |
| `isPositiveSafeInteger(value)` | Type guard for a positive safe integer |
| `assertNonNegativeSafeInteger(value, fieldName?)` | Assert and return a non-negative safe integer |
| `assertPositiveSafeInteger(value, fieldName?)` | Assert and return a positive safe integer |

## Deferred phases

No further protocol phase is included in this PR; release readiness and full package verification remain part of Phase 7.

See [Architecture](./ARCHITECTURE.md), [Protocol V1 target](./PROTOCOL.md), and the [approved implementation plan](./superpowers/plans/2026-12-25-majik-product-v2-rewrite.md).


## Package verification

The supported package entry points are tested from an extracted `npm pack` tarball. `npm run test:package` verifies that each export target is included, that development-only source and test files are omitted, that root/focused/utils ESM imports work, that the protocol round-trips, and that the published declarations type-check from a consumer fixture.

`npm run check:docs` validates relative Markdown links and paths within the repository. Both commands are part of `npm run check`.
