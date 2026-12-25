# MajikProduct V2 Rewrite Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the legacy MajikProduct implementation with a V2 product-domain library that directly extends MajikSKU and provides strongly typed pricing, costing, inventory, planning, financial projections, and a versioned V1 product protocol.

**Architecture:** MajikProduct subclasses MajikSKU with typed product metadata and settings. Focused modules own price selection, cost calculations, inventory operations, monthly plans, projections, validation, and explicit money-aware JSON parsing. Public facades expose only supported entry points.

**Tech Stack:** TypeScript 7.x, NodeNext ESM, Vitest 5.x, @thezelijah/majik-sku ^0.1.0, @thezelijah/majik-money ^2.2.0.

**Spec:** docs/superpowers/specs/2026-12-25-majik-product-v2-design.md

## Global Constraints

- Package version target: 2.0.0 for the breaking release.
- Legacy MajikProduct 1.x compatibility is not required and is discouraged.
- Depend on MajikSKU and MajikMoney; never copy their implementation.
- Extend MajikSKU directly and preserve its common behavior.
- Use MajikMoney for all monetary values and arithmetic; never use floating-point numbers as money.
- Use strict TypeScript, NodeNext ESM, and .js relative imports.
- Do not introduce explicit or inferred any.
- Keep metadata updates shallow and use focused methods for nested product state.
- Keep sales forecasts, supply plans, and stock state distinct.
- Do not persist or cache derived financial values.
- Product schema version and MajikSKU base schema version are independent.
- Reject unsupported versions; do not add a legacy 1.x parser.
- Publish only root, ./majik-product, and ./utils entry points.
- ./utils maps to dist/core/utils/index.js and its declaration, with default condition.
- No CI workflow additions unless requested.
- Update package-lock whenever package metadata, dependencies, exports, or scripts change.

## Review Focus

- Malformed or mixed-currency MajikMoney must not enter pricing, costing, adjustments, or reconstruction. Cover in Tasks 4 and 8 with rejection and round-trip tests.
- Fractional forecast quantities must remain valid without allowing fractional tracked stock or reservation quantities. Cover in Tasks 5 and 6.
- Duplicate, unsorted, zero-threshold, and boundary-equal price tiers must resolve deterministically or fail validation. Cover in Task 4.
- Reservations exceeding available stock must obey backorder permission and limit; fulfilment must not underflow counters. Cover in Task 5.
- Inherited shallow updates and direct live metadata mutation must not bypass full product validation at serialization time. Cover in Tasks 3 and 8.

---

## File Structure

### Package and public source

- package.json and package-lock.json — package identity, dependency versions, exports, published files, and scripts.
- tsconfig.json and tsconfig.build.json — strict no-emit checks and declaration/JavaScript build.
- vitest.config.ts — Node environment and tests/unit/**/*.test.ts.
- src/index.ts — root public facade.
- src/majik-product.ts — focused public facade.

### Product core

- src/core/majik-product.ts — MajikSKU subclass, derived accessors, and product API.
- src/core/factory/create-majik-product.ts — compact factory normalization and aliases.
- src/core/contracts/ — metadata, settings, inputs, updates, pricing, costing, inventory, planning, finance, protocol, and JSON types.
- src/core/constants/ — product types, status, visibility, protocol version, and product-owned limits.
- src/core/types/ — ProductId brand, product attribute JSON values, month and quantity types.
- src/core/validation/ — stable product issue codes and product validators.
- src/core/pricing/, costing/, inventory/, planning/, finance/ — focused domain behavior.
- src/core/protocol/ — schema version and parser dispatch.
- src/core/serialization/ — explicit money projection and parsing.
- src/core/capabilities/ — product capability contracts and MajikSKU registry integration.
- src/core/utils/ — shared product helpers and public utility barrel.

### Tests and docs

