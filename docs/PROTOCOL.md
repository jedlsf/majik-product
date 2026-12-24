# MajikProduct Protocol V1

## Status

This document defines the target V1 product JSON contract for the V2 rewrite. The protocol is not implemented in Phase 1. The `MAJIK_PRODUCT_SCHEMA_VERSION = 1` constant is declared as the independent product version marker; the product DTO, Money-aware projection, parser, and round-trip validation will be implemented in Phase 6.

This document does not describe or support the legacy 1.x serialized shape.

## Version ownership

MajikProduct and MajikSKU have independent schema versions:

- `schemaVersion` is owned by the future MajikProduct protocol and will be `1`.
- `baseSchemaVersion` is owned by MajikSKU's base envelope.

Neither value substitutes for the other. A future parser must verify both before it interprets product data.

## Target envelope

The planned V1 JSON envelope extends the common MajikSKU base projection and contains:

| Field | Meaning |
| --- | --- |
| schemaVersion | MajikProduct protocol version (1) |
| baseSchemaVersion | MajikSKU base-envelope version |
| __type | Concrete runtime type marker (MajikProduct) |
| __object | JSON projection marker (json) |
| id | Caller-supplied product identifier |
| slug, name | Common SKU identity/presentation fields |
| category, type | Common category and product classification |
| timestamp, last_update | Canonical UTC timestamps |
| metadata | Product metadata and domain state |
| settings | Product lifecycle, visibility, and common system settings |

## Monetary representation

Live product state contains MajikMoney instances. The future product DTO will explicitly project each Money value using the MajikMoney JSON representation:

```json
{
  "__type": "MajikMoney",
  "amount": "250000",
  "currency": "PHP"
}
```

The amount is represented in minor units as defined by MajikMoney. The future parser will use MajikMoney's JSON parser after validating the DTO shape. No native floating-point conversion will be used to store or serialize money.

All money values in a product must use the product base-price currency. V1 will not silently convert currencies.

## Product-specific metadata

The target metadata object includes the common MajikSKU fields and product-owned state:

- optional familyId;
- typed bounded JSON attributes;
- pricing with base price, optional compare-at price, and optional quantity price tiers;
- costing with cost components;
- inventory with tracked/untracked discriminator and state;
- planning with separate sales forecast and supply plan collections.

Exact declaration types are maintained in the TypeScript contracts and API reference.

## Serialization behavior planned for Phase 6

- `toJSON()` returns a bounded, plain-data product DTO.
- Every MajikMoney instance is projected explicitly to MajikMoney JSON.
- The base SKU fields and baseSchemaVersion are preserved.
- `serialize()` performs full product validation and uses a safe JSON serialization boundary.
- No live MajikMoney or other class instance is included in the serialized output.
- Runtime capability objects are excluded from product JSON.

Phase 1 only inherits MajikSKU's base JSON projection. That projection is not the completed product protocol and should not be treated as a money-aware product interchange format.

## Parsing behavior planned for Phase 6

The future `parseMajikProductJSON(input)` will accept JSON text or unknown input and:

1. Parse text without logging untrusted payload contents.
2. Validate that the input is a safe, bounded data graph.
3. Require the product discriminator and supported schemaVersion.
4. Require the supported baseSchemaVersion.
5. Validate common MajikSKU envelope fields.
6. Validate product metadata/settings shapes.
7. Validate every MajikMoney DTO and supported currency.
8. Reconstruct money values as MajikMoney instances.
9. Construct a MajikProduct and run full validation.
10. Reject the entire input if any required field or invariant fails.

## Compatibility and future migration

The legacy MajikProduct 1.x format is not supported. There is no compatibility parser or automatic conversion from its `srp`, legacy metadata, cached finance, or supply-plan shape.

If a later product protocol introduces V2, it must define an explicit migration from MajikProduct protocol V1. Unsupported future versions must fail closed rather than being parsed as V1.
