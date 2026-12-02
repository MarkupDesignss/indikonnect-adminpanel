# Required Laravel API security contract

The supplied archive has only the React frontend. The Laravel backend, its route definitions, guards, token schema, role data and hosting settings were not supplied. The following is the implementation contract for the backend team, not a claim that those protections are already deployed.

## Mandatory server-side behavior

1. **Canonical portal:** allow only sales, admin, finance, warehouse, superadmin and support. Map each portal to the exact role slugs in `src/config/portalPolicy.ts`. A trusted reverse proxy may supply the canonical host, otherwise use an explicit validated portal identifier. Do not trust arbitrary forwarded host headers or use the frontend path as authority. For browser calls, validate the exact allowed Origin and ensure it is consistent with the requested portal. Origin alone is not an authentication or authorization mechanism.
2. **Login:** authenticate credentials using the existing admin guard; resolve role(s) and active warehouse assignment(s) from the database. Reject mismatched/unknown/ambiguous roles with HTTP 403 before issuing a token. Never infer the role from a client-provided role value or a stored browser profile. Use one canonical portal per authenticated session. Keep the existing login response shape `success: true, data: {token, ...}`.
3. **Token binding:** issue a token carrying a server-verified portal binding (e.g., a Sanctum token ability or dedicated token/session column). Bind its identity and assigned permissions to that portal. On every protected request, validate the token, its canonical portal, the current role family and requested operation. Reject invalid/expired tokens with 401; valid tokens for the wrong portal or insufficient permissions with 403. Never give superadmin a cross-portal login exception. Do not allow a client-supplied portal header to expand the token's abilities. Apply this middleware to all protected admin APIs, including `/admin/me`, dashboards, order reports, users, exports, files and role-management APIs.
4. **Module and record-level permissions:** authorize each action separately using policies/gates/RBAC. Scope warehouse queries to currently assigned warehouses; scope sales and finance records to authorized business data. Protect direct object IDs, exports, dashboard data and global search; hiding menus or filtering returned search results in the frontend is not a security boundary. Do not send restricted records or fields to a browser in the first place. Logout must revoke the current token, not unrelated portal sessions.
5. **Profile endpoint:** return trusted role data from `/admin/me`. An example response for a sales account:

```json
{
  "success": true,
  "data": {
    "admin": {"id": 123, "name": "Test Sales User", "email": "sales@example.invalid"},
    "roles": [{"slug": "sales-manager", "name": "Sales Manager"}],
    "permissions_grouped": {"order": ["view", "details"], "sales_product_report": ["view"]},
    "warehouse_assignments": [],
    "has_warehouse_access": false
  }
}
```

The frontend uses `roles` or `admin.roles`, not the login role payload, and fails closed if a portal cannot be established. A warehouse-only profile with no global roles must include verified active and current assignments (`role_slug`, `is_active`, `is_current`). Confirm the actual payload with the backend team. The account's canonical portal must be enforced server-side even if its permissions change after token issuance.

6. **Portal header integration:** after the above server-side middleware and CORS support are deployed, set `VITE_SEND_PORTAL_HEADER=true` in `.env` and rebuild all six portals. The Axios client sends `X-IndieKonnect-Portal: sales|admin|finance|warehouse|superadmin|support` on API requests. The backend must validate the header against the authenticated token and permitted origin, and reject missing or invalid portal identification on protected production routes. The setting defaults to false for compatibility with the existing API; do not mistake compatibility mode for production portal binding.
7. **CORS:** configure Laravel's actual API paths to allow the six explicit HTTPS origins and required methods, including OPTIONS. Allow `Authorization`, `Accept`, `Content-Type`, and `X-IndieKonnect-Portal` when enabled. Add local development origins only in a development environment. Never use a wildcard credentialed origin policy. Ensure Apache/PHP and Cloudflare preserve Authorization and handle preflight correctly. Do not enable permissive cross-domain cookie sharing.
8. **Session hardening:** current frontend preserves the bearer-token architecture. Origin-scoped localStorage reduces accidental cross-domain session mixing but is accessible to JavaScript and is not an HttpOnly cookie. A production security improvement would move to a server-managed, host-only Secure HttpOnly session or a BFF design, with CSRF protection and an appropriate CSP, which requires backend integration. Rotate/revoke tokens on relevant role and password changes. Avoid logging access tokens or credentials.
9. **Password reset:** apply canonical portal validation and generic responses to reset OTP requests, verification, and reset submission. Rate-limit attempts and avoid account enumeration. The original frontend password-reset flow is preserved, but server policy must enforce the correct portal.

## Integration acceptance checklist (not executed here)

- Create one test account for each portal, plus unknown-role and conflicting-role test accounts.
- Execute all 36 account/domain login combinations. Exactly six matching logins succeed; all 30 nonmatching combinations fail at the **API** without issuing a token.
- With each valid token, send requests against all other portal identifiers/origins and verify a 403, including `/admin/me`, dashboard and sensitive module endpoints. Try direct API calls outside the browser, with missing/spoofed Origin and header values.
- Direct URLs with no token redirect to the correct `/login`; forbidden routes must not mount protected page components. Valid users cannot reach unassigned modules by entering URLs, using browser history, or modifying localStorage.
- Verify actual dashboard, sidebar, reports, account pages, downloads, password reset, uploads, orders, and warehouse scope using the real backend. Verify logout, token expiry, role revocation, tab switching, and independent login sessions. Test direct deep-link refreshes on all six cPanel document roots.
- Check that server responses do not include unauthorized financial, personal, or warehouse data. Verify all six domains with HTTPS, CORS preflight, Authorization header forwarding and the correct API base URL.

Do not release as a secure production system until these backend/integration checks pass.

## Support addition

Allow `https://support.indiekonnect.com` as an explicit CORS origin. The `support` role is recognized only for the Support portal. Verify read/write permission separation for user records, orders, cancellations, returns and buyback. Do not grant financial approval or refund execution merely because a support page is visible. Test the 36 role/domain combinations against actual backend credentials.
