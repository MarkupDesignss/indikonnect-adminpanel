# IndieKonnect admin panel — architecture and operating guide

## Scope

One React 19 / Vite 8 application for the six exact hostnames. This is an incremental migration of the supplied application, not a rewrite. Existing feature pages, API contracts, portal role mappings, permission names, and original routes remain. The original finance `return-refund` route behavior is preserved. Laravel API authorization, token scoping and CORS remain mandatory separately (see BACKEND_SECURITY.md). Do not treat client routing as the security boundary.

## Project layout

```
src/
  api/                Axios transport, explicit lookup API, domain endpoints
  auth/               Session and portal guards
  config/             Host/role/permission policies and menu definitions
  routes/             Single route catalog with lazy feature entry points
  styles/             Global tokens, base, components, motion
  shared/
    cache/            Bounded TTL/LRU lookup cache
    hooks/            Object URL lifecycle, overlapping modal scroll locks
    ui/               Shared accessible button, loading and status components
  components/         Existing reusable layout, common and feature UI
  pages/              Existing domain feature modules and extracted helpers
  services/           Existing service integrations and legacy mock services
  types/              Existing shared types
  utils/              Existing utilities
```

### Styling and reusable components

`src/index.css` imports the four global style modules. Existing Tailwind utilities, theme configuration, scoped CSS and existing UI remain; new status/loading screens share tokens and accessible controls. Poppins font is loaded alongside existing fonts from the HTML entry point. New global animations honor reduced motion. Existing custom page layouts were not all migrated to a design system. `GlobalModal` now uses reference-counted scroll locking and only the topmost open modal handles Escape; this is not a complete focus-trap/accessibility audit.

### Loading and chunk policy

All feature routes use `React.lazy` with Suspense; protected page imports render only after portal and route guards permit them. The main layout is also lazy. Orders CSV/PDF code loads on user action rather than eagerly with the page. Order monetary calculations and sales report formatting were extracted from large files without rewriting their formulas. Vite 8 automatic Rolldown shared chunks, content hashes, CSS splitting, manifest, and 500 kB warning are configured. No artificially raised chunk warning threshold. Automatic chunk grouping is intentionally used instead of a single giant vendor chunk. This is not a guarantee every output chunk is under 500 kB. Use `npm run bundle:report` after a successful build to measure actual uncompressed entry and chunk sizes.

### Cache policy

Only explicit `getLookup()` calls for categories, brands and tax categories used by order filters and the product form use memory caching. Management screens continue fetching directly. Cache scope includes the portal and authenticated token; it is not persisted in localStorage, IndexedDB or a service worker. TTL max 30 seconds (shorter server max-age respected), LRU max 24 entries, 1 MiB serialized total budget, 256 KiB per entry, 12 tracked in-flight reads. These are limits on cached serialized data, not the browser's total heap. Reads are cloned to prevent caller mutation. In-flight identical reads deduplicate; errors/unsuccessful responses and explicit no-store/no-cache/must-revalidate responses are not retained. All API write attempts and outcomes invalidate lookup entries. Login/logout, session changes and window focus invalidate entries, and old requests cannot repopulate a cleared cache. Authentication `/admin/me`, customer details, orders, stock, financial and mutation requests are never put in this cache. Backend must send appropriate Cache-Control and CDN rules must bypass all authenticated API requests. No blanket automatic mutation retries. API timeout default 60 seconds, multipart default 180 seconds; tune for actual server/export requirements.

### Memory lifecycle

Image preview object URLs for add/edit categories, subcategories and landing page image previews are released on replacement, close or unmount. Late lookup responses in Orders do not update an unmounted list. Permission store checks request token/generation before publishing asynchronous results. Existing other feature timers/listeners and legacy mock-service URLs remain for further profiling; browser heap/leak verification was not possible here. Cached expired entries are pruned on next access. Avoid holding unnecessary large datasets in module scope; paginate reports on server when available.

### Development and deployment

Node 22.12+ required for the supplied test scripts and Vite 8. `npm ci` on the deployment machine; restore `.env` from your actual config, never commit real credentials. Run `npm run dev` and open `http://localhost:5173` to choose a local portal. Only `*.localhost` exact portal aliases permit login in dev. Production remains restricted to six `.indiekonnect.com` hosts; `vite preview` serves the production build and does not enable localhost portal authentication. Do not expose dev server publicly. If aliases fail, add hosts entries pointing to 127.0.0.1 and restart.

Build and deploy `dist` to all six subdomains. Include hidden `.htaccess`. HTML no-store, hashed assets one-year immutable, stable logo/favicon short cache, missing `/assets/` files return 404, compression enabled if Apache module available. Cloudflare: bypass HTML and authenticated API responses, cache only fingerprinted static resources, avoid forced Cache Everything; retain previous hashed assets during rolling releases to support old open tabs. A missing chunk is handled by the route error UI (reload). Validate actual headers and deployment configuration; Apache modules/AllowOverride and Cloudflare rules were not tested.

## Commands and optional hooks

| Command | Purpose |
|---|---|
| `npm test` | Portal, cache and order money unit tests |
| `npm run lint:core` | Strict checks for the migrated core and selected shared code |
| `npm run lint` | Whole project ESLint, including existing legacy warnings/errors |
| `npm run lint:report` | JSON lint diagnostics |
| `npm run typecheck` | Full TypeScript check; currently fails on legacy diagnostics |
| `npm run quality` | Full lint, typecheck, tests in sequence; fails on first error |
| `npm run build` | Vite bundle, no lint/typecheck pre-gate (not a quality certification) |
| `npm run build:large` | 6144 MiB Node old-space ceiling instead of 4096; use only with enough RAM |
| `npm run build:checked` | Strict quality gate then build |
| `npm run bundle:report` | Analyze manifest and actual built chunk sizes |
| `npm run hooks:install` | Opt-in Git-native pre-commit hook, preserves other hooksPath settings |
| `HUSKY=0 git commit -m "message"` | Bypass the supplied hook on Unix/macOS for one commit |
| `HUSKY=0 npm run hooks:install` | Skip hook installation |

The source did not include Husky, and package installation is unavailable in this environment. The provided `.githooks/pre-commit` implements a Git-native hook with the conventional `HUSKY=0` bypass flag. It is not the Husky npm package. No automatic hook install on `npm ci`. Do not bypass CI/security checks merely because local Git hooks are skipped. Full project hooks rules need `eslint-plugin-react-hooks` added in a future connected install; old inline `react-hooks/exhaustive-deps` suppression comments currently report undefined rule diagnostics. The core lint gate remains active independently.
