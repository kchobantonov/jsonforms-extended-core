# Shared TypeScript core checkpoint history

Historical working checkpoints retained for reproducibility. The [current status](status.md) identifies the latest verified scope.

This log also retains cross-project rollout history that concerned the shared fixture or package pin.

## Implementation progress

A pilot is a pinned working snapshot and its test evidence. Its number records a
checkpoint. For a release, reconcile one current evidence set for every claimed
renderer set, platform and delivery mode against the [verification gates](https://github.com/kchobantonov/jsonforms-extended-spec/blob/master/docs/conformance-verification.md).
The separate R14 pilot investigates validator replacement.

## Renderer set results

Each row needs its own [evidence](https://github.com/kchobantonov/jsonforms-extended-spec/blob/master/docs/conformance-verification.md#independent-registry-evidence).
Split rows by claimed platform and registration mode as runs begin. Reconcile
the list with shipped registries at each baseline. Unknown coverage means
no qualifying measurement has been reviewed.

## Current implementation checkpoint

- Shared core passed the full local check with 20 tests and the required
  coverage thresholds. Added CommonJS packaging after the built React
  driver revealed a missing require export.

- R13 clear-action defaults are specified and portable behavior inputs
  added. Renderer integration and visual evidence are still pending.

## Layout identity, editor and example checkpoint

- The shared core now separates dimension validation, container sizing, item
  sizing and types. The split preserved all four measured coverage rates.
  Consumers use its typed layout context factory through compatibility exports.

## Choice clearing and example checkpoint

- The kitchen sink opts employment cards and development-interest checkbox
  groups into clearing without adding separate examples. The new behavior
  vectors and kitchen sink tests passed all 225 targeted spec checks.

- No renderer-set conformance claim has been made for this checkpoint.

## Shared choice policy and grouped example navigation checkpoint

- The resource provider and customized composition integration are the next
  implementation milestones. Their fixtures are available in the catalog;
  the current demo screenshots do not establish those capabilities.

## Resource runtime foundation

- Added a framework-independent, per-form query pool in the shared core.
  It authorizes before cache access, canonicalizes and copies JSON input,
  shares equal authorized queries, keeps logical observers independent,
  publishes atomic snapshots, aborts released requests and rejects obsolete
  completions. Errors exposed to renderers are fixed safe messages.

- Seven deterministic resource unit tests passed, including A→B→A,
  same-query sharing, refresh failure, successful null, concurrent request
  limits, revocation and timeout. With the 24 earlier core tests, all 31 pass;
  overall coverage is 95.78% statements, 92.01% branches, 100% functions and
  98.17% lines.

- The shared core resource module is under active development. The Svelte
  dispatch lifecycle, scoped alias resolution, typed overlay policy and native
  reviewer picker remain to be wired. The unit tests are evidence for the
  query lifecycle only; no resource conformance profile has run yet.

## Svelte shadcn resource pilot

- The shared core now also guards typed resource overlay targets, rejects
  declaration mutation through aggregates and accepts an optional trusted
  provider mapping to safe public error messages. The core's 34 tests passed
  with 95.99% statements, 92.37% branches, 100% functions and 98.12% lines at
  the preceding policy checkpoint. Fallow's two unused-member findings were
  resolved and its dead-code check reran successfully. The latest local
  resource archive is in the Svelte workspace; React and the editor remain on
  the earlier layout/choice archive until their resource integration.

## Native Svelte composed array pilot

- Added RFC 4647 lookup and per-key locale-before-source selection to the
  shared core. Svelte's coordinated catalog translator uses it for renderer
  messages and no longer reports missing optional description and validation
  probes as author errors. The 13 catalog tests and 41 focused common
  locale, identity and form-core tests passed.

- The shared core's current coverage is 95.95% statements, 91.33% branches,
  100% functions and 98.29% lines. Fallow's dead-code scan passed. These
  checkpoints cover the tested modules, not complete renderer-set coverage.

## Cross-platform resource and composition checkpoints

- Core pilot11 passed 53 tests, with 94.61% statements, 89.20% branches,
  97.69% functions and 96.82% lines. Fallow dead-code scan passed. Further
  shared region and authorization improvements are being verified.

## Expanded portable-suite checkpoint

- Shared TypeScript core pilot13 passed all 60 tests and full local quality
  gates, including Fallow, packed consumer and adapter source comparisons.
  Coverage is 94.35% statements, 89.42% branches, 97.84% functions and 96.54%
  lines. The local release archive remains unpublished.

No renderer set has reached the complete conformance and coverage gates yet.

## Complete portable renderer interaction checkpoint

The 52/52 interaction result is a milestone. The separate behavior vectors,
renderer metadata, optional localization support, packed registrations,
full test suites and all production-code coverage gates remain necessary
for the complete conformance claim.

## Runtime integration and recursive-schema checkpoint

- Shared core pilot15 passed 67 tests with statements/branches/functions/lines
  above 85% (94.68/90.10/97.93/96.80 respectively). Item-action placement now shares the Button action/name
  precedence with the renderer adapters. Consumer repins are in progress.

- The 57-example catalog includes grouped kitchen-sink panels and separate
  resource interaction and composed region examples. Native demo updates
  and full example verification are part of the remaining consumer gates.

- React repeated all 140 extended/base portable comparisons on core15 and
  verified the current example catalog through both built demos. Lit repeated
  52 cases for each family through both standalone and packed entry points.
  Kotlin reduced its duplication scan from 220 blocks to 149 and passed its
  baseline comparison with zero new blocks. All targets still need their
  complete applicable-case evidence before a full claim.

- Core15 React passed 4,251 public tests, full build and packed gates, and
  independent owner-map coverage with zero missing source maps. The combined
  and individual native/shared metrics for both families exceed 85%. Remaining
  work is the pilot7 targeted refresh and complete applicable-case inventory.

- Spec pilot7 archive `chobantonov-jsonforms-extended-spec-1.3.0-working-pilot7.tgz`
  SHA-256 `75d2b9bd6245bef0eefc115cbcb7dc563f68cbf5963d1a875661a68594e24493`
  updates the two behavior vectors, reference lifetime and grid-boolean guidance
  and the translated kitchen-sink Demo guide. The interaction suite remains
  byte-for-byte identical (SHA-256
  `f4ce4f6e204d09aa430fa07f237a8f3d984600d4cc2f93962ba1489a597829b6`).
  Refresh consumer evidence for changed fixtures after their active runs finish.

- Spec pilot8 archive `chobantonov-jsonforms-extended-spec-1.3.0-working-pilot8.tgz`
  SHA-256 `e45caf69038ce7e8bc2d7c53acc827682162e2f2ee258c48ee87b0b9c8b57593`.
  Suite SHA-256 `a556196015133a7e7b8ec71bd0d4238b597b934fa654b7d245fbbc04a0eebd68`.
  Five Markdown cases remove the obsolete dynamicValues namespace member;
  the expected outputs remain the same. The allOf discovery case removes an
  undeclared unrelated Control and preserves the unmodeled input value. The
  eligibility vector uses an explicit CEL integer conversion to verify a
  successful compound expression with no named marker. `pnpm check` passed
  and the regenerated example package includes the latest kitchen-sink guide.

- Core pilot16b introduces the optional ICU profile via a separate `./icu`
  entry using the FormatJS parser, with typed arguments, bounded syntax and
  output, locale-before-source lookup, and independent grammar and number
  formatting locales. All ten published ICU cases plus additional safety and
  fallback tests passed (31 focused tests). The core's complete 98-test
  coverage and ESM/CommonJS packed checks passed with 95.26% statements,
  90.57% branches, 98.19% functions and 97.11% lines in the preceding
  pilot16 run; pilot16b repeats the same gates after traversal cleanup.
  Core has no Git comparison base because it has intentionally never been
  committed. Whole-project Fallow dead-code and duplicate checks passed;
  complexity remediation remains open. Renderer acceptance for the optional
  rendered ICU profile remains unverified.

- Core pilot17 completed all 98 unit and portable fixture tests, package
  checks, lint and format, and Fallow dead-code, duplicates and whole-project
  health with **zero complexity findings**. Production statements/branches/
  functions/lines are 95.33/90.65/98.35/97.02%. This archive includes the
  optional ICU subpath and refactors for layout dimensions, composition
  slot traversal, item actions and resource authorization/query retention.
  Earlier archives remain available to preserve each running renderer's
  source-snapshot evidence. Re-pin with focused core-backed renderer checks
  after the current full suites finish.

- Core pilot17 archive SHA-256 is
  `81a00c2fe510f0879a91688429e39f7ed97342cea0b15705966499cac166ed7c`.
  Whole-project Fallow health reported zero findings and 91.3 average
  maintainability, and is now included in the core check command. Source
  inventory, coverage and health evidence are preserved with the
  [pilot17 report](https://github.com/kchobantonov/jsonforms-extended-core/blob/408b37c147c67a3a729bd6e8f9bf5895575a760c/docs/implementation-evidence/pilot17/README.md).

- The editor's core17 ICU preview reruns passed both surfaces, including
  requested Bulgarian and Canadian French locale lookup and temporary
  numeric arguments. The preceding combined ICU source snapshot measured
  93.18% statements, 85.22% branches, 94.77% functions and 93.98% lines,
  zero missing maps. The full editor core17 browser suite is in progress.

- The editor core17 final source build completed the entire 23-task native
  and standalone browser suite. Combined coverage is 93.20% statements,
  85.41% branches, 94.86% functions and 94.03% lines, zero missing source
  maps. The normal build, VS Code and local packed consumer reruns continue.

- Working spec pilot9 passed the complete check and packed consumer. Its
  SHA-256 is `bd0fb9d95e41fa740401ae51e229e5d520b9f81609849ed8bbc3ba4eb739e65b`.
  Comparing every packaged file with pilot8 found changes in only
  `docs/spec.md` and `docs/implementation-pitfalls.md`. Scenario bytes retain
  SHA-256 `a556196015133a7e7b8ec71bd0d4238b597b934fa654b7d245fbbc04a0eebd68`;
  all existing behavior, example and other conformance fixture bytes are
  identical. The new clarifications explain whole URL policy and layout
  slot attribute placement already required by the published cases.

- Working spec pilot10 passed the complete check, including 57 examples and the
  isolated packed consumer. SHA-256 `80e14287c1179abb1eaab305417313ce5c2eaeae3be55cb543efb1172f924e39`.
  Compared with pilot9, only the art collection additional-properties example
  (its data, schema description, UI text, translations and README) and generated
  example module changed. Conformance fixtures and normative requirements retain
  exactly the same bytes. Existing scenario observations remain attributable to
  the earlier archives; the changed example requires a fresh mount.

- React core17 passed 4,343 public tests, 312 demo tests, 66 release
  tests, 29 build tasks, packed and standalone registration checks, with 283
  browser-mapped production sources. Ant Design totals are 91.76% lines,
  90.70% statements, 86.02% branches, 89.96% functions; shadcn totals are
  93.26%, 91.89%, 86.59%, 92.22% respectively. Both native ownership groups
  and their shared ownership groups independently pass 85% on all metrics.
  All 52 extended and 18 base interactions pass in both sets. Formatting,
  lint, Fallow dead code and duplication pass. Historical audit warnings
  and the validator dialect discrepancy remain separately recorded.
  Both native sets mounted the revised art collection example in EN and BG,
  edited its gallery field, and preserved all other data.

- Editor core17 completed all 23 isolated packed browser tasks, 35 release
  tests and its native and Web Component source tests. Its evidence includes
  71 unit tests and the previously reported combined original-source coverage.
  Final Svelte archive repinning remains.

- Lit core17 passed 461 tests in 24 files, strict source coverage of 309
  production files with zero missing maps, all 52 interaction cases per
  family in source and packed modes and 30 demo checks. Shared coverage is
  96.77% lines, 94.07% statements, 96.21% functions and 87.26% branches.
  Native shadcn is 100%, 99.49%, 100%, 92%; Vaadin is 100%, 98.70%, 100%,
  89.89%; Web Awesome is 100%, 99.48%, 100%, 95.83%. Fallow dead code,
  duplicate and error-severity findings are clear. Fourteen estimated
  risk warnings remain. The behavior-vector inventory is incomplete:
  18/102 referenced directly, localization 8/8, all 25 CEL fixtures
  executed by the loop, review and optional ICU still unverified. Mandatory
  behavior and native capability gaps remain under implementation.

- Svelte's core17/pilot10 initial serial focused tests passed the 68 shared
  choice/temporal checks and 541 tests from 33 files in eight related
  packages, including picker, enum, file, signature, Monaco, native
  additional-property and resource interactions. Its static behavior
  inventory now links 89 directly to fixture-derived tests and 12 to
  partial tests, with one outside the DOM. This inventory alone does
  not certify execution or complete subcase coverage.

- Svelte core17/pilot10 normal library build passed all 38 tasks. Its
  source and package formatting and static TypeScript lint pass, Fallow
  has zero dead-code findings and zero introduced error-level complexity
  findings; advisory complexity and clone findings remain. The latest
  focused serial queues passed 628 tests across 42 files. Fresh full package
  coverage is running from the current source inventory.

- Working spec pilot11 corrects the decorative ImageView in
  `group-child-slot-all-region-indicators` to supply the required empty
  alternative text. The focused Group acceptance checks pass. Archive
  SHA-256 `97e52dd063e3cc4328b3f9415da2414af346f1a748d76fee7940454e9fc5827d`.
  Byte comparison with pilot10 found only `conformance/behavior.json`
  changed. Interaction, locale, authoring, review, example and normative
  files remain byte-identical. Earlier behavior evidence remains attributable
  to its pinned archive; the corrected Group vector needs a focused refresh.

- Vue core17 strict source snapshot passed 972 tests across 115 files,
  with one Vuetify row-details retry and no other retries, 1,034 verified
  production source hashes and zero missing maps. Shared coverage is
  97.05% lines, 94.50% statements, 95.65% functions, 87.55% branches.
  Native per-set metrics are in the table above. All three standalone
  and packed scenario comparisons passed 52/52 and the revised grouped
  catalog passed in six demo hosts. Measured Fallow audit exited zero,
  with 17 warnings, no dead code or clones. Isolated post-snapshot
  dialog accessibility and timing checks are being completed; the strict
  metrics remain tied to the measured snapshot.

- The source correction was isolated to the extended Markdown escaping file.
  A source-inventory refresh requires new owning-package evidence for that
  file and refuses prior changed-file counters, while preserving exact
  unchanged-source evidence. The owning presentation tests and affected
  native regressions passed, restoring zero missing maps. Independent
  supplemental scope and refresh gate tests pass. Current intermediate
  branches are 79.54% Flowbite, 80.39% Skeleton, 79.34% shadcn and 78.99%
  Sketch before the complete browser overlay.

- Corrected pilot13 source-mapped library and demo builds passed all 38
  library tasks, all four static demos and the Pages shell. The exact native
  Sketch acknowledgement suite passed 3/3, and Flowbite's first final
  independent portable comparison passed 52/52. The full dynamic-property
  demo rerun is passing the original failing rename journey in native and
  Web Component configurations in both locales. Fallow audit exits zero with
  verdict `warn`, zero dead-code findings, 89 complexity advisories and 11
  clone groups. Of 22 inherited/worsened complexity findings with effective
  error severity, four existing hotspots increased in complexity or size.
  Maintainability follow-up identified behavior-preserving extraction points
  for Markdown scanning, temporal parsing, tuple-tail permissions and the
  Flowbite dynamic-property toolbar. Full project completion remains subject
  to the remaining browser suite, final source coverage and delivery gates.

- Reviewed the worsened maintainability findings and applied focused source
  refactors after browser-map conversion. The proposed Markdown and temporal
  changes matched the prior implementation in 18,000 substitutions and 810
  parse comparisons, respectively; the demo bridge matched 1,000 host-call
  and identity comparisons. Extracted tuple-tail error/permission logic and
  reused shared Flowbite rename/remove actions in its native toolbar. Four
  production sources require fresh owning maps; the demo bridge has a new
  direct host-identity regression. The owning and native consumer tests are
  running before the final source coverage gate.

- Quality refactor regressions passed, including 104 common tuple/temporal
  owner tests, 59 additional common temporal checks, 112 extended Markdown
  and a subsequent 40-case label-transition rerun, 211 Flowbite owner and
  201 other native tuple tests, 226 Flowbite temporal checks and 364
  Skeleton/shadcn temporal checks. The fresh date parser maps restore
  236/252 branch outcomes per native family. The direct demo bridge test
  passed. New shared segmented-password server/browser lifecycle tests pass
  5/5, and independent split ownership/RTL tests pass 6/6. Sketch's mounted
  outline suite passed 15/15 and exercised 318/326 branch outcomes. Fallow's
  final focused audit returned `warn` with exit zero, zero dead-code findings,
  no introduced or worsened effective-severity errors, and 18 inherited
  complexity findings with effective error severity. Latest strict report
  has zero missing source maps and passes Skeleton, shadcn and Sketch
  (85.80%, 85.06% and 85.27% branches), with Flowbite 84.65% branches
  awaiting additional real native and shared interaction evidence. All
  other measured production metrics exceed 85% in each set.

- Further real interaction tests passed: Flowbite tree/choice/calendar owner
  suite 13/13 with 70 matching previously missed branch outcomes, common
  time picker 43/43 including real browser actions and server markup, and
  Sketch outline branch coverage 318/326. The intermediate strict report
  before the Flowbite tree and progress correction has all three other
  families above 85% branches and Flowbite 84.81%, with zero missing maps.

- The native Flowbite file progress dialog exposed a second real lifecycle
  failure: a delayed native open notification could revive progress after a
  quick successful or failed read. The confirmed owner fix accepts native
  close and keeps the active read authoritative for opening. Seven targeted
  tests passed, including quick success, platform abort, explicit cancellation,
  replacement and native dismissal. A fresh owner source map and exact
  vector executions are being completed. The specification now distinguishes
  an unexpected platform read abort (failed read, preserve committed value)
  from explicit user cancellation (clear). Optional progress UI must stay
  closed after settlement and cannot affect a different read. Working pilot14
  passed all spec, site and isolated package checks. Archive SHA-256
  `1bc9077ab38f288dedaa0d3bb5cc3f4e1fc9f9c08097419f4e6d55689dcf25b6`,
  behavior SHA-256 `b80d6cd32cd1d1e71fae5a4b63165577d9845364db100e05e7f371bf82686074`;
  scenario digest unchanged. Every participating file renderer needs the new
  `file-read-progress-settlement` behavior case for final conformance.

- Immediately before the shared platform-abort source correction, all four
  renderer sets passed the measured production floor with zero missing source
  maps: Flowbite 85.68%, Skeleton 85.86%, shadcn 85.27% and Sketch 85.48%
  branches. The native Flowbite FileControlRenderer owner suite passed 164/164
  after the progress binding correction. The shared file adapter now treats
  a live platform AbortError as an ordinary failed read and guards both success
  and failure by the current read owner; explicit cancellation already
  invalidates the generation. The directly mounted owner suite passed 45/45
  after correcting its obsolete abort expectation and adding stale failure
  protection. Pilot14's three exact settlement cases passed their first
  native probes in Flowbite, Skeleton and shadcn. Fresh source-mapped native
  suites and the complete server/client owner denominator are being measured.

- Pilot14 shared file correction passed 481/481 native focused tests, 53 native
  Sketch tests and 12/12 exact actual custom-element settlement tests. The
  complete owning file suite passed 50/50 including real server markup. The
  strict gate passed with no missing source maps for all four configurations:
  Flowbite 95.77% lines, 93.07% statements, 94.13% functions, 85.69% branches;
  Skeleton 95.86%, 93.93%, 95.06%, 86.14%; shadcn 95.72%, 93.40%, 94.72%, 85.54%;
  Sketch 95.65%, 93.34%, 94.67%, 85.74%. The Svelte checkpoint recorded
  the source inventory and compressed strict report with digests.

- Read-only subcase audit of all 105 pilot15 vectors identified 55 with
  directly matched or equivalent source assertions, 49 with one or more
  partial expectation checks and one canvas-only case outside HTML scope.
  This is a source assertion review, distinct from the passing scenario
  comparator and fixture-linked test executions. The partial cases include
  mounted category/conditional projections and repeated slots, adornment
  actions and geometry, branch validation, literal property operations,
  signature replacement/split resizing, exact numeric slider interaction,
  file array selection, Monaco suggestions and font application. Three
  focused test workstreams are strengthening the concrete missing assertions
  across the same adapters before a full conformance claim. Existing SSR
  Flowbite and common-root hydration evidence is explicit; native hydration
  of other sets and any unexposed custom-element slots need separate scope
  evidence. No renderer's full conformance is claimed from inventory links.

- Focused assertion remediation exposed three runtime defects: branch opt-out
  could invoke obsolete local validation, the Flowbite duration Clear action
  could overlap end adornments, and a controlled kitchen-sink edit could
  replay the already-applied core update through deeply nested subscriptions.
  These are corrected in source. The native controlled kitchen-sink edit
  passes both locales and the shared core explicitly checks genuine external
  replacements. Demo custom-element props now forward live external context;
  the rebuilt browser journey is pending. The first assertion workstream
  passed its focused Flowbite, Skeleton, shadcn and actual Sketch checks.
  The second passed 140 Sketch cases including 23 projection checks, and 36
  corrected shadcn conditional-template cases. The final workstream passed
  31 targeted cases per family, including literal keys, group interactions,
  file arrays and native editors. These results supplement the fixture
  comparator; unexposed alternative native adornment slots and optional
  hydration capability remain explicitly scoped in the evidence.

- Working spec pilot16 documents the live validation opt-out, external-context
  forwarding and controlled-host acknowledgement pitfalls. All spec checks
  and the isolated packed consumer passed (57 examples, 225 documents,
  10 schemas). The local archive SHA-256 is
  `c094354ad98c00de19dbfdb3e6287d9a8cc4b16c9b8f6d5d2cc3f36a4745f2d6`.
  Both behavior and scenario fixture digests are identical to pilot15.

- The initial broad browser matrix finished 4,546 tests across 305 files on
  the earlier normal build. It passed 4,475 tests; all 71 failures are tracked
  for the final rebuild and focused rerun (controlled kitchen-sink journeys,
  dynamic external context, stale literal fixture expectations, the updated
  boolean and stepper examples, and the canonical example mapping).
  The evidence map now resolves all 57 examples, and a new production demo
  journey checks actual resource selection and composed-region edits through
  the native and Web Component hosts. The old-build probe preserved `u3`
  after selection but reset the numbered resource page. The initial rebuilt
  demo reproduced that reset.

- Pilot20 passed the complete spec and isolated packed consumer checks.
  Archive SHA-256 `431eb3e40325689865c0401ea4bd3d6f2a4f7cc587153cc334d4ff93eae285ef`.
  Comparing every archive member with pilot19 showed exactly one changed
  file, `examples/boolean-controls/README.md`. All executable fixtures, schemas,
  scenario vectors and behavior vectors are byte-identical. Pilot19 runtime
  build and test evidence therefore applies to this documentation refresh.

## Svelte pilot21 coverage and controlled-host checkpoint

- Vue pilot23 installation passed with core17. Its initial mounted baseline
  passed all 39 suites (52 canonical scenarios per family plus existing
  regressions). The new collection-vector probe reproduced a pending literal
  key edit invalidating a newly opened rename dialog across all three families.
  Isolated editors now share pending edits with the parent; property commands
  flush before opening and reject independently replaced owner roots. All nine
  collection, file-progress and resource acknowledgement mounted cases passed
  after correcting the adapter's native field-error and visible-picker
  selectors. The three existing collection regression suites also passed.

- Shared core pilot18 now owns numeric parsing, rounding, bounds and authored
  step validation for Svelte and React. The full check passed 128 tests,
  lint, format, type checking, Fallow and ESM/CommonJS package consumers.
  Coverage was 95.56% statements, 90.84% branches, 98.43% functions and
  97.17% lines. [Core evidence](https://github.com/kchobantonov/jsonforms-extended-core/blob/408b37c147c67a3a729bd6e8f9bf5895575a760c/docs/implementation-evidence/pilot18/README.md)

- The editor installed Svelte pilot27 and core18 and passed the same generic
  fixture and perspective changes in native and Web Component mode. The
  exact multiline scenario, scoped resource acknowledgements, staged
  collection edits, and native custom-element registration also passed.
  Drafts, selection, history and exported model reopening without target
  metadata were verified. [Current editor evidence](../../../jsonforms-editor/docs/implementation-evidence/pilot27/README.md)
