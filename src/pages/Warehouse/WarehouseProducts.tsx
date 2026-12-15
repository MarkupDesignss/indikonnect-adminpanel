
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "react-toastify";

import {
  FiSearch,
  FiPackage,
  FiBox,
  FiAlertTriangle,
  FiCheckCircle,
  FiXCircle,
  FiTrendingUp,
  FiPercent,
  FiRefreshCw,
  FiAlertCircle,
  FiDownload,
} from "react-icons/fi";

import warehouseStocksApi, {
  WarehouseProduct,
} from "@/api/endpoints/warehouseStocks";

import logoApi from "@/api/endpoints/logoApi";

import { usePermissions } from "@/pages/permissions/usePermissions";
import PermissionLoadingState from "@/components/common/PermissionLoadingState";

// =====================================================
// CONSTANTS
// =====================================================

const DEFAULT_LOGO_URL =
  "https://www.markupdesigns.net/indikonnect/storage/logos/MmVFOudCiVU3Y8C0sf2gEEXna5jSKroCDj8xYMo0.png";

const API_PER_PAGE = 200;

// =====================================================
// TYPES
// =====================================================

type WarehouseProductWithHsn = WarehouseProduct & {
  hsn_code?: string | null;
};

// =====================================================
// STOCK STATUS META
// =====================================================

const STOCK_STATUS_META = {
  in_stock: {
    label: "In Stock",
    color: "text-[#2D6FE8]",
    bg: "bg-[#EAF3FF]",
    border: "border-[#2D6FE8]/25",
    icon: FiCheckCircle,
  },

  low_stock: {
    label: "Low Stock",
    color: "text-[#A16207]",
    bg: "bg-[#FEF9C3]",
    border: "border-[#FACC15]/40",
    icon: FiAlertTriangle,
  },

  out_of_stock: {
    label: "Out of Stock",
    color: "text-[#C23B32]",
    bg: "bg-[#FEF2F2]",
    border: "border-[#C23B32]/25",
    icon: FiXCircle,
  },
} as const;

type StockStatus = keyof typeof STOCK_STATUS_META;

// =====================================================
// HELPERS
// =====================================================

const formatCurrency = (value: string | number) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const num = typeof value === "string"
    ? parseFloat(value)
    : value;

  if (!Number.isFinite(num)) {
    return "—";
  }

  return `₹${num.toLocaleString("en-IN")}`;
};

const getStockStatus = (
  product: WarehouseProduct,
): StockStatus => {
  const status = product.warehouse_stock?.stock_status;

  if (
    status === "in_stock" ||
    status === "low_stock" ||
    status === "out_of_stock"
  ) {
    return status;
  }

  return "out_of_stock";
};

const csvEscape = (value: unknown): string => {
  const str =
    value === null || value === undefined
      ? ""
      : String(value);

  return `"${str.replace(/"/g, '""')}"`;
};

// =====================================================
// FETCH ALL WAREHOUSE PRODUCTS
// =====================================================

const fetchAllWarehouseProducts = async (
  warehouseId: number,
) => {
  const firstRes = await warehouseStocksApi.getByWarehouse(
    warehouseId,
    {
      page: 1,
      per_page: API_PER_PAGE,
    },
  );

  const firstProducts = firstRes.data?.data ?? [];

  const lastPage = Math.max(
    Number(firstRes.data?.pagination?.last_page ?? 1),
    1,
  );

  let allProducts: WarehouseProduct[] = [
    ...firstProducts,
  ];

  // Fetch all remaining API pages internally.

  for (
    let currentPage = 2;
    currentPage <= lastPage;
    currentPage++
  ) {
    const res = await warehouseStocksApi.getByWarehouse(
      warehouseId,
      {
        page: currentPage,
        per_page: API_PER_PAGE,
      },
    );

    const pageProducts = res.data?.data ?? [];

    if (pageProducts.length === 0) {
      break;
    }

    allProducts = [
      ...allProducts,
      ...pageProducts,
    ];
  }

  return {
    products: allProducts,
    warehouseName: firstRes.data?.warehouse?.name ?? "",
    total: Number(
      firstRes.data?.pagination?.total ?? allProducts.length,
    ),
  };
};

// =====================================================
// STAT BADGE
// =====================================================

