# CakeFlow test evidence

## What has been verified

| Evidence | Coverage and limits |
|---|---|
| Automated suite | The December 2, 2026 reliability review recorded 81 passing tests in 21 files. The suite includes calculations, validation, mocked route authorization and responses, browser storage helpers, and offline dataset generation. |
| Earlier automated runs | The original release review recorded 69 tests in 19 files. The optimistic concurrency follow-up recorded 72 tests in 20 files. These counts describe earlier versions. |
| Simulated PostgreSQL | The recovery review applied all four migrations in a temporary PostgreSQL runtime (PGlite) with simulated auth roles. It checked identical replay, changed payloads, legacy order recovery, closure, rollback, and access boundaries. |
| Browser checks | Prior checks confirmed protected navigation, Analytics period changes and chart sizing, and ordinary new-order form rendering, refresh, and reopening without submitting. The team also reported successful manual order and status workflows. |
| Previously reported live Supabase | The original 12 integration groups were reported passing before the durable creation follow-up. The team separately reported that migration 4 was applied successfully to the existing development database. The application of a migration alone does not establish lost-response or concurrent-session behavior. |

## Final documentation cleanup verification

On December 2, 2026, lint and typecheck passed, all 81 tests passed across 21 files, and `npm audit` reported zero vulnerabilities. The default build stopped when the sandbox denied Turbopack permission to bind a port. The production build passed with `npm run build -- --webpack`. This run covered local automated checks only.

## Local verification

Run the checks in sequence so the build and typecheck use consistent Next.js generated files.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm audit
```

If Turbopack fails with a sandbox port-binding error, try `npm run build -- --webpack` and record the two outcomes separately.

The separate live integration runner writes persistent records. See [Development](./DEVELOPMENT.md#live-integration-tests-and-test-data-management) and the [manual acceptance checklist](./RELEASE_REVIEW.md#manual-end-to-end-acceptance-checklist) for future authorized testing. Detailed live migration-4 recovery and concurrent-session tests, comprehensive accessibility and device checks, and historical dataset execution remain outstanding.
