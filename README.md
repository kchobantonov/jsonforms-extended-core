# JSON Forms Extended Core

Shared TypeScript policies and utilities for extended renderer families and visual editors.
The package provides tree-shakeable ESM and CommonJS entry points and runs without a browser. The host owns
its JSON Forms core, validation, visibility rules, rendering and translations.
The public API uses structural UI element inputs. The core and layout entries
need no JSON Forms runtime or registration. The optional ICU entry loads the
FormatJS parser. A host can edit standard forms with its own renderer registry.

## Getting started

Build locally with Node 22 or newer and pnpm 10.28.2. Run `pnpm install --frozen-lockfile`,
`pnpm check` and `pnpm pack`. Install the resulting archive in a test consumer.
The first minor release is pending. Tests use a snapshot of the
[spec conformance fixtures](https://github.com/kchobantonov/jsonforms-extended-spec/tree/9c2e96fa2be29abaa7f0920bddecb952942cd696/conformance)
in `test/fixtures`.
These files stay outside the published package. Once spec 1.4.0 is available,
pin it as a development dependency, switch the test imports back to the
published fixtures and remove the snapshot. See
sections 6–9, 18, 31 and 32 of
[the extended specification](https://github.com/kchobantonov/jsonforms-extended-spec/blob/master/docs/spec.md).

```ts
import {
  createLayoutContext,
  resolveGap,
  resolveGridColumns,
  itemSizing,
} from '@chobantonov/jsonforms-extended-core/layout';

const view = createLayoutContext();
const heading = { type: 'Label', text: 'Notes', slot: 'header' };
const field = {
  type: 'Control',
  scope: '#/properties/notes',
  options: { layout: { span: 4 } },
};
const group = { type: 'Group', elements: [heading, field] };
const { body } = view.groupRegions(group);
const originalIndex = view.layoutChildKey(body, 0); // 1
const options = { gridColumns: 8, gap: 0 };
const grid = resolveGridColumns(options, undefined);
const gap = resolveGap(options, undefined, 'row');
const { style, diagnosticEntries } = itemSizing(body[0], 'row', grid, gap);
```

Allocate one context per mounted form or isolated preview. Treat inputs and
cached results as immutable. Replace changed nodes and arrays on edits.
For conditional filtering, pass the source array, new children and retained
indices to `retainLayoutPositions`, then call `retainLayoutAuthor(source, next)`
on the parent before partitioning. For an overlay copy use `inheritLayoutAuthor`.
Keep all producers and consumers on the same context. Discard it at unmount.
Preserve ordered occurrences even when a child object appears twice.

Use the resolved grid and gap when calculating spans. The portable gap is 16
on both axes. Leave the optional spacing override unset for portable layouts.
Pass vendor minimum widths as the second argument to `resolveMinItemWidth`.
Adapters validate supported CSS dimensions, apply style objects through their
framework, and localize diagnostics using the returned codes. Never serialize
style or occurrence metadata into an edited form.

## Choice and localization decisions

Use the shared clearability and restriction resolvers with the authored local
options and authored host configuration, before upstream defaults can obscure
the distinction between an absent option and an explicit false. Keep actual
typed selection values, including unsupported imported values, and dispatch
one explicit change when the user clears or selects a choice.

Use `localeCandidates` to derive the RFC 4647 lookup sequence and
`lookupLocalizedMessage` to resolve every key independently. For a
renderer-owned key supply form catalogs first and renderer catalogs second.
For authored text supply the form catalogs alone. The result exposes its
matched locale and source index. Adapters own message formatting, ICU support,
optional probes and requested-locale number/date presentation.

## Dynamic path templates

Use `dynamicPath` to resolve the restricted own-property grammar in an
already prepared environment. `renderDynamicPathTemplate` expands those
paths to scalar text. Each adapter owns expression evaluation, data
projection, permissions and cache lifetime.

## Resource choice targets

Use `resourceChoiceTargets` for an opted-in resource picker and
`resourceInteractionChoiceTargets` when it supports loading more choices.
Both the renderer and host still approve the exact targets.

## Scoped composition

`expandComposedArrayShell` expands visible item occurrences into sibling
fragments before layout allocation. Supply stable item identities from the
collection owner, the item's resolved detail, a registered template resolver
and current visibility. Inspect the diagnostic and use the standard shell
when placement is invalid. Preserve each fragment's original data path,
schema, owner and root form context when dispatching it.

For each resolved item call `placeItemActions(detail, defaults, implicit)` with
the translated, permitted Button elements. Dispatch the returned `detail` and
render the returned `actions` beside it in the implicit shell. The first
`jsonformsExtended.array.itemActions` Slot owns the group and its sizing.
Equivalent authored commands suppress generated buttons. Use `buttonCommand`
for the same command ID at dispatch. An explicit action takes precedence,
a script prevents name fallback, and labels never supply an identifier. Report returned
diagnostics and continue to guard mutations at the live collection owner.

`expandCollectionRegions` handles independent object-property and tuple-tail
section and pager placements. Its result records successful placements so
native adapters can retain the existing section at its ordinary position
when authored placement is missing or invalid. Keep a shared pager state
and reuse the native property-name, rename, confirmation and tail editors.
The adapter dispatches reserved commands at the trusted live occurrence and
rechecks permissions, boundaries, drafts and identity before applying changes.

## Authorized external resources

Allocate a `ResourceSession` per independent form using an explicit host
authorization callback. It owns query sharing, cancellation, limits and
atomic snapshots. Every attachment and reload is authorized before cached
results are exposed. The host supplies source and policy revision, a partition
covering tenant/principal and result-affecting context, canonical authorized
parameters, transport and result validation. Use safe public provider errors
only. Release bindings as their logical owners deactivate and replace the
session when authorization changes.

When a provider cancels an active read independently, reject `load` with
the platform `AbortError` (for example, a default aborted signal's
`reason`). The session restores the last settled snapshot, including any
prior sanitized error, or returns to idle on a first read. Other errors,
including timeouts, follow normal error handling. Custom transport adapters
should translate their own cancellation type at the provider boundary.
An old request cannot cancel a replacement.

Use `ResourceInteractions.canRefresh()` when enabling an authorized Refresh
command. A cancelled initial read can still have an attached query while
missing inputs, denied access, debounce and disposal cannot. The command
must still check the host policy. The session reauthorizes on every refresh.
Custom bindings without `canRefresh` retain the non-idle fallback.

Wrap a binding with `ResourceInteractions` for the optional search and paging
profiles. Provider-defined input validators and navigation plans keep
declarative and interaction parameters independent. A changed search cancels
obsolete requests before debounce. Accumulating providers return their
complete current result in the explicit `accumulate` envelope profile;
numbered providers return replacement pages with `replace`. Both can return
`{ data, hasMore, total }`, where total can be null or omitted. The provider
owns cursor calculation, stable ordering and deduplication, and its
authorized query key covers every result-affecting input.

Adapters provide native UI, lifecycle scopes, event validation, host command
permission checks and typed presentation target allowlists. Resource results
never become executable UI schema or mutation policy. Preserve saved form
selections independently of current result membership.

## Verification and release

`pnpm check` runs Vite+ lint, formatting checks, strict TypeScript, tests,
coverage with separate 85% floors for every reported metric, library build, publint, a packed TypeScript and Node consumer, and Fallow
dead-code and duplication checks. Use `pnpm format` and `pnpm lint:fix` for fixes.
After building, `pnpm test:adapters` compares pure functions in trusted sibling
React and Svelte source checkouts. It logs the default Spacer difference.
This optional comparison does not mount renderers. Before publishing, pilot
two consumers and verify omitted headings, focus, drag and drop, undo and
preview through their actual adapters.

Use `pnpm changeset` for public changes. On master, changes to .changeset
trigger a version PR. Merging that PR runs checks, publishes to npm and
creates the GitHub release. Configure GitHub Actions PR creation and the
NPM_TOKEN secret in the repository before enabling publishing.

The initial extraction adapts MIT-licensed Group and sizing helpers and
tests from jsonforms-svelte ce9957fb and compares them with
jsonforms-react-renderers 0397efc. See LICENSE.

## Optional ICU MessageFormat 1 catalogs

Import `compileIcuMessage` and `createProfiledCatalogLookup` from
`@chobantonov/jsonforms-extended-core/icu`. The separate entry uses the
[FormatJS ICU parser](https://formatjs.github.io/docs/icu-messageformat-parser/)
for syntax, then validates the portable subset and uses `Intl.PluralRules`
and `Intl.NumberFormat` for the two locale roles. The original localization
entry remains independent of the optional parser.

```ts
import { compileIcuMessage } from '@chobantonov/jsonforms-extended-core/icu';

const message = compileIcuMessage(
  '{count, plural, one {# choice} other {# choices}}',
  { count: 'count' },
);
message.format({ count: 2 }, 'en', 'fr-CA'); // 2 choices
```

Supply source-ordered catalog record lists to `createProfiledCatalogLookup`.
Each record contains `locale`, `messages` and an optional `profile`. The
lookup result identifies the matched locale and source. `formatted: true`
means final plain text; pass it directly to a text surface without CEL,
Markdown, URL or code processing. Ordinary catalog entries return unchanged
text with `formatted: false`. Unsupported or invalid entries produce a
value-free diagnostic and leave further candidates eligible.

The implementation limits patterns to 8,192 UTF-16 code units, the parsed
AST to 1,024 nodes and 16 nested levels, formatted output to 65,536 code units
and the compile cache to 128 entries per lookup. A declared type contract
validates every branch at compile time; argument values are read only from
own data properties and only as required by the selected branch.

## Dynamic UI

Pass the authored element, immutable inputs and an expression evaluator to
`resolveDynamicUi`. Use `evaluateDynamicResourceParams` to evaluate resource
parameter leaves at the authorized invocation boundary. The shared resolver
applies declared resource-target permissions before writing an effective UI
property and retains descendant descriptors for later dispatch. The renderer
owns the expression runtime and supplies its readiness signal. Keep one
`createDynamicUiCache` per form and one resolver per mounted occurrence.

## Localized text and Markdown

Use `createCelTextAdapter` with the renderer's CEL environment constructor.
This shares the text profile's numeric and temporal formatters, URI component
encoding and locale-scoped interpretation. The renderer supplies the CEL
engine and form translator.

Use `markdownTextParams` with the renderer's parser to map annotated source
ranges to original Markdown text tokens. Render the original tokens and
apply the target's URL policy and native markup. The core shares the
annotation policy and offsets.

## Signature capture

The optional `/signature` entry shares the browser canvas surface, PNG checks
pen options and file-schema exclusion. The renderer owns the drawing session, authorization, storage,
focus and markup. The default package entry remains usable without DOM types.

## Web Component fonts

The optional `/webcomponent` entry shares document-level font registration.
Call `createWebComponentFonts(namespace)` once per element. Update it with the
element's owner document and bundled and custom styles. Dispose it when the
element disconnects. Styles shared by multiple elements keep their document
scope and cascade position until their last custom owner disconnects.

## Isolated editor diagnostics

Use `createMonacoSchemaRegistration` with one model URI per editor. Its
structural `MonacoSchemaDefaults` input accepts the JSON language defaults
without a runtime dependency on Monaco. Update the registration when the
schema changes and clear the registration on disposal.

`projectValidationError(error, pointer, placement)` consumes an encoded JSON
Pointer and returns one diagnostic relative to that editor, or `undefined`
for an unrelated path. The empty pointer names the document root. The pointer
`/` names an empty member. A missing property can be reported on its parent
by `required` or `dependencies`. The projected local root clears the missing
member parameter. Choose `'field'` to do the same for `additionalProperties`
or `'container'` to keep that message on its parent. Neither choice changes
the document diagnostics or performs validation. Cache and index lists in
the adapter when many controls share the same validation result.

## Validation summaries

Use `displayableValidationErrors` to apply validation visibility while retaining
host diagnostics. `validationTargetPointer` resolves member-level errors using
literal JSON Pointer segments. `selectValidationSummary` selects each eligible
diagnostic occurrence under the bound scopes, even when scopes overlap. Renderer
adapters provide the JSON Forms translators, active UI-schema labels, and native
disclosure and focus handling.

## Remote collection browsing

Use `createCollectionBrowser` with a host-registered `CollectionProvider`.
The controller holds one page and requests a bounded field projection. Dispose
it when the collection becomes inactive. The provider owns authorization and
transport. Snapshots belong to the presentation layer and stay out of form data.

### Remote page presentation

Use `collectionPageSize`, `collectionPageControl`, and
`collectionPageSchema` to prepare an isolated read-only form. Use
`collectionPageData` to project the requested fields and
`collectionPageView` for the current page, navigation and host Add/Edit
callbacks. A retained edit callback cannot act on a page that has since
changed or been disposed. The host still owns data access and record forms.
