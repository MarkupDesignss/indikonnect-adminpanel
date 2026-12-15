"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Search,
  RefreshCw,
  Package,
  Warehouse as WarehouseIcon,
  X,
  Check,
  Image as ImageIcon,
  AlertCircle,
  Boxes,
  SlidersHorizontal,
} from "lucide-react";

import { toast } from "react-hot-toast";

import {
  productApi,
  Product,
} from "../../api/endpoints/product";

import warehousesApi, {
  Warehouse,
} from "../../api/endpoints/warehouse";

import logoApi from "../../api/endpoints/logoApi";

import { usePermissions } from "../permissions/usePermissions";
import PermissionLoadingState from "@/components/common/PermissionLoadingState";

// =====================================================
// CONSTANTS
// =====================================================

const DEFAULT_LOGO_URL =
  "https://www.markupdesigns.net/indikonnect/storage/logos/MmVFOudCiVU3Y8C0sf2gEEXna5jSKroCDj8xYMo0.png";

// Records per API call. All pages are fetched, then shown in one table.
const API_PER_PAGE = 100;

// =====================================================
// HELPERS
// =====================================================

const formatCurrency = (
  value: string | number | undefined,
) => {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return "₹0";
  }

  const numericValue = Number(value);

  if (Number.isNaN(numericValue)) {
    return `₹${value}`;
  }

  return `₹${numericValue.toLocaleString("en-IN")}`;
};

const getProductImage = (product: Product) => {
  return (
    product.primary_image_url ||
    product.primary_image ||
    product.images?.find((img: any) => img.is_primary)?.image_url ||
    product.images?.[0]?.image_url ||
    ""
  );
};

/** Product identifiers supplied by the products API. */
const getProductSku = (product: Product): string =>
  String(product.product_code ?? "").trim() || "-";

const getProductHsnCode = (product: Product): string =>
  String((product as any).hsn_code ?? "").trim() || "-";

/**
 * Product status is different from stock status.
 *
 * API response may not contain a `status` field.
 * In that case, use is_published and stock_status.
 */
const getProductStatus = (product: Product): string => {
  const item = product as any;

  const apiStatus = String(item.status || "").toLowerCase();

  if (
    ["active", "inactive", "draft"].includes(apiStatus)
  ) {
    return apiStatus;
  }

  if (
    item.is_published === true ||
    Number(item.is_published) === 1
  ) {
    return "active";
  }

  // API response example:
  // is_published: false
  // stock_status: "draft"
  if (
    String(item.stock_status || "").toLowerCase() === "draft"
  ) {
    return "draft";
  }

  return "inactive";
};

/**
 * Normalize stock status using actual available quantity.
 *
 * Priority:
 * 1. Out of stock
 * 2. Inactive
 * 3. Low stock
 * 4. In stock
 */
const getProductStockStatus = (
  product: Product,
): string => {
  const item = product as any;

  const apiStockStatus = String(
    item.stock_status || "",
  ).toLowerCase();

  const quantity = Number(
    item.stock_quantity ??
    item.stock_movement?.available_stock ??
    0,
  );

  const lowStockThreshold = Number(
    item.low_stock_threshold ?? 0,
  );

  if (
    apiStockStatus === "out_of_stock" ||
    quantity <= 0
  ) {
    return "out_of_stock";
  }

  if (apiStockStatus === "inactive") {
    return "inactive";
  }

  if (
    apiStockStatus === "low_stock" ||
    (lowStockThreshold > 0 &&
      quantity <= lowStockThreshold)
  ) {
    return "low_stock";
  }

  if (
    apiStockStatus === "active" ||
    quantity > 0
  ) {
    return "active";
  }

  return "inactive";
};

// =====================================================
// STATUS BADGE
// =====================================================

const StatusBadge = ({
  product,
}: {
  product: Product;
}) => {
  const status = getProductStatus(product);

  const configMap: Record<
    string,
    {
      label: string;
      className: string;
    }
  > = {
    active: {
      label: "Active",
      className:
        "bg-[#EAF3FF] text-[#2D6FE8] border-[#2D6FE8]/20",
    },

    inactive: {
      label: "Inactive",
      className:
        "bg-[#F4F8FD] text-[#6B7280] border-[#DCE6F2]",
    },

    draft: {
      label: "Draft",
      className:
        "bg-[#FEF9C3] text-[#A16207] border-[#FACC15]/40",
    },
  };

  const config = configMap[status] || {
    label: status || "Unknown",
    className:
      "bg-[#F4F8FD] text-[#6B7280] border-[#DCE6F2]",
  };

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold ${config.className}`}
    >
      {config.label}
    </span>
  );
};

// =====================================================
// STOCK BADGE
// =====================================================

const StockBadge = ({
  product,
}: {
  product: Product;
}) => {
  const status = getProductStockStatus(product);

  const configMap: Record<
    string,
    {
      label: string;
      className: string;
    }
  > = {
    active: {
      label: "In Stock",
      className:
        "bg-[#EAF3FF] text-[#2D6FE8] border-[#2D6FE8]/20",
    },

    low_stock: {
      label: "Low Stock",
      className:
        "bg-[#FEF9C3] text-[#A16207] border-[#FACC15]/40",
    },

    inactive: {
      label: "Inactive",
      className:
        "bg-[#F4F8FD] text-[#6B7280] border-[#DCE6F2]",
    },

    out_of_stock: {
      label: "Out of Stock",
      className:
        "bg-[#FEF2F2] text-[#C23B32] border-[#C23B32]/20",
    },
  };

  const config = configMap[status] || {
    label: status || "Unknown",
    className:
      "bg-[#F4F8FD] text-[#6B7280] border-[#DCE6F2]",
  };

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold ${config.className}`}
    >
      {config.label}
    </span>
  );
};

