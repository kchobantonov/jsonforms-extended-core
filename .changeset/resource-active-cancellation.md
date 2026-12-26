---
'@chobantonov/jsonforms-extended-core': minor
---

Restore the last settled resource snapshot when an active provider read
rejects with a platform AbortError. Initial reads return to idle and a
cancelled retry preserves its previous sanitized error.

Expose `ResourceInteractions.canRefresh()` so an authorized first read can
be refreshed after cancellation without enabling an unattached command.
