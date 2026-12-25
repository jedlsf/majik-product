# Release Notes

## 2.0.0

MajikProduct 2.0.0 establishes a redesigned, strongly typed product-domain model built on MajikSKU and MajikMoney.

### Product model

- One MajikProduct represents one independently sellable product or offer.
- Product IDs are supplied by the consuming application.
- Product families use an optional familyId grouping key; variants are represented as separate product records.
- Product types are extensible string literals, with built-in physical, digital, service, ticket, bundle, subscription, and other classifications.

### Product capabilities

- Typed attributes, product metadata, lifecycle, visibility, descriptions, SKU codes, and photos.
- Base pricing, comparison pricing, and quantity-based order-line price tiers.
- Caller-identified cost components and derived unit cost, unit profit, gross margin, and markup.
- Tracked or untracked inventory, aggregate reservations, backorders, and stock transitions.
- Separate monthly sales forecasts and supply plans.
- Uncached monthly product-level financial estimates with explicit scenario adjustments.

### Money and serialization

- MajikMoney is the monetary representation for product prices, costs, forecasts, and projection adjustments.
- Currency conversion is never implicit; values within one product configuration use the base-price currency.
- The versioned V1 product JSON envelope explicitly represents Money as a canonical DTO.
- Parsing validates the complete envelope and reconstructs live MajikMoney values.
- The legacy 1.x API and serialized format are unsupported; no automatic compatibility parser is provided.

### Package entry points

- @thezelijah/majik-product
- @thezelijah/majik-product/majik-product
- @thezelijah/majik-product/utils

See the [Installation Guide](./INSTALLATION_GUIDE.md) and [API Reference](./API_REFERENCE.md) for current usage.