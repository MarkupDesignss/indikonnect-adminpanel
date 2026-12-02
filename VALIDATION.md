# Validation — six-portal update

## Latest update

- Added Support domain, role, existing page scope, local dev and build aliases, and support dashboard contact permission consistency.
- `npm test`: 53 passed, 0 failed (46 portal policy, 5 cache, 2 refund helper tests), including all 36 role/domain combinations.
- `npm run lint:core`: passed.
- `npm run typecheck`: 147 existing diagnostics, same count as previous version.
- `npm run build`: attempted; Linux Rolldown native binding unavailable in the supplied macOS dependency tree. The user reported a successful Mac build of the previous five-portal version; the new build still needs to be run on Mac.
- Existing five-portal routes retained; Support cannot access the warehouse orders alias. No backend or browser integration testing performed.

## Historical five-portal baseline (before Support)

## Verified in the supplied environment

- Previous replacement ZIP: 252 files; all 252 retained. All 229 original source files and the 54 original protected routes plus warehouse alias remain. Compared full route path sequence against previous ZIP: identical.
- 59 lazy import declarations (including login/reset and shared layout). Route policy tests preserve original role/domain behavior, all 25 role/domain combinations tested.
- `npm test`: 39 passed, 0 failed (32 portal policy, 5 cache tests, 2 extracted refund helpers).
- `npm run lint:core`: exit 0 with zero warnings; includes migrated cache, UI, auth, routing, transport, permission store, modal, extracted helpers and scripts.
- Whole project `npm run lint`: 24 errors (undefined pre-existing `react-hooks/exhaustive-deps` inline directives; plugin not installed), 108 warnings (legacy unused symbols and JSX warnings). Full lint does not pass.
- `npm run typecheck`: 147 diagnostics, same count as previous replacement ZIP; no new normalized diagnostic messages compared with the previous check. TypeScript check still fails; no `@ts-nocheck`, permissive `skipLibCheck` change, or other blanket suppression was introduced.
- `npm run build`: attempted; Vite 8/Rolldown native Linux binding unavailable in supplied macOS dependency tree. The environment could not reach npm registry during the previous install attempt. Build did not reach bundling. No generated `dist` or measured chunk sizes included.
- Optional Git-native hooks configured (not installed into any external repository). `HUSKY=0` bypass is supported by hook script. Actual Husky package was not installed.

## Still required before production

1. Fresh `npm ci` on Node 22.12+; restore actual API environment values. Run `npm test`, `npm run lint:core`, `npm run build`, and `npm run bundle:report`.
2. Resolve remaining legacy TypeScript and lint diagnostics, add React hooks ESLint plugin with verified dependency lock, and run `npm run build:checked` for a full quality gate.
3. Browser test each portal: correct-role login, all incorrect-role logins, hard refresh/direct route, password recovery, logout, expired token, separate tabs, warehouse assignments and permission revocation.
4. Test live API security with backend middleware: token portal binding, endpoint permissions, backend response cache headers and CORS. Frontend code does not replace server enforcement.
5. Browser-profile memory and network behavior (repeated navigation, modal open/close, uploads, report export). Validate actual production cache headers/CDN and verify assets after release. No runtime, heap, load, Lighthouse, or end-to-end browser test was run here.
6. Verify actual bundle sizes and large feature chunks; split further only after measurement. Source modules have been incrementally reorganized, not all large legacy files fully decomposed.

See ARCHITECTURE.md and BACKEND_SECURITY.md for scope and procedures.
