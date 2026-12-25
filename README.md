# MajikProduct

[![Developed by Zelijah](https://img.shields.io/badge/Developed%20by-Zelijah-red?logo=github&logoColor=white&style=for-the-badge)](https://thezelijah.world) ![GitHub Sponsors](https://img.shields.io/github/sponsors/jedlsf?style=for-the-badge&label=Sponsors&link=https%3A%2F%2Fgithub.com%2Fsponsors%2Fjedlsf)

![npm](https://img.shields.io/npm/v/@thezelijah/majik-product) ![npm downloads](https://img.shields.io/npm/dm/@thezelijah/majik-product) [![Socket Badge](https://badge.socket.dev/npm/package/@thezelijah/majik-product)](https://badge.socket.dev/npm/package/@thezelijah/majik-product) [![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](https://opensource.org/licenses/Apache-2.0) ![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue)

**A typed product-domain model for pricing, costing, inventory, planning, and product-level financial estimates.**

MajikProduct extends [MajikSKU](https://github.com/jedlsf/majik-sku) and uses [MajikMoney](https://github.com/jedlsf/majik-money) for every monetary value. It gives applications one consistent model for an independently sellable product or offer, whether that offering belongs to an ecommerce catalog, a retail store, a digital marketplace, a service business, or a ticketing platform.

It is a domain library, not a hosted commerce platform. Your application remains responsible for persistence, customers, orders, payments, tax rules, forecasting algorithms, warehouses, and integrations.

## Install

~~~bash
npm install @thezelijah/majik-product @thezelijah/majik-money
~~~

For setup requirements and copy-ready examples, see the [Installation Guide](./INSTALLATION_GUIDE.md).

## Quick start

~~~ts
import { MajikMoney } from "@thezelijah/majik-money";
import {
  assertProductId,
  createMajikProduct,
  ProductType
} from "@thezelijah/majik-product";

const product = createMajikProduct({
  id: assertProductId("backpack-black-20l"),
  name: "Everyday Backpack — Black / 20 L",
  category: "Accessories",
  type: ProductType.PHYSICAL,
  price: MajikMoney.fromMajor("2500.00", "PHP"),
  attributes: {
    colour: "black",
    capacityLitres: 20
  }
});

product.setCostComponents([
  {
    id: "materials",
    name: "Materials",
    unitCost: MajikMoney.fromMajor("500.00", "PHP"),
    quantity: 1
  },
  {
    id: "packaging",
    name: "Packaging",
    unitCost: MajikMoney.fromMajor("35.00", "PHP"),
    quantity: 1
  }
]);

product.setInventory({
  tracking: "tracked",
  onHand: 25,
  reserved: 0,
  allowBackorder: false
});

product.setStatus("active");
product.assertValid();

console.log(product.price.toMajorString());   // 2500.00
console.log(product.unitCost.toMajorString()); // 535.00
console.log(product.unitProfit.toMajorString()); // 1965.00
~~~

A product ID is supplied by your application. The factory does not create IDs. The default state is draft and private, with empty attributes, costing, and planning collections and untracked inventory.

## What it provides

- **Product catalog data:** product identity, category, classification, SKU details, descriptions, photos, typed attributes, lifecycle, visibility, and optional family grouping.
- **Pricing:** base and comparison prices, quantity-based price tiers, and order-line price selection.
- **Costing:** caller-defined cost components and derived unit cost, unit profit, gross margin, and markup.
- **Inventory state:** tracked or untracked inventory, availability, reservations, backorders, stock adjustments, and fulfilment transitions.
- **Monthly planning:** separate sales forecasts and supply plans, normalized by calendar month.
- **Product-level financial estimates:** monthly revenue, cost of goods sold, gross profit, and net profit from forecasts, product costs, and explicit adjustments.
- **Versioned data exchange:** a strict V1 JSON envelope with explicit MajikMoney serialization and parsing.

## Common business uses

| Use case | How MajikProduct helps |
| --- | --- |
| Ecommerce and online catalogs | Keep product details, attributes, prices, costs, and lifecycle state in a typed model. |
| Retail and physical stores | Track aggregate stock, reservations, backorders, and replenishment plans. |
| Pricing and wholesale | Define quantity tiers and compare expected selling prices with unit costs. |
| Inventory and supply planning | Keep on-hand stock, forecast demand, and planned supply as separate data. |
| Sales and margin analysis | Derive product-level unit profitability and monthly estimates. |
| Digital goods, services, tickets, and subscriptions | Reuse the product model with built-in or application-defined product types. |

A product family ID is only a grouping key. It does not create a parent product or embedded variants. Create a separate MajikProduct for each independently sellable size, colour, edition, ticket tier, or other offer.

## Important boundaries

MajikProduct provides building blocks for an application; it does not replace the rest of the business system.

- Forecast values are supplied by your application. MajikProduct stores and validates forecasts; it does not predict demand.
- Inventory operations update aggregate counters only. There is no order-level reservation ledger, idempotency key, warehouse allocation, or multi-location stock manager.
- Monthly projections are estimates for one product. They are not company-wide cash runway calculations, cash-flow statements, accounting records, tax calculations, or actual sales.
- Taxes, discounts, returns, allowances, and operating expenses are explicit inputs. The library does not infer rates, policies, or compliance treatment.
- Currency conversion is never implicit. Money values participating in one product configuration must use its base-price currency.
- Persistence, authentication, authorization, synchronization, checkout, payment processing, and fulfillment integrations belong to the consuming application.

## Documentation

- [Installation Guide](./INSTALLATION_GUIDE.md) — install the packages and build common product workflows.
- [API Reference](./API_REFERENCE.md) — public entry points, class methods, contracts, and utilities.
- [Architecture](./docs/ARCHITECTURE.md) — model boundaries and module responsibilities.
- [Protocol V1](./docs/PROTOCOL.md) — serialized envelope, Money representation, and parsing rules.
- [Security Policy](./SECURITY.md) — vulnerability reporting and security boundaries.
- [Release Notes](./RELEASE_NOTES.md) — the 2.0.0 API and protocol changes.
- [Contributing](./CONTRIBUTING.md) — development setup and contribution checks.

## Package entry points

- **Root:** @thezelijah/majik-product
- **Focused product API:** @thezelijah/majik-product/majik-product
- **Utilities:** @thezelijah/majik-product/utils

Internal source paths are not supported package imports.

## Related projects

- [MajikSKU](https://github.com/jedlsf/majik-sku) — strongly typed foundation for building your own product, service, subscription, and catalog models.
- [MajikKey](https://github.com/Majikah/majik-key) — cryptographic identity and key management.

---

## License

[Apache-2.0](LICENSE) — free for personal and commercial use.

---

## Author and maintenance

Created and maintained independently by **Zelijah**.

- **GitHub**: [github.com/jedlsf](https://github.com/jedlsf)
  
- **Project repository**: [github.com/jedlsf/majik-sku](https://github.com/jedlsf/majik-product)
  
- **Personal website**: [thezelijah.world](https://www.thezelijah.world)

## Support

- For usage questions and ordinary bug reports, use [GitHub Issues](https://github.com/jedlsf/majik-product/issues).
- For security-sensitive reports, follow the [Security Policy](./SECURITY.md).