const StatBadge = ({
  icon: Icon,
  value,
  color = "text-[#2D6FE8]",
  bg = "bg-[#EAF3FF]",
}: {
  icon: any;
  value: string | number;
  color?: string;
  bg?: string;
}) => (
  <div
    className={`flex items-center gap-1.5 rounded-lg border border-transparent ${bg} px-2.5 py-1.5`}
  >
    <Icon className={`text-[13px] ${color}`} />

    <span className="text-[11px] font-semibold text-[#111827]">
      {value}
    </span>
  </div>
);

// =====================================================
// ACCESS DENIED
// =====================================================

const AccessDenied: React.FC = () => {
  return (
    <div className="flex min-h-[60vh] w-full items-center justify-center bg-[#F4F8FD] p-4 font-poppins">
      <div className="w-full max-w-md rounded-2xl border border-[#DCE6F2] bg-white p-8 text-center shadow-[0_8px_30px_rgba(45,111,232,0.08)]">

        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FEF2F2] text-[#C23B32]">
          <FiAlertCircle size={26} />
        </div>

        <h2 className="text-lg font-bold text-[#111827]">
          Access Denied
        </h2>

        <p className="mt-2 text-sm text-[#6B7280]">
          You don't have permission to access the Warehouse Products module.
        </p>

        <div className="mt-5 rounded-xl border border-[#C23B32]/15 bg-[#FEF2F2] px-4 py-3 text-[10px] font-semibold text-[#C23B32]">
          Contact your administrator to request access.
        </div>

      </div>
    </div>
  );
};

// =====================================================
// MAIN COMPONENT
// =====================================================

