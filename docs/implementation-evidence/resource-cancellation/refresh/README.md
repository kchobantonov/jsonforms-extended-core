# Refresh availability after cancellation

The [first cancellation checkpoint](../README.md) restored idle on a cancelled first request. Renderer adapters that disabled every idle button could still leave the user unable to try again. `ResourceInteractions.canRefresh()` now distinguishes a valid attachment from missing inputs, provider-idle decisions, revoked queries, pending reads, debounce and disposal. Refresh still authorizes at request time. The optional binding capability preserves compatibility with custom bindings.

[22 focused resource tests](focused.txt) passed. The [full check](check.txt) passed 167 tests, producing 96.17% statements, 92.39% branches, 99.55% functions and 97.75% lines. Both [extracted ESM and CommonJS replays](packed.txt) checked availability before resuming each of the three cancellation cases. Source and distribution trees matched the [retained package](inputs.sha256). Renderer installations and visible command checks are separate.
