# MajikProduct

**A strongly typed product-domain model built directly on MajikSKU and MajikMoney.**

MajikProduct models one independently sellable product or offer per record. It provides a product-specific layer for ecommerce, retail, digital goods, services, ticket tiers, subscriptions, and other offerings.

## Rewrite status

The legacy 1.x implementation is unsupported and has been removed. The V2 rewrite is being delivered in roadmap phases with no backwards-compatibility layer.

- Phase 0 (package and architecture foundation) is merged.
- Phase 1 (typed product model, factory, MajikSKU integration, capability registry, and composed validation) is implemented in the current pull request.
- Pricing/costing operations, inventory transitions, planning operations, financial projections, and the product JSON protocol remain later phases.
- The V2 package has not been published. Install it only after the 2.0.0 release is announced.

## One independently sellable product per record

A MajikProduct represents the smallest independently sellable SKU or offer. Different sizes, colours, editions, or ticket tiers with their own commercial state should be separate product records. Use the optional `familyId` to group related records; it does not create a parent product or embedded variants.

Built-in product types are physical, digital, service, ticket, bundle, subscription, and other. The type generic remains extensible so applications can supply their own string-literal classifications.

## Built on MajikSKU and MajikMoney

MajikSKU owns common identity, name, slug, category, SKU code, descriptions, photos, timestamps, lifecycle, visibility, restrictions, common validation, and the base JSON envelope.

MajikProduct extends MajikSKU directly. It preserves MajikSKU's shallow update, validation, timestamp, and rollback behavior with a Money-aware product update boundary, because MajikSKU's generic JSON-data walker cannot inspect Decimal internals inside live MajikMoney instances.

MajikMoney is the only monetary representation used by product pricing, costing, and planning contracts. Values participating in the same product configuration must use the base-price currency. Currency conversion is never implicit.

## Phase 1 quick start

```ts
import { MajikMoney } from "@thezelijah/majik-money";
import {
  assertProductId,
  createMajikProduct,
  ProductType
} from "@thezelijah/majik-product";

const product = createMajikProduct({
  id: assertProductId("product-backpack-black-20l"),
  name: "Everyday Backpack — Black / 20 L",
  category: "Accessories",
  type: ProductType.PHYSICAL,
  familyId: "everyday-backpack",
  price: MajikMoney.fromMajor(2500, "PHP"),
  attributes: {
    colour: "black",
    capacityLitres: 20
  }
});

product.setPrice(MajikMoney.fromMajor(2350, "PHP"));
product.setAttributes({ colour: "black", capacityLitres: 20 });
product.setStatus("active");
product.assertValid();
```

The factory retains the caller-supplied identifier and does not generate IDs. It defaults to draft/private settings, empty typed attributes, empty costing, untracked inventory, and empty sales-forecast/supply-plan collections.

`createProduct` is an alias of `createMajikProduct`.

## Phase 1 product state

The Phase 1 contracts define:

- **Pricing:** a MajikMoney base price, optional compare-at price, and typed quantity-price tiers.
- **Costing:** caller-identified cost components with MajikMoney unit costs and quantities.
- **Inventory:** a discriminated tracked/untracked policy. Tracked state contains on-hand and reserved quantities plus backorder policy.
- **Planning:** separate monthly sales forecasts and supply plans. An optional forecast average selling price represents a blended selling price, not a quantity-tier quote.
- **Attributes:** typed, bounded JSON-compatible data.
- **Settings:** the built-in draft/active/archived/discontinued lifecycle and private/public/unlisted visibility values.

Phase 1 defines and validates these structures and provides atomic replacement methods. It does not yet implement price-tier selection, unit-cost arithmetic, reservation/fulfilment transitions, planning lookup operations, or financial projections.

## Versioning and serialization

`MAJIK_PRODUCT_SCHEMA_VERSION` is reserved as the product protocol version and is independent of MajikSKU's base schema version. The Phase 1 implementation inherits MajikSKU's base JSON projection; the full product DTO, explicit MajikMoney projection, parser, and protocol round-trip are scheduled for Phase 6. Do not treat the inherited base projection as the completed product interchange protocol.

## Public imports

- `@thezelijah/majik-product` — complete public API.
- `@thezelijah/majik-product/majik-product` — focused product-domain API.
- `@thezelijah/majik-product/utils` — shared product utility helpers.

Internal `src/core/**` paths are not public imports.

## Development

Run from the repository root:

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run check
```

Vitest runtime tests live under `tests/unit`. Compile-time public API tests live under `tests/types`.

No CI workflows are added unless explicitly requested.

## Documentation

- [Documentation index](./docs/README.md)
- [Masterplan](./MASTERPLAN.md)
- [Roadmap](./ROADMAP.md)
- [Architecture](./docs/ARCHITECTURE.md)
- [API reference](./docs/API_REFERENCE.md)
- [Protocol V1 target](./docs/PROTOCOL.md)
- [Implementation checklist](./CHECKLIST.md)
- [V2 design specification](./docs/superpowers/specs/2026-12-25-majik-product-v2-design.md)
- [V2 implementation plan](./docs/superpowers/plans/2026-12-25-majik-product-v2-rewrite.md)

## Authorship

Created and maintained independently by **Zelijah**.

- GitHub: https://github.com/jedlsf
- Repository: https://github.com/jedlsf/majik-product
- Website: https://thezelijah.world
