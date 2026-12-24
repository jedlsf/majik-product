# MajikProduct V2 — Design Specification

**Status:** Approved design  
**Date:** 2026-12-25  
**Package:** `@thezelijah/majik-product`  
**Foundation:** `@thezelijah/majik-sku` and `@thezelijah/majik-money`

## 1. Intent

Rebuild MajikProduct as a strongly typed, versioned product-domain library that extends MajikSKU directly. It models independently sellable products across commerce, retail, digital goods, services, ticket tiers, and related use cases. It provides reusable pricing, costing, inventory, planning, and product-level financial modelling.

This is a clean major rewrite. The previous MajikProduct implementation, API, internal representation, and serialized shape are not compatibility requirements. Backwards compatibility with the legacy 1.x implementation is explicitly discouraged. The intended release is 2.0.0, subject to release verification.

MajikProduct is a product-domain library, not an ecommerce platform or accounting system.

## 2. Product identity and selected approach

**Selected approach: one product per independently sellable SKU.**

A MajikProduct is one independently identifiable and independently sellable item or offering. Its ID, SKU code, base price, price tiers, cost model, inventory policy, and forecasts belong to that record.

Related products may share an optional `familyId`. A family is a grouping relationship in V1, not a parent product containing child variants. Each colour, size, edition, ticket tier, or other independently sold variation is its own MajikProduct.

Examples:

- A backpack in each size and colour is a separate MajikProduct.
- General admission, VIP, and meet-and-greet are separate MajikProducts, optionally grouped by a family ID.
- A downloadable license, physical book, service package, or subscription offer can each be a MajikProduct.

### Considered alternatives

1. **Parent product with embedded variants — rejected for V1.** It makes ownership of price, stock, cost, and forecasts ambiguous between parent and child records and adds a second identity model.
2. **Composition wrapper around a SKU — rejected.** The requested public model should directly extend MajikSKU and inherit its lifecycle, validation, metadata, settings, and base serialization behavior.

## 3. Goals

- Extend `MajikSKU<TMetadata, TSettings, TId>` directly.
- Reuse MajikSKU identity, descriptions, metadata, settings, lifecycle, update/rollback behavior, validation, safe data checks, base serialization, and capability registry contracts.
- Model physical, digital, service, ticket, bundle, subscription, and custom product types.
- Support pricing, quantity-based price tiers, cost components, stock, reservations, backorders, sales forecasts, supply plans, and product-level financial projections.
- Use MajikMoney for every monetary amount and operation.
- Define a product-owned V1 JSON protocol independently of the MajikSKU base-envelope version.
- Keep public APIs strongly typed, generic where extension is useful, and free of explicit or inferred `any`.
- Keep modules small, domain-oriented, and testable.
- Provide root, focused product, and public utility facades.
- Add Vitest runtime tests and compile-time public API tests.
- Keep documentation accurate for consumers and maintainers.

## 4. Non-goals and anti-goals

- No legacy 1.x API aliases, parser, serialized-shape compatibility, or conversion layer.
- No parent/child product-variant aggregate in V1.
- No order management, cart, checkout, payment processing, fulfilment orchestration, warehouse ledger, purchase-order system, or multi-location stock ledger.
- No accounting ledger, bookkeeping, financial statements, tax compliance engine, or claim that projections are actual financial results.
- No automatic FX conversion. Currency conversion must be explicit and performed through MajikMoney with a supplied rate or quote.
- No persistent cache of derived financial values.
- No implicit currency coercion, floating-point money calculations, unsafe `any`, or undocumented imports from dependency internals.
- No CI workflow additions unless separately requested.

## 5. Architectural boundaries

### MajikSKU owns shared catalogue foundations

MajikProduct must extend MajikSKU and avoid reimplementing its common responsibilities:

- caller-supplied string identity;
- name, slug, category, SKU code, description, photos, and timestamps;
- typed metadata and settings;
- status, visibility, and restriction controls;
- safe shallow updates with validation and rollback;
- validation result composition;
- base JSON projection and safe serialization;
- common safe-data and utility helpers;
- optional capability registry contracts.

MajikProduct supplies domain metadata and product behavior. Product updates use typed APIs that safely replace product substructures rather than mutating nested arrays or objects in place.

### MajikProduct owns product-domain behavior

Product-specific modules own pricing, costs, inventory policy, sales and supply plans, projections, product validation, and the product JSON protocol.

