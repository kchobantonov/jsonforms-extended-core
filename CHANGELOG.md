# @chobantonov/jsonforms-extended-core

## 0.1.0

### Minor Changes

- 408b37c: Resolve the data schema dialect from an explicit declaration or a form-wide default.
- 4a9e18a: Share the declared dynamic UI types, own-property path grammar and path template formatting.
- c2a2ebc: Resolve responsive sizing overrides against a horizontal layout's logical content-box size.
- 6102adf: Project individual validation diagnostics onto isolated literal control roots without changing the document's error list. Adapters retain their own additional property placement and validation caches.
- 6102adf: Share scoped array item-action placement across renderer adapters. Preserve the first authored Slot, omit equivalent default buttons and report invalid or duplicate placement.
- 4a9e18a: Share model-specific JSON Schema registration and reference rebasing for Monaco across renderer adapters.
- 6102adf: Add an optional ICU MessageFormat 1 subpath with bounded syntax parsing, typed arguments, locale-before-source lookup and separate grammar and number-formatting locales. Preserve existing localization APIs and keep formatted output final plain text.
- 4a9e18a: Share editor content, image sources, temporal bounds and offset checks, composite summaries,
  property names, signature eligibility, branch feedback, form layout identity and resource host
  contracts across TypeScript renderer projects. Expose the release rehearsal
  as an optional Node entry.
- 408b37c: Add a framework-independent remote collection browser with paging, retry, cancellation and trusted source lookup. Share isolated page projection, paging and host action ownership between renderer adapters.
- e07a7cf: Expose registry capability checks for remote collection presentations before starting a provider request.
- 6102adf: Restore the last settled resource snapshot when an active provider read
  rejects with a platform AbortError. Initial reads return to idle and a
  cancelled retry preserves its previous sanitized error.
  
  Expose `ResourceInteractions.canRefresh()` so an authorized first read can
  be refreshed after cancellation without enabling an unattached command.
- 4a9e18a: Share the resource choice picker target validation used by React and Svelte.
- 4a9e18a: Share the CEL text profile, localization functions and expression binding policy. The renderer supplies its CEL runtime.
- 6102adf: Expose the portable color parser, channel conversions and serializer for
  renderer adapters. Keep picker state and field translations in the adapters.
- 4a9e18a: Share dependency discovery, safe immutable environment snapshots and bounded array traversal for dynamic UI adapters.
- 4a9e18a: Share dynamic overlay and resource-parameter resolution. Pass the expression evaluator in from the renderer adapter.
- 4a9e18a: Share dynamic UI memoization and form-local resolution caching contracts. Renderer adapters supply their expression runtime readiness and equality policy.
- 6102adf: Introduce shared layout sizing, choice policies, diagnostics, locale lookup, scoped composition and authorized external-resource session helpers for renderer and editor adapters.
- 4a9e18a: Share Markdown text parameter boundaries and the typed annotation option. Renderer adapters keep their own parser and rendered elements.
- 6102adf: Share decimal parsing, numeric bounds and step resolution across TypeScript renderer adapters. An invalid authored step disables stepping while retaining numeric input.
- 4a9e18a: Share the signature canvas, PNG checks and pen contract across renderer adapters.
- ad40a6d: Preserve authored table positions in conditional and dynamic UI schema projection and validate native body cell spans.
- e07a7cf: Support numeric TableLayout column counts, direct child spans and ordered
  child recovery for malformed table geometry.
- 6102adf: Share validation visibility filtering, literal JSON Pointer targets and structured summary selection across TypeScript renderer families.
- 4a9e18a: Share Web Component document font registration, stylesheet imports and custom style ownership through the browser-only webcomponent entry.

### Patch Changes

- fdf2a93: Expose the shared schema check used to distinguish Boolean constant constraints from authored choice lists.
- 7e29369: Preserve enclosing values across branch changes while committing selected branch constants. Encode dynamic URL template components and preserve whole destinations.
- e07a7cf: Validate composed-array placement before filtering hidden regions. Retain the
  authored shell and suppress its pagers while its item region is hidden.
- 86b3d5d: Reject non-string dynamic Control scopes individually. Preserve the scope from the current evaluation and apply independent updates such as read-only state.
- 53018a5: Recover valid editors from malformed table structures, apply valid responsive and Slot sizing overrides, hide paging actions with composed items, and select a supported fallback data dialect.
- 4a9e18a: Share the extended Ajv transform keyword and its generated validator transforms.
- 4a9e18a: Share array choice matching, selection, limits and item diagnostic routing.
- 4a9e18a: Share CEL text parameter resolution, escaped template substitutions and diagnostics.
- 4a9e18a: Share conditional schema discovery, projected properties and requiredness, diagnostics and immutable snapshot caching.
- 4a9e18a: Share destructive-change confirmation policies and their catalog and operation types.
- 4a9e18a: Share the reference cron parser, formatter and picker state for the six-field profile.
- 4a9e18a: Share editor detail resolution across renderers while preserving JSON Forms registry and generation semantics.
- 4a9e18a: Share editor detail adapters while preserving upstream registry and GENERATE semantics.
- 4a9e18a: Share Markdown profile, typography, interpolation and author diagnostic policies.
- 4a9e18a: Share mixed-value schema projection for a selected type.
- 4a9e18a: Share registration defaults, registry snapshots and their TypeScript options.
- 4a9e18a: Share the exact decimal slider grid, bounds and provisional position policy.
- 4a9e18a: Share structural dynamic UI projection and resource declaration and presentation policies.
- 4a9e18a: Share interpolation syntax, namespace projection and the bounded dynamic CEL runtime adapter.
- 4a9e18a: Share host URL policy for links and images, including relative authorities and the separate image data permission.
- 4a9e18a: Share Bulgarian validator message localization without depending on a specific validator package.
- 6102adf: Add a framework-independent helper for resolving a boolean option from local
  authored UI options, host configuration and the documented default.
