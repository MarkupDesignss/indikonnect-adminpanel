# IndieKonnect Admin Panel — six domain routing

This is the complete React + Vite source project from the supplied archive, updated for strict portal selection and role-aware navigation. It is not a Next.js application. One source tree and one production build serve six separate HTTPS origins.

## 1. Run locally (macOS, Linux, Windows)

Use Node.js 22.16+ or a current supported LTS version compatible with Vite 8. Retain your existing real Laravel API configuration; the original archive did not include an `.env` file.

```sh
npm ci
cp .env.example .env
# Edit VITE_API_BASE_URL in .env to the correct API base URL.
npm test
npm run dev
```

Open one of these URLs (the same dev server serves all six):

| Portal | Production URL | Development URL |
|---|---|---|
| Sales | https://sales.indiekonnect.com | http://sales.localhost:5173 |
| Admin | https://admin.indiekonnect.com | http://admin.localhost:5173 |
| Finance | https://finance.indiekonnect.com | http://finance.localhost:5173 |
| Warehouse | https://warehouse.indiekonnect.com | http://warehouse.localhost:5173 |
| Super Admin | https://superadmin.indiekonnect.com | http://superadmin.localhost:5173 |
| Support | https://support.indiekonnect.com | http://support.localhost:5173 |

If your OS/browser does not resolve `*.localhost`, add the six localhost aliases to the OS hosts file pointing to `127.0.0.1`. Bare localhost now shows a development-only selector and is still not an authenticated portal. Do not add any broad hostname fallback. The `.localhost` aliases are intentionally available only in Vite dev mode, not in a production build or preview.

`VITE_API_BASE_URL` must point to the existing Laravel API including the correct API prefix. The example uses `https://indiekonnect.com/backend/api` as a suggested production value, not a verified API endpoint. The original built bundle used `https://www.markupdesigns.net/indikonnect/api/` for staging. Confirm which environment you intend to use. Do not put any secrets in Vite environment variables.

## 2. Build and deploy on cPanel / Apache

```sh
npm ci
npm run test:portals
npm run build
```

1. Back up the current working source and all six deployed document roots. Do not overwrite the Laravel backend or its `.env`.
2. Confirm all six subdomains are provisioned in cPanel, point to the correct server through DNS/Cloudflare, and have valid HTTPS certificates.
3. Put the **contents** of the same newly generated `dist/` directory at the document root of each subdomain (or use a shared document root if the hosting setup permits). Do not deploy the project source, node_modules, or .env to a public document root.
4. Include `dist/.htaccess` (copied by Vite from `public/.htaccess`). Enable Apache `mod_rewrite` and AllowOverride as needed. A direct request to `/dashboard` or a nested route should load `index.html`; real files such as assets remain directly served. If the host disallows `Options -Indexes` or header directives, have its administrator adjust the permitted directives instead of removing routing protection.
5. No `/indiekonnect-admin`, `/indiekonnect-finance` or `/indiekonnect-warehouse` basename is used. Every portal has `/login`, `/dashboard` and its permitted module paths at the root of its own host. Update old bookmarks and external links accordingly.
6. Configure the API CORS origins, authentication and authorization as specified in `BACKEND_SECURITY.md` before production release. Use strict HTTPS, not Cloudflare Flexible mode if HTTPS is available at the origin.

Legacy npm scripts (`build:finance`, `build:warehouse`) now produce the same root-based build; `dev:sales`, `dev:admin`, `dev:finance`, `dev:warehouse`, `dev:superadmin`, and `dev:support` open the corresponding portal on port 5173. Only one Vite dev server is needed.

## 3. Role policy and route behavior

| Domain | Exact accepted role slugs (case and space/underscore/hyphen normalized) |
|---|---|
| sales | sales, sales-manager, sales-executive |
| admin | admin |
| finance | finance, finance-manager |
| warehouse | warehouse, warehouse-manager, warehouse-executive |
| superadmin | super-admin, superadmin |
| support | support |

The source already contained these role families. No substring checks, automatic role redirects, or default-to-admin behavior are allowed. Multiple roles within one family are accepted; profiles with roles spanning multiple portal families are rejected on all six. Profiles with no global roles may access warehouse only if the server reports `has_warehouse_access: true` and an explicitly current, active warehouse-role assignment. Support-only roles are accepted only on the Support host; unrecognized-only roles are denied. Confirm real backend role slugs and assignment fields before release; change `src/config/portalPolicy.ts` and tests if they differ.

- `admin` preserves the original broad route catalog, but every module is still permission-gated. A user with explicitly granted finance permissions can view that module **within admin**, not log in to the finance host. This retains the original administrative capabilities.
- Sales, Finance, Warehouse, and Support have explicit route allowlists. Super Admin uses the complete catalog **only on superadmin**. Shared authenticated account pages remain available. Finance keeps the original finance portal's Cool Off page at `/return-refund`; admin/superadmin retain the full ReturnRefund page at that path.
- The original permission-based MainLayout and role-themed dashboard are shared across all six portals, replacing the unguarded independent finance/warehouse layouts. Original pages and their source files remain present. Sidebar links, global search result visibility, and route guards use the same permission rules.
- All original 54 named protected routes are present in the unified catalog, plus the warehouse orders alias. No existing source filename was removed. Some previously unguarded routes now have explicit permissions; backend permission assignments may need adjustment. See `src/config/routePermissions.ts` for the exact map.
- Login checks the backend's `/admin/me` result using the candidate token before saving it; a role mismatch is rejected and candidate logout is attempted. The existing password-reset endpoints and UI are retained. A refresh validates `/admin/me` before mounting a protected layout. Focus refresh rechecks permissions; cross-tab auth changes reload the document. Tokens are stored using per-portal, per-origin keys and old generic session keys are not accepted. Users must sign in again after the upgrade.
- Unauthenticated direct routes redirect to the same host's login. Disallowed routes show an access-denied or unavailable-page screen. Changing the pathname or visiting an unrecognized hostname cannot select a different portal.

## Support portal

`npm run dev:support` opens the development portal; `npm run build:support` is an alias for the same six-portal production build. Support accepts only the `support` role and uses the existing support theme. Contact, orders, user management, correction requests, returns, cancellations and buyback pages are allowed only with their assigned permissions. The warehouse orders alias is not available on Support. Review sensitive action permissions separately: route visibility is not authorization to execute refunds, approve payments, or edit users. Add the Support origin to Laravel CORS and enforce API token binding and least privilege.

## 4. Validation and release gate

Run `npm run test:portals` for the pure role/hostname/permission-policy tests. The test suite covers all 36 role/domain pairs, unknown and lookalike hosts, ambiguous roles, warehouse assignment-only accounts, route metadata, and sidebar consistency. See `VALIDATION.md` for checks performed here and outstanding verification.

**Production security requires Laravel changes/verification**. The frontend cannot prevent a user from calling the API directly with a copied bearer token. The supplied ZIP has no Laravel backend. Follow `BACKEND_SECURITY.md` and run its integration tests with actual test accounts before release. This project is a source replacement, not a prebuilt or production-certified deployment.


## Architecture and quality

See [ARCHITECTURE.md](ARCHITECTURE.md) for cache policy, code splitting, quality commands, Git hooks and the migration scope. See [VALIDATION.md](VALIDATION.md) for actual verification and blockers.