// =====================================================
// PAGE
// =====================================================

const Productsaasignment: React.FC = () => {
  // ===================================================
  // PERMISSIONS
  // ===================================================

  const {
    hasPermission,
    hasModuleAccess,
    isSuperAdmin,
    loading: permissionsLoading,
  } = usePermissions();

  const canViewProducts = useMemo(
    () =>
      isSuperAdmin ||
      hasModuleAccess("warehouse") ||
      hasModuleAccess("product") ||
      hasPermission("warehouse.view") ||
      hasPermission("product.view"),
    [
      isSuperAdmin,
      hasModuleAccess,
      hasPermission,
    ],
  );

  const canAssignProducts = useMemo(
    () =>
      isSuperAdmin ||
      hasPermission("warehouse.update") ||
      hasPermission("warehouse.assign") ||
      hasPermission("product.update"),
    [isSuperAdmin, hasPermission],
  );

  // ===================================================
  // INITIAL LOADING
  // ===================================================

  const [initialDataLoading, setInitialDataLoading] =
    useState(true);

  const [logoLoading, setLogoLoading] =
    useState(true);

  const [logoUrl, setLogoUrl] = useState<string>(
    DEFAULT_LOGO_URL,
  );

  // ===================================================
  // PRODUCTS
  // ===================================================

  // Every product from every API page.
  const [allProducts, setAllProducts] = useState<Product[]>(
    [],
  );

  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] =
    useState<string>("all");

  const [stockFilter, setStockFilter] =
    useState<string>("all");

  // ===================================================
  // SELECTION
  // ===================================================

  const [selectionMode, setSelectionMode] =
    useState(false);

  const [selectedProducts, setSelectedProducts] =
    useState<Product[]>([]);

  // ===================================================
  // WAREHOUSE MODAL
  // ===================================================

  const [assignModalOpen, setAssignModalOpen] =
    useState(false);

  const [warehouseLoading, setWarehouseLoading] =
    useState(false);

  const [warehouses, setWarehouses] =
    useState<Warehouse[]>([]);

  const [selectedWarehouseId, setSelectedWarehouseId] =
    useState<number | "">("");

  const [assignLoading, setAssignLoading] =
    useState(false);

  const [selectedVariants, setSelectedVariants] =
    useState<Record<number, number | null>>({});

  // ===================================================
  // FETCH LOGO
  // ===================================================

  useEffect(() => {
    let isMounted = true;

    const fetchLogo = async () => {
      try {
        const response = await logoApi.getLogo();

        const responseData = response?.data as any;

        const receivedLogo =
          responseData?.data?.logo ||
          responseData?.logo ||
          responseData?.data?.data?.logo ||
          responseData?.data?.data?.data?.logo;

        if (
          isMounted &&
          typeof receivedLogo === "string" &&
          receivedLogo.trim()
        ) {
          setLogoUrl(receivedLogo.trim());
        }
      } catch (error) {
        console.error("Fetch logo error:", error);

        if (isMounted) {
          setLogoUrl(DEFAULT_LOGO_URL);
        }
      } finally {
        if (isMounted) {
          setLogoLoading(false);
        }
      }
    };

    void fetchLogo();

    return () => {
      isMounted = false;
    };
  }, []);

  // ===================================================
  // FETCH ALL PRODUCTS (ALL API PAGES)
  // Search and filters then work locally on this list.
  // ===================================================

  const fetchProducts = useCallback(
    async (isInitialLoad = false) => {
      try {
        setLoading(true);

        const firstResponse = await productApi.getProducts({
          page: 1,
          per_page: API_PER_PAGE,
        });

        const firstData = firstResponse?.data;

        const productList: Product[] = Array.isArray(
          firstData?.data,
        )
          ? [...firstData.data]
          : [];

        const apiLastPage = Math.max(
          Number(firstData?.pagination?.last_page || 1),
          1,
        );

        // Hit every remaining page.
        if (apiLastPage > 1) {
          const remainingResponses = await Promise.all(
            Array.from(
              { length: apiLastPage - 1 },
              (_, index) =>
                productApi.getProducts({
                  page: index + 2,
                  per_page: API_PER_PAGE,
                }),
            ),
          );

          remainingResponses.forEach((response) => {
            const pageData = response?.data;

            if (Array.isArray(pageData?.data)) {
              productList.push(...pageData.data);
            }
          });
        }

        // Avoid duplicates if API pages overlap.
        const uniqueProducts = Array.from(
          new Map(
            productList.map((product) => [
              product.id,
              product,
            ]),
          ).values(),
        );

        setAllProducts(uniqueProducts);
      } catch (error: any) {
        console.error("Products API Error:", error);

        toast.error(
          error?.response?.data?.message ||
          "Failed to load products",
        );

        setAllProducts([]);
      } finally {
        setLoading(false);

        if (isInitialLoad) {
          setInitialDataLoading(false);
        }
      }
    },
    [],
  );

  // ===================================================
  // FETCH AFTER PERMISSIONS
  // ===================================================

  useEffect(() => {
    if (permissionsLoading) {
      return;
    }

    if (!canViewProducts) {
      setInitialDataLoading(false);
      return;
    }

    void fetchProducts(true);
  }, [
    fetchProducts,
    canViewProducts,
    permissionsLoading,
  ]);

  // ===================================================
  // PAGE LOADING
  // ===================================================

  const pageLoading =
    permissionsLoading ||
    logoLoading ||
    initialDataLoading;

  // ===================================================
  // SEARCH + FILTERS (LOCAL)
  // ===================================================

  const products = useMemo(() => {
    const query = search.trim().toLowerCase();

    return allProducts.filter((product) => {
      const matchesSearch =
        !query ||
        String(product.name ?? "")
          .toLowerCase()
          .includes(query) ||
        getProductSku(product).toLowerCase().includes(query) ||
        getProductHsnCode(product)
          .toLowerCase()
          .includes(query) ||
        String(
          product.category?.title ||
          product.category?.name ||
          "",
        )
          .toLowerCase()
          .includes(query);

      const matchesStatus =
        statusFilter === "all" ||
        getProductStatus(product) === statusFilter;

      const matchesStock =
        stockFilter === "all" ||
        getProductStockStatus(product) === stockFilter;

      return matchesSearch && matchesStatus && matchesStock;
    });
  }, [allProducts, search, statusFilter, stockFilter]);

  const handleClearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setStockFilter("all");
  };

  const hasActiveFilters =
    search.trim() !== "" ||
    statusFilter !== "all" ||
    stockFilter !== "all";

  // ===================================================
  // SELECTION HELPERS
  // ===================================================

  const isSelected = (productId: number) => {
    return selectedProducts.some(
      (product) => product.id === productId,
    );
  };

  const toggleProduct = (product: Product) => {
    setSelectedProducts((prev) => {
      const exists = prev.some(
        (item) => item.id === product.id,
      );

      if (exists) {
        return prev.filter(
          (item) => item.id !== product.id,
        );
      }

      return [...prev, product];
    });
  };

  const allVisibleSelected = useMemo(() => {
    if (!products.length) return false;

    return products.every((product) =>
      selectedProducts.some(
        (selected) => selected.id === product.id,
      ),
    );
  }, [products, selectedProducts]);

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedProducts((prev) =>
        prev.filter(
          (selected) =>
            !products.some(
              (product) => product.id === selected.id,
            ),
        ),
      );

      return;
    }

    setSelectedProducts((prev) => {
      const existingIds = new Set(
        prev.map((item) => item.id),
      );

      const newProducts = products.filter(
        (product) => !existingIds.has(product.id),
      );

      return [...prev, ...newProducts];
    });
  };

  const clearSelection = () => {
    setSelectedProducts([]);
    setSelectedVariants({});
    setSelectionMode(false);
    setAssignModalOpen(false);
  };

  // ===================================================
  // LOAD WAREHOUSES
  // ===================================================

  const loadWarehouses = async () => {
    try {
      setWarehouseLoading(true);

      const response = await warehousesApi.getAll(1, 100);

      const apiResponse = response?.data;

      const warehouseList = Array.isArray(
        apiResponse?.data?.data,
      )
        ? apiResponse.data.data
        : [];

      const activeWarehouses = warehouseList.filter(
        (warehouse) => warehouse.is_active === true,
      );

      setWarehouses(activeWarehouses);

      if (!activeWarehouses.length) {
        toast.error("No active warehouse found");
        return;
      }

      setAssignModalOpen(true);
    } catch (error: any) {
      console.error("Warehouse API Error:", error);

      toast.error(
        error?.response?.data?.message ||
        "Failed to load warehouses",
      );
    } finally {
      setWarehouseLoading(false);
    }
  };

  // ===================================================
  // OPEN ASSIGN MODAL
  // ===================================================

  const handleOpenAssign = async () => {
    if (!selectedProducts.length) {
      toast.error("Please select at least one product");
      return;
    }

    setSelectedWarehouseId("");

    const initialVariants: Record<
      number,
      number | null
    > = {};

    selectedProducts.forEach((product) => {
      initialVariants[product.id] = null;
    });

    setSelectedVariants(initialVariants);

    await loadWarehouses();
  };

  // ===================================================
  // ASSIGN PRODUCTS
  // ===================================================

  const handleAssignProducts = async () => {
    if (!selectedWarehouseId) {
      toast.error("Please select a warehouse");
      return;
    }

    if (!selectedProducts.length) {
      toast.error("Please select products");
      return;
    }

    try {
      setAssignLoading(true);

      const productIds = selectedProducts.map(
        (product) => product.id,
      );

      const variantIds = selectedProducts.map(
        (product) => {
          if (
            !product.variants ||
            product.variants.length === 0
          ) {
            return null;
          }

          return selectedVariants[product.id] ?? null;
        },
      );

      const payload = {
        warehouse_id: Number(selectedWarehouseId),
        product_id: productIds,
        variant_id: variantIds,
        quantity: 0,
      };

      console.log("Warehouse Stock Payload:", payload);

      const response =
        await productApi.assignProductsToWarehouse(payload);

      toast.success(
        response?.data?.message ||
        "Products assigned to warehouse successfully",
      );

      setAssignModalOpen(false);
      setSelectedWarehouseId("");
      setSelectedProducts([]);
      setSelectedVariants({});
      setSelectionMode(false);

      await fetchProducts();
    } catch (error: any) {
      console.error("Assign Warehouse Error:", error);

      toast.error(
        error?.response?.data?.message ||
        "Failed to assign products to warehouse",
      );
    } finally {
      setAssignLoading(false);
    }
  };

  // ===================================================
  // LOADING STATE
  // ===================================================

  if (pageLoading) {
    return <PermissionLoadingState logoUrl={logoUrl} />;
  }

  // ===================================================
  // ACCESS DENIED
  // ===================================================

  if (!canViewProducts) {
    return (
      <div className="flex min-h-[60vh] w-full items-center justify-center bg-[#F4F8FD] p-4 font-poppins">
        <div className="max-w-md rounded-2xl border border-[#DCE6F2] bg-white p-8 text-center shadow-lg">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FEF2F2] text-[#C23B32]">
            <AlertCircle size={26} />
          </div>

          <h2 className="text-lg font-bold text-[#111827]">
            Access Denied
          </h2>

          <p className="mt-2 text-sm text-[#6B7280]">
            You don't have access to the Product Assignment module.
          </p>
        </div>
      </div>
    );
  }

  // ===================================================
  // COLUMN COUNT
  // ===================================================

  const columnCount = (selectionMode ? 1 : 0) + 10;

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <div className="min-h-screen bg-white p-4 font-poppins md:p-6">
      {/* HEADER */}

      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF3FF]">
              <Package
                size={22}
                className="text-[#2D6FE8]"
              />
            </div>

            <div>
              <h1 className="text-[20px] font-medium tracking-tight text-[#111827] sm:text-[22px]">
                All Products
              </h1>

              <p className="text-sm text-[#111827]">
                View, search and assign products to warehouses
              </p>
            </div>
          </div>
        </div>

        {/* HEADER BUTTONS */}

        <div className="flex flex-wrap items-center gap-2">
          {selectionMode ? (
            <>
              <button
                type="button"
                onClick={clearSelection}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#DCE6F2] bg-white px-4 text-sm font-semibold text-[#111827] transition hover:bg-[#F4F8FD]"
              >
                <X size={16} />
                Cancel
              </button>

              <button
                type="button"
                onClick={toggleSelectAllVisible}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#DCE6F2] bg-white px-4 text-sm font-semibold text-[#2D6FE8] transition hover:bg-[#EAF3FF]"
              >
                <Check size={16} />
                {allVisibleSelected
                  ? "Unselect All"
                  : "Select All"}
              </button>

              {canAssignProducts && (
                <button
                  type="button"
                  onClick={handleOpenAssign}
                  disabled={
                    selectedProducts.length === 0 ||
                    warehouseLoading
                  }
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] px-4 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(45,111,232,0.15)] transition hover:-translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <WarehouseIcon size={17} />

                  {warehouseLoading
                    ? "Loading..."
                    : `Assign to Warehouse (${selectedProducts.length})`}
                </button>
              )}
            </>
          ) : (
            canAssignProducts && (
              <button
                type="button"
                onClick={() => setSelectionMode(true)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] px-4 text-sm font-semibold text-white transition hover:-translate-y-[1px]"
              >
                <WarehouseIcon size={17} />
                Assign Products to Warehouse
              </button>
            )
          )}

          <button
            type="button"
            onClick={() => void fetchProducts()}
            disabled={loading}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DCE6F2] bg-white text-[#2D6FE8] transition hover:bg-[#EAF3FF] disabled:opacity-50"
            title="Refresh"
          >
            <RefreshCw
              size={17}
              className={loading ? "animate-spin" : ""}
            />
          </button>
        </div>
      </div>

      {/* FILTER CARD */}

      <div className="mb-4 rounded-2xl border border-[#DCE6F2] bg-white p-3">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          {/* SEARCH */}

          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]"
            />

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search product name, SKU, HSN or category..."
              className="h-11 w-full rounded-lg border border-[#DCE6F2] bg-[#F4F8FD] pl-10 pr-4 text-sm text-[#111827] outline-none transition placeholder:text-[#6B7280] focus:border-[#2D6FE8] focus:bg-white focus:ring-4 focus:ring-[#2D6FE8]/10"
            />
          </div>

          {/* PRODUCT STATUS FILTER */}

          <div className="relative">
            <SlidersHorizontal
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]"
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-11 min-w-[160px] appearance-none rounded-lg border border-[#DCE6F2] bg-[#F4F8FD] pl-9 pr-8 text-sm font-medium text-[#111827] outline-none focus:border-[#2D6FE8] focus:ring-4 focus:ring-[#2D6FE8]/10"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="draft">Draft</option>
            </select>
          </div>

          {/* STOCK STATUS FILTER */}

          <div className="relative">
            <Boxes
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]"
            />

            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value)}
              className="h-11 min-w-[165px] appearance-none rounded-lg border border-[#DCE6F2] bg-[#F4F8FD] pl-9 pr-8 text-sm font-medium text-[#111827] outline-none focus:border-[#2D6FE8] focus:ring-4 focus:ring-[#2D6FE8]/10"
            >
              <option value="all">All Stock</option>
              <option value="active">In Stock</option>
              <option value="low_stock">Low Stock</option>
              <option value="inactive">Inactive</option>
              <option value="out_of_stock">Out of Stock</option>
            </select>
          </div>

          {/* CLEAR FILTERS */}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-[#DCE6F2] bg-white px-4 text-sm font-semibold text-[#C23B32] transition hover:bg-[#FEF2F2]"
            >
              <X size={15} />
              Clear Filters
            </button>
          )}
        </div>

        {/* ACTIVE FILTER SUMMARY */}

        {hasActiveFilters && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#DCE6F2] pt-3">
            <span className="text-xs font-semibold text-[#6B7280]">
              Active filters:
            </span>

            {search.trim() && (
              <span className="rounded-full bg-[#EAF3FF] px-2.5 py-1 text-[10px] font-semibold text-[#2D6FE8]">
                Search: {search.trim()}
              </span>
            )}

            {statusFilter !== "all" && (
              <span className="rounded-full bg-[#EAF3FF] px-2.5 py-1 text-[10px] font-semibold text-[#2D6FE8]">
                Status:{" "}
                {statusFilter.charAt(0).toUpperCase() +
                  statusFilter.slice(1)}
              </span>
            )}

            {stockFilter !== "all" && (
              <span className="rounded-full bg-[#FEF9C3] px-2.5 py-1 text-[10px] font-semibold text-[#A16207]">
                Stock:{" "}
                {stockFilter === "active"
                  ? "In Stock"
                  : stockFilter === "low_stock"
                    ? "Low Stock"
                    : stockFilter === "out_of_stock"
                      ? "Out of Stock"
                      : "Inactive"}
              </span>
            )}
          </div>
        )}
      </div>

      {/* SELECTED INFO */}

      {selectionMode && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2D6FE8]/20 bg-[#EAF3FF] px-4 py-3">
          <div className="flex items-center gap-2">
            <Check size={16} className="text-[#2D6FE8]" />

            <span className="text-sm font-semibold text-[#111827]">
              {selectedProducts.length} product
              {selectedProducts.length === 1 ? "" : "s"} selected
            </span>
          </div>

          {selectedProducts.length > 0 && (
            <span className="text-xs text-[#6B7280]">
              Select warehouse to assign these products
            </span>
          )}
        </div>
      )}

      {/* TABLE */}

      <div className="overflow-hidden rounded-2xl border border-[#DCE6F2] bg-white shadow-[0_8px_30px_rgba(45,111,232,0.04)]">
        {/* Fits the laptop width (no horizontal scroll).
            Only small screens can scroll sideways as a fallback. */}
        <div className="w-full overflow-x-auto lg:overflow-x-visible">
          <table className="w-full min-w-[960px] table-fixed lg:min-w-0">
            <colgroup>
              {selectionMode && (
                <col style={{ width: "3%" }} />
              )}

              <col style={{ width: "4%" }} />
              <col
                style={{
                  width: selectionMode ? "17%" : "20%",
                }}
              />
              <col style={{ width: "10%" }} />
              <col style={{ width: "8%" }} />
              <col style={{ width: "11%" }} />
              <col style={{ width: "9%" }} />
              <col style={{ width: "10%" }} />
              <col style={{ width: "7%" }} />
              <col style={{ width: "9%" }} />
              <col style={{ width: "12%" }} />
            </colgroup>

            <thead>
              <tr className="bg-[#4F8FF7]">
                {selectionMode && (
                  <th className="px-2 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      disabled={!products.length || loading}
                      className="h-3.5 w-3.5 cursor-pointer accent-white"
                    />
                  </th>
                )}

                <th className="px-2 py-3 text-left text-[10px] font-bold uppercase tracking-wide text-white">
                  S.No.
                </th>

                <th className="px-2 py-3 text-left text-[10px] font-bold uppercase tracking-wide text-white">
                  Product
                </th>

                <th className="px-2 py-3 text-left text-[10px] font-bold uppercase tracking-wide text-white">
                  SKU Code
                </th>

                <th className="px-2 py-3 text-left text-[10px] font-bold uppercase tracking-wide text-white">
                  HSN Code
                </th>

                <th className="px-2 py-3 text-left text-[10px] font-bold uppercase tracking-wide text-white">
                  Category
                </th>

                <th className="px-2 py-3 text-left text-[10px] font-bold uppercase tracking-wide text-white">
                  Retail Price
                </th>

                <th className="px-2 py-3 text-left text-[10px] font-bold uppercase tracking-wide text-white">
                  Distributor Price
                </th>

                <th className="px-2 py-3 text-left text-[10px] font-bold uppercase tracking-wide text-white">
                  Stock
                </th>

                <th className="px-2 py-3 text-left text-[10px] font-bold uppercase tracking-wide text-white">
                  Status
                </th>

                <th className="px-2 py-3 text-left text-[10px] font-bold uppercase tracking-wide text-white">
                  Stock Status
                </th>
              </tr>
            </thead>

            <tbody>
              {/* TABLE SKELETON */}

              {loading ? (
                Array.from({ length: 7 }).map((_, index) => (
                  <tr
                    key={index}
                    className="border-b border-[#DCE6F2]"
                  >
                    {selectionMode && (
                      <td className="px-2 py-3">
                        <div className="h-3.5 w-3.5 animate-pulse rounded bg-[#EAF3FF]" />
                      </td>
                    )}

                    <td className="px-2 py-3">
                      <div className="h-6 w-6 animate-pulse rounded-md bg-[#EAF3FF]" />
                    </td>

                    <td className="px-2 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-9 w-9 animate-pulse rounded-lg bg-[#EAF3FF]" />

                        <div className="space-y-1.5">
                          <div className="h-3 w-28 animate-pulse rounded bg-[#EAF3FF]" />
                          <div className="h-2.5 w-16 animate-pulse rounded bg-[#F4F8FD]" />
                        </div>
                      </div>
                    </td>

                    {Array.from({ length: 8 }).map((__, i) => (
                      <td key={i} className="px-2 py-3">
                        <div className="h-3 w-14 animate-pulse rounded bg-[#F4F8FD]" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : products.length === 0 ? (
                <tr>
                  <td
                    colSpan={columnCount}
                    className="px-6 py-16"
                  >
                    <div className="flex flex-col items-center justify-center text-center">
                      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#EAF3FF]">
                        <Package
                          size={25}
                          className="text-[#2D6FE8]"
                        />
                      </div>

                      <h3 className="text-sm font-bold text-[#111827]">
                        No products found
                      </h3>

                      <p className="mt-1 text-xs text-[#6B7280]">
                        Try changing your search or filters.
                      </p>

                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={handleClearFilters}
                          className="mt-3 text-xs font-semibold text-[#2D6FE8] hover:underline"
                        >
                          Clear all filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                products.map((product, index) => {
                  const selected = isSelected(product.id);

                  const image = getProductImage(product);

                  return (
                    <tr
                      key={product.id}
                      className={`border-b border-[#DCE6F2] transition last:border-b-0 ${selected
                        ? "bg-[#EAF3FF]/60"
                        : "bg-white hover:bg-[#F8FBFF]"
                        }`}
                    >
                      {selectionMode && (
                        <td className="px-2 py-2.5 align-middle">
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() =>
                              toggleProduct(product)
                            }
                            className="h-3.5 w-3.5 cursor-pointer accent-[#2D6FE8]"
                          />
                        </td>
                      )}

                      {/* S.NO. */}

                      <td className="px-2 py-2.5 align-middle">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#EAF3FF] text-[10px] font-bold text-[#2D6FE8]">
                          {index + 1}
                        </span>
                      </td>

                      {/* PRODUCT */}

                      <td className="px-2 py-2.5 align-middle">
                        <div className="flex items-center gap-2">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#DCE6F2] bg-[#F4F8FD]">
                            {image ? (
                              <img
                                src={image}
                                alt={product.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <ImageIcon
                                size={14}
                                className="text-[#6B7280]"
                              />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <p
                              className="line-clamp-2 break-words text-[11px] font-semibold leading-4 text-[#111827]"
                              title={product.name}
                            >
                              {product.name}
                            </p>

                            {product.is_trending && (
                              <span className="mt-0.5 inline-flex rounded-full bg-[#FEF9C3] px-1.5 py-0.5 text-[9px] font-semibold text-[#A16207]">
                                Trending
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* SKU CODE */}

                      <td className="px-2 py-2.5 align-middle">
                        <span
                          className="block break-all rounded-md bg-[#F4F8FD] px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-4 text-[#111827]"
                          title={getProductSku(product)}
                        >
                          {getProductSku(product)}
                        </span>
                      </td>

                      {/* HSN CODE */}

                      <td className="px-2 py-2.5 align-middle">
                        <span
                          className="block break-all rounded-md border border-[#2D6FE8]/15 bg-[#EAF3FF] px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-4 text-[#2D6FE8]"
                          title={getProductHsnCode(product)}
                        >
                          {getProductHsnCode(product)}
                        </span>
                      </td>

                      {/* CATEGORY */}

                      <td className="px-2 py-2.5 align-middle">
                        <span className="block break-words text-[11px] leading-4 text-[#111827]">
                          {product.category?.title ||
                            product.category?.name ||
                            "-"}
                        </span>
                      </td>

                      {/* RETAIL PRICE */}

                      <td className="px-2 py-2.5 align-middle">
                        <p className="text-[11px] font-bold text-[#111827]">
                          {formatCurrency(product.retail_price)}
                        </p>

                        {Number(product.retail_mrp) >
                          Number(product.retail_price) && (
                            <p className="text-[10px] text-[#6B7280] line-through">
                              {formatCurrency(product.retail_mrp)}
                            </p>
                          )}
                      </td>

                      {/* DISTRIBUTOR PRICE */}

                      <td className="px-2 py-2.5 align-middle">
                        <p className="text-[11px] font-bold text-[#2D6FE8]">
                          {formatCurrency(
                            product.distributor_price,
                          )}
                        </p>

                        {Number(product.distributor_mrp) >
                          Number(product.distributor_price) && (
                            <p className="text-[10px] text-[#6B7280] line-through">
                              {formatCurrency(
                                product.distributor_mrp,
                              )}
                            </p>
                          )}
                      </td>

                      {/* STOCK */}

                      <td className="px-2 py-2.5 align-middle">
                        <p className="text-[11px] font-bold text-[#111827]">
                          {product.stock_quantity ?? 0}
                        </p>

                        <p className="text-[9px] text-[#6B7280]">
                          Min: {product.low_stock_threshold ?? 0}
                        </p>
                      </td>

                      {/* PRODUCT STATUS */}

                      <td className="px-2 py-2.5 align-middle">
                        <StatusBadge product={product} />
                      </td>

                      {/* STOCK STATUS */}

                      <td className="px-2 py-2.5 align-middle">
                        <StockBadge product={product} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* TOTAL COUNT (all products shown, no pagination) */}

        {!loading && products.length > 0 && (
          <div className="border-t border-[#DCE6F2] bg-[#F8FBFF] px-4 py-3">
            <p className="text-xs font-medium text-[#6B7280]">
              Showing{" "}
              <span className="font-bold text-[#111827]">
                {products.length}
              </span>{" "}
              of{" "}
              <span className="font-bold text-[#111827]">
                {allProducts.length}
              </span>{" "}
              products
            </p>
          </div>
        )}
      </div>

      {/* ASSIGN WAREHOUSE MODAL */}

      {canAssignProducts && assignModalOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#111827]/45 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-[#DCE6F2] bg-white font-poppins shadow-[0_25px_80px_rgba(45,111,232,0.20)]">
            {/* HEADER */}

            <div className="relative border-b border-[#DCE6F2] px-5 py-4">
              <div className="absolute left-0 right-0 top-0 h-[3px] bg-gradient-to-r from-[#4F8FF7] via-[#2D6FE8] to-[#FACC15]" />

              <div className="flex items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF3FF]">
                    <WarehouseIcon
                      size={19}
                      className="text-[#2D6FE8]"
                    />
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-[#111827]">
                      Assign Products to Warehouse
                    </h2>

                    <p className="mt-0.5 text-xs text-[#6B7280]">
                      {selectedProducts.length} selected product
                      {selectedProducts.length === 1
                        ? ""
                        : "s"}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setAssignModalOpen(false)}
                  disabled={assignLoading}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE6F2] text-[#6B7280] transition hover:bg-[#EAF3FF] hover:text-[#2D6FE8] disabled:opacity-50"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* BODY */}

            <div className="max-h-[65vh] overflow-y-auto p-5">
              {/* WAREHOUSE */}

              <div className="mb-5">
                <label className="mb-2 block text-sm font-semibold text-[#111827]">
                  Select Warehouse
                  <span className="ml-1 text-[#C23B32]">
                    *
                  </span>
                </label>

                <select
                  value={selectedWarehouseId}
                  onChange={(e) =>
                    setSelectedWarehouseId(
                      e.target.value
                        ? Number(e.target.value)
                        : "",
                    )
                  }
                  disabled={assignLoading}
                  className="h-11 w-full rounded-lg border border-[#DCE6F2] bg-[#F4F8FD] px-3 text-sm text-[#111827] outline-none transition focus:border-[#2D6FE8] focus:ring-4 focus:ring-[#2D6FE8]/10"
                >
                  <option value="">
                    Select warehouse
                  </option>

                  {warehouses.map((warehouse) => (
                    <option
                      key={warehouse.id}
                      value={warehouse.id}
                    >
                      {warehouse.name}
                      {warehouse.code
                        ? ` (${warehouse.code})`
                        : ""}
                    </option>
                  ))}
                </select>

                <p className="mt-1.5 text-xs text-[#6B7280]">
                  Selected products will be assigned to this warehouse.
                </p>
              </div>

              {/* PRODUCTS */}

              <div className="rounded-xl border border-[#DCE6F2] bg-[#F8FBFF]">
                <div className="border-b border-[#DCE6F2] px-4 py-3">
                  <h3 className="text-sm font-bold text-[#111827]">
                    Selected Products
                  </h3>
                </div>

                <div className="divide-y divide-[#DCE6F2]">
                  {selectedProducts.map((product) => (
                    <div
                      key={product.id}
                      className="bg-white px-4 py-3"
                    >
                      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#DCE6F2] bg-[#F4F8FD]">
                            {getProductImage(product) ? (
                              <img
                                src={getProductImage(product)}
                                alt={product.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <Package
                                size={16}
                                className="text-[#6B7280]"
                              />
                            )}
                          </div>

                          <div className="min-w-0">
                            <p
                              className="truncate text-sm font-semibold text-[#111827]"
                              title={product.name}
                            >
                              {product.name}
                            </p>

                            <div className="mt-1 space-y-0.5 text-[11px] text-[#6B7280]">
                              <p>SKU: <span className="font-mono font-semibold text-[#111827]">{getProductSku(product)}</span></p>
                              <p>HSN: <span className="font-mono font-semibold text-[#2D6FE8]">{getProductHsnCode(product)}</span></p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* CONFIRMATION INFO */}

              <div className="mt-4 rounded-xl border border-[#2D6FE8]/20 bg-[#EAF3FF] p-4">
                <div className="flex gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#2D6FE8]">
                    <WarehouseIcon size={17} />
                  </div>

                  <div>
                    <p className="text-sm font-bold text-[#111827]">
                      Ready to Assign
                    </p>

                    <p className="mt-1 text-xs leading-5 text-[#6B7280]">
                      {selectedProducts.length} selected product
                      {selectedProducts.length === 1
                        ? ""
                        : "s"}{" "}
                      will be assigned to the selected warehouse.
                      Please verify the warehouse before clicking{" "}
                      <span className="font-semibold text-[#2D6FE8]">
                        Assign Products
                      </span>
                      .
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* FOOTER */}

            <div className="flex flex-col-reverse gap-2 border-t border-[#DCE6F2] bg-[#F8FBFF] px-5 py-3 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                disabled={assignLoading}
                onClick={() => setAssignModalOpen(false)}
                className="h-10 rounded-lg border border-[#DCE6F2] bg-white px-5 text-sm font-semibold text-[#111827] transition hover:bg-[#F4F8FD] disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={
                  assignLoading ||
                  !selectedWarehouseId ||
                  selectedProducts.length === 0
                }
                onClick={handleAssignProducts}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] px-5 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(45,111,232,0.15)] transition hover:-translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {assignLoading ? (
                  <>
                    <RefreshCw
                      size={16}
                      className="animate-spin"
                    />
                    Assigning...
                  </>
                ) : (
                  <>
                    <Check size={16} />
                    Assign Products
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Productsaasignment;
