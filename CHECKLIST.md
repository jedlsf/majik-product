# MajikProduct V2 Rewrite Checklist

This checklist tracks the approved V2 rewrite. Do not mark work complete until the code, tests, and verification exist on the branch.

## Architecture and scope

- [ ] One MajikProduct represents one independently sellable SKU/offer.
- [ ] Related products can share familyId; no parent/embedded variant aggregate is introduced in V1.
- [ ] MajikProduct extends MajikSKU directly.
- [ ] Shared SKU functionality is inherited rather than copied.
- [ ] MajikMoney is the only monetary abstraction.
- [ ] Physical, digital, service, ticket, bundle, subscription, other, and custom product types are supported.
- [ ] Legacy 1.x compatibility is not implemented.

## Package foundation

- [ ] Package target version is 2.0.0.
- [ ] MajikSKU and MajikMoney dependencies are declared at compatible versions.
- [ ] TypeScript uses strict NodeNext ESM configuration.
- [ ] No explicit or inferred any is present.
- [ ] Vitest is configured under tests/unit.
- [ ] Type tests are included in TypeScript checking.
- [ ] npm test runs a real test suite.
- [ ] npm run check runs typecheck, tests, and build.
- [ ] No unrequested CI workflow has been added.

## Source architecture

- [ ] src/index.ts is the root facade.
- [ ] src/majik-product.ts is the focused public facade.
- [ ] Product implementation lives under src/core.
- [ ] Contracts, constants, types, validation, pricing, costing, inventory, planning, finance, protocol, serialization, and capabilities have clear ownership.
- [ ] Shared product helpers live under src/core/utils.
- [ ] Internal core modules are not exposed as package imports.

## MajikSKU integration

- [ ] Product metadata extends MajikSKUBaseMetadata.
- [ ] Product settings extend MajikSKUSettings.
- [ ] Product IDs are caller supplied.
- [ ] Name, slug, category, SKU, descriptions, photos, timestamps, lifecycle, visibility, and restrictions use inherited functionality.
- [ ] Product validation composes super.validateSelf().
- [ ] Product mutations validate candidate state before commit.
- [ ] Failed updates roll back without partial mutation.
- [ ] Optional product capabilities use the MajikSKU capability registry.
- [ ] Runtime capability objects are excluded from product JSON.

## Pricing and costing

- [ ] Base price uses MajikMoney.
- [ ] Optional compare-at price uses MajikMoney.
- [ ] Quantity price tiers have unique, positive integer thresholds.
- [ ] Price tiers are normalized and selected deterministically.
- [ ] Cost components use MajikMoney unit costs.
- [ ] Component line cost is derived, not separately cached.
- [ ] Unit cost, unit profit, gross margin, and markup are derived on demand.
- [ ] Mixed currencies are rejected.
- [ ] No money calculation uses native floating-point arithmetic.

## Inventory

- [ ] Tracked and untracked inventory are discriminated.
- [ ] Tracked on-hand and reserved quantities use safe integers.
- [ ] Available quantity is derived.
- [ ] Backordered quantity is derived.
- [ ] Stock adjustments validate bounds.
- [ ] Reserve, release, and fulfil operations preserve invariants.
- [ ] Backorder permission and optional limit are enforced.
- [ ] Failed inventory operations do not mutate current state.
- [ ] Inventory is not conflated with planned supply or sales forecasts.

## Planning and finance

- [ ] Months use strict YYYY-MM.
- [ ] Forecast quantities are distinct from stock quantities.
- [ ] Supply plan quantities are distinct from sales forecasts.
- [ ] One normalized plan entry exists per month.
- [ ] Monthly forecast may provide a blended average selling price.
- [ ] Monthly revenue does not treat aggregate units as one quantity-tier order.
- [ ] Unit financial calculations use MajikMoney.
- [ ] Monthly gross revenue, projected COGS, gross profit, and margin are calculated.
- [ ] Net projections accept explicit modelling adjustments.
- [ ] No derived finance cache is persisted.
- [ ] Financial projections are not represented as actual ledger/accounting values.

## Protocol and serialization

- [ ] Product protocol version is MAJIK_PRODUCT_SCHEMA_VERSION = 1.
- [ ] Product schemaVersion and MajikSKU baseSchemaVersion are independent.
- [ ] Product JSON contains all supported domain state.
- [ ] All MajikMoney values are projected into MajikMoney JSON.
- [ ] Parser verifies both schema versions before construction.
- [ ] Parser validates bounded data and every product invariant.
- [ ] Parser reconstructs all MajikMoney instances.
- [ ] Round-trip tests cover every supported product field.
- [ ] Unsupported future versions are rejected.
- [ ] Legacy MajikProduct 1.x serialization is rejected; no compatibility parser exists.

## Public package API

- [ ] Root export resolves.
- [ ] ./majik-product export resolves.
- [ ] ./utils export resolves to dist/core/utils/index.js.
- [ ] Utility declarations resolve to dist/core/utils/index.d.ts.
- [ ] Default conditions exist for all supported export paths.
- [ ] Exported APIs are named and explicitly curated.
- [ ] Build declarations match the API reference.
- [ ] Packed tarball import smoke tests pass.

## Quality and documentation

- [ ] Runtime tests cover happy paths and invalid inputs.
- [ ] Type tests cover custom product types, identifiers, attributes, capabilities, and public imports.
- [ ] Security/resource-boundary tests are included.
- [ ] README examples compile against the implemented API.
- [ ] API reference matches actual signatures.
- [ ] Protocol documentation matches actual serialized shape.
- [ ] Security and maintainer guidance document real implementation limits.
- [ ] All internal documentation links and package paths are valid.
- [ ] No stale 1.x documentation remains except explicit rewrite history notes.

## Release gate

- [ ] npm ci succeeds.
- [ ] npm run typecheck passes.
- [ ] npm test passes.
- [ ] npm run build passes.
- [ ] npm run check passes.
- [ ] Package tarball smoke test passes.
- [ ] Full diff reviewed for any, duplicated MajikSKU logic, duplicate money abstractions, currency leaks, stale caches, and legacy compatibility.
- [ ] Independent whole-branch review completed.
- [ ] Release notes prepared.
- [ ] 2.0.0 release explicitly approved.
- [ ] Package publication and Git tag explicitly approved.
