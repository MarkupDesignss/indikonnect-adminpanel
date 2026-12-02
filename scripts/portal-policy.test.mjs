import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PORTALS, resolvePortal, canEnterPortal, authorizedPortal, portalAllowsRoute } from '../src/config/portalPolicy.ts';
import { canAccessRoute, filterPortalMenu, menuWithAllRoutes } from '../src/config/routePermissions.ts';
const roles = { sales: 'sales-manager', admin: 'admin', finance: 'finance-manager', warehouse: 'warehouse-executive', superadmin: 'super-admin', support: 'support' };
const profile = (...slugs) => ({ admin: {id: 1}, roles: slugs.map(slug => ({slug})) });
const checks = (allowed = [], superadmin = false) => ({
  hasPermission: p => allowed.includes(p), hasAnyPermission: ps => ps.some(p => allowed.includes(p)),
  hasAllPermissions: ps => ps.every(p => allowed.includes(p)), hasModuleAccess: () => true, isSuperAdmin: superadmin,
});
for (const role of PORTALS) for (const portal of PORTALS) {
  test(`${role} credential → ${portal} domain: ${role === portal ? 'allow' : 'deny'}`, () => {
    assert.equal(canEnterPortal(resolvePortal(`${portal}.indiekonnect.com`), profile(roles[role])), role === portal);
  });
}
test('only six exact production hosts; local aliases only in dev', () => {
  for (const portal of PORTALS) {
    assert.equal(resolvePortal(`${portal}.indiekonnect.com`), portal);
    assert.equal(resolvePortal(`${portal}.localhost`), null);
    assert.equal(resolvePortal(`${portal}.localhost`, true), portal);
  }
  for (const host of ['indiekonnect.com', 'www.indiekonnect.com', 'admin.evil.com', 'finance.indiekonnect.com.evil.com', 'localhost', 'support.indiekonnect.com.evil.com']) assert.equal(resolvePortal(host, true), null);
});
test('unknown or ambiguous roles, missing identity, fail closed', () => {
  for (const p of [null, {}, {roles:['admin']}, profile(), profile('support-manager'), profile('support','finance'), profile('not-admin'), profile('admin','finance'), profile('super-admin','sales')]) assert.equal(authorizedPortal(p), null);
  assert.equal(authorizedPortal(profile('Sales Executive','sales-manager')), 'sales');
  assert.equal(authorizedPortal({admin:{id:1, roles:['super_admin']}}), 'superadmin');
});
test('route permissions do not let broad module access or a superadmin flag bypass domain policy', () => {
  assert.equal(canAccessRoute('sales','/Finance/hsn-report',checks(['hsn-report.view'],true)),false);
  assert.equal(canAccessRoute('warehouse','/RoleManagement/role',checks(['role.view'])),false);
  assert.equal(canAccessRoute('finance','/inventory/products',checks(['product.view'])),false);
  assert.equal(canAccessRoute('admin','/inventory/products',checks()),false);
  assert.equal(canAccessRoute('admin','/inventory/products',checks(['product.view'])),true);
  assert.equal(canAccessRoute('sales','/orders/:orderReference/dispatch',checks(['order.details'])),true);
  assert.equal(canAccessRoute('sales','/orders/:orderReference/dispatch',checks()),false);
  assert.equal(canAccessRoute('finance','/dashboard',checks()),true);
  assert.equal(canAccessRoute('superadmin','/not-a-registered-route',checks([],true)),false);
  assert.equal(canAccessRoute(null,'/dashboard',checks([],true)),false);
});
test('all 54 original protected routes and warehouse alias have permission metadata', () => {
  const source = readFileSync(new URL('../src/routes/index.tsx',import.meta.url),'utf8');
  const catalog = source.split('const pageCatalog = [')[1].split('];')[0];
  const paths = [...catalog.matchAll(/path: "([^"]+)"/g)].map(m=>m[1]);
  assert.equal(paths.length, 55);
  for (const path of paths) assert.equal(canAccessRoute('superadmin',path,checks([],true)),true, path);
});
test('menu and route permissions agree for every portal', () => {
  const leaves = items => items.flatMap(i=>i.children?.length?leaves(i.children):[i]);
  for (const portal of PORTALS) {
    const allowed = checks(['order.view','product.view','role.view','hsn-report.view','notification.view'], portal==='superadmin');
    const menu = leaves(filterPortalMenu(menuWithAllRoutes,portal,allowed));
    for (const item of menu) assert.equal(canAccessRoute(portal,item.path,allowed),true,item.path);
    for (const item of leaves(menuWithAllRoutes)) assert.equal(menu.some(i=>i.path===item.path),canAccessRoute(portal,item.path,allowed),item.path);
  }
});
test('domain selection is independent of path and legacy paths are never module routes', () => {
  assert.equal(resolvePortal('sales.indiekonnect.com'), 'sales');
  assert.equal(portalAllowsRoute('sales','/indiekonnect-finance/dashboard'),false);
  assert.equal(canAccessRoute('admin','/indiekonnect-finance/dashboard',checks([],true)),false);
});

