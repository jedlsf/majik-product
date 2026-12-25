# MajikProduct — Roadmap

**Current state:** Phases 0–6 are merged. Phase 7 package verification, documentation/security review, and release readiness are being consolidated in the current pull request. The configured checks must still be executed against the final branch tree before Phase 7 can exit.

This roadmap tracks the V2 rewrite. It is organized by independently reviewable capabilities rather than legacy file boundaries.

## Phase 0 — Architecture and foundation

**Outcome:** A documented, strict, testable package baseline.

- [x] Approve the V2 design and implementation plan.
- [x] Establish strict NodeNext ESM TypeScript settings.
- [x] Configure Vitest and compile-time type test inclusion.
- [x] Replace the placeholder test script.
- [x] Add MajikSKU and MajikMoney dependencies.
- [x] Define root, focused, and utils package exports.
- [x] Create the src/core domain-oriented structure.

**Exit criteria:** npm run typecheck, npm test, and build run successfully. All planned public export paths resolve to the correct build targets.

## Phase 1 — Product foundation and MajikSKU integration

**Outcome:** A validated MajikProduct subclass.

- [x] Define product metadata, settings, initialization, and update contracts.
- [x] Define product IDs, built-in product types, statuses, visibility, and typed custom attributes.
- [x] Extend MajikSKU directly.
- [x] Inherit identity, descriptions, lifecycle, restrictions, timestamps, update/rollback, base validation, and base serialization.
- [x] Integrate the optional MajikSKU capability registry.
- [x] Implement the product factory and aliases.
- [x] Compose product validation with inherited validation.

**Exit criteria:** Runtime and type tests prove direct inheritance, custom generic preservation, correct defaults, invalid-state rejection, and atomic updates. The tests are added on the Phase 1 PR branch; successful execution against the lockfile-installed dependencies remains pending.

## Phase 2 — Pricing and costing

**Outcome:** Currency-safe product pricing and derived unit cost/profit calculations.

- [x] Keep base and compare-at prices as MajikMoney.
- [x] Normalize quantity tiers into ascending threshold order and reject duplicates.
- [x] Resolve the highest matching tier deterministically for positive safe-integer order quantities.
- [x] Calculate cost-component line totals from MajikMoney unit costs and positive finite quantities.
- [x] Derive unit cost, unit profit, gross margin, and markup on demand without cached subtotals.
- [x] Reject mixed currency and invalid monetary/quantity inputs through complete product validation.
- [ ] Execute the Phase 2 runtime/type tests and full check sequence against the lockfile-installed dependencies.

**Status:** Phase 2 implementation is merged in PR #4; verification remains pending.

**Exit criteria:** Boundary tests pass for tier selection and cost aggregation; all money arithmetic uses MajikMoney. Test execution remains pending.

## Phase 3 — Inventory

**Outcome:** A clear stock model with safe, atomic transitions.

- [x] Preserve discriminated tracked and untracked inventory states.
- [x] Derive available quantity, backordered quantity, and out-of-stock state.
- [x] Implement signed stock adjustment with safe-integer and underflow checks.
- [x] Implement reservation, release, and fulfil transitions.
- [x] Enforce backorder permission and optional limits.
- [x] Add atomic candidate-state validation and rollback coverage.
- [ ] Execute Phase 3 runtime/type tests and the full check sequence against lockfile-installed dependencies.

**Status:** Phase 3 implementation is merged in PR #5; execution of its focused tests and full check remains pending.

**Exit criteria:** Tests cover integer quantity boundaries, stock underflow/overflow, reservation overage, backorder limits, fulfilment/release underflow, and state/timestamp rollback. Test execution remains pending.

## Phase 4 — Sales forecasts and supply plans

**Outcome:** Chronologically normalized planning models that remain distinct from actual stock.

- [x] Reuse strict canonical YYYY-MM month helpers.
- [x] Support monthly expected sales quantities and optional blended selling price.
- [x] Support monthly planned supply/capacity quantities.
- [x] Enforce one normalized entry per month and chronological sorting.
- [x] Support per-collection replacement, per-month insert/upsert, and lookup operations.
- [x] Keep fractional planning quantities distinct from safe-integer tracked stock quantities.
- [x] Validate blended selling-price currency and non-negative monetary values.
- [ ] Execute Phase 4 runtime/type tests and the full check sequence against lockfile-installed dependencies.

