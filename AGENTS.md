# AGENTS.md

Repository guidance for developers and coding agents working on MajikProduct.

## Project

- Package: @thezelijah/majik-product
- Repository: https://github.com/jedlsf/majik-product
- Purpose: typed product-domain model built on MajikSKU and MajikMoney.
- One record represents one independently sellable product or offer. familyId is a grouping key, not a parent-product relationship.
- The 2.x API and V1 product JSON envelope are intentionally not compatible with the legacy 1.x shape.

## Read before changing

1. Read README.md, API_REFERENCE.md, INSTALLATION_GUIDE.md, docs/ARCHITECTURE.md, and docs/PROTOCOL.md.
2. Inspect package.json exports, dependencies, and scripts.
3. Read the actual source and tests for the area being changed.
4. Keep public documentation synchronized with package exports and tested behaviour.

## Architecture and dependency boundaries

- src/index.ts is the package-root facade.
- src/majik-product.ts is the focused product facade.
- src/core/ contains internal implementation modules.
- tests/unit/ contains runtime tests; tests/types/ contains compile-time API tests.
- Import dependency APIs through documented public entry points. Do not make internal source paths public package imports.
- Extend MajikSKU for shared identity, common metadata, lifecycle, validation, and base serialization. Do not duplicate those responsibilities.
- Use MajikMoney for all currency values and arithmetic. Do not add a custom money abstraction or use floating-point currency calculations.
- Product code owns pricing, costing, inventory, planning, product validation, and the product JSON protocol.
- Forecasts, supply plans, and stock are separate concepts. Quantity tiers apply to order lines, not monthly aggregate forecast volume.
- Derived totals and projections are not cached in mutable metadata.

## TypeScript conventions

- Strict TypeScript, ES modules, NodeNext module resolution, and .js relative import specifiers.
- Use import type for type-only dependencies.
- Do not introduce any. Prefer unknown, explicit domain contracts, and type guards.
- Preserve inferred literal types and exact optional property semantics.
- Prefer named exports and explicitly curated public facades.

## Safety and invariants

- Validate candidate state before committing mutations. Rejected updates must not partially change product state or timestamps.
- Do not invoke caller-provided getters while inspecting untrusted plain-object input.
- Keep resource limits centralized in MAJIK_PRODUCT_LIMITS or inherited MajikSKU limits.
- Check all Money values against the product's base currency. Currency conversion is never implicit.
- Runtime capability instances and derived financial projections are excluded from the product JSON envelope.
- The parser rejects unsupported schema versions and malformed or unknown fields. Do not imply automatic legacy 1.x migration.

## Verification

Run from the repository root:

~~~bash
npm ci
npm run typecheck
npm test
npm run build
npm run test:package
npm run check:docs
npm run check
~~~

Do not claim checks passed without current command output. Do not add CI workflows unless explicitly requested.

## Scope and release discipline

- Add tests for changed behaviour and public type surfaces.
- Add JSDoc for every new public class, constructor, interface, type, enum-like constant, and method.
- Do not publish, tag, merge, or modify external services unless explicitly authorized.
- Keep documentation customer/developer facing; do not add internal phase plans or release-gate checklists to the public package.