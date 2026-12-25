# Core implementation

All package implementation lives under this directory. Keep the public root and focused facades in `src/`, and expose supported helpers through `src/core/utils/index.ts`.

Product-domain modules are introduced phase-by-phase, including `planning/` for monthly sales forecast and supply plan normalization, `finance/` for uncached MajikMoney projections and explicit scenario adjustments, `serialization/` for explicit Money DTO projection/reconstruction, and `protocol/` for the strict versioned product parser. See `docs/ARCHITECTURE.md` for module ownership and `docs/superpowers/plans/2026-12-25-majik-product-v2-rewrite.md` for the implementation sequence.
