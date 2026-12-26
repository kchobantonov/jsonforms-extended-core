# Local core pilot19b

The [inputs and local archive](inputs.sha256) identify the shared
`projectValidationError` helper. The helper operates on one diagnostic
and an encoded pointer. It does not index errors, own a cache, choose
a renderer or validate the data again.

The full check passed all 132 tests, lint, formatting, type
checking, Fallow and both packed consumer checks. V8 coverage measured
95.64% statements, 91.02% branches, 98.45% functions and 97.22% lines.
The first pilot19 consumer surfaced a declaration generation error caused
by an inferred private type. The corrected pilot19b archive emits declarations
for a consumer re-exporting the result in ESM and CommonJS. Its runtime
entry files match pilot19 byte for byte.

React keeps its cached index and legacy dotted-path fallback. It projects
additional property errors onto fields. Svelte leaves these errors on the
container. Both rebase missing-property errors for literal names. Consumer
test records live in the respective renderer repositories. This core check
makes no claims about bundled Web Components or other adapters.