### MajikMoney owns monetary representation

All monetary values in live product state are MajikMoney instances. Every value participating in one product calculation must use the product base-price currency. Mixed currencies are rejected; conversion is explicit and outside implicit pricing/costing calculations.

Monetary JSON values use the MajikMoney JSON representation and are reconstructed through MajikMoney's parser. No native JavaScript number is used as a stored money amount.

## 6. Product types and settings

Built-in ProductType values are physical, digital, service, ticket, bundle, subscription, and other. The type remains an extensible string generic so applications can add domain-specific types. Classification does not dictate whether a product can have pricing, costs, inventory, or planning.

Built-in lifecycle status values are draft, active, archived, and discontinued. Stock availability is derived from inventory and is not a lifecycle status. Visibility values are private, public, and unlisted. The factory follows MajikSKU's conservative draft and private defaults.

Product settings extend the common MajikSKU settings contract rather than replacing it.

## 7. Product domain model

The proposed metadata extends MajikSKUBaseMetadata<TType> and includes optional familyId and typed attributes plus required pricing, costing, inventory, and planning objects.

### Pricing

ProductPricing contains a base unit price, optional compare-at price, and optional quantity price tiers. A tier defines a positive minimum order quantity and unit price. Thresholds must be unique and normalized into ascending order. A quote resolves the highest tier threshold that does not exceed the requested line quantity; otherwise it uses the base price.

Prices must be non-negative and use the base-price currency. Quantity-tier resolution is for an order line or quote. A monthly aggregate sales forecast must not incorrectly apply order-quantity tiers to the entire month's combined volume.

### Costing

ProductCostComponent contains a caller-supplied ID, name, MajikMoney unit cost, positive finite quantity, and optional unit label. Its line cost is derived as unit cost multiplied by quantity. Product unit cost is the sum of line costs. Component subtotals are derived, not stored.

### Inventory

Inventory is a discriminated policy:

- untracked for digital goods, services, or other offers without finite stock;
- tracked with on-hand quantity, reserved quantity, backorder permission, and optional backorder limit.

On-hand, reservation, and stock-adjustment quantities must be non-negative or positive safe integers as appropriate. Availability is derived as max(0, onHand - reserved). Backordered quantity is derived as max(0, reserved - onHand) when backorders are enabled.

Reservation and fulfilment helpers update aggregate counters only. They do not create a transaction ledger or provide order-level idempotency. The integrating application owns transaction identity and persistence.

### Planning

Sales forecasts and supply plans are distinct collections:

- A sales-forecast entry records expected quantity for a calendar month and may specify a blended average selling price for a known sales mix.
- A supply-plan entry records planned supply or production capacity for a calendar month.

Both use a canonical YYYY-MM month. Sales quantities, supply quantities, and inventory units must never be treated as the same concept. Planning data are projections, not recorded events or stock transactions.

## 8. Financial calculations

Derived financial values are computed from current product configuration. No cached finance object is persisted.

- unit cost = sum of cost-component line costs;
- quoted unit price = base price or applicable quantity tier;
- unit profit = unit price minus unit cost;
- gross margin ratio = unit profit divided by unit price, or zero where unit price is zero;
- markup ratio = unit profit divided by unit cost, or zero where unit cost is zero.

A monthly projection uses forecast expected units and either its explicit blended average selling price or the product base price. It calculates gross revenue, projected COGS, gross profit, and gross margin. Explicit modelling adjustments (discounts, returns, allowances, operating expenses, and taxes) can derive net revenue and net profit. All adjustments must use the product currency.

These are product-level estimates and scenarios. They are not actual sales data, ledger entries, cash receipts, tax calculations, or accounting statements. Tax semantics and recognition rules remain with the consuming application.

## 9. Validation and mutation semantics

- Extend MajikSKU.validateSelf() and combine inherited and product-specific results with MajikSKUValidationResult.combine().
- Define stable MAJIK_PRODUCT_VALIDATION_CODES for product-specific issues.
- Reject invalid money values, mixed currencies, invalid price tiers, duplicate cost IDs, invalid quantities, invalid months, malformed forecasts, invalid inventory states, and invalid attribute data.
- Product mutation methods validate the proposed next state before committing it.
- Follow MajikSKU's safe own-data and bounded-data expectations. Do not invoke untrusted getters during input inspection.
- Keep inherited shallow-merge semantics explicit. Nested objects are replaced, not recursively merged.
- Derived getters reflect live state and do not cache stale results.

