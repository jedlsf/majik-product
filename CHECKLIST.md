# MajikProduct V2 Rewrite Checklist

This checklist tracks the approved V2 rewrite. Do not mark work complete until the code, tests, and verification exist on the branch.

## Architecture and scope

- [ ] One MajikProduct represents one independently sellable SKU/offer.
- [ ] Related products can share familyId; no parent/embedded variant aggregate is introduced in V1.
- [x] MajikProduct extends MajikSKU directly.
- [x] Shared SKU functionality is inherited rather than copied.
- [x] MajikMoney is the only monetary abstraction.
- [x] Physical, digital, service, ticket, bundle, subscription, other, and custom product types are supported.
- [x] Legacy 1.x compatibility is not implemented.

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

- [x] Product metadata extends MajikSKUBaseMetadata.
- [x] Product settings extend MajikSKUSettings.
- [x] Product IDs are caller supplied.
- [x] Name, slug, category, SKU, descriptions, photos, timestamps, lifecycle, visibility, and restrictions use inherited functionality.
- [x] Product validation composes super.validateSelf().
- [x] Product mutations validate candidate state before commit.
- [x] Failed updates roll back without partial mutation.
- [x] Optional product capabilities use the MajikSKU capability registry.
- [x] Runtime capability objects are excluded from product JSON.

## Phase 1 contracts and foundation

- [x] Product metadata contains typed attributes, pricing, costing, inventory, and separate planning structures.
- [x] The product factory supplies draft/private, empty-costing, untracked-inventory, and empty-planning defaults.
- [x] Product validation checks base-price currency consistency, duplicate cost IDs, tier thresholds, inventory invariants, and planning month uniqueness.
- [x] Product replacement methods use inherited MajikSKU validation and rollback.
- [ ] Phase 1 runtime/type suite has been executed successfully with lockfile-installed dependencies.

## Pricing and costing

- [x] Base price uses MajikMoney.
- [x] Optional compare-at price uses MajikMoney.
- [x] Quantity price tiers have unique, positive safe-integer thresholds.
- [x] Price tiers are normalized and selected deterministically.
- [x] Cost components use MajikMoney unit costs.
- [x] Component line cost is derived, not separately cached.
- [x] Unit cost, unit profit, gross margin, and markup are derived on demand.
- [x] Mixed currencies are rejected.
- [x] No money calculation uses native floating-point arithmetic.
- [ ] Phase 2 focused runtime/type tests and full npm run check have been executed against installed dependencies.

## Inventory

- [x] Tracked and untracked inventory are discriminated.
- [x] Tracked on-hand and reserved quantities use safe integers.
- [x] Available quantity is derived; untracked inventory reports null.
- [x] Backordered quantity and out-of-stock state are derived.
- [x] Signed stock adjustments validate safe-integer bounds and prevent underflow.
- [x] Reserve, release, and fulfil operations preserve stock/reservation invariants.
- [x] Backorder permission and optional limit are enforced.
- [x] Candidate-state transitions are atomic; failure preserves inventory and timestamps.
- [x] Inventory remains separate from planned supply and sales forecasts.
- [ ] Phase 3 focused runtime/type tests and full npm run check have been executed against installed dependencies.

## Planning

- [x] Months use strict canonical YYYY-MM.
- [x] Forecast quantities are distinct from integer stock quantities and allow finite fractions.
- [x] Supply plan quantities are distinct from sales forecasts and inventory.
- [x] Each collection has one normalized entry per month, sorted chronologically.
- [x] Monthly forecasts may provide a blended average selling price in the product currency.
- [x] Per-month upsert, full replacement, and lookup operations are available.
- [x] Invalid months, duplicates, negative/non-finite quantities, and mixed currencies are rejected atomically.
- [ ] Phase 4 focused runtime/type tests and full npm run check have been executed against installed dependencies.

## Finance

- [x] Monthly revenue does not treat aggregate units as one quantity-tier order.
- [x] Unit financial calculations use MajikMoney.
- [x] Monthly gross revenue, projected COGS, gross profit, and margin are calculated.
- [x] Net projections accept explicit MajikMoney adjustments for discounts, returns, allowances, operating expenses, and taxes.
- [x] Expected supply gaps are reported separately from monetary projection values.
- [x] No derived finance cache is persisted; projections are recalculated from current product state.
- [x] Financial projections are explicitly labelled estimates and are not actual ledger/accounting values.
- [ ] Phase 5 focused runtime/type tests and full npm run check have been executed against installed dependencies.

## Protocol and serialization

- [x] Product protocol version is MAJIK_PRODUCT_SCHEMA_VERSION = 1.
- [x] Product schemaVersion and MajikSKU baseSchemaVersion are independent and both required.
- [x] Product JSON contains all supported product metadata/settings and excludes runtime capabilities and derived finance values.
- [x] Every persisted MajikMoney value is explicitly projected to the canonical MajikMoney JSON DTO.
- [x] Parser verifies both schema versions and all duplicate base/product fields before construction.
- [x] Parser validates exact record shapes, bounded dense arrays, and the safe data graph without invoking accessors.
- [x] Parser reconstructs every known MajikMoney field and validates full product currency/invariant consistency.
- [x] Runtime tests cover supported-field round-trip, malformed Money, unsupported versions, mixed currency, accessors, cycles, sparse arrays, unknown keys, and size boundaries.
- [x] Compile-time tests cover the public V1 DTO and parser/serializer API.
- [x] Unsupported future versions are rejected.
- [x] Legacy MajikProduct 1.x serialization is rejected; no compatibility parser exists.
- [ ] Phase 6 focused runtime/type tests and full npm run check have been executed against installed dependencies.

## Public package API

- [ ] Root export resolves.
- [ ] ./majik-product export resolves.
- [ ] ./utils export resolves to dist/core/utils/index.js.
- [ ] Utility declarations resolve to dist/core/utils/index.d.ts.
- [ ] Default conditions exist for all supported export paths.
- [ ] Exported APIs are named and explicitly curated.
- [ ] Build declarations match the API reference.
- [ ] Packed tarball import smoke tests pass.

## Phase 7 readiness tooling

- [x] Add a package-tarball smoke-test script for the declared runtime and type entry points.
- [x] Check the extracted package rather than importing from the source checkout.
- [x] Reject development-only files in the package tarball.
- [x] Add a repository-local Markdown link/path audit.
- [x] Include package and documentation audits in npm run check.
- [x] Align package.json and package-lock.json license metadata with LICENSE (Apache-2.0).
- [x] Add SECURITY.md describing implemented security boundaries.
- [x] Prepare RELEASE_NOTES.md as a draft, not a release announcement.
- [ ] Execute npm run test:package against the built package.
- [ ] Execute npm run check:docs and resolve any broken local links.
- [ ] Execute npm run check on the final Phase 7 branch tree.

## Quality and documentation

- [ ] Runtime tests cover happy paths and invalid inputs.
- [ ] Type tests cover custom product types, identifiers, attributes, capabilities, and public imports.
- [ ] Security/resource-boundary tests are included.
- [ ] README examples compile against the implemented API.
- [ ] API reference matches actual signatures.
- [ ] Protocol documentation matches actual serialized shape.
- [x] Security and maintainer guidance document real implementation limits.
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
- [x] Release notes prepared as an unpublished 2.0.0 draft.
- [ ] 2.0.0 release explicitly approved.
- [ ] Package publication and Git tag explicitly approved.
