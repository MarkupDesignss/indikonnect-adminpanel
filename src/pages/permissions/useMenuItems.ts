
// src/pages/permissions/useMenuItems.ts

import { useMemo } from "react";

import {
  type MenuItem,
} from "../../config/menu";

import {
  filterPortalMenu,
  menuWithAllRoutes,
} from "../../config/routePermissions";

import { getPortalType } from "../../config/portalConfig";
import usePermissions from "./usePermissions";

// =====================================================
// CONSTANTS
// =====================================================

const EMPTY_MENU: MenuItem[] = [];

const HIDDEN_MENU_LABELS = new Set([
  "payout",
  "cool off",
  "cooloff",
  "attributes",
]);

interface MenuAccess {
  hasPermission: (slug: string) => boolean;
  hasAnyPermission: (slugs: string[]) => boolean;
  hasAllPermissions: (slugs: string[]) => boolean;
  hasModuleAccess: (module: string) => boolean;
  isSuperAdmin: boolean;
}

// =====================================================
// NORMALIZE MENU VALUES
// =====================================================

const normalizeMenuValue = (value: unknown): string =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");

// =====================================================
// CHECK ITEM PERMISSION
// =====================================================

const hasItemAccess = (
  item: MenuItem,
  access: MenuAccess
): boolean => {
  if (access.isSuperAdmin) {
    return true;
  }

  if (item.isPublic) {
    return true;
  }

  const permissionChecks: boolean[] = [];

  if (item.permission) {
    permissionChecks.push(
      access.hasPermission(item.permission)
    );
  }

  if (
    Array.isArray(item.anyOf) &&
    item.anyOf.length > 0
  ) {
    permissionChecks.push(
      access.hasAnyPermission(item.anyOf)
    );
  }

  if (
    Array.isArray(item.allOf) &&
    item.allOf.length > 0
  ) {
    if (!access.hasAllPermissions(item.allOf)) {
      return false;
    }
  }

  // Explicit permission rules take priority over
  // a generic module-level check.
  if (permissionChecks.length > 0) {
    return permissionChecks.some(Boolean);
  }

  if (Array.isArray(item.allOf) && item.allOf.length > 0) {
    return true;
  }

  if (item.module) {
    return access.hasModuleAccess(item.module);
  }

  return false;
};

// =====================================================
// RECURSIVE MENU FILTER
// =====================================================

const filterAuthorizedMenu = (
  items: MenuItem[],
  access: MenuAccess
): MenuItem[] => {
  if (!Array.isArray(items)) {
    return [];
  }

  return items.reduce<MenuItem[]>((result, item) => {
    const label = normalizeMenuValue(item.label);

    const path = normalizeMenuValue(item.path);

    // Always hide these menu items.
    if (
      HIDDEN_MENU_LABELS.has(label) ||
      HIDDEN_MENU_LABELS.has(path.replace(/^\/+/, ""))
    ) {
      return result;
    }

    // Recursively filter nested children.
    const children = Array.isArray(item.children)
      ? filterAuthorizedMenu(item.children, access)
      : undefined;

    const hasChildren =
      Array.isArray(children) && children.length > 0;

    const ownAccess = hasItemAccess(item, access);

    // A heading is visible only when it has
    // at least one accessible child.
    if (item.isHeading) {
      if (!hasChildren && !ownAccess) {
        return result;
      }

      result.push({
        ...item,
        ...(Array.isArray(item.children)
          ? { children }
          : {}),
      });

      return result;
    }

    // Keep dropdown parents if at least one child
    // is accessible, even when the parent has no
    // individual permission.
    if (hasChildren) {
      result.push({
        ...item,
        children,
      });

      return result;
    }

    // Leaf items require their own permission.
    if (ownAccess) {
      result.push({
        ...item,
        ...(Array.isArray(item.children)
          ? { children: [] }
          : {}),
      });
    }

    return result;
  }, []);
};

// =====================================================
// HOOK RETURN TYPE
// =====================================================

interface MenuItemsState {
  menuItems: MenuItem[];
  loading: boolean;
}

// =====================================================
// MENU ITEMS HOOK
// =====================================================

export const useMenuItemsState = (): MenuItemsState => {
  const {
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    hasModuleAccess,
    isSuperAdmin,
    loading,
  } = usePermissions();

  const visibleMenuItems = useMemo(() => {
    // Never show menu before permissions are loaded.
    if (loading) {
      return EMPTY_MENU;
    }

    const access: MenuAccess = {
      hasPermission,
      hasAnyPermission,
      hasAllPermissions,
      hasModuleAccess,
      isSuperAdmin,
    };

    // First apply portal-specific menu restrictions.
    const portalMenu = filterPortalMenu(
      menuWithAllRoutes,
      getPortalType(),
      access
    );

    // Then apply strict permission-based filtering.
    return filterAuthorizedMenu(
      portalMenu,
      access
    );
  }, [
    loading,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    hasModuleAccess,
    isSuperAdmin,
  ]);

  return {
    menuItems: visibleMenuItems,
    loading,
  };
};

// =====================================================
// BACKWARD-COMPATIBLE HOOK
// =====================================================

export const useMenuItems = (): MenuItem[] => {
  const { menuItems } = useMenuItemsState();

  return menuItems;
};

export default useMenuItems;
