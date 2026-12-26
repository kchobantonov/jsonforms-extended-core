# Shared TypeScript core pilot18

The local archive `chobantonov-jsonforms-extended-core-0.0.0-pilot18.tgz`
has SHA-256 `463d89032d5891f044a9956f9a3d2205c47ac6d83ea147f09974e3c72a3633cc`.
The tests consume spec pilot27 behavior vectors from the installed package.

The shared numeric module supplies parsing, rounding, bounds and step
interpretation. An invalid authored step disables incremental changes while
manual numeric input remains available. React and Svelte use the same policy
and exercise their own input and table components through browser tests.

The full check passed all 128 tests, lint, format, type checking,
Fallow and the ESM and CommonJS package consumers. Production coverage was
95.56% statements, 90.84% branches, 98.43% functions and 97.17% lines. These
tests cover the package's pure decisions. Renderer test reports record
interaction evidence for the native components.
