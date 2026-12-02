/**
 * Shared portal identity and route-registration policy.
 *
 * Hostname + assigned role determine which portal the user can enter.
 * After portal verification, registered pages are shared across portals;
 * page access and menu visibility are controlled by API permissions.
 */

export const PORTALS = [
  "sales",
  "admin",
  "finance",
  "warehouse",
  "superadmin",
  "support",
] as const;

export type PortalType = (typeof PORTALS)[number];

export const PORTAL_NAMES: Record<PortalType, string> = {
  sales: "Sales Portal",
  admin: "Admin Portal",
  finance: "Finance Portal",
  warehouse: "Warehouse Portal",
  superadmin: "Super Admin Portal",
  support: "Support Portal",
};

const roleAliases: Record<PortalType, readonly string[]> = {
  sales: ["sales", "sales-manager", "sales-executive"],
  admin: ["admin"],
  finance: ["finance", "finance-manager"],
  warehouse: ["warehouse", "warehouse-manager", "warehouse-executive"],
  superadmin: ["super-admin", "superadmin"],
  support: ["support"],
};

export function resolvePortal(
  hostname: string,
  development = false
): PortalType | null {
  const host = hostname.toLowerCase();

  return (
    PORTALS.find(
      (portal) =>
        host === `${portal}.indiekonnect.com` ||
        (development && host === `${portal}.localhost`)
    ) ?? null
  );
}

export function roleSlug(role: unknown): string {
  const value =
    typeof role === "string"
      ? role
      : role && typeof role === "object"
        ? (role as { slug?: unknown; name?: unknown }).slug ||
          (role as { name?: unknown }).name
        : "";

  return typeof value === "string"
    ? value.trim().toLowerCase().replace(/[\s_-]+/g, "-")
    : "";
}

export function profileRoles(profile: any): unknown[] {
  if (Array.isArray(profile?.roles) && profile.roles.length) {
    return profile.roles;
  }

  if (Array.isArray(profile?.admin?.roles)) {
    return profile.admin.roles;
  }

  return [];
}

export function authorizedPortal(profile: any): PortalType | null {
  if (!profile?.admin?.id) return null;

  const roles = profileRoles(profile).map(roleSlug);

  const matches = PORTALS.filter((portal) =>
    roles.some((role) => roleAliases[portal].includes(role))
  );

  // Warehouse-scoped users may have no global role only when their
  // current, active warehouse assignment explicitly establishes it.
  if (
    roles.length === 0 &&
    profile.has_warehouse_access === true &&
    Array.isArray(profile.warehouse_assignments)
  ) {
    const assigned = profile.warehouse_assignments.some(
      (assignment: any) =>
        assignment?.is_active === true &&
        assignment?.is_current === true &&
        roleAliases.warehouse.includes(
          roleSlug(assignment.role_slug || assignment.role)
        )
    );

    if (assigned) return "warehouse";
  }

  // No implicit admin bypass. Ambiguous cross-portal roles fail closed.
  return matches.length === 1 ? matches[0] : null;
}

export function canEnterPortal(
  portal: PortalType | null,
  profile: any
): boolean {
  return portal !== null && authorizedPortal(profile) === portal;
}

export const normalizePath = (path: string) =>
  "/" + path.replace(/^\/+|\/+$/g, "").toLowerCase();

/**
 * This function is used only when registering the route catalog.
 * It deliberately does not maintain portal-specific route allowlists.
 * All portals register the same pages; RoutePermissionGuard checks each
 * page against permissions_grouped from /me.
 */
export function portalAllowsRoute(
  portal: PortalType | null,
  route: string
): boolean {
  if (!portal || !route) return false;

  const path = normalizePath(route);

  return true;
}
