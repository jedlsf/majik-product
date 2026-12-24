## Summary

Describe the change and the user-facing or maintainer-facing outcome.

## Scope

- [ ] Product model / MajikSKU integration
- [ ] Pricing
- [ ] Costing
- [ ] Inventory
- [ ] Sales forecasts / supply planning
- [ ] Financial modelling
- [ ] Protocol / serialization
- [ ] Public exports / package configuration
- [ ] Tests
- [ ] Documentation
- [ ] Security / resource limits

## Architecture and API review

- [ ] MajikProduct extends MajikSKU directly; shared behavior is not duplicated.
- [ ] Product identity remains one independently sellable SKU/offer per record.
- [ ] Product-family grouping does not introduce an embedded variant aggregate.
- [ ] Product types and custom generics remain strongly typed.
- [ ] No explicit or inferred any has been introduced.
- [ ] Internal implementation paths are not exposed as public imports.
- [ ] Public root, focused, and utils facades match package exports.

## Domain correctness

- [ ] All money values and calculations use MajikMoney.
- [ ] Currency compatibility is validated.
- [ ] Price-tier quantity boundaries and duplicate thresholds are tested.
- [ ] Cost component subtotals and unit costs are derived rather than stale caches.
- [ ] Inventory transitions preserve tracked/untracked and backorder invariants.
- [ ] Sales forecasts, supply plans, and stock are separate.
- [ ] Financial projections are derived and are not presented as actual accounting records.

## Protocol and compatibility

- [ ] Product schema version and MajikSKU base schema version are handled independently.
- [ ] Serialized product DTOs contain MajikMoney JSON rather than live class instances.
- [ ] Parser validates bounded input and rejects unsupported versions.
- [ ] Legacy MajikProduct 1.x compatibility has not been added accidentally.
- [ ] Protocol documentation and round-trip tests are updated.

## Tests and verification

- [ ] Focused Vitest tests added or updated.
- [ ] Compile-time type tests added or updated.
- [ ] Invalid-input and boundary cases covered.
- [ ] npm run typecheck — passed.
- [ ] npm test — passed.
- [ ] npm run build — passed.
- [ ] npm run check — passed.
- [ ] Package tarball/export smoke test — passed where package metadata or exports changed.

Do not check commands that were not actually run. Record blocked verification below.

**Verification output / blockers:**

## Documentation

- [ ] README and API reference match the implementation.
- [ ] Architecture/protocol/security/maintainer documents updated where relevant.
- [ ] Examples and links verified.
- [ ] Checklist and roadmap updated.

## Risk and compatibility

Describe behavioral, protocol, package, or dependency risks. State whether the change is deliberately breaking.

## Review notes

List areas that need special attention from reviewers.
