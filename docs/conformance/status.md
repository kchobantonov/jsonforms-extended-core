# Shared TypeScript core conformance status

## Current release rehearsal

The full package check passed on the current first-release candidate. It ran 447 tests with the 85% coverage thresholds, checked ESM and CommonJS package entry points, and found zero Fallow clone groups. Changesets proposes 0.1.0.

Run `pnpm check` for fresh core tests, coverage and packed-entry checks. The renderer projects verify behavior against the installed spec separately.