- tests/unit/core/**/*.test.ts — runtime tests grouped by domain.
- tests/types/*.types.ts — public API and generic extension tests.
- README.md, MASTERPLAN.md, ROADMAP.md, CHECKLIST.md.
- docs/README.md, docs/ARCHITECTURE.md, docs/API_REFERENCE.md, docs/PROTOCOL.md.
- docs/superpowers/specs/2026-12-25-majik-product-v2-design.md.
- .github/PULL_REQUEST_TEMPLATE.md.

---

## Task 1: Establish the strict package and test foundation

**Files:** Modify package.json, package-lock.json, tsconfig.json; create tsconfig.build.json and vitest.config.ts; test tests/unit/core/package-foundation.test.ts.

**Interfaces:** Package exports are ., ./majik-product, and ./utils. Build targets are dist/index.js, dist/majik-product.js, and dist/core/utils/index.js. Package version target is 2.0.0.

- [ ] Step 1: Add a foundation test asserting MajikSKU and MajikMoney dependencies, Vitest scripts, and the three supported export paths.
- [ ] Step 2: Run the focused test and confirm it fails against current configuration.
- [ ] Step 3: Configure strict TypeScript and Vitest using current MajikSKU conventions; remove legacy nanoid unless implementation proves it necessary.
- [ ] Step 4: Regenerate the lockfile with npm install; run typecheck and tests. npm test must execute real tests instead of the current placeholder failure.
- [ ] Step 5: Commit the package foundation separately.

## Task 2: Define product contracts, identifiers, constants, and protocol types

**Files:** Create focused modules under src/core/contracts/, src/core/types/, and src/core/constants/; test tests/types/majik-product-contracts.types.ts.

**Interfaces:**
- ProductMetadata<TType, TAttributes> extends MajikSKUBaseMetadata<TType>.
- MajikProductInit<TType, TId, TAttributes, TCapability> extends the corresponding MajikSKUInit and adds optional typed capabilities.
- CreateMajikProductInput<TType, TId, TAttributes> requires id, name, category, type, and price.
- ProductId is a branded string; ID generation remains caller-owned.
- MAJIK_PRODUCT_SCHEMA_VERSION is literal 1.

- [ ] Step 1: Write compile-time tests for built-in product types, custom type literals, ProductId branding, recursive JSON attributes, and generic initialization.
- [ ] Step 2: Run the type test and confirm the planned contracts do not compile yet.
- [ ] Step 3: Implement contracts with readonly nested state, discriminated tracked/untracked inventory, separate forecast/supply entries, and MajikMoney types.
- [ ] Step 4: Run npm run typecheck; custom literals must remain narrowed without any.
- [ ] Step 5: Commit the public domain contracts.

## Task 3: Implement MajikSKU inheritance, factory, capability registry, and validation

**Files:** Create src/core/majik-product.ts, src/core/factory/create-majik-product.ts, src/core/capabilities/index.ts, src/core/validation/product-validation.ts, and tests/unit/core/majik-product.test.ts, product-validation.test.ts, product-capabilities.test.ts, tests/types/majik-product-inheritance.types.ts.

**Interfaces:**
- MajikProduct<TType, TId, TAttributes, TCapability> extends MajikSKU<ProductMetadata<TType, TAttributes>, ProductSettings, TId>.
- createMajikProduct(input) and alias createProduct(input) return a fully initialized MajikProduct.
- validateSelf(): MajikSKUValidationResult combines super.validateSelf() and product validation.
- capabilities is a MajikSKUCapabilityRegistry<TCapability>; runtime capabilities are not serialized.

- [ ] Step 1: Test inherited ID/name/slug/category/description/status/visibility behavior, lifecycle and restriction changes, validation composition, and invalid product metadata.
- [ ] Step 2: Run tests and confirm they fail before implementation.
- [ ] Step 3: Implement subclass, compact factory defaults (draft, private, empty costing/plans, untracked inventory), registry, stable product issue codes, and typed mutation entry points.
- [ ] Step 4: Add type tests proving assignability to MajikSKU and narrowing of custom product and capability key literals.
- [ ] Step 5: Run focused tests and typecheck; invalid updates must not partially commit state.
- [ ] Step 6: Commit the base product model.

## Task 4: Implement pricing and costing

**Files:** Create focused modules under src/core/pricing/ and src/core/costing/; modify src/core/majik-product.ts; test tests/unit/core/pricing/ and tests/unit/core/costing/.

**Interfaces:**
- getUnitPrice(quantity: number): MajikMoney.
- setPricing(pricing: ProductPricing): this.
- addPriceTier(tier: ProductPriceTier): this; removePriceTier(minimumQuantity: number): this.
- unitCost, unitProfit, grossMargin, and markupRatio are derived getters.
- addCostComponent(input), updateCostComponent(id, patch), removeCostComponent(id), and setCostComponents(components) are chainable methods.

- [x] Step 1: Add tests for base fallback, exact/between/highest matching thresholds, duplicate rejection, unsorted normalization, and invalid quote quantities.
- [x] Step 2: Add tests for empty costs, aggregation, quantity multiplication, duplicate IDs, zero/negative/NaN/infinite quantities, zero-cost ratios, and currency mismatch.
- [ ] Step 3: Execute the focused tests and confirm expected failures before implementation.
- [x] Step 4: Implement MajikMoney calculators and atomic pricing/costing mutation methods.
- [x] Step 5: Review the implementation to keep money arithmetic inside MajikMoney and enforce base-currency consistency.
- [ ] Step 6: Run focused tests and typecheck against installed dependencies.

## Task 5: Implement inventory state and transitions

**Files:** Create src/core/inventory/ modules; modify src/core/majik-product.ts; test tests/unit/core/inventory/.

**Interfaces:**
- availableQuantity: number | null, backorderedQuantity: number, isOutOfStock: boolean.
- setInventory(inventory): this, adjustStock(delta): this, reserveStock(quantity): this, releaseReservedStock(quantity): this, fulfillReservedStock(quantity): this.

- [x] Step 1: Add tests for untracked/tracked state, derived availability, backorders, reservation, release, fulfilment, stock adjustment, and zero stock.
- [x] Step 2: Add tests for oversubscription with backorders disabled/enabled/limited, fulfilment underflow, release underflow, overflow, and invalid quantities.
- [ ] Step 3: Execute focused tests and confirm expected failures before implementation.
- [x] Step 4: Implement pure inventory transitions and chainable product methods with safe-integer invariants.
- [ ] Step 5: Execute tests proving failed transitions preserve state/timestamps and successful transitions update timestamps.
- [ ] Step 6: Run focused tests and typecheck against installed dependencies.

## Task 6: Implement calendar helpers, sales forecasts, and supply planning

**Files:** Create src/core/planning/ modules; modify src/core/majik-product.ts; test tests/unit/core/planning/.

**Interfaces:**
- isValidProductMonth(value: string): value is ProductMonth.
- setSalesForecast(entries), setSalesForecastEntry(entry).
- setSupplyPlan(entries), setSupplyPlanEntry(entry).
- getSalesForecast(month), getSupplyPlan(month).

- [x] Step 1: Add tests for canonical YYYY-MM validation, year rollover, invalid months, and chronological sorting.
- [x] Step 2: Add tests for fractional planning quantities, unique months, non-negative values, blended-price currency, empty plans, collection limits, detached lookups, and atomic updates.
- [ ] Step 3: Execute the focused tests and confirm expected failures before implementation.
- [x] Step 4: Implement planning normalization, chronological ordering, replacement/upsert/lookup methods, and complete product validation.
- [x] Step 5: Keep sales forecasts, supply plans, and tracked inventory as separate collections with separate quantity rules.
- [ ] Step 6: Run focused tests and typecheck against installed dependencies.

## Task 7: Implement financial calculations and monthly projections

**Files:** Create src/core/finance/ modules; modify src/core/majik-product.ts; test tests/unit/core/finance/.

**Interfaces:**
- calculateUnitProfit(unitPrice: MajikMoney, unitCost: MajikMoney): MajikMoney.
- calculateGrossMargin(unitPrice: MajikMoney, unitCost: MajikMoney): number.
- getMonthlyProjection(month, adjustments?): ProductMonthlyProjection.
- getProjectedGrossRevenue(month), getProjectedCOGS(month), and getProjectedGrossProfit(month) return MajikMoney.

- [x] Step 1: Add coverage for unit profit, margin, markup, zero-price/zero-cost boundaries, and currency mismatch using the implemented MajikMoney calculators and derived class metrics.
- [x] Step 2: Add tests for base/blended forecast price, gross revenue, projected COGS, profit, adjustments, taxes, expenses, and supply gaps.
- [ ] Step 3: Execute focused tests and confirm the implementation against the expected behavior.
- [x] Step 4: Implement pure MajikMoney calculations; a missing forecast produces zero expected units and zero forecast-derived totals in product currency when no adjustments are supplied.
- [x] Step 5: Prove supply-plan values are not treated as sales and no finance cache is written.
- [ ] Step 6: Run focused tests and typecheck, then complete the financial modelling phase.

## Task 8: Implement product protocol V1 and safe serialization

**Files:** Create src/core/protocol/ and src/core/serialization/ modules; modify src/core/majik-product.ts; test tests/unit/core/protocol/ and tests/unit/core/serialization/.

**Interfaces:**
- MAJIK_PRODUCT_SCHEMA_VERSION = 1.
- toJSON(): MajikProductJSON.
- parseFromJSON(input: string | unknown): MajikProduct.
- parseMajikProductJSON(input: string | unknown): MajikProduct.
- serializeMajikProduct(product, space?): string.

- [x] Step 1: Add tests for the V1 envelope, independent product/base versions, every nested Money value, JSON text/object parsing, and round-trip equality.
- [x] Step 2: Add rejection tests for unsupported versions, missing/unknown fields, malformed Money DTOs, unsupported/mixed currencies, accessors/getters, cycles, oversized graphs, sparse arrays, and unsupported values.
- [ ] Step 3: Execute the focused tests against the implemented protocol.
- [x] Step 4: Implement explicit MajikMoney projection and reconstruction; do not recursively coerce arbitrary objects into Money instances.
- [x] Step 5: Override toJSON() with a typed plain-data V1 projection and use the inherited serialize() safe text boundary.
- [x] Step 6: Validate both schema versions and the exact known envelope before construction; reject legacy 1.x JSON.
- [ ] Step 7: Execute focused tests/typecheck and verify every supported product field round-trips.
- [x] Step 8: Implement the protocol and serialization layer on the consolidated Phase 6 branch.

## Task 9: Complete facades, utility export, and package verification

**Files:** Create src/core/utils/; create src/majik-product.ts; modify src/index.ts and package.json; test tests/unit/core/public-api.test.ts and tests/types/public-api.types.ts.

**Interfaces:**
- Root facade exports the complete documented product surface.
- Focused facade exports model, factory, contracts, constants, validation, and protocol.
- Utilities barrel exports supported product helpers only.
- ./utils maps to dist/core/utils/index.js and dist/core/utils/index.d.ts, including default condition.

- [x] Step 1: Add runtime package-consumer imports and declaration type tests for all three public paths and aliases Product and createProduct.
- [ ] Step 2: Run tests and confirm missing/wrong exports fail.
- [x] Step 3: Keep the facades curated through the explicit public barrels and expose the Product class alias without exposing internal core modules.
- [x] Step 4: Verify the package export map and align published files with built output and intended documentation.
- [ ] Step 5: Run build and inspect emitted JS/declarations for all export paths.
- [ ] Step 6: Execute the packed-package consumer smoke test on the final branch tree.
- [x] Add a repeatable test:package script that packs and extracts the archive, checks published files and export targets, imports all runtime entry points, and type-checks a consumer fixture.
- [ ] Step 7: Run typecheck and unit tests; commit public API.

## Task 10: Documentation, security review, and release readiness

**Files:** Update README, masterplan, roadmap, checklist, docs index, architecture, API reference, protocol, SECURITY, AGENTS, and PR template as needed. Run all runtime, type, build, and package smoke tests.

- [x] Step 1: Audit the public export map against the README, API reference, protocol, and installation examples; keep execution checks in the Phase 7 gate.
- [x] Step 2: Add SECURITY.md with current security boundaries and use a consumer declaration fixture to type-check documented public entry points.
- [ ] Step 3: Run npm run check, build, package tarball smoke tests, and documentation link/path audit.
- [ ] Step 4: Review diff for any, stale 1.x references, accidental compatibility code, dependency internals, floating-point money arithmetic, and undocumented exports.
- [x] Step 5: Keep CI, release tags, publication, and version changes out of this implementation PR.
- [x] Step 6: Commit final documentation and readiness tooling to the consolidated Phase 7 branch.

## Completion gate

The rewrite is ready for release review only when all tasks are complete and all configured checks pass on the final source tree. A task is not complete because its code exists; tests must run and pass. Do not mark skipped or blocked verification as complete.

After implementation, request an independent whole-branch code review before merge. Do not merge or publish as part of implementation unless explicitly requested.
