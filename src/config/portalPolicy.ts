/** Pure, shared portal policy. Production hostname is authoritative, never URL path. */
export const PORTALS = ['sales', 'admin', 'finance', 'warehouse', 'superadmin', 'support'] as const;
export type PortalType = typeof PORTALS[number];
export const PORTAL_NAMES: Record<PortalType, string> = {
  sales: 'Sales Portal', admin: 'Admin Portal', finance: 'Finance Portal',
  warehouse: 'Warehouse Portal', superadmin: 'Super Admin Portal', support: 'Support Portal',
};
const roleAliases: Record<PortalType, readonly string[]> = {
  sales: ['sales', 'sales-manager', 'sales-executive'],
  admin: ['admin'],
  finance: ['finance', 'finance-manager'],
  warehouse: ['warehouse', 'warehouse-manager', 'warehouse-executive'],
  superadmin: ['super-admin', 'superadmin'],
  support: ['support'],
};
export function resolvePortal(hostname: string, development = false): PortalType | null {
  const host = hostname.toLowerCase();
  return PORTALS.find(p => host === `${p}.indiekonnect.com` ||
    (development && host === `${p}.localhost`)) ?? null;
}
export function roleSlug(role: unknown): string {
  const value = typeof role === 'string' ? role : role && typeof role === 'object'
    ? ((role as {slug?: unknown; name?: unknown}).slug || (role as {name?: unknown}).name) : '';
  return typeof value === 'string' ? value.trim().toLowerCase().replace(/[\s_-]+/g, '-') : '';
}
export function profileRoles(profile: any): unknown[] {
  if (Array.isArray(profile?.roles) && profile.roles.length) return profile.roles;
  if (Array.isArray(profile?.admin?.roles)) return profile.admin.roles;
  return [];
}
export function authorizedPortal(profile: any): PortalType | null {
  if (!profile?.admin?.id) return null;
  const roles = profileRoles(profile).map(roleSlug);
  const matches = PORTALS.filter(p => roles.some(r => roleAliases[p].includes(r)));
  // Warehouse-scoped accounts may have no global roles; only a verified current,
  // active assignment can establish their warehouse role. Never grant another
  // portal to a user who already has a global role.
  if (roles.length === 0 && profile.has_warehouse_access === true && Array.isArray(profile.warehouse_assignments)) {
    const assigned = profile.warehouse_assignments.some((assignment: any) =>
      assignment?.is_active === true && assignment?.is_current === true &&
      roleAliases.warehouse.includes(roleSlug(assignment.role_slug || assignment.role)));
    if (assigned) return 'warehouse';
  }
  // No implicit admin access or superadmin bypass. Ambiguous cross-portal roles fail closed.
  return matches.length === 1 ? matches[0] : null;
}
export function canEnterPortal(portal: PortalType | null, profile: any): boolean {
  return portal !== null && authorizedPortal(profile) === portal;
}
export const normalizePath = (path: string) => '/' + path.replace(/^\/+|\/+$/g, '').toLowerCase();
const common = ['/dashboard', '/notifications', '/updateprofile', '/changepassword'];
const scoped: Record<'sales'|'finance'|'warehouse'|'support', string[]> = {
  sales: ['/orders', '/orders/:orderreference/dispatch', '/sales-analytics', '/product-sales-report', '/category-sales-report', '/sales/report', '/delivery-report', '/returns-report', '/usermanagement', '/correctionrequests', '/coupons'],
  finance: ['/return-refund', '/fiance/cooloff', '/fiance/cancelrefund', '/fiance/buyback', '/creditnotes', '/payment', '/payout', '/fiance/commissioncalendar', '/fiance/financereport', '/finance/hsn-report', '/finance/statewise-report', '/igniteexports', '/sales/report', '/returns-report'],
  support: ['/contact', '/orders', '/usermanagement', '/correctionrequests', '/return-refund', '/fiance/cancelrefund', '/fiance/buyback'],
  warehouse: ['/addwarehouse', '/productsaasignment', '/warehouse/products', '/warehouse/inventory', '/orders', '/orders/:orderreference/dispatch', '/delivery-report'],
};
/** Admin keeps its existing business catalog, subject to backend permissions; superadmin has all registered pages. */
export function portalAllowsRoute(portal: PortalType | null, route: string): boolean {
  if (!portal) return false;
  const path = normalizePath(route);
  if (path === '/' || common.includes(path)) return true;
  if (portal === 'superadmin' || portal === 'admin') return true;
  return scoped[portal].includes(path);
}
