# MajikProduct Protocol V1

## Status

This document defines the planned V1 product JSON contract for the V2 rewrite. It is not a description of the legacy 1.x serialized shape.

## Version ownership

MajikProduct and MajikSKU have independent schema versions:

- schemaVersion is owned by MajikProduct and is currently 1.
- baseSchemaVersion is owned by MajikSKU and is currently 1.

Neither value substitutes for the other. A parser must verify both before it interprets product data.

## Envelope

The V1 JSON envelope extends the common MajikSKU base projection and contains:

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

Live product state contains MajikMoney instances. JSON projections contain the MajikMoney.toJSON() representation:

```json
{
  "__type": "MajikMoney",
  "amount": "250000",
  "currency": "PHP"
}
```

The amount is represented in minor units as defined by MajikMoney. Product parsing uses MajikMoney.parseFromJSON() after validating the DTO shape. No native floating-point conversion is used to store or serialize money.

All money values in a product must use the product base-price currency. V1 does not silently convert currencies.

## Product-specific metadata

The V1 metadata object includes the common MajikSKU fields and product-owned state:

- optional familyId;
- optional bounded JSON attributes;
- pricing with base price, optional compare-at price, and optional price tiers;
- costing with cost components;
- inventory with tracked/untracked discriminator and state;
- planning with separate sales forecast and supply plan collections.

Exact declaration types are maintained in the TypeScript protocol contracts and API reference.

## Serialization behavior

- toJSON() returns a bounded, plain-data projection.
- Every MajikMoney instance is projected explicitly to MajikMoney JSON.
- The base SKU fields and baseSchemaVersion are preserved.
- serialize() performs full product validation and uses the inherited safe JSON serialization boundary.
- No live MajikMoney or other class instance is included in the serialized output.
- Runtime capability objects are excluded from product JSON.

## Parsing behavior

parseMajikProductJSON(input) accepts JSON text or unknown input.

The parser must:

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

The legacy MajikProduct 1.x format is not supported. There is no compatibility parser or automatic conversion from its srp, legacy metadata, cached finance, or supply-plan shape.

If a later product protocol introduces V2, it must define an explicit migration from MajikProduct protocol V1. The migration must be deterministic, testable, and version-specific. Unsupported future versions must fail closed rather than being parsed as V1.
