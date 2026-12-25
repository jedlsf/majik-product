# Contributing

Thank you for helping improve MajikProduct. Changes should preserve the package's typed domain boundaries, money handling, and public API stability.

## Before you start

- Read the [README](./README.md), [Installation Guide](./INSTALLATION_GUIDE.md), [API Reference](./API_REFERENCE.md), [Architecture](./docs/ARCHITECTURE.md), and [Protocol V1](./docs/PROTOCOL.md).
- Check existing issues and pull requests for related work.
- Keep changes focused. Discuss a new public capability or protocol change before implementing it.

## Development setup

Use a current Node.js release with npm. From the repository root:

~~~bash
npm ci
~~~

## Project structure

- src/index.ts is the package-root public facade.
- src/majik-product.ts is the focused product-domain facade.
- src/core/ contains internal product implementation modules.
- tests/unit/ contains runtime tests.
- tests/types/ contains compile-time public API tests.
- scripts/ contains package and documentation verification utilities.

Import dependency APIs only through their documented public entry points. Internal source paths are not supported package imports.

## Make a change

1. Keep the change limited to the agreed behaviour or documentation scope.
2. Add or update runtime tests for changed behaviour and rejection cases.
3. Add or update type tests when public types, generics, or exports change.
4. Add JSDoc to new public classes, constructors, interfaces, types, constants, and methods. Explain parameters, return values, important constraints, and thrown errors where relevant.
5. Update the README, API reference, installation examples, and protocol documentation when the public contract changes.
6. Do not introduce custom money types. Use MajikMoney for currency values and arithmetic.

## Domain rules

- A MajikProduct represents one independently sellable product or offer. familyId groups records; it is not a parent-product or embedded-variant relationship.
- The application supplies product identifiers. Do not generate identifiers inside the SDK.
- Keep tracked inventory, sales forecasts, and supply plans separate.
- Forecast and supply quantities may be fractional modelling values; stock quantities and stock transitions use safe integers.
- Quantity tiers apply to an order line. Monthly forecasts use a blended selling price or the base price.
- Money values in one product configuration must use the base-price currency. Never perform implicit currency conversion.
- Derived totals and projections are calculated on demand, not cached in mutable metadata.
- Do not add accounting, tax, order, warehouse, or persistence behaviour to this product-domain package.

## Verification

Run the checks from the repository root:

~~~bash
npm run typecheck
npm test
npm run build
npm run test:package
npm run check:docs
npm run check
~~~

The complete check runs type checking, Vitest, a build, a packed-package consumer test, and the local Markdown link audit. Do not report a check as passing unless you ran it against the changed tree.

## Pull requests

Describe the user-facing problem, the change, and any API or protocol implications. Include the commands you ran and their results. Call out breaking changes clearly. Keep code changes, generated files, and documentation changes within the agreed scope.

Do not include credentials, customer data, private keys, or other secrets in issues, commits, or pull requests.

## License

By contributing, you agree that your contributions are provided under the repository's Apache-2.0 license.