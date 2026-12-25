# MajikProduct API Reference

This document describes the public API exported by version 2.0.0 of the package. The package declaration files are the final authority for generic inference and exact TypeScript types.

## Package entry points

| Import path | Exports |
| --- | --- |
| @thezelijah/majik-product | Complete public API |
| @thezelijah/majik-product/majik-product | Focused product-domain API |
| @thezelijah/majik-product/utils | Month and safe-quantity helpers |

Do not import from internal source paths such as src/core/**. They are implementation details and are not package entry points.

## Main class

### MajikProduct

MajikProduct<TType, TId, TAttributes, TCapability> extends MajikSKU<ProductMetadata<TType, TAttributes>, ProductSettings, TId>.

One instance represents one independently sellable product or offer.

| Generic | Purpose |
| --- | --- |
| TType extends string | Built-in or application-defined product classification. |
| TId extends string | Caller-supplied identifier type. |
| TAttributes extends ProductAttributes | Typed JSON-compatible product attributes. |
| TCapability extends MajikSKUCapability | Runtime capability descriptor type. |

The class inherits common SKU identity, name, slug, category, descriptions, SKU code, photos, timestamps, lifecycle, visibility, restriction controls, and base serialization from MajikSKU. The product-specific methods below extend that model.

The exported alias Product refers to the same class constructor as MajikProduct.

### Product-owned properties

| Property | Type | Meaning |
| --- | --- | --- |
| __type | "MajikProduct" | Runtime discriminator. |
| capabilities | MajikSKUCapabilityRegistry<TCapability> | Runtime-only capability registry; excluded from JSON. |
| price | MajikMoney | Shortcut for metadata.pricing.basePrice. |
| familyId | string or undefined | Optional grouping identifier; not a parent-child relationship. |
| unitCost | MajikMoney | Sum of configured cost-component line costs, calculated when read. |
| unitProfit | MajikMoney | Base unit price minus unit cost. |
| grossMargin | number | Gross margin ratio; 0.25 means 25%. |
| markupRatio | number | Markup ratio; 0.5 means 50%. |
| availableQuantity | number or null | Unreserved units, or null for untracked inventory. |
| backorderedQuantity | number | Units reserved beyond on-hand quantity when backorders are enabled. |
| isOutOfStock | boolean | Whether tracked inventory has no available units. |

### Pricing methods

| Method | Behaviour |
| --- | --- |
| setPricing(pricing) | Replace pricing and normalize quantity tiers. |
| setPrice(price) | Change the base price while retaining comparison price and tiers. |
| getUnitPrice(quantity) | Select the highest matching order-line tier, or the base price. |
| addPriceTier(tier) | Add one tier; duplicate thresholds are rejected. |
| removePriceTier(minimumQuantity) | Remove the tier at the specified threshold; throws when absent. |

Tier thresholds and quote quantities must be positive safe integers. Tier prices are MajikMoney values in the product base currency.

### Costing methods

| Method | Behaviour |
| --- | --- |
| setCosting(costing) | Replace the complete costing configuration. |
| setCostComponents(components) | Replace all cost components atomically. |
| addCostComponent(component) | Add one uniquely identified component. |
| updateCostComponent(id, patch) | Update a component without changing its ID. |
| removeCostComponent(id) | Remove a component; throws when the ID is absent. |

A component contains a caller-supplied ID, a name, a MajikMoney unit cost, and a positive finite quantity. An optional unit label describes the quantity. Component subtotals are derived when needed and are not persisted.

Standalone calculators exported from the root and focused product entry points:

- calculateUnitProfit(unitPrice, unitCost) returns MajikMoney.
- calculateGrossMargin(unitPrice, unitCost) returns a decimal ratio.
- calculateMarkupRatio(unitPrice, unitCost) returns a decimal ratio.

### Inventory methods

| Method | Behaviour |
| --- | --- |
| setInventory(inventory) | Replace the tracked or untracked policy. |
| adjustStock(delta) | Apply a signed, non-zero safe-integer stock adjustment. |
| reserveStock(quantity) | Increase reserved quantity. |
| releaseReservedStock(quantity) | Decrease reserved quantity. |
| fulfillReservedStock(quantity) | Decrease both on-hand and reserved quantity. |

All stock mutations require tracked inventory. Reservation, release, and fulfilment quantities must be positive safe integers. A reservation may exceed on-hand stock only when backorders are enabled and within the optional backorder limit. These methods change aggregate counters only; they do not create order-level reservation records.

### Planning methods

| Method | Behaviour |
| --- | --- |
| setPlanning(planning) | Replace both monthly collections. |
| setSalesForecast(entries) | Replace sales forecasts without changing supply plans. |
| setSalesForecastEntry(entry) | Insert or replace the forecast for one month. |
| getSalesForecast(month) | Return a detached entry, or undefined. |
| setSupplyPlan(entries) | Replace supply plans without changing sales forecasts. |
| setSupplyPlanEntry(entry) | Insert or replace the supply plan for one month. |
| getSupplyPlan(month) | Return a detached entry, or undefined. |

Both collections use a canonical YYYY-MM month. Each month may appear only once per collection, and accepted collections are sorted chronologically. Forecast expectedUnits and supply plannedUnits may be fractional modelling quantities; they are not inventory counts.

### Financial estimates

| Method | Behaviour |
| --- | --- |
| getMonthlyProjection(month, adjustments?) | Derive an uncached monthly estimate. |
| getProjectedGrossRevenue(month) | Return forecast gross revenue as MajikMoney. |
| getProjectedCOGS(month) | Return projected cost of goods sold as MajikMoney. |
| getProjectedGrossProfit(month) | Return projected gross profit as MajikMoney. |

A monthly projection uses the month’s supplied sales forecast and the current product cost configuration. The forecast averageSellingPrice is used when present; otherwise the base price is used. Order-line quantity tiers are not applied to monthly forecast volume.

Adjustments may include discounts, returns, allowances, operatingExpenses, and taxes. Each value must be a non-negative MajikMoney amount in the base currency. Tax is an explicit amount supplied by the application; the SDK does not calculate tax rates or rules.

The result is a product-level estimate, not an accounting entry, actual sales report, cash-flow statement, or company-wide runway calculation. If no forecast exists, forecast-derived revenue and COGS are zero. If no supply plan exists, plannedUnits and supplyGapUnits are null.

### Product update and validation

- update(update) applies the supported shallow product update fields: name, slug, metadata, and settings. It validates the candidate state and restores the prior state if validation fails.
- updateProduct(update) is the product-named alias for update(update).
- validateSelf() combines MajikSKU and product-specific validation.
- assertValid() is inherited from MajikSKU and throws when validation fails.
- toBaseJSON() returns the inherited MajikSKU base projection.
- toJSON() returns the MajikProduct V1 data-transfer object.

The inherited serialize(space?) method validates the instance and returns JSON text. Prefer serializeMajikProduct(product, space?) when a named package-level helper is useful.

## Factory functions

### createMajikProduct(input)

Creates a new MajikProduct from a compact input object. Required fields:

- id: caller-supplied product identifier;
- name: product name;
- category: product category;
- type: built-in or application-defined string classification;
- price: MajikMoney base price.

The factory does not allocate IDs. Use assertProductId(value) when you want runtime validation and the ProductId branded type.

Optional inputs include familyId, attributes, sku, description, photos, compareAtPrice, priceTiers, costing, inventory, planning, status, visibility, system settings, slug, timestamps, and runtime capabilities.

Defaults are draft status, private visibility, empty attributes, no cost components, untracked inventory, and empty forecast/supply collections.

### createProduct(input)

Alias of createMajikProduct.

## Classification and limits

ProductType is a frozen constant object with these built-in values: PHYSICAL, DIGITAL, SERVICE, TICKET, BUNDLE, SUBSCRIPTION, and OTHER. Applications may provide other string-literal types through the class and factory generics.

ProductStatus contains DRAFT, ACTIVE, ARCHIVED, and DISCONTINUED.

ProductVisibility contains PRIVATE, PUBLIC, and UNLISTED.

MAJIK_PRODUCT_SCHEMA_VERSION is currently 1. Product and MajikSKU base schema versions are independent.

MAJIK_PRODUCT_LIMITS exposes product-owned limits, including 250 price tiers, 500 cost components, 512 sales forecasts, 512 supply plans, and 100 capability registrations.

## Domain contracts

The package exports the following public type contracts:

| Type | Purpose |
| --- | --- |
| ProductId | Branded identifier for one product. |
| ProductAttributeValue | Recursive JSON-compatible attribute value. |
| ProductAttributes | Readonly string-keyed attribute record. |
| CreateMajikProductInput | Compact factory input. |
| MajikProductInit | Full class-construction input. |
| MajikProductUpdate | Supported shallow update shape. |
| ProductMetadata | Product metadata added to MajikSKU's shared metadata. |
| ProductSettings | Product lifecycle and visibility settings. |
| ProductPricing | Base price, optional compare-at price, and optional tiers. |
| ProductPriceTier | Minimum order quantity and unit price. |
| ProductCosting | Collection of cost components. |
| ProductCostComponent | Caller-identified cost input. |
| ProductCostComponentUpdate | Patch that cannot change a component ID. |
| ProductInventory | Tracked or untracked inventory policy. |
| TrackedProductInventory | On-hand, reserved, and backorder settings. |
| UntrackedProductInventory | Inventory policy without a finite stock count. |
| ProductPlanning | Separate monthly forecast and supply collections. |
| ProductSalesForecast | Expected sales for one month and optional blended price. |
| ProductSupplyPlan | Planned supply for one month. |
| ProductMonthlyProjectionAdjustments | Explicit non-negative money inputs for one month. |
| ProductMonthlyProjection | Derived monthly estimate. |

The serialized DTO contracts are MajikProductJSON, MajikProductMoneyJSON, ProductMetadataJSON, ProductSettingsJSON, ProductPricingJSON, ProductPriceTierJSON, ProductCostingJSON, ProductCostComponentJSON, ProductPlanningJSON, ProductSalesForecastJSON, and ProductSupplyPlanJSON. These describe plain wire data, not live MajikMoney instances.

## Validation API

MAJIK_PRODUCT_VALIDATION_CODES contains stable machine-readable issue codes for product-owned validation. MajikProductValidationCode is the union of those code values.

validateProduct(metadata, settings) returns a MajikSKUValidationResult from the MajikSKU dependency. MajikProduct.validateSelf() combines it with the inherited SKU result.

## Product identity utilities

- assertProductId(value) validates a non-empty, trimmed identifier up to 256 characters and returns ProductId.
- isProductId(value) checks whether a value satisfies the runtime ProductId rule.

MajikProduct does not generate IDs.

## Utility subpath

Import from @thezelijah/majik-product/utils:

- ProductMonth — branded YYYY-MM calendar month.
- assertProductMonth(value) — validate and brand a month.
- isValidProductMonth(value) — type guard for a canonical month.
- assertNonNegativeSafeInteger(value, fieldName?) — validate a non-negative safe integer.
- assertPositiveSafeInteger(value, fieldName?) — validate a positive safe integer.
- isNonNegativeSafeInteger(value) — type guard.
- isPositiveSafeInteger(value) — type guard.

The utility functions are also exported from the root package.

## Protocol helpers

- serializeMajikProduct(product, space?) returns validated JSON text.
- parseMajikProductJSON(input) parses a V1 JSON string or plain data object.
- parseFromJSON(input) is an alias of parseMajikProductJSON.

See [Protocol V1](./docs/PROTOCOL.md) for the complete wire format and parser boundary.

## Capability extension

MajikProduct re-exports the MajikSKU capability registry and types: MajikSKUCapabilityRegistry, MajikSKUCapability, and MajikSKUCapabilityForKey. Capability instances are registered at runtime and are not serialized in the V1 product envelope.

## See also

- [Installation Guide](./INSTALLATION_GUIDE.md)
- [Architecture](./docs/ARCHITECTURE.md)
- [Protocol V1](./docs/PROTOCOL.md)
- [Security Policy](./SECURITY.md)