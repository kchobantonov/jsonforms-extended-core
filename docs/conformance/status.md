# Shared TypeScript core conformance status

## Current release rehearsal

The full package check passed on the current first-release candidate. It ran 447 tests with the 85% coverage thresholds, checked ESM and CommonJS package entry points, and found zero Fallow clone groups. Changesets proposes 0.1.0.

Run `pnpm check` for fresh core tests, coverage and packed-entry checks. The renderer projects verify behavior against the installed spec separately.

## TableLayout

Shared core tests cover table header and body projection, retained span
footprints, dynamic children, native span bounds, and overlap rejection.
The renderer checkouts use the local `0.0.0-table-structure` archive for
this development change. The archive comes from the built package via
`pnpm build && pnpm pack`; use the filename pinned in the renderer
workspaces when staging the archive beside the core checkout.

Mounted renderer evidence and REST Demo verification are recorded in
the spec repository's TableLayout review.
