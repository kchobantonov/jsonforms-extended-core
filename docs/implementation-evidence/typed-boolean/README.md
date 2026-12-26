# Shared boolean option precedence

The shared entry point exports `resolveBooleanOption` for renderer adapters.
It evaluates authored local values and host settings in precedence order and
uses the caller's documented default when both values have the wrong type or
are absent. The existing choice Clear and restriction functions use it.

The full check passed 134 tests, lint, formatting, type checks,
both packed import modes and Fallow. Coverage measured 95.63% statements,
90.99% branches, 98.46% functions and 97.22% lines. The
[inputs and local archive digest](inputs.sha256) identify the artifact for
adapter integration. Renderer registry checks are tracked separately.
