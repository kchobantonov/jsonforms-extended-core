# Active provider cancellation

The [exact case](../../../test/fixtures/resource-active-cancellation.json) matches the `resource-active-cancellation` row of the [149-case local package](inputs.sha256). The repository's existing development dependency is unchanged.

The [baseline](before.txt) converted a cancelled initial load into a failure, attached an error to a successful result on refresh, and replaced the previously sanitized error on retry. A Node timer cancellation also became a failure. The [query change](../../../src/resources/query.ts) recognizes a platform `AbortError` rejection from the transport. Only the active request can restore the settled snapshot. An explicit cancellation also aborts its transport. Ordinary errors, invalid responses, validation exceptions and timeouts retain their error paths.

| Provider cancellation | Restored snapshot       | Total requests through recovery |
| --------------------- | ----------------------- | ------------------------------- |
| First read            | Idle, no error or data  | 2                               |
| Refresh               | Prior choices, no error | 3                               |
| Retry                 | Prior sanitized failure | 3                               |

The [source tests](focused.txt) verified the release of a single concurrent slot and one successful subsequent request per case. Both [extracted ESM and CommonJS entries](packed.txt) passed the three phases. The packed replay compares structured-cloned data against JSON values because the core creates records with null prototypes. It also checks retry error identity on the original objects. All 118 files under `src` and `dist` matched the [retained archive](inputs.sha256).

The [full check](check.txt) passed 166 tests, lint, formatting, TypeScript, builds, publint, packed consumers and Fallow checks. Overall coverage was 96.00% statements, 91.75% branches, 99.11% functions and 97.65% lines. Query coverage was 92.30%, 86.58%, 100% and 100% respectively. The core has no renderer. Button interaction, visible selection and form writes require native adapter runs.

```sh
pnpm exec vp test run test/{resourceInteractions,resourceCancellation}.test.ts --reporter=verbose
pnpm check
```

The [follow-up](refresh/README.md) adds command availability on authorized idle queries.
