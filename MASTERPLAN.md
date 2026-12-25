# MajikProduct — Masterplan

## Mission

MajikProduct is a strongly typed product-domain foundation for applications that create, price, cost, inventory, plan, sell, and financially model independently sellable products and offerings.

It is built on MajikSKU rather than recreating a second catalogue foundation. MajikSKU provides the common identity and catalogue contract; MajikProduct adds the product-specific commercial and operational model.

## Product definition

One MajikProduct represents one independently sellable product or offering. Independent size, colour, edition, package, access tier, or ticket tier choices are represented by separate product records. Related records may share a familyId; V1 does not introduce a parent product that owns embedded variants.

This gives each sellable unit its own identity, price, costing, stock policy, and projections.

## Supported product domains

| Domain | Examples | Product model support |
| --- | --- | --- |
| Physical goods | Clothing, electronics, furniture, food, merchandise | Pricing, COGS, stock, supply and sales plans |
| Digital goods | Downloads, software, digital licenses, media | Pricing, cost modelling, untracked inventory by default |
| Services | Consulting, workshops, service packages | Pricing, cost modelling, forecasts, untracked inventory by default |
| Tickets | Concert, seminar, cinema, attraction admission tiers | One product per ticket tier, price tiers, finite inventory/capacity |
| Bundles | Kits and pre-defined combined offers | Product record with pricing and costing; component fulfilment remains application-owned |
| Subscriptions | Recurring product or service offers | Offer identity and pricing; billing cycles, entitlement lifecycle, renewals and collections remain application-owned |
| Custom offers | Application-specific product classes | Generic product type and typed attributes |

Product types are classifications, not capability switches. A digital product can still have a finite license inventory; a ticket can use capacity limits; a physical product can have untracked stock when the source system owns inventory.

## Goals

1. Make MajikSKU the single source for shared SKU identity, metadata, settings, lifecycle, validation, and base serialization.
2. Provide reusable pricing and volume-tier calculations.
3. Model cost components and compute unit costs without stale subtotals.
4. Offer safe stock and reservation state transitions.
5. Keep forecasts, supply plans, and on-hand inventory distinct.
6. Provide product-level monthly revenue, COGS, margin, and profit projections.
7. Define an independent, versioned MajikProduct JSON protocol.
8. Publish a small, explicit, strongly typed API surface.
9. Test runtime behavior and type contracts with Vitest and TypeScript.
10. Maintain clear documentation, protocol notes, and contributor guidance.

## Non-goals

MajikProduct does not replace a store platform, ERP, inventory ledger, order-management system, payment system, fulfilment service, subscription billing engine, accounting ledger, tax engine, or forecasting/BI platform.

It models product configuration and deterministic calculations. Applications own persistence, transaction identity, order state, warehouse transactions, actual sales, actual costs, tax treatment, and accounting recognition.

## Foundation and responsibilities

### MajikSKU

Use MajikSKU<TMetadata, TSettings, TId> directly. Inherit:

- caller-supplied identity and name/slug/category;
- SKU, descriptions, photos, timestamps;
- typed metadata and settings;
- lifecycle and visibility controls;
- restriction behavior;
- safe shallow updates and rollback on failed validation;
- base validation and validation-result composition;
- safe JSON projection and serialization;
- optional typed capability registry.

Do not duplicate these features in product-specific modules.

### MajikMoney

Use MajikMoney for every amount and monetary calculation. Store all live prices and costs as MajikMoney objects. Reject mixed currencies. Require explicit conversion through MajikMoney when conversion is needed.

### MajikProduct

Own product type, family grouping, attributes, price configuration, cost components, inventory policy, forecast/supply planning, product validation, financial projections, product JSON schema, and parsing.

## Domain model

### Product metadata

Product metadata extends MajikSKU's base metadata. It includes optional family grouping and typed attributes plus required pricing, costing, inventory, and planning objects.

A factory initializes empty costing and planning collections, untracked inventory, and common MajikSKU defaults (draft and private). A free product uses a zero MajikMoney price.

### Pricing

- A base unit price is required.
- An optional compare-at price supports display/reference scenarios.
- Quantity tiers define minimum order quantity and a unit price.
- Tiers have unique positive integer thresholds and are sorted ascending.
- A quote chooses the greatest threshold that is less than or equal to the requested line quantity.
- Prices are non-negative MajikMoney values in the product currency.

Monthly sales forecasts must not apply order-level volume tiers to a monthly aggregate. They use base price by default or a supplied blended average selling price.

### Costing

Each cost component has a stable caller-provided ID, name, unit cost, quantity, and optional unit label. Line subtotals and product unit cost are derived. Replacing or updating a component recalculates from its inputs.

### Inventory

Tracked inventory stores integer on-hand and reserved quantities and a backorder policy. Untracked inventory is explicit. Available and backordered quantities are derived. State changes are atomic at the object level and validate the entire next state before commit.

These helpers do not maintain an order-specific reservation ledger or guarantee idempotency across retries. Applications must persist transaction IDs and coordinate actual reservation operations.

### Planning

Sales forecast and supply plan are separate monthly collections. Both use YYYY-MM month identifiers, but have different meanings and validation. Inventory is a third, independent quantity source.

### Finance

Unit price, unit cost, unit profit, gross margin, monthly gross revenue, projected COGS, gross profit, and optional net projections are derived from current configuration and forecast inputs. Results are not cached in mutable metadata.

## Protocol

MajikProduct protocol V1 has its own schemaVersion and also carries baseSchemaVersion from MajikSKU. The versions are independent. Monetary values are represented as MajikMoney JSON objects. Parsing validates versions, graph shape, money objects, and product invariants before creating a product instance.

No compatibility with the former 1.x MajikProduct JSON shape is planned. A future protocol version must introduce an explicit migration from the previous MajikProduct protocol version, not a heuristic parser.

## Public package surface

| Import | Responsibility |
| --- | --- |
| @thezelijah/majik-product | Complete product API and product utility exports |
| @thezelijah/majik-product/majik-product | Focused product model, factories, contracts and protocol |
| @thezelijah/majik-product/utils | Supported shared product helpers |

The utilities source barrel is src/core/utils/index.ts, built to dist/core/utils/index.js and dist/core/utils/index.d.ts. Internal core paths are not public imports.

## Quality requirements

- Strict TypeScript and NodeNext ESM.
- No explicit or inferred any.
- Generic product type, identifier, attributes, and capability parameters remain narrowed end-to-end.
- Unit tests for successful and rejected state transitions.
- Compile-time tests for public generics and exports.
- Tests for serialization, malformed data, protocol version handling, currency, and resource boundaries.
- No duplicate general-purpose helpers where MajikSKU provides the capability.
- No CI workflows unless requested.

## Release direction

The implementation is a breaking 2.0.0 rewrite. Legacy classes, methods, types, helpers, and JSON shapes may be deleted. The package manifest and lockfile target compatible MajikSKU and MajikMoney dependencies and publish built dist assets plus intended documentation, security guidance, and release notes.

The release-readiness gate includes a packed-tarball consumer test for all three public entry points, declaration resolution from an external consumer fixture, documentation-link validation, and an implementation/security review. Passing source tests alone is not evidence that the packed package is consumable.

Do not publish or tag a release until implementation and package verification are complete and release publication is explicitly approved.
