# AGENTS.md

Repository guidance for developers and coding agents working on MajikProduct.

## Project identity

- **Package:** `@thezelijah/majik-product`
- **Repository:** https://github.com/jedlsf/majik-product
- **Maintainer / author:** Zelijah
- **Purpose:** A strongly typed product-domain library built directly on MajikSKU.

MajikProduct models one independently sellable SKU or offering per record. Product families may group records, but V1 does not contain a parent product with embedded variants.

The legacy MajikProduct 1.x implementation is unsupported and has been intentionally removed from the source architecture. Do not restore legacy classes, methods, or serialized formats for backwards compatibility.

## Before changing code

1. Read `MASTERPLAN.md`, `ROADMAP.md`, `CHECKLIST.md`, and the relevant architecture/API/protocol documents.
2. Read the approved Superpowers design and implementation plan under `docs/superpowers/`.
3. Inspect the actual package exports, dependencies, and scripts in `package.json`.
4. Read the relevant source modules and tests before changing behavior.
5. Keep changes focused on the current roadmap phase. Do not pull future feature scope into a foundation PR without updating the plan.

## Architecture

- `src/index.ts` is the package-root facade.
- `src/majik-product.ts` is the focused product-domain facade.
- `src/core/` contains all internal implementation.
- `src/core/utils/index.ts` is the supported product utility barrel.
- `tests/unit/core/` contains Vitest runtime tests.
- `tests/types/` contains compile-time public API tests.
- `docs/superpowers/specs/` contains approved design specifications.
- `docs/superpowers/plans/` contains task-by-task implementation plans.

Import dependency APIs only through their documented public entry points. Internal dependency source paths are not supported.

## Dependency boundaries

- Extend `MajikSKU<TMetadata, TSettings, TId>` directly. Do not duplicate its identity, description, metadata/settings base, lifecycle, restriction, common validation, or base-serialization behavior. MajikSKU's generic safe-data walker is JSON-only, so MajikProduct must keep a MajikMoney-aware projection boundary and override the shallow update path while preserving MajikSKU's merge, validation, timestamp, and rollback semantics.
- Use `MajikMoney` for every monetary value and monetary calculation. Do not introduce a custom money type or use native floating-point arithmetic for currency amounts.
- Product code owns pricing, costing, inventory, planning, projections, product validation, and the product protocol.
- Sales forecasts, supply plans, and inventory stock are separate concepts.
- Quantity price tiers apply to an order line; monthly forecasts use a blended selling price or base price.
- Derived financial metrics must not be cached in mutable metadata.
- Runtime capability objects are not part of product JSON unless a future protocol explicitly specifies a safe serializable capability contract.

## TypeScript conventions

- Strict TypeScript, ES modules, and NodeNext module resolution.
- Use `.js` extensions in relative TypeScript import specifiers.
- Use `import type` for type-only imports.
- Do not introduce explicit or inferred `any`. Prefer `unknown`, type guards, generics, and explicit domain contracts.
- Preserve generic literal information through constructors, factories, update methods, validation, and serialization.
- Respect `exactOptionalPropertyTypes`; omission and explicit `undefined` are not interchangeable.
- Prefer named exports and explicitly curated public facades.

## Validation and data safety

- Reuse MajikSKU's validation result and bounded data inspection through a product projection that represents each MajikMoney value as a safe DTO for base checks. Do not pass live Decimal internals into the generic MajikSKU JSON walker.
- Product validation must compose with `super.validateSelf()` against the safe base projection.
- Product updates must preserve MajikSKU's shallow merge, validation, timestamp, and rollback contract using the Money-aware product data boundary; do not call the base update implementation on live Money metadata.
- Mutations must validate candidate next state before committing; failures must not leave partial changes.
- Do not invoke untrusted getters when inspecting plain object input.
- Validate monetary currency consistency against the product's base currency.
- Keep product-owned resource limits centralized; do not scatter arbitrary limits.

## Protocol and serialization

- Product `schemaVersion` is independent of MajikSKU's `baseSchemaVersion`.
- Money values in the live model are MajikMoney instances; serialized DTOs contain MajikMoney JSON objects.
- Parsing rejects unsupported schema versions and malformed domain state.
- The old MajikProduct 1.x JSON format is intentionally unsupported.
- Never claim protocol compatibility or migration behavior unless code and tests implement it.

## Testing and verification

Run commands from the repository root:

| Command | Purpose |
| --- | --- |
| `npm ci` | Install lockfile-pinned dependencies |
| `npm run typecheck` | Check source, runtime tests, type tests, and Vitest config |
| `npm test` | Run the Vitest unit suite |
| `npm run build` | Emit JavaScript and declarations |
| `npm run test:package` | Pack, extract, import, and type-check a consumer against the tarball |
| `npm run check:docs` | Verify local Markdown links and repository paths |
| `npm run check` | Run typecheck, tests, build, tarball smoke test, and docs link audit |

- Write tests before implementation and verify they fail for the intended reason.
- Add runtime tests for behavior and rejection cases.
- Add type tests for public generics and exports.
- Run focused tests, then the complete suite at the phase boundary.
- Do not mark a check as passed unless it was actually run on the current tree.
- Do not add CI workflows unless explicitly requested.

## Package exports

The supported package entry points are:

- `@thezelijah/majik-product`
- `@thezelijah/majik-product/majik-product`
- `@thezelijah/majik-product/utils`

The utility subpath must resolve to `dist/core/utils/index.js` and `dist/core/utils/index.d.ts`. Keep `package.json`, build output, declarations, and public API documentation synchronized.

## Repository policy

- The rewrite is a breaking 2.0.0 line; no legacy 1.x compatibility layer is wanted.
- Do not publish, tag a release, merge a pull request, or modify external services as part of implementation unless explicitly authorized.
- Do not add CI or automated release infrastructure without a specific request.
- Update README, API reference, protocol docs, roadmap, checklist, and PR template when public behavior changes.
