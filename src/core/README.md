# Core implementation

All package implementation lives under this directory. Keep the public root and focused facades in `src/`, and expose supported helpers through `src/core/utils/index.ts`.

Product-domain modules are introduced phase-by-phase. See `docs/ARCHITECTURE.md` for module ownership and `docs/superpowers/plans/2026-12-25-majik-product-v2-rewrite.md` for the implementation sequence.
