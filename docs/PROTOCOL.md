# MajikProduct Protocol V1

This document describes the versioned JSON representation returned by MajikProduct and accepted by its parser.

The protocol is a data interchange format. It does not serialize live runtime capability instances or calculated monthly projections.

## Version ownership

The envelope contains two independent versions:

- schemaVersion belongs to MajikProduct and is currently 1.
- baseSchemaVersion belongs to MajikSKU and is currently 1.

Both values are required and checked independently. They are not interchangeable. An unsupported value is rejected.

## Envelope

toJSON() returns the typed MajikProductJSON projection with this top-level shape:

~~~json
{
  "schemaVersion": 1,
  "baseSchemaVersion": 1,
  "__type": "MajikProduct",
  "__object": "json",
  "id": "coffee-beans-1kg",
  "slug": "coffee-beans-1kg",
  "name": "Coffee Beans — 1 kg",
  "category": "Coffee",
  "type": "physical",
  "status": "draft",
  "timestamp": "2026-01-01T00:00:00.000Z",
  "last_update": "2026-01-01T00:00:00.000Z",
  "metadata": {},
  "settings": {
    "status": "draft",
    "visibility": "private"
  }
}
~~~

The metadata object is populated with the required common and product-owned fields. The example above shows the envelope shape; the empty metadata object is not a valid complete product payload.

The root category, type, and status values must agree with their corresponding metadata/settings values. The parser rejects unknown envelope and metadata fields rather than silently ignoring them.

## Money representation

Every live MajikMoney value in the supported product metadata is represented by a canonical DTO:

~~~json
{
  "__type": "MajikMoney",
  "amount": "85000",
  "currency": "PHP"
}
~~~

The amount is an integer string expressed in minor currency units. The currency code must be supported by MajikMoney. The parser reconstructs values through MajikMoney; it does not convert currency amounts through JavaScript floating-point numbers.

Money-bearing fields include:

- metadata.pricing.basePrice;
- metadata.pricing.compareAtPrice, when present;
- metadata.pricing.tiers[].unitPrice;
- metadata.costing.components[].unitCost;
- metadata.planning.salesForecasts[].averageSellingPrice, when present.

Every live Money value in one product configuration must use the base-price currency. Mixed currencies are rejected.

## Product metadata

The metadata envelope contains:

- Shared SKU fields such as category, type, description, optional SKU code, and optional photos.
- Optional familyId grouping metadata.
- Bounded JSON-compatible product attributes.
- Pricing with a required base price and optional comparison price and quantity tiers.
- Costing with caller-identified cost components.
- Tracked or untracked inventory policy.
- Planning with separate monthly sales forecasts and supply plans.

Family grouping does not create a parent-child variant structure. Runtime capability objects are not part of the protocol.

## Serialization

- toJSON() returns the typed V1 data-transfer object and explicitly projects each supported Money field.
- serialize(space?) validates the product and returns bounded JSON text.
- serializeMajikProduct(product, space?) is the named package helper for serialization.
- Calculated projections and scenario adjustments are not persisted in the product envelope.

The serializer does not include live MajikMoney instances, Decimal internals, or runtime capability instances.

## Parsing

parseMajikProductJSON(input) and its alias parseFromJSON(input) accept JSON text or a plain data object.

The parser:

1. Bounds JSON text before parsing it.
2. Checks the input graph without executing caller-provided getters.
3. Rejects cycles, unsupported values, sparse or accessor arrays, symbol keys, and unsupported fields.
4. Requires the MajikProduct type and JSON markers.
5. Requires both supported schema versions.
6. Validates known envelope, metadata, settings, pricing, costing, inventory, and planning shapes.
7. Checks Money DTO shape, canonical amount strings, and supported currency codes.
8. Reconstructs each supported Money field as a live MajikMoney instance.
9. Creates a MajikProduct and runs inherited and product-specific validation.

An object input must use the same wire DTO shape as JSON text. A live MajikMoney instance is not accepted as a substitute for the Money DTO in a protocol object.

## Unsupported data and compatibility

The parser rejects unsupported future product or base schema versions, unknown fields, malformed Money values, and invalid product state.

The legacy MajikProduct 1.x serialized shape is not supported. There is no automatic 1.x parser or migration. Applications that hold legacy data must build and test an explicit migration before supplying that data to the V1 parser.

## Protocol consumers

Applications should persist the serialized text or DTO in their own storage layer and retain responsibility for database transactions, access control, audit history, concurrency, transport security, and schema migration policy.