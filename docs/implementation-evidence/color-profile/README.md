# Shared color profile

The shared module supplies the renderer-independent parser, conversions and
serializer. It accepts the established hex, RGB, HSL and HSB input profile,
preserves alpha in supported outputs and rejects transparent hex3 values.
Renderer packages still own picker layouts, draft interaction and localized
messages.

The full check passed 157 tests, including strict production
coverage, Fallow and consumers of the packaged ESM and CommonJS entries. A
parity check matched the existing React and Svelte codecs on
24,000 color and format combinations and 13 additional text samples. This is
a codec comparison. Mounted picker behavior requires separate registry tests.

[Source and local archive fingerprints](inputs.sha256)
