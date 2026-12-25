# Release Notes — MajikProduct 2.0.0

> Draft for the planned 2.0.0 release. This file is not a release announcement. Publication and tagging require separate approval.

MajikProduct 2.0.0 is a breaking rewrite built directly on MajikSKU and MajikMoney. It models one independently sellable product or offer per record and provides typed product pricing, costing, inventory, monthly planning, financial projections, and a versioned product JSON protocol.

## Highlights

- Direct MajikSKU inheritance for shared identity, metadata, lifecycle, visibility, restrictions, validation, and base serialization behavior.
- MajikMoney-backed base and comparison prices, quantity tiers, cost components, and forecast adjustments.
- Deterministic price-tier selection and on-demand unit cost, profit, gross margin, and markup calculations.
- Explicit tracked/untracked inventory with bounded stock adjustment, reservation, release, fulfilment, and backorder transitions.
- Separate monthly sales forecasts, supply plans, and tracked inventory state.
- Uncached monthly financial estimates for revenue, projected COGS, gross profit, and net scenarios with explicit adjustments.
- MajikProduct JSON protocol V1 with independent product and MajikSKU schema versions, explicit Money DTO projection/reconstruction, and strict bounded parsing.
- Explicit root, focused, and utility package entry points.

## Breaking changes

- The legacy MajikProduct 1.x API and serialized JSON shape are not supported.
- No automatic migration is provided for legacy SRP fields, metadata, cached financial values, or earlier supply-plan representations.
- Product IDs are caller-owned; the package does not allocate identifiers.
- A product represents one independently sellable item or offer. Related products may share familyId; embedded parent/variant aggregates are outside V1.

## Domain boundaries

MajikProduct does not provide persistence, order-level reservation ledgers, warehouse allocation, transaction idempotency, payment processing, subscription billing, tax determination, or accounting recognition. Applications own those concerns.

## Verification gate

Before publication, run npm ci and npm run check on the final source tree, review the package tarball and consumer smoke tests, complete the documentation/security audit, and obtain an independent whole-branch review. Do not treat this draft as evidence that those checks have passed.