const WarehouseProducts = () => {
  const { warehouseId: paramWarehouseId } = useParams<{
    warehouseId: string;
  }>();

  const warehouseId = Number(paramWarehouseId) || 1;

  // ===================================================
  // PERMISSIONS
  // ===================================================

  const {
    hasPermission,
    isSuperAdmin,
    loading: permissionsLoading,
  } = usePermissions();

  const canViewWarehouseProducts = useMemo(
    () =>
      isSuperAdmin ||
      hasPermission("warehouse_product.view"),
    [isSuperAdmin, hasPermission],
  );

  // ===================================================
  // LOADING STATES
  // ===================================================

  const [initialDataLoading, setInitialDataLoading] =
    useState(true);

  const [logoLoading, setLogoLoading] = useState(true);

  const [logoUrl, setLogoUrl] =
    useState<string>(DEFAULT_LOGO_URL);

  const hasStartedInitialFetch = useRef(false);

  // ===================================================
  // STATE
  // ===================================================

  const [products, setProducts] = useState<
    WarehouseProduct[]
  >([]);

  const [warehouseName, setWarehouseName] =
    useState("");

  const [isLoading, setIsLoading] = useState(true);

  const [search, setSearch] = useState("");

  const [total, setTotal] = useState(0);

  const [isDownloading, setIsDownloading] =
    useState(false);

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
  // FETCH ALL PRODUCTS
  // ===================================================

  const fetchProducts = useCallback(
    async (isInitialLoad = false) => {
      try {
        setIsLoading(true);

        const result =
          await fetchAllWarehouseProducts(warehouseId);

        setProducts(result.products);

        setWarehouseName(result.warehouseName);

        setTotal(result.total);
      } catch (err: any) {
        console.error(
          "Warehouse products fetch error:",
          err,
        );

        toast.error(
          err?.response?.data?.message ||
            "Failed to load warehouse products",
        );
      } finally {
        setIsLoading(false);

        if (isInitialLoad) {
          setInitialDataLoading(false);
        }
      }
    },
    [warehouseId],
  );

  // ===================================================
  // FETCH AFTER PERMISSION CHECK
  // ===================================================

  useEffect(() => {
    if (permissionsLoading) {
      return;
    }

    if (!canViewWarehouseProducts) {
      setIsLoading(false);
      setInitialDataLoading(false);
      return;
    }

    const isInitialLoad =
      !hasStartedInitialFetch.current;

    hasStartedInitialFetch.current = true;

    void fetchProducts(isInitialLoad);
  }, [
    permissionsLoading,
    canViewWarehouseProducts,
    fetchProducts,
  ]);

  // ===================================================
  // INITIAL LOADING
  // ===================================================

  const pageLoading =
    permissionsLoading ||
    logoLoading ||
    initialDataLoading;

  // ===================================================
  // SEARCH ALL PRODUCTS
  // ===================================================

  const filteredProducts = useMemo(() => {
    if (!search.trim()) {
      return products;
    }

    const q = search.toLowerCase().trim();

    return products.filter((p) => {
      const hsnCode = (
        p as WarehouseProductWithHsn
      ).hsn_code;

      return (
        p.name?.toLowerCase().includes(q) ||
        p.product_code?.toLowerCase().includes(q) ||
        hsnCode?.toLowerCase().includes(q) ||
        p.brand?.title?.toLowerCase().includes(q) ||
        p.category?.title?.toLowerCase().includes(q) ||
        p.subcategory?.name?.toLowerCase().includes(q)
      );
    });
  }, [products, search]);

  // ===================================================
  // STOCK COUNTS
  // ===================================================

  const stockCounts = useMemo(() => {
    return {
      inStock: products.filter(
        (p) => getStockStatus(p) === "in_stock",
      ).length,

      lowStock: products.filter(
        (p) => getStockStatus(p) === "low_stock",
      ).length,

      outOfStock: products.filter(
        (p) => getStockStatus(p) === "out_of_stock",
      ).length,
    };
  }, [products]);

  // ===================================================
  // DOWNLOAD FULL CSV
  // ===================================================

  const handleDownloadCsv = useCallback(async () => {
    if (isDownloading) {
      return;
    }

    try {
      setIsDownloading(true);

      const result =
        await fetchAllWarehouseProducts(warehouseId);

      const allProducts = result.products;

      if (allProducts.length === 0) {
        toast.info("No products available to download.");
        return;
      }

      const headers = [
        "S.No.",
        "Product Name",
        "Product Code",
        "HSN Code",
        "Brand",
        "Category",
        "Subcategory",
        "Retail Price",
        "Retail MRP",
        "Stock Quantity",
        "Stock Status",
        "Trending",
        "Deal of the Day",
      ];

      const rows = allProducts.map((product, idx) => {
        const status = getStockStatus(product);

        const stockQty =
          product.warehouse_stock?.total_quantity ?? 0;

        const hsnCode = (
          product as WarehouseProductWithHsn
        ).hsn_code;

        return [
          idx + 1,
          product.name ?? "",
          product.product_code ?? "",
          hsnCode ?? "",
          product.brand?.title ?? "",
          product.category?.title ?? "",
          product.subcategory?.name ?? "",
          product.retail_price ?? "",
          product.retail_mrp ?? "",
          stockQty,
          STOCK_STATUS_META[status].label,
          product.is_trending ? "Yes" : "No",
          product.is_deal_of_the_day ? "Yes" : "No",
        ]
          .map(csvEscape)
          .join(",");
      });

      const csvContent = [
        headers.map(csvEscape).join(","),
        ...rows,
      ].join("\r\n");

      const blob = new Blob(
        ["\uFEFF" + csvContent],
        {
          type: "text/csv;charset=utf-8;",
        },
      );

      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");

      const safeWarehouseName = (
        result.warehouseName ||
        warehouseName ||
        "warehouse"
      )
        .replace(/[^\w\-]+/g, "_")
        .replace(/_+/g, "_");

      const today = new Date()
        .toISOString()
        .slice(0, 10);

      link.href = url;

      link.download =
        `${safeWarehouseName}_products_${today}.csv`;

      link.style.display = "none";

      document.body.appendChild(link);

      link.click();

      document.body.removeChild(link);

      URL.revokeObjectURL(url);

      toast.success(
        `Downloaded ${allProducts.length} product${
          allProducts.length > 1 ? "s" : ""
        } as CSV.`,
      );
    } catch (err: any) {
      console.error("CSV download error:", err);

      toast.error(
        err?.response?.data?.message ||
          "Failed to download product CSV.",
      );
    } finally {
      setIsDownloading(false);
    }
  }, [
    isDownloading,
    warehouseId,
    warehouseName,
  ]);

  // ===================================================
  // LOGO LOADING
  // ===================================================

  if (pageLoading) {
    return (
      <PermissionLoadingState logoUrl={logoUrl} />
    );
  }

  // ===================================================
  // ACCESS DENIED
  // ===================================================

  if (!canViewWarehouseProducts) {
    return <AccessDenied />;
  }

  // ===================================================
  // UI
  // ===================================================

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-white p-3 font-poppins sm:p-4 md:p-6">

      {/* =================================================
          HEADER
      ================================================= */}

      <div className="mb-5">

        {/* TITLE */}

        <div className="mb-4">

          <div className="mb-1.5 flex items-center gap-2">

            <span className="h-1.5 w-1.5 rounded-full bg-[#2D6FE8]" />

            <span className="h-1.5 w-1.5 rounded-full bg-[#FACC15]" />

            <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#2D6FE8]">
              Warehouse Management
            </span>

          </div>

          <div className="flex items-center gap-3">

            <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border border-[#2D6FE8]/15 bg-[#EAF3FF]">
              <FiBox className="text-[20px] text-[#2D6FE8]" />
            </div>

            <div className="min-w-0">

              <h1 className="text-xl font-bold text-[#111827] md:text-2xl">
                All Products
              </h1>

              <p className="mt-0.5 text-xs text-[#6B7280] md:text-sm">
                {warehouseName
                  ? `Warehouse: ${warehouseName}`
                  : "Warehouse inventory"}

                {total > 0 &&
                  ` • ${total} product${total > 1 ? "s" : ""}`}
              </p>

            </div>

          </div>
        </div>

        {/* SEARCH + STATS + CSV */}

        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">

          {/* SEARCH */}

          <div className="relative w-full xl:max-w-[340px]">

            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[#2D6FE8]" />

            <input
              type="text"
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
              placeholder="Search products, SKU, HSN, brand..."
              className="h-10 w-full rounded-xl border border-[#DCE6F2] bg-[#F4F8FD] pl-10 pr-4 text-sm text-[#111827] placeholder:text-[#6B7280] outline-none transition-colors focus:border-[#2D6FE8] focus:bg-white focus:ring-2 focus:ring-[#2D6FE8]/10"
            />

          </div>

          {/* STATS + CSV */}

          <div className="flex flex-wrap items-center gap-2 xl:justify-end">

            {!isLoading && products.length > 0 && (
              <>

                <StatBadge
                  icon={FiPackage}
                  value={`${total} Total`}
                  bg="bg-[#EAF3FF]"
                  color="text-[#2D6FE8]"
                />

                <StatBadge
                  icon={FiCheckCircle}
                  value={`${stockCounts.inStock} In Stock`}
                  bg="bg-[#EAF3FF]"
                  color="text-[#2D6FE8]"
                />

                <StatBadge
                  icon={FiAlertTriangle}
                  value={`${stockCounts.lowStock} Low Stock`}
                  bg="bg-[#FEF9C3]"
                  color="text-[#A16207]"
                />

                <StatBadge
                  icon={FiXCircle}
                  value={`${stockCounts.outOfStock} Out of Stock`}
                  bg="bg-[#FEF2F2]"
                  color="text-[#C23B32]"
                />

              </>
            )}

            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={isDownloading || total === 0}
              title="Download full product data as CSV"
              className="flex h-[34px] flex-shrink-0 items-center justify-center gap-2 rounded-lg border border-[#2D6FE8]/25 bg-[#EAF3FF] px-3.5 text-[11px] font-semibold text-[#2D6FE8] transition hover:border-[#2D6FE8]/40 hover:bg-[#DCEBFF] disabled:cursor-not-allowed disabled:opacity-50"
            >

              {isDownloading ? (
                <FiRefreshCw className="animate-spin text-[13px]" />
              ) : (
                <FiDownload className="text-[13px]" />
              )}

              <span>
                {isDownloading
                  ? "Downloading..."
                  : "Download CSV"}
              </span>

            </button>

          </div>
        </div>
      </div>

      {/* =================================================
          TABLE CARD
      ================================================= */}

      <div className="w-full overflow-hidden rounded-2xl border border-[#DCE6F2] bg-white shadow-[0_4px_20px_rgba(45,111,232,0.06)]">

        {isLoading ? (

          <div className="flex flex-col items-center justify-center gap-3 py-20">

            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#2D6FE8]">
              <FiRefreshCw
                size={22}
                className="animate-spin"
              />
            </div>

            <p className="text-sm font-semibold text-[#111827]">
              Loading all warehouse products...
            </p>

            <p className="text-[10px] text-[#6B7280]">
              Fetching complete warehouse inventory.
            </p>

          </div>

        ) : filteredProducts.length === 0 ? (

          <div className="flex flex-col items-center justify-center gap-3 py-20">

            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#EAF3FF]">
              <FiPackage className="text-[28px] text-[#2D6FE8]" />
            </div>

            <h3 className="text-base font-semibold text-[#111827]">
              No products found
            </h3>

            <p className="text-sm text-[#6B7280]">
              {search
                ? "Try a different search term"
                : "This warehouse has no products yet"}
            </p>

          </div>

        ) : (

          <div className="w-full overflow-x-auto">

            <table className="w-full min-w-[1100px] table-fixed border-collapse">

              {/* COLUMN WIDTHS */}

              <colgroup>
                <col style={{ width: "48px" }} />
                <col style={{ width: "23%" }} />
                <col style={{ width: "9%" }} />
                <col style={{ width: "8%" }} />
                <col style={{ width: "12%" }} />
                <col style={{ width: "12%" }} />
                <col style={{ width: "12%" }} />
                <col style={{ width: "8%" }} />
                <col style={{ width: "11%" }} />
              </colgroup>

              {/* TABLE HEADER */}

              <thead>

                <tr className="bg-[#4F8FF7]">

                  <th className="px-2 py-3.5 text-center text-[10px] font-bold uppercase tracking-[0.06em] text-white">
                    S.No.
                  </th>

                  <th className="px-3 py-3.5 text-left text-[10px] font-bold uppercase tracking-[0.06em] text-white">
                    Product
                  </th>

                  <th className="px-2 py-3.5 text-left text-[10px] font-bold uppercase tracking-[0.06em] text-white">
                    SKU Code
                  </th>

                  <th className="px-2 py-3.5 text-left text-[10px] font-bold uppercase tracking-[0.06em] text-white">
                    HSN Code
                  </th>

                  <th className="px-2 py-3.5 text-left text-[10px] font-bold uppercase tracking-[0.06em] text-white">
                    Brand
                  </th>

                  <th className="px-2 py-3.5 text-left text-[10px] font-bold uppercase tracking-[0.06em] text-white">
                    Category
                  </th>

                  <th className="px-2 py-3.5 text-right text-[10px] font-bold uppercase tracking-[0.06em] text-white">
                    Pricing
                  </th>

                  <th className="px-2 py-3.5 text-center text-[10px] font-bold uppercase tracking-[0.06em] text-white">
                    Stock
                  </th>

                  <th className="px-2 py-3.5 text-center text-[10px] font-bold uppercase tracking-[0.06em] text-white">
                    Status
                  </th>

                </tr>

              </thead>

              {/* TABLE BODY */}

              <tbody>

                {filteredProducts.map((product, idx) => {

                  const status = getStockStatus(product);

                  const meta = STOCK_STATUS_META[status];

                  const StatusIcon = meta.icon;

                  const stockQty =
                    product.warehouse_stock?.total_quantity ?? 0;

                  const hsnCode = (
                    product as WarehouseProductWithHsn
                  ).hsn_code;

                  return (

                    <motion.tr
                      key={product.id}
                      initial={{
                        opacity: 0,
                        y: 5,
                      }}
                      animate={{
                        opacity: 1,
                        y: 0,
                      }}
                      transition={{
                        duration: 0.18,
                        delay: Math.min(idx * 0.002, 0.15),
                      }}
                      className="border-b border-[#DCE6F2] transition-colors last:border-b-0 hover:bg-[#F8FBFF]"
                    >

                      {/* SERIAL NUMBER */}

                      <td className="px-2 py-3 text-center align-middle">

                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#EAF3FF] text-[10px] font-bold text-[#2D6FE8]">
                          {idx + 1}
                        </span>

                      </td>

                      {/* PRODUCT */}

                      <td className="px-3 py-3 align-middle">

                        <div className="flex min-w-0 items-center gap-2.5">

                          <div className="h-11 w-11 flex-shrink-0 overflow-hidden rounded-lg border border-[#DCE6F2] bg-[#F4F8FD]">

                            {product.primary_image_url ? (

                              <img
                                src={product.primary_image_url}
                                alt={product.name}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />

                            ) : (

                              <div className="flex h-full w-full items-center justify-center text-[#6B7280]">
                                <FiPackage className="text-[16px]" />
                              </div>

                            )}

                          </div>

                          <div className="min-w-0 flex-1">

                            <p
                              title={product.name || ""}
                              className="truncate text-[13px] font-bold text-[#111827]"
                            >
                              {product.name || "—"}
                            </p>

                            <div className="mt-1 flex min-w-0 items-center gap-1.5">

                              <span
                                title={product.subcategory?.name || ""}
                                className="truncate text-[10px] text-[#6B7280]"
                              >
                                {product.subcategory?.name || "—"}
                              </span>

                              {product.is_trending && (

                                <span className="inline-flex flex-shrink-0 items-center gap-0.5 rounded-full border border-[#FACC15]/40 bg-[#FEF9C3] px-1.5 py-0.5 text-[9px] font-semibold text-[#A16207]">

                                  <FiTrendingUp className="text-[8px]" />

                                  Trending

                                </span>

                              )}

                              {product.is_deal_of_the_day && (

                                <span className="inline-flex flex-shrink-0 items-center gap-0.5 rounded-full border border-[#FACC15]/40 bg-[#FEF9C3] px-1.5 py-0.5 text-[9px] font-semibold text-[#A16207]">

                                  <FiPercent className="text-[8px]" />

                                  Deal

                                </span>

                              )}

                            </div>

                          </div>

                        </div>

                      </td>

                      {/* SKU CODE */}

                      <td className="px-2 py-3 align-middle">

                        <span
                          title={product.product_code || ""}
                          className="block truncate font-mono text-[11px] text-[#6B7280]"
                        >
                          {product.product_code || "—"}
                        </span>

                      </td>

                      {/* HSN CODE */}

                      <td className="px-2 py-3 align-middle">

                        {hsnCode ? (

                          <span
                            title={hsnCode}
                            className="inline-flex max-w-full whitespace-nowrap rounded-md border border-[#DCE6F2] bg-[#F4F8FD] px-2 py-1 font-mono text-[10px] font-semibold text-[#2D6FE8]"
                          >
                            {hsnCode}
                          </span>

                        ) : (

                          <span className="text-[11px] text-[#9CA3AF]">
                            —
                          </span>

                        )}

                      </td>

                      {/* BRAND - SEPARATE COLUMN */}

                      <td className="px-2 py-3 align-middle">

                        <span
                          title={product.brand?.title || ""}
                          className="block truncate text-[11px] font-semibold text-[#111827]"
                        >
                          {product.brand?.title || "—"}
                        </span>

                      </td>

                      {/* CATEGORY - SEPARATE COLUMN */}

                      <td className="px-2 py-3 align-middle">

                        <span
                          title={product.category?.title || ""}
                          className="block truncate text-[11px] font-medium text-[#4B5563]"
                        >
                          {product.category?.title || "—"}
                        </span>

                      </td>

                      {/* PRICING */}

                      <td className="px-2 py-3 text-right align-middle">

                        <p className="whitespace-nowrap text-[12px] font-bold text-[#111827]">
                          {formatCurrency(product.retail_price)}
                        </p>

                        <p className="mt-0.5 whitespace-nowrap text-[10px] text-[#6B7280] line-through">
                          {formatCurrency(product.retail_mrp)}
                        </p>

                      </td>

                      {/* STOCK */}

                      <td className="px-2 py-3 text-center align-middle">

                        <span
                          className={`inline-flex min-w-[40px] items-center justify-center rounded-md px-2 py-2 text-[12px] font-bold ${meta.bg} ${meta.color}`}
                        >
                          {stockQty}
                        </span>

                      </td>

                      {/* STATUS */}

                      <td className="px-2 py-3 text-center align-middle">

                        <span
                          className={`inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1.5 text-[10px] font-semibold ${meta.bg} ${meta.color} ${meta.border}`}
                        >

                          <StatusIcon className="text-[11px]" />

                          {meta.label}

                        </span>

                      </td>

                    </motion.tr>

                  );

                })}

              </tbody>

            </table>

          </div>

        )}

      </div>

      {/* =================================================
          TOTAL RESULTS
      ================================================= */}

      {!isLoading && filteredProducts.length > 0 && (

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1">

          <p className="text-[11px] text-[#6B7280]">

            Showing{" "}

            <span className="font-bold text-[#111827]">
              {filteredProducts.length}
            </span>

            {" "}of{" "}

            <span className="font-bold text-[#111827]">
              {total}
            </span>

            {" "}products

          </p>

          {search && (

            <p className="text-[11px] text-[#2D6FE8]">
              Search results for: "{search}"
            </p>

          )}

        </div>

      )}

    </div>
  );
};

export default WarehouseProducts;
