# MajikProduct API Reference

> **V2 rewrite status:** This is the approved target API. It becomes authoritative for the package only after the corresponding implementation and tests land. Do not assume these exports are present in the currently published 1.x package.

## Package entry points

| Import | Contents |
| --- | --- |
| @thezelijah/majik-product | Complete product API and product utilities |
| @thezelijah/majik-product/majik-product | Product model, factory, contracts, constants, validation, and protocol |
| @thezelijah/majik-product/utils | Supported utility functions |

## Main class

### MajikProduct<TType, TId, TAttributes, TCapability>

Direct subclass of:

```ts
MajikSKU<
  ProductMetadata<TType, TAttributes>,
  ProductSettings,
  TId
>
```

The implementation must preserve MajikSKU's generic metadata/settings/identifier flow, shallow update behavior, validation extension point, base schema projection, safe serialization, and lifecycle APIs.

### Product metadata

ProductMetadata<TType, TAttributes> extends MajikSKUBaseMetadata<TType> and adds family grouping, typed JSON attributes, pricing, costing, inventory, and planning.

### Product types

Built-in values: physical, digital, service, ticket, bundle, subscription, and other. Custom string literal types remain available through TType.

### Settings

- ProductStatus: draft, active, archived, discontinued.
- ProductVisibility: private, public, unlisted.

Stock state is not a product lifecycle status. Availability is derived from inventory.

## Factory

```ts
createMajikProduct(input: CreateMajikProductInput): MajikProduct
createProduct(input: CreateMajikProductInput): MajikProduct
```

The input requires caller-supplied id, name, category, type, and price. Defaults follow MajikSKU: draft status, private visibility, a description based on the name, empty costing/planning collections, and untracked inventory. The factory does not generate IDs.

## Pricing API

- getUnitPrice(quantity: number): MajikMoney — choose the best matching quantity tier or base price.
- setPricing(pricing: ProductPricing): this
- addPriceTier(tier: ProductPriceTier): this
- removePriceTier(minimumQuantity: number): this

Tiers use unique positive integer minimumQuantity thresholds. The selected threshold is the highest one not greater than the requested quantity.

## Costing API

- unitCost: MajikMoney — sum of component line costs.
- unitProfit: MajikMoney — resolved unit price less unit cost.
- grossMargin: number — unit profit divided by unit price; zero when price is zero.
- markupRatio: number — unit profit divided by unit cost; zero when cost is zero.
- addCostComponent(component: ProductCostComponentInput): this
- updateCostComponent(id: string, patch: ProductCostComponentUpdate): this
- removeCostComponent(id: string): this
- setCostComponents(components: readonly ProductCostComponent[]): this

Each component has an ID, name, MajikMoney unit cost, positive finite quantity, and optional unit label. Line subtotal is derived.

## Inventory API

- availableQuantity: number | null
- backorderedQuantity: number
- isOutOfStock: boolean
- setInventory(inventory: ProductInventory): this
- adjustStock(delta: number): this
- reserveStock(quantity: number): this
- releaseReservedStock(quantity: number): this
- fulfillReservedStock(quantity: number): this

Untracked inventory has no finite count. Tracked on-hand and reserved values are safe integers. Backorder behavior and limits are explicit. These methods update aggregate product state and are not an order-level inventory ledger.

## Planning API

- setSalesForecast(entries: readonly MonthlySalesForecast[]): this
- setSalesForecastEntry(entry: MonthlySalesForecast): this
- setSupplyPlan(entries: readonly MonthlySupplyPlan[]): this
- setSupplyPlanEntry(entry: MonthlySupplyPlan): this
- getSalesForecast(month: ProductMonth): MonthlySalesForecast | undefined
- getSupplyPlan(month: ProductMonth): MonthlySupplyPlan | undefined

A sales forecast represents expected demand. A supply plan represents expected production or available supply. Neither represents current stock or actual transactions. Months use canonical YYYY-MM strings.

## Financial projection API

- getMonthlyProjection(month: ProductMonth, adjustments?: ProductFinancialAdjustments): ProductMonthlyProjection
- getProjectedGrossRevenue(month: ProductMonth): MajikMoney
- getProjectedCOGS(month: ProductMonth): MajikMoney
- getProjectedGrossProfit(month: ProductMonth): MajikMoney

A projection includes expected units, blended/base selling price, gross revenue, projected COGS, gross profit and margin. Optional explicit adjustments can derive net revenue and net profit. All monetary inputs must match product currency. Projection values are estimates, not actual accounting records.

## Capabilities

Product-level optional extensions use MajikSKUCapabilityRegistry<TCapability> from MajikSKU. Built-in product modules do not depend on registering capabilities. Runtime capability objects are not included in the product JSON representation.

## Validation

- validateSelf(): MajikSKUValidationResult combines inherited SKU checks with product-specific checks.
- assertValid(): this is inherited and throws the MajikSKU validation error when any base or product issue exists.
- MAJIK_PRODUCT_VALIDATION_CODES exposes stable product-owned issue codes.

## Serialization and protocol

- MAJIK_PRODUCT_SCHEMA_VERSION — current product schema version (1).
- toJSON(): MajikProductJSON — bounded plain-data projection with all Money values represented as MajikMoney JSON.
- serialize(space?: string | number): string — inherited safe serialization with full product validation.
- MajikProduct.parseFromJSON(input: string | unknown): MajikProduct.
- parseMajikProductJSON(input: string | unknown): MajikProduct.

The parser rejects unsupported product or base schema versions and does not support the legacy 1.x format. See Protocol V1.

## Inherited MajikSKU API

MajikProduct inherits the common name, slug, category, SKU, description, photos, lifecycle, visibility, restriction, update, touch, base validation, and serialization methods. Refer to the MajikSKU API reference at https://github.com/jedlsf/majik-sku/blob/main/API_REFERENCE.md.

## Utility API

Only intentionally supported product helpers should be exported from @thezelijah/majik-product/utils. MajikSKU's generic helpers should be consumed from MajikSKU rather than copied into this package.
