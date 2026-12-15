import { menuItems, type MenuItem } from './menu.ts';
import { normalizePath, portalAllowsRoute, type PortalType } from './portalPolicy.ts';
export type PermissionCheckers = {
  hasPermission: (slug: string) => boolean;
  hasAnyPermission: (slugs: string[]) => boolean;
  hasAllPermissions: (slugs: string[]) => boolean;
  hasModuleAccess: (module: string) => boolean;
  isSuperAdmin: boolean;
};
const leaves = (items: MenuItem[]): MenuItem[] => items.flatMap(i => i.children?.length ? leaves(i.children) : [i]);
const existing = new Map(leaves(menuItems).map(i => [normalizePath(i.path), i]));
const extra: MenuItem[] = [
  { path: '/inventory/AttributesManagement', label: 'Attributes', icon: 'list', permission: 'attribute.view', module: 'attribute' },
  // { path: '/cms/growth', label: 'Growth Steps', icon: 'trending_up', anyOf: ['growth_steps.view', 'growth steps.view'], module: 'growth steps' },
  { path: '/Payout', label: 'Payout', icon: 'payments', permission: 'payout.view', module: 'payout' },
  { path: '/Fiance/CoolOff', label: 'Cool Off', icon: 'assignment_return', permission: 'return_refund.view', module: 'return_refund' },
];
for (const i of extra) existing.set(normalizePath(i.path), i);
existing.get('/rolemanagement/role')!.anyOf = ['role.view', 'roles.view', 'role_management.view'];
existing.get('/rolemanagement/addmember')!.anyOf = ['admin_member.view', 'admin_member.details', 'admin_member.create', 'add_member.create'];
existing.get('/settingsmanagement')!.anyOf = ['admin settings.view', 'settings.view'];
existing.set('/orders/:orderreference/dispatch', existing.get('/orders')!);
existing.set('/warehouse/orders', existing.get('/orders')!);
existing.set('/', existing.get('/dashboard')!);
export const menuWithAllRoutes = [...menuItems, ...extra];
export function canAccessRoute(portal: PortalType | null, path: string, checks: PermissionCheckers): boolean {
  const normalized = normalizePath(path);
  if (portal === 'support' && normalized === '/warehouse/orders') return false;
  const canonical = normalized === '/warehouse/orders' ? '/orders' : normalized;
  if (!portalAllowsRoute(portal, canonical)) return false;
  const item = existing.get(normalized);
  if (!item) return false;
  // Manual documents are limited to explicitly authorized admin reviewers.
  if (normalized === '/kycverification') return (portal === 'admin' || portal === 'superadmin') && checks.hasPermission('kyc.approve');
  if (checks.isSuperAdmin && portal === 'superadmin') return true;
  if (item.isPublic) return true; // authenticated account routes only
  if (item.allOf?.length && !checks.hasAllPermissions(item.allOf)) return false;
  const alternatives = [...(item.anyOf ?? []), ...(item.permission ? [item.permission] : [])];
  if (alternatives.length) return checks.hasAnyPermission(alternatives);
  if (item.allOf?.length) return true;
  return !!item.module && checks.hasModuleAccess(item.module);
}
export function filterPortalMenu(items: MenuItem[], portal: PortalType | null, checks: PermissionCheckers): MenuItem[] {
  return items.flatMap(item => {
    if (item.children?.length) {
      const children = filterPortalMenu(item.children, portal, checks);
      return children.length ? [{ ...item, children }] : [];
    }
    return canAccessRoute(portal, item.path, checks) ? [item] : [];
  });
}
