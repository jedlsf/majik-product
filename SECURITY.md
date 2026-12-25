# Security Policy

## Supported code line

The current package line in this repository is 2.x. The legacy 1.x implementation and serialized data shape are not supported, and no automatic 1.x migration is provided. Check the package version you installed and the repository's release history when assessing an affected deployment.

## Report a vulnerability

Please do not publish an unpatched vulnerability, exploit details, credentials, customer data, private keys, or other secrets in a public issue or discussion.

Use GitHub's private vulnerability reporting feature on this repository's Security page when available. If private reporting is unavailable, open a minimal public issue asking the maintainer to arrange a private disclosure channel; do not include exploit instructions or sensitive data in that issue.

A useful private report includes the affected package version or commit, the relevant API or protocol surface, a minimal reproduction, the potential impact, and any suggested mitigation.

## Security boundaries

MajikProduct is an in-memory product-domain model and calculation library. It is not a database, transaction coordinator, order-management system, inventory ledger, payment processor, tax engine, authentication service, or access-control system.

The implementation applies product-owned collection and value limits. These include up to 250 price tiers, 500 cost components, 512 sales forecasts, 512 supply plans, and 100 runtime capability registrations. Product family IDs and cost component IDs are limited to 256 characters, component names to 512 characters, and unit labels to 128 characters. Shared MajikSKU limits also apply to data graphs and serialized payloads.

The V1 parser validates bounded plain-data structures, rejects unsupported fields and unsafe object shapes, verifies both product and MajikSKU base schema versions, and reconstructs known monetary fields through MajikMoney. Runtime capability instances and derived financial projections are not serialized.

The constructor and prototype are frozen against replacement. Product instances remain mutable through supported, validated methods. Direct writes to public metadata and settings are not an authorization boundary; applications must validate before trusting data received from outside their own process.

All live monetary values use MajikMoney. Mixed currencies within one product are rejected; conversion is never implicit. Monthly projections are estimates and must not be treated as actual accounting records.

These protections do not replace application-level authorization, persistence controls, input validation at system boundaries, rate limiting, transport security, or transaction-level concurrency protection.

## Disclosure coordination

The maintainer will assess the report, identify affected versions and severity, and coordinate a fix and disclosure timeline with the reporter. Please allow the issue to be reviewed and mitigated before publishing technical exploit details.