test('warehouse-only account needs an explicitly active and current backend assignment', () => {
  const assignment = {role_slug:'warehouse-manager', is_active:true, is_current:true};
  const assigned = {admin:{id:1}, roles:[], has_warehouse_access:true, warehouse_assignments:[assignment]};
  assert.equal(authorizedPortal(assigned),'warehouse');
  assert.equal(authorizedPortal({...assigned, has_warehouse_access:false}),null);
  assert.equal(authorizedPortal({...assigned, warehouse_assignments:[{...assignment,is_current:false}]}),null);
  assert.equal(authorizedPortal({...assigned, warehouse_assignments:[{...assignment,is_active:false}]}),null);
  assert.equal(authorizedPortal({...assigned, roles:['admin']}),'admin');
  assert.equal(authorizedPortal({...assigned, roles:['support']}),'support');
  assert.equal(canEnterPortal('warehouse', {...assigned, roles:['support']}),false);
});


test('support uses the exact role and host, not a privileged fallback', () => {
  assert.equal(PORTALS.length, 6);
  assert.equal(authorizedPortal(profile('Support')), 'support');
  assert.equal(resolvePortal('SUPPORT.INDIEKONNECT.COM'), 'support');
  assert.equal(resolvePortal('support.localhost'), null);
  assert.equal(resolvePortal('support.localhost', true), 'support');
  assert.equal(authorizedPortal(profile('support', 'admin')), null);
});
test('support routes require permissions and cannot bypass scope', () => {
  const allow = ['/contact','/orders','/usermanagement','/correctionrequests','/return-refund','/fiance/cancelrefund','/fiance/buyback'];
  for (const route of allow) {
    assert.equal(portalAllowsRoute('support', route), true, route);
    assert.equal(canAccessRoute('support', route, checks()), false, route);
    assert.equal(canAccessRoute('support', route, {...checks(), hasAnyPermission: () => true, hasAllPermissions: () => true}), true, route);
  }
  assert.equal(canAccessRoute('support','/contact',checks(['contacts.view'])),true);
  assert.equal(canAccessRoute('support','/contact',checks(['contact_us.view'])),false);
  for (const route of ['/warehouse/orders','/warehouse/inventory','/orders/:orderReference/dispatch','/Payout','/payment','/finance/hsn-report','/rolemanagement/role','/settingsmanagement','/cms/content']) {
    assert.equal(canAccessRoute('support',route,{...checks([],true),hasAnyPermission:()=>true,hasAllPermissions:()=>true}),false,route);
  }
});
test('support development and build scripts exist', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
  assert.match(pkg.scripts['dev:support'], /support\.localhost:5173/);
  assert.equal(pkg.scripts['build:support'], 'npm run build');
});
