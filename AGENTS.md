# Maintaining shared helpers

## Approved UI layouts

Preserve approved renderer, editor and demo layouts. Change an approved layout
or visual presentation only when the user explicitly requests it or approves a
before-and-after comparison. Show the same example and interaction state at the
same viewport and theme. Apply behavior fixes within the approved layout
whenever it can support them.

Read the extended spec implementation guide and pitfalls before behavior changes.
Keep the public entry points framework independent and usable in a DOM-free process.
Pass state explicitly per form. Keep renderer-specific settings and UI in adapters.
Add tests for behavioral changes and a portable spec case when relevant.
Use immutable inputs, preserve occurrence provenance and avoid extra validation passes.

Run pnpm check before handoff. Review lint, formatting, types, tests, packed output
and both Fallow checks. Fix introduced issues without hiding findings.
Run pnpm test:adapters with trusted local renderer checkouts for layout changes.
Report unverified adapter behavior separately. Include a changeset for public changes.

## Documentation and tests

Update affected documentation, examples, and tests in the same change as the
behavior they describe. Add regression coverage when existing tests miss the
changed behavior. Run the relevant checks and report any verification gaps.
