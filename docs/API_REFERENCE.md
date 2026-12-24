# MajikProduct API Reference

> **V2 rewrite status:** The product model and domain APIs are being introduced phase-by-phase. This reference is the approved target API and must be kept synchronized with implemented exports. The legacy 1.x API is unsupported.

## Package entry points

| Import | Contents |
| --- | --- |
| `@thezelijah/majik-product` | Complete product API and supported utility exports |
| `@thezelijah/majik-product/majik-product` | Focused product-domain API |
| `@thezelijah/majik-product/utils` | Supported utility functions |

## Implemented utilities

Import from `@thezelijah/majik-product/utils` or the package root.

| Export | Description |
| --- | --- |
| `ProductMonth` | Branded string representing a validated canonical `YYYY-MM` calendar month |
| `isValidProductMonth(value)` | Type guard for canonical product months; rejects year `0000` |
| `assertProductMonth(value)` | Validate and return a branded canonical product month |
| `isNonNegativeSafeInteger(value)` | Type guard for non-negative safe integer quantities |
| `isPositiveSafeInteger(value)` | Type guard for positive safe integer quantities |
| `assertNonNegativeSafeInteger(value, fieldName?)` | Assert and return a non-negative safe integer |
| `assertPositiveSafeInteger(value, fieldName?)` | Assert and return a positive safe integer |

The quantity helpers do not coerce strings, decimals, infinities, or unsafe integers. The branded product-month type can be obtained through `assertProductMonth` or the `isValidProductMonth` type guard.

## Planned product API

The following sections describe approved target APIs that will be added in their roadmap phases. They are not all available in the current foundation build.

### Main class

`MajikProduct<TType, TId, TAttributes, TCapability>` will extend `MajikSKU<ProductMetadata<TType, TAttributes>, ProductSettings, TId>` directly.

### Factory

`createMajikProduct(input)` and its alias `createProduct(input)` will construct a product with caller-supplied identity and conservative draft/private defaults.

### Pricing and costing

The product domain will provide MajikMoney-backed pricing, quantity tiers, cost components, unit cost, unit profit, margin, and markup calculations.

### Inventory

The product domain will provide tracked/untracked inventory, availability, backorders, and safe aggregate reservation transitions.

### Planning and finance

The product domain will provide separate monthly sales forecasts and supply plans, plus uncached product-level financial projections.

### Protocol

MajikProduct protocol V1 has its own schema version independent of MajikSKU's base schema version. The parser will reject unsupported versions and the legacy 1.x JSON shape.

See [Protocol V1](./PROTOCOL.md), [Architecture](./ARCHITECTURE.md), and the [approved implementation plan](./superpowers/plans/2026-12-25-majik-product-v2-rewrite.md).
