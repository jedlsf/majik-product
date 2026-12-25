# MajikProduct Documentation

Welcome to the documentation for @thezelijah/majik-product.

## Current implementation status

Phases 0–4 (package foundation, MajikSKU subclass, pricing, costing, inventory transitions, and monthly planning) are merged. Phase 5 financial projections and explicit modelling adjustments are implemented in the current consolidated pull request; focused runtime/type tests and the full check remain pending local verification. The versioned product JSON protocol is deferred to Phase 6.

The legacy MajikProduct 1.x API and serialized shape are unsupported. Documentation must not imply compatibility with them.

## Start here

| Document | Purpose |
| --- | --- |
| [Package README](../README.md) | Overview, implemented Phase 0–5 usage, and product concepts |
| [Masterplan](../MASTERPLAN.md) | Product vision, scope, domain boundaries, and acceptance criteria |
| [Roadmap](../ROADMAP.md) | Phased implementation and release milestones |
| [Implementation checklist](../CHECKLIST.md) | Task-level completion and verification checklist |
| [Architecture](./ARCHITECTURE.md) | Source layout, ownership, data model, and dependency boundaries |
| [API reference](./API_REFERENCE.md) | Implemented public classes, contracts, methods, and package entry points |
| [Protocol V1](./PROTOCOL.md) | Target serialized product envelope, versioning, money representation, and parser rules |

## Design and implementation records

- [V2 design specification](./superpowers/specs/2026-12-25-majik-product-v2-design.md)
- [V2 rewrite implementation plan](./superpowers/plans/2026-12-25-majik-product-v2-rewrite.md)

## Dependency references

- [MajikSKU](https://github.com/jedlsf/majik-sku) — shared SKU foundation.
- [MajikMoney](https://github.com/jedlsf/majik-money) — currency-aware monetary representation and arithmetic.

## Documentation rules

Describe the current exported implementation and distinguish it from planned work. When a phase is merged, synchronize public examples and API signatures to source and tests. Do not describe a planned parser, calculation, inventory transition, or finance operation as available before its implementation phase.
