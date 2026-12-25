# Security Policy

## Supported versions

The V2 codebase is the active development line. The legacy MajikProduct 1.x implementation and its serialized data format are unsupported. The V2 package is not considered release-ready until its package verification and release review are complete.

## Reporting a vulnerability

Please do not publish an unpatched vulnerability in a public issue or discussion.

Use GitHub's private vulnerability reporting option on this repository's Security page when it is available. If private reporting is not enabled, contact the maintainer through the repository owner's GitHub profile and request a private disclosure channel before sharing exploit details.

Include the affected package version or commit, the relevant API or protocol surface, a minimal reproduction, impact assessment, and any suggested mitigation. Do not include real customer data, credentials, private keys, or other secrets in a report.

## Security boundaries

MajikProduct is an in-memory product-domain model and calculation library. It is not a database, transaction coordinator, order-management system, inventory ledger, payment processor, tax engine, or access-control service.

The implementation applies product-owned collection and value limits and reuses MajikSKU's bounded data-graph and serialization limits. Current product limits include 250 price tiers, 500 cost components, 512 sales forecasts, 512 supply plans, and 100 runtime capability registrations. Product family IDs and cost component IDs are limited to 256 characters, cost component names to 512, unit labels to 128, and cost/planning quantities to the safe-integer magnitude ceiling (fractional planning and costing quantities remain supported). Shared MajikSKU limits include a 2 MiB aggregate payload, nesting depth 32, and 512 object properties.

The V1 product parser validates plain records and bounded arrays, rejects accessors and unsupported fields, and reconstructs known monetary fields through MajikMoney. Capability arrays supplied through either the factory or direct constructor must be dense arrays of own enumerable data entries and cannot contain extra own properties. The MajikProduct constructor and prototype are frozen to prevent replacement of the package's methods; live product instances remain mutable through supported methods, and direct mutation of public metadata/settings fields is detected by validation and serialization boundaries rather than prevented by instance freezing. These checks do not replace application-level authorization, persistence controls, rate limits, transport security, or transaction-level concurrency protection.

All live monetary values use MajikMoney. Mixed-currency product state is rejected; currency conversion is not implicit. Monthly projections are estimates and must not be treated as actual accounting records.

## Disclosure coordination

The maintainer will assess a report, determine affected versions and severity, and coordinate a fix and disclosure timeline with the reporter. Please allow time for a fix to be reviewed before publishing technical exploit details.
