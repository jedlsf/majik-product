# MajikProduct Architecture

## Overview

MajikProduct is a product-domain extension of MajikSKU. It uses MajikSKU for shared SKU identity and catalog metadata, and MajikMoney for monetary values and arithmetic.

~~~text
Application
  |
  +-- MajikProduct
  |     +-- Product identity and metadata
  |     +-- Pricing and quantity tiers
  |     +-- Cost components and unit profitability
  |     +-- Tracked or untracked inventory
  |     +-- Monthly forecasts and supply plans
  |     +-- Product-level financial estimates
  |     +-- Product JSON serialization and parsing
  |
  +-- MajikSKU: shared SKU model, lifecycle, validation, base envelope
  |
  +-- MajikMoney: currency-aware values and arithmetic
~~~

The product layer extends these dependencies; it does not duplicate their core responsibilities.

## Product identity

One MajikProduct instance represents one independently sellable product or offer. A different size, colour, edition, subscription plan, or ticket tier that has its own commercial state should be represented by another product record.

The optional familyId groups related product records for application-level catalog presentation. It is not a parent product, embedded variant collection, or shared-state mechanism.

Product IDs are supplied by the consuming application. MajikProduct validates the supplied identifier but does not generate or finalize IDs.

## Module responsibilities

| Module | Responsibility |
| --- | --- |
| core/majik-product.ts | MajikSKU subclass, product properties, cohesive product operations. |
| core/factory/ | Factory input normalization and conservative defaults. |
| core/contracts/ | Product domain inputs, metadata, settings, results, and wire DTOs. |
| core/constants/ | Product classifications, lifecycle/visibility values, schema version, and limits. |
| core/types/ | Branded product identifiers and typed JSON-compatible attributes. |
| core/pricing/ | Price-tier normalization and order-line price selection. |
| core/costing/ | MajikMoney component totals and derived unit profitability. |
| core/inventory/ | Aggregate inventory invariants and validated transitions. |
| core/planning/ | Monthly forecast and supply-plan normalization. |
| core/finance/ | On-demand monthly product-level calculations. |
| core/validation/ | Product-specific validation and stable issue codes. |
| core/serialization/ | Explicit Money DTO projection and reconstruction. |
| core/protocol/ | Product V1 parser and serialization helpers. |
| core/capabilities/ | Composition of MajikSKU's runtime capability registry. |
| core/utils/ | Public month and safe-quantity helpers. |

## Dependency boundaries

MajikProduct extends MajikSKU and reuses its shared identity, name, slug, category, description, SKU code, photos, timestamps, lifecycle, visibility, restriction controls, validation result, and base JSON projection.

The model overrides the update boundary because MajikSKU's generic JSON-data validation cannot inspect live MajikMoney Decimal internals. Product updates create a bounded, Money-aware candidate data projection, validate the complete next state, and restore the previous state if validation fails. A rejected update must not advance the update timestamp.

MajikMoney is the only money representation used in product pricing, costing, forecasts, and financial adjustments. Values inside one product configuration must use the base-price currency. No foreign-exchange conversion is implicit.

## Product state

Product metadata adds optional family grouping and typed JSON-compatible attributes to MajikSKU's shared metadata. Product-owned state is divided into four separate groups:

- Pricing stores base price, optional compare-at price, and optional quantity-based tiers.
- Costing stores caller-identified components. Component totals and unit costs are derived, not stored.
- Inventory is explicitly tracked or untracked. Tracked state stores aggregate on-hand and reserved quantities with a backorder policy.
- Planning stores separate monthly sales forecasts and supply plans.

The separation is intentional. A forecast is not actual sales; a supply plan is not stock; a stock count is not an order reservation ledger.

## Pricing and costing

Accepted tier collections are normalized in ascending minimum-quantity order. An order-line quote selects the highest threshold not greater than the requested positive safe-integer quantity. If no tier matches, the base price applies.

A cost component contains a stable caller-supplied ID, name, MajikMoney unit cost, quantity multiplier, and optional unit label. The per-product component amount is calculated with MajikMoney multiplication. Unit cost is the sum of component amounts. Unit profit, gross margin, and markup are calculated on demand.

Gross margin and markup are decimal ratios. For example, 0.25 means 25 percent. These ratios are not percentages multiplied by 100.

## Inventory

Untracked inventory indicates that a finite stock count does not apply. It reports availableQuantity as null, backorderedQuantity as zero, and isOutOfStock as false.

Tracked inventory reports available quantity as max(0, onHand - reserved). When backorders are allowed, backordered quantity is max(0, reserved - onHand), subject to the optional backorder limit.

Stock adjustment uses a signed, non-zero safe integer. Reservation, release, and fulfilment require positive safe integers. Fulfilment reduces both on-hand and reserved quantities. A failed transition does not commit a partial state change.

These operations update aggregate counters only. The consuming application owns order-level reservations, transaction IDs, idempotency, persistence, concurrency control, warehouse allocation, and multi-location stock.

## Forecasts, supply plans, and estimates

Sales forecasts and supply plans use canonical YYYY-MM months, are unique within their own collection, and are kept in ascending chronological order. Updating one collection does not alter the other.

Forecast expectedUnits and planned supply quantities may be fractional because they are modelling inputs. Inventory stock counts and stock transitions remain safe integers.

MajikProduct does not generate forecasts. The application or another forecasting system supplies expected quantities. The SDK validates and stores those inputs.

Monthly financial projections are recalculated on demand from one month's forecast, the current unit cost, and explicit monetary adjustments. The averageSellingPrice in the forecast is a blended month-level price; if absent, the base price applies. Quantity tiers are not applied to the month's aggregate forecast volume.

The result is an estimate, not a recorded sale, cash receipt, inventory movement, tax calculation, ledger entry, financial statement, or company-wide cash runway.

## Mutation and validation

Mutating methods prepare a detached candidate value, normalize it where needed, validate the whole candidate product, and then commit it. Methods that replace nested values replace the affected substructure; they do not recursively merge arbitrary object graphs.

Applications should use the supported methods rather than editing metadata arrays and nested objects directly. Call assertValid() at trust boundaries before using externally supplied or restored product data.

## Serialization and protocol

MajikProduct owns schemaVersion. MajikSKU owns baseSchemaVersion. The V1 product envelope includes both values and verifies them independently.

Live MajikMoney fields are projected to canonical Money DTOs. The parser accepts JSON text or a plain data object, checks the exact known field sets, reconstructs Money fields through MajikMoney, and validates the resulting product.

Runtime capability instances and derived financial projections are not serialized. See [Protocol V1](./PROTOCOL.md) for the wire contract.

## Public imports

Use only the supported package entry points:

- @thezelijah/majik-product
- @thezelijah/majik-product/majik-product
- @thezelijah/majik-product/utils

Internal src/core paths are not part of the public import contract.