## 10. V1 product protocol

The domain protocol constant is MAJIK_PRODUCT_SCHEMA_VERSION = 1. It is independent of MAJIK_SKU_BASE_SCHEMA_VERSION.

The V1 JSON envelope extends the MajikSKU base JSON projection and includes:

- schemaVersion — product protocol version;
- baseSchemaVersion — inherited MajikSKU envelope version;
- common SKU identity, timestamps, metadata, and settings;
- product metadata with all MajikMoney values projected to MajikMoney JSON;
- product planning, inventory, price, and costing data.

toJSON() returns a bounded, plain-data product projection. serialize() uses inherited full validation and safe serialization. Parsing accepts JSON text or unknown data, validates exact supported schema and base versions, validates the bounded data graph, reconstructs each money value, and creates a live MajikProduct.

V1 rejects unknown future product schema versions and unsupported base schema versions. It does not parse the legacy MajikProduct 1.x representation. A future V2 must introduce an explicit, tested migration from V1; a speculative migration registry is not needed in V1.

## 11. Public API and package layout

Public import paths:

- @thezelijah/majik-product — complete product API and utilities;
- @thezelijah/majik-product/majik-product — focused product facade;
- @thezelijah/majik-product/utils — supported shared product utility surface.

Required facades: src/index.ts and src/majik-product.ts.

Core implementation and utilities live under src/core. The utilities source barrel is src/core/utils/index.ts and builds to dist/core/utils/index.js and dist/core/utils/index.d.ts, with a default export condition. Internal src/core/** paths are not public imports.

## 12. Engineering constraints

- TypeScript strict mode, NodeNext module resolution, ES modules, and .js relative import specifiers.
- Explicit noImplicitAny, noUncheckedIndexedAccess, exactOptionalPropertyTypes, noImplicitOverride, noImplicitReturns, and useUnknownInCatchVariables.
- No explicit or inferred any; prefer unknown, generics, type guards, and specific contracts.
- Use Vitest for runtime tests and TypeScript compilation for compile-time API tests.
- Test runtime behavior, serialization boundaries, inheritance, negative cases, and public package exports.
- Use @thezelijah/majik-sku and @thezelijah/majik-money as dependencies; do not copy their code.
- Do not add CI workflows unless requested.
- Keep package and lockfile aligned; target package version 2.0.0 for the eventual breaking release.
- Documentation must distinguish planned V2 behavior from the current published 1.x implementation until the rewrite lands.

## 13. Acceptance criteria

1. MajikProduct directly extends MajikSKU and passes inherited identity, lifecycle, metadata/settings update, restriction, and validation behavior.
2. Built-in and custom product types compile without any.
3. Pricing and costing calculations use MajikMoney and reject currency mismatch.
4. Inventory operations preserve non-negative stock and reservation invariants, including bounded backorders.
5. Monthly sales forecasts and supply plans remain separate and produce deterministic projections.
6. Product financial metrics are derived, not cached.
7. V1 JSON serialization and parsing round-trip every product field and money value.
8. Invalid, malformed, oversized, unsupported-version, and mixed-currency payloads are rejected.
9. Root, focused, and utils exports resolve to built ESM and declarations.
10. Vitest unit tests, public type tests, typecheck, build, and full npm run check pass.
11. README, API reference, protocol, security notes, and maintainer guidance match the implementation.
12. The old 1.x implementation is not retained as a compatibility layer.

## 14. Builder review

The design was reviewed as an implementation engineer after repository inspection. No material unanswered product decisions remain. Implementation details intentionally left to the builder include exact product validation limits, stable error-code naming, focused module decomposition, and test fixtures, provided they meet this specification and MajikSKU's established security contracts.

## 15. Repository evidence reviewed

- Current MajikProduct main branch: monolithic src/majik-product.ts, top-level product types/enums/utils, and a test script that exits with Error: no test specified.
- Current MajikSKU main branch: MajikSKU superclass, generic metadata/settings contracts, safe validation/update/serialization, capability registry, utilities, Vitest tests, strict TypeScript, and documented public entry points.
- Current MajikMoney main branch: immutable currency-aware MajikMoney, arithmetic, comparisons, JSON representation, parser, and Decimal-backed precision.
