# MajikProduct Protocol V1

## Status

The V1 product JSON protocol was implemented and merged in Phase 6. The runtime and type tests cover envelope versions, explicit Money projection and reconstruction, supported metadata, round trips, and rejection of malformed or unsafe input. Phase 7 adds package-level tarball verification; this document does not claim that local checks have passed unless their output is recorded.

The legacy MajikProduct 1.x serialized shape is not supported.

## Version ownership

MajikProduct and MajikSKU have independent schema versions:

- `schemaVersion` is owned by MajikProduct and is currently `MAJIK_PRODUCT_SCHEMA_VERSION = 1`.
- `baseSchemaVersion` is owned by MajikSKU and is currently `MAJIK_SKU_BASE_SCHEMA_VERSION = 1`.

Both versions are required and independently verified during parsing. Neither substitutes for the other.

## V1 envelope

`MajikProduct.toJSON()` returns a plain-data `MajikProductJSON` projection:

| Field | Meaning |
| --- | --- |
| `schemaVersion` | MajikProduct protocol version |
| `baseSchemaVersion` | MajikSKU base-envelope version |
| `__type` | Concrete type marker: `MajikProduct` |
| `__object` | Projection marker: `json` |
| `id` | Caller-supplied product identifier |
| `slug`, `name` | Common SKU identity and presentation fields |
| `category`, `type` | Common category and product classification |
| `status` | Common lifecycle status |
| `timestamp`, `last_update` | Canonical UTC timestamps |
| `metadata` | Common SKU metadata and product-owned state |
| `settings` | Lifecycle, visibility, and common system settings |

The duplicated root `category`, `type`, and `status` values must match their metadata/settings counterparts. Unsupported or unknown envelope fields are rejected rather than ignored.

## Monetary representation

Every live `MajikMoney` value in the supported product metadata is represented using this canonical DTO:

```json
{
  "__type": "MajikMoney",
  "amount": "250000",
  "currency": "PHP"
}
```

The amount is a canonical integer string in minor units. The currency must be present in MajikMoney's supported currency table. The parser reconstructs each value through `MajikMoney.parseFromJSON()`; it does not convert money through JavaScript floating-point numbers.

Money-bearing fields are:

- `metadata.pricing.basePrice`;
- optional `metadata.pricing.compareAtPrice`;
- each `metadata.pricing.tiers[].unitPrice`;
- each `metadata.costing.components[].unitCost`;
- optional `metadata.planning.salesForecasts[].averageSellingPrice`.

All product money values must use the product base-price currency. Mixed currencies are rejected by full product validation.

## Product metadata

The V1 metadata object contains the common MajikSKU fields and product-owned state:

- optional `familyId`, `sku`, and `photos`;
- required `category`, `type`, `description`, and bounded JSON-compatible `attributes`;
- `pricing` with base price, optional compare-at price, and optional quantity tiers;
- `costing` with caller-identified cost components;
- discriminated tracked/untracked `inventory`;
- `planning` with separate sales forecast and supply plan collections.

Financial projections and scenario adjustments are derived values and are not persisted in the product protocol. Runtime capability instances are excluded.

## Serialization

- `toJSON()` returns the V1 DTO and explicitly projects each known product money field.
- `serialize(space?)` performs full product validation and delegates to MajikSKU's bounded safe JSON serialization boundary.
- `serializeMajikProduct(product, space?)` is the named convenience function for the same validated serialization behavior.
- No live MajikMoney instance, Decimal implementation object, or runtime capability object appears in the serialized result.
- Unknown product metadata fields and unsupported attribute values are not silently converted or dropped.

The safe serialization boundary enforces MajikSKU's aggregate payload, nesting, and property limits. Attribute objects may not use the reserved `toJSON` key because the shared safe JSON projection intentionally omits that key.

## Parsing

`parseMajikProductJSON(input)` and its alias `parseFromJSON(input)` accept JSON text or a plain data object and:

1. Bound JSON text by the shared aggregate payload byte limit before parsing.
2. Validate the object graph without invoking getters.
3. Reject cycles, unsupported values, sparse/accessor arrays, symbol keys, unknown fields, and malformed nested records.
4. Require `__type: "MajikProduct"` and `__object: "json"`.
5. Require and validate both product `schemaVersion` and MajikSKU `baseSchemaVersion`.
6. Validate the exact known envelope, metadata, settings, inventory, planning, pricing, and costing field sets.
7. Validate each Money DTO's exact shape, canonical integer amount, and supported currency.
8. Reconstruct every known Money field as a live MajikMoney instance.
9. Construct a MajikProduct and run the full inherited and product-specific validation.
10. Reject the entire input if any required field, version, shape, currency, or product invariant fails.

The parser does not accept live MajikMoney instances as substitutes for Money DTOs in an object payload. Object inputs must use the same wire representation as JSON text inputs.

## Compatibility and future migration

There is no compatibility parser or automatic conversion from the legacy MajikProduct 1.x representation, including its `srp`, legacy metadata, cached finance, or supply-plan shape.

Unsupported future product schema versions and unsupported MajikSKU base versions fail closed. A future product protocol version must define an explicit migration from V1 rather than being interpreted as V1.