**Exit criteria:** Month boundaries, duplicate periods, chronological sorting, fractional quantities, currency constraints, and collection separation are covered by tests. Test execution remains pending.

## Phase 5 — Product-level financial modelling

**Outcome:** Deterministic, uncached product financial projections.

- [x] Expose MajikMoney unit profit and gross-margin calculators alongside the existing unit-cost, unit-profit, gross-margin, and markup properties.
- [x] Implement monthly projected gross revenue and COGS from expected units and the blended/base selling price.
- [x] Implement monthly gross profit and gross margin without applying order-quantity price tiers to monthly aggregate volume.
- [x] Implement explicit MajikMoney adjustments for discounts, returns, allowances, operating expenses, and taxes.
- [x] Report expected supply gaps separately; missing supply-plan data remains unknown rather than being treated as zero capacity.
- [x] Mark monthly projection results as estimates and document that they are not actual accounting results.
- [x] Add focused runtime and compile-time coverage for projection calculations, currency boundaries, adjustments, missing data, and uncached behavior.
- [ ] Execute Phase 5 runtime/type tests and the full check sequence against lockfile-installed dependencies.

**Status:** Phase 5 implementation was merged in PR #7; verification remains pending.

**Exit criteria:** Tests prove correct zero boundaries, currency checks, forecast semantics, adjustment arithmetic, and no stale finance cache. Test execution remains pending.

## Phase 6 — Product protocol V1 and serialization

**Outcome:** A safe, versioned, money-aware data interchange format.

- [x] Define MAJIK_PRODUCT_SCHEMA_VERSION = 1.
- [x] Keep product schema and MajikSKU base schema versions separate.
- [x] Define typed product JSON DTOs with MajikMoney JSON values.
- [x] Implement explicit projection of every nested product Money field.
- [x] Implement strict parsing, Money reconstruction, and product revalidation.
- [x] Reject unsupported versions, unknown fields, and legacy 1.x JSON.
- [x] Add round-trip, malformed payload, currency, accessor, cycle, and resource-boundary runtime tests plus compile-time DTO/API tests.
- [ ] Execute Phase 6 runtime/type tests and the full check sequence against lockfile-installed dependencies.

**Status:** Phase 6 implementation is merged in PR #8. Its tests remain part of the complete Phase 7 verification gate.

**Exit criteria:** Every supported product field round-trips; invalid and unsupported input is rejected before object construction. Test execution remains pending.

## Phase 7 — Consolidation, documentation, and release readiness

**Outcome:** A package that can be safely reviewed and prepared for a 2.0.0 release.

- [x] Add a packed-tarball smoke test for root, focused, and utility runtime imports and declaration resolution.
- [x] Add a local Markdown link/path audit and include it in the full check script.
- [x] Align package and lockfile license metadata with the included Apache-2.0 license.
- [x] Add SECURITY.md with current data-safety boundaries and a 2.0.0 release-notes draft.
- [ ] Execute the tarball smoke test and verify all three package entry points against built output.
- [ ] Build declarations and JavaScript on the final branch tree.
- [ ] Complete the full unit and type-level suites.
- [ ] Run npm run check on the final branch tree.
- [ ] Audit documentation examples against actual exported signatures.
- [ ] Review resource limits and safe-data behavior against the final implementation.
- [ ] Review the full diff for explicit any, duplicate helpers, floating-point money arithmetic, stale APIs, and accidental legacy compatibility.
- [ ] Conduct an independent whole-branch code review.
- [ ] Approve the release notes and 2.0.0 publication separately; publication remains outside this PR.

**Exit criteria:** All checks pass on the final tree, docs match actual behavior, no compatibility code remains, and release artifacts are verified.

## Cross-phase rules

- Each phase is a coherent pull request or explicitly scoped set of commits.
- Write a failing test before implementation.
- Run focused tests after each module, then the full check sequence at phase boundaries.
- Do not claim tests pass without actual output.
- Do not add CI workflows unless requested.
- Do not publish, tag, or merge without explicit authorization.
