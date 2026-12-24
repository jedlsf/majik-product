# MajikProduct Documentation

Welcome to the documentation for @thezelijah/majik-product.

> **V2 rewrite status:** This documentation describes the approved V2 architecture. The V2 implementation is not yet available in the current published 1.x package. Examples and proposed APIs become usable as their implementation phases land.

## Start here

| Document | Purpose |
| --- | --- |
| [Package README](../README.md) | Overview, installation target, key concepts, and quick-start examples |
| [Masterplan](../MASTERPLAN.md) | Product vision, scope, domain boundaries, and acceptance criteria |
| [Roadmap](../ROADMAP.md) | Phased implementation and release milestones |
| [Implementation checklist](../CHECKLIST.md) | Task-level completion and verification checklist |
| [Architecture](./ARCHITECTURE.md) | Source layout, ownership, data model, and dependency boundaries |
| [API reference](./API_REFERENCE.md) | Planned public classes, types, methods, and package entry points |
| [Protocol V1](./PROTOCOL.md) | Serialized product envelope, versioning, money representation, and parser rules |

## Design and implementation records

- [V2 design specification](./superpowers/specs/2026-12-25-majik-product-v2-design.md)
- [V2 rewrite implementation plan](./superpowers/plans/2026-12-25-majik-product-v2-rewrite.md)

## Dependency references

- [MajikSKU](https://github.com/jedlsf/majik-sku) — shared SKU foundation.
- [MajikMoney](https://github.com/jedlsf/majik-money) — currency-aware monetary representation and arithmetic.

## Documentation rules

Documentation must describe the implemented package, not aspirations. Until the V2 implementation is merged, clearly label proposed APIs and examples as planned. Once implementation lands, update examples, signatures, package paths, and test commands against actual source and built package.
