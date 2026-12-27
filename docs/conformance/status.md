# Shared TypeScript core conformance status

## Shared renderer cleanup

Resource-choice target validation and Monaco model schema registration
now have framework-independent implementations. Monaco adapters retain
their component lifecycle and provide only the language service contract.
The core also owns the dynamic path grammar, immutable environment projection,
descriptor evaluation, overlay resolution and shared types. CEL profiles
and Markdown parameter and annotation policies accept parsers from the
consuming renderer. The optional browser entries share canvas rendering and
document font registration. The shared runtime also owns Bulgarian validator
messages, exact slider grids, cron parsing and picker state, URL policy, and
mixed-value schema projection. Shared CEL templates, conditional fields,
editor details and custom-element defaults use small framework adapters. The
core also verifies temporal text in the entered offset and shares signature
eligibility across the renderer registries. AG Grid row navigation and
composite summary label resolution also share the same policy.

Core lint, formatting, types, packed ESM and CommonJS consumption, and
Fallow passed with 446 tests. Coverage measured 95.42% statements, 91.11%
branches, 97.47% functions and 97.45% lines. The consumer projects track
mounted results for each extraction independently.

## Standalone baseline

All 169 tests passed using the [test-only fixture snapshot](../../README.md#getting-started). The React and Svelte source comparisons matched Group, row and default Spacer results. These comparisons do not mount renderers.

## Installed 151-case spec checkpoint

The full local check passed on the 151-case spec pin. All 167 tests passed.
Coverage reached 96.17% statements, 92.39% branches, 99.55% functions and
97.75% lines. Lint, formatting, types, packed ESM and CommonJS consumption,
and Fallow passed. The spec pin is a development dependency. The runtime
dependency graph is unchanged.
[Complete local check](https://github.com/kchobantonov/jsonforms-extended-core/blob/408b37c147c67a3a729bd6e8f9bf5895575a760c/docs/implementation-evidence/installed-151/check.log.gz)

## Verified checkpoint

The 145-vector release rehearsal passed 157 tests, Fallow, and packed ESM
and CJS consumers. Toolkit coverage measured 95.53% statements, 90.56%
branches, 98.65% functions and 97.16% lines. The frozen offline install
changed only the spec test dependency. React, Svelte and Vue use the local
color-profile core archive.
Release rehearsal · [Input hashes](https://github.com/kchobantonov/jsonforms-extended-core/blob/408b37c147c67a3a729bd6e8f9bf5895575a760c/docs/implementation-evidence/release-review/category-reference-inputs.sha256) · [Color parity](https://github.com/kchobantonov/jsonforms-extended-core/blob/408b37c147c67a3a729bd6e8f9bf5895575a760c/docs/implementation-evidence/color-profile/README.md)

## Next checkpoint

Pin the approved published spec, verify a clean checkout and review the initial repository and release destinations. [Release review](https://github.com/kchobantonov/jsonforms-extended-spec/blob/master/review/release-readiness.md#shared-core-first-release)

See the [checkpoint history](checkpoint-history.md) and [implementation plan](implementation-plan.md).

## Shared collection policy

React and Svelte consume the candidate archive for page projection, local
and remote pagination, and action ownership. The shared package passed 178
tests, Fallow, and packed ESM and CommonJS consumers. Production coverage
was 95.94% statements, 91.45% branches, 98.87% functions, and 97.59% lines.
The initial release candidate is 0.1.0.
