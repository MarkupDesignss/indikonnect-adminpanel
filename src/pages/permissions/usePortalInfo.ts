import { useMemo } from "react";
import { getPortalName, getPortalType } from "../../config/portalConfig";
import { usePermissions } from "./usePermissions";

export interface PortalInfo {
  portalName: string;
  isWarehousePortal: boolean;
  warehouseName: string | null;
  warehouseCode: string | null;
  loading: boolean;
  error: string | null;
}

/**
 * Derives portal details from the shared usePermissions cache.
 * It intentionally does not call adminApi.me() itself.
 */
export const usePortalInfo = (): PortalInfo => {
  const {
    admin,
    warehouseAssignments,
    loading,
    error,
  } = usePermissions();

  const portalName = getPortalName();

  const warehouseName = useMemo(() => {
    if (admin?.warehouse_name) return admin.warehouse_name;
    const assignment =
      warehouseAssignments.find((item) => item?.is_primary) ||
      warehouseAssignments[0];
    return assignment?.warehouse?.name ?? null;
  }, [admin, warehouseAssignments]);

  const warehouseCode = useMemo(() => {
    if (admin?.warehouse_code) return admin.warehouse_code;
    const assignment =
      warehouseAssignments.find((item) => item?.is_primary) ||
      warehouseAssignments[0];
    return assignment?.warehouse?.code ?? null;
  }, [admin, warehouseAssignments]);

  return {
    portalName,
    isWarehousePortal: getPortalType() === "warehouse",
    warehouseName: warehouseName || null,
    warehouseCode: warehouseCode || null,
    loading,
    error,
  };
};

export default usePortalInfo;
