"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  Search,
  RefreshCw,
  Download,
  Package,
  CheckCircle2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  X,
  FileText,
  Loader2,
  Filter,
  ShieldAlert,
} from "lucide-react";

import { toast } from "react-hot-toast";

import deliveryReportApi, {
  DeliveryReportItem,
} from "../../api/endpoints/report/deliveryReport";

import { usePermissions } from "../../pages/permissions/usePermissions";
import logoApi from "../../api/endpoints/logoApi";
import PermissionLoadingState from "@/components/common/PermissionLoadingState";

/* ================= THEME ================= */

const THEME = {
  primary: "#2D6FE8",
  primaryDark: "#1E40AF",
  primarySoft: "#EAF3FF",
  background: "#F4F8FD",
  border: "#DCE6F2",
  text: "#111827",
  muted: "#6B7280",
  green: "#15803D",
  greenSoft: "#DCFCE7",
  orange: "#C2410C",
  orangeSoft: "#FFEDD5",
  purple: "#6D28D9",
  purpleSoft: "#EDE9FE",
  red: "#C23B32",
  redSoft: "#FEE2E2",
};

const DEFAULT_LOGO_URL =
  "https://www.markupdesigns.net/indikonnect/storage/logos/MmVFOudCiVU3Y8C0sf2gEEXna5jSKroCDj8xYMo0.png";

const PER_PAGE = 100;
const SEARCH_DEBOUNCE_MS = 400;
const MAX_EXPORT_PAGES = 10000;

/* ================= HELPERS ================= */

const numberFormat = (value: number | null | undefined) => {
  return Number(value || 0).toLocaleString("en-IN");
};

const safeValue = (value: unknown) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  return String(value);
};

const formatDate = (value: string | null | undefined) => {
  if (!value) return "—";

  const date = new Date(value.replace(" ", "T"));

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatDateInput = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getStatusStyle = (status: string) => {
  const value = (status || "").toLowerCase();

  if (value === "delivered" || value === "completed") {
    return {
      bg: THEME.greenSoft,
      color: THEME.green,
    };
  }

  if (value === "shipped") {
    return {
      bg: THEME.purpleSoft,
      color: THEME.purple,
    };
  }

  if (value === "dispatched") {
    return {
      bg: THEME.primarySoft,
      color: THEME.primaryDark,
    };
  }

  return {
    bg: THEME.orangeSoft,
    color: THEME.orange,
  };
};

const escapeCsv = (value: unknown) => {
  const text =
    value === null || value === undefined ? "" : String(value);

  return `"${text.replace(/"/g, '""')}"`;
};

/* ================= API SUMMARY HELPER ================= */

type SummaryKey = "total_orders" | "total_items";

const getSummaryCount = (
  response: any,
  key: SummaryKey,
): number => {
  const candidates = [
    response?.[key],
    response?.summary?.[key],
    response?.stats?.[key],
    response?.data?.[key],
    response?.data?.summary?.[key],
    response?.data?.stats?.[key],
    response?.meta?.[key],
    response?.data?.meta?.[key],
  ];

  const value = candidates.find(
    (item) =>
      item !== undefined &&
      item !== null &&
      item !== "",
  );

  if (value === undefined) {
    return 0;
  }

  const parsedValue = Number(value);

  return Number.isFinite(parsedValue)
    ? parsedValue
    : 0;
};

/* ================= STATUS BADGE ================= */

const StatusBadge = ({ status }: { status: string }) => {
  const style = getStatusStyle(status);

  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-semibold capitalize"
      style={{
        background: style.bg,
        color: style.color,
      }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ background: style.color }}
      />

      {status || "Unknown"}
    </span>
  );
};

/* ================= COMPACT SUMMARY CARD ================= */

const CompactSummaryCard = ({
  title,
  value,
  subtitle,
  icon: Icon,
  color,
  bg,
}: {
  title: string;
  value: number | string;
  subtitle: string;
  icon: React.ElementType;
  color: string;
  bg: string;
}) => (
  <div className="flex min-w-0 items-center gap-3 rounded-xl border border-[#DCE6F2] bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
    <div
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
      style={{
        background: bg,
        color,
      }}
    >
      <Icon size={17} />
    </div>

    <div className="min-w-0 flex-1">
      <p className="truncate text-[10px] font-medium uppercase tracking-wide text-gray-500">
        {title}
      </p>

      <h3 className="mt-0.5 break-words text-sm font-bold tracking-tight text-gray-900 sm:text-base">
        {typeof value === "string" ? value : numberFormat(value)}
      </h3>

      <p className="mt-0.5 truncate text-[12px] text-gray-600">
        {subtitle}
      </p>
    </div>
  </div>
);

/* ================= DETAIL ITEM ================= */

const DetailItem = ({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) => (
  <div className="min-w-0">
    <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
      {label}
    </p>

    <div className="mt-1 break-words text-xs font-semibold text-gray-700">
      {value || "—"}
    </div>
  </div>
);

/* ================= MOBILE CARD ================= */

const MobileDeliveryCard = ({
  item,
}: {
  item: DeliveryReportItem;
}) => {
  return (
    <div className="overflow-hidden rounded-xl border border-[#DCE6F2] bg-white shadow-sm">
      <div className="p-4">
        {/* ORDER INFORMATION */}

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
              Order Reference
            </p>

            <p className="mt-1 break-all text-sm font-bold text-gray-900">
              {safeValue(item["Order Reference"])}
            </p>

            <p className="mt-1 text-xs text-gray-500">
              Invoice: {safeValue(item["Invoice Number"])}
            </p>
          </div>

          <StatusBadge status={item["Delivery Status"]} />
        </div>

        {/* PRODUCT */}

        <div className="mt-4 rounded-lg bg-[#F7FAFE] p-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EAF3FF] text-[#2D6FE8]">
              <Package size={19} />
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-gray-800">
                {safeValue(item["Item Name"])}
              </p>

              <p className="mt-0.5 text-xs text-gray-500">
                SKU: {safeValue(item.SKU)} · Qty:{" "}
                {safeValue(item.QTY)}
              </p>
            </div>
          </div>
        </div>

        {/* RECIPIENT */}

        <div className="mt-4 rounded-lg border border-gray-100 p-3">
          <p className="mb-3 text-xs font-bold text-gray-800">
            Recipient Information
          </p>

          <div className="grid grid-cols-2 gap-3">
            <DetailItem
              label="Name"
              value={safeValue(item["Recipient Name"])}
            />

            <DetailItem
              label="Phone"
              value={safeValue(item["Recipient Phone"])}
            />

            <DetailItem
              label="Email"
              value={safeValue(item["Recipient Email"])}
            />

            <DetailItem
              label="Placed At"
              value={formatDate(item["Placed At"])}
            />
          </div>
        </div>

        {/* SHIPMENT */}

        <div className="mt-4 rounded-lg border border-gray-100 p-3">
          <p className="mb-3 text-xs font-bold text-gray-800">
            Shipment Information
          </p>

          <div className="grid grid-cols-2 gap-3">
            <DetailItem
              label="Carrier"
              value={safeValue(item.Carrier)}
            />

            <DetailItem
              label="AWB"
              value={safeValue(item["Shipment Number"])}
            />
          </div>
        </div>

        {/* TIMELINE */}

        <div className="mt-4 rounded-lg border border-gray-100 p-3">
          <p className="mb-3 text-xs font-bold text-gray-800">
            Timeline
          </p>

          <div className="space-y-2">
            <div className="flex justify-between gap-2">
              <span className="text-[10px] text-gray-400">
                Delivered
              </span>

              <span className="text-right text-xs font-semibold text-gray-700">
                {item["Delivered At"]
                  ? formatDate(item["Delivered At"])
                  : "—"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ================= MAIN PAGE ================= */

const DeliveryReport = () => {
  /* ================= PERMISSIONS ================= */

  const {
    hasPermission,
    hasAnyPermission,
    hasModuleAccess,
    isSuperAdmin,
    loading: permissionsLoading,
  } = usePermissions();

  const canViewReport = useMemo(() => {
    if (isSuperAdmin) return true;

    return (
      hasModuleAccess("delivery_report") ||
      hasModuleAccess("reports") ||
      hasAnyPermission([
        "delivery_report.view",
        "delivery_report.delivery.view",
        "delivery.view",
        "delivery.report",
      ]) ||
      hasPermission("reports.view")
    );
  }, [
    isSuperAdmin,
    hasModuleAccess,
    hasAnyPermission,
    hasPermission,
  ]);

  const canExport = useMemo(() => {
    if (isSuperAdmin) return true;

    return (
      hasModuleAccess("delivery_report") ||
      hasAnyPermission([
        "delivery_report.download",
        "delivery_report.delivery.download",
        "delivery.download",
        "delivery.export",
      ])
    );
  }, [
    isSuperAdmin,
    hasModuleAccess,
    hasAnyPermission,
  ]);

  /* ================= LOGO ================= */

  const [logoUrl, setLogoUrl] = useState<string | null>(
    DEFAULT_LOGO_URL
  );

  const [logoLoading, setLogoLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const fetchLogo = async () => {
      try {
        const response: any = await logoApi.getLogo();

        const possibleLogos: unknown[] = [
          response?.data?.data?.logo,
          response?.data?.logo,
          response?.data?.data?.data?.logo,
          response?.data?.data?.logo_url,
          response?.data?.logo_url,
          response?.logo,
        ];

        const resolvedLogo = possibleLogos.find(
          (value): value is string =>
            typeof value === "string" &&
            /^https?:\/\//i.test(value.trim())
        );

        if (!cancelled && resolvedLogo) {
          setLogoUrl(resolvedLogo.trim());
        }
      } catch (error) {
        console.error("Logo API error:", error);
      } finally {
        if (!cancelled) {
          setLogoLoading(false);
        }
      }
    };

    void fetchLogo();

    return () => {
      cancelled = true;
    };
  }, []);

  /* ================= DATA ================= */

  const [reports, setReports] = useState<DeliveryReportItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // API SUMMARY STATS

  const [totalOrders, setTotalOrders] = useState(0);
  const [totalItems, setTotalItems] = useState(0);

  /* ================= EXPORT STATE ================= */

  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState("");
  const [exportPercent, setExportPercent] = useState(0);
  const [exportFetched, setExportFetched] = useState(0);
  const [exportTotal, setExportTotal] = useState<number | null>(null);

  /* ================= SEARCH ================= */

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  /* ================= STATUS FILTER ================= */

  const [statusFilter, setStatusFilter] = useState("all");

  /* ================= DATE FILTER ================= */

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [appliedFromDate, setAppliedFromDate] = useState("");
  const [appliedToDate, setAppliedToDate] = useState("");

  /* ================= PAGINATION ================= */

  const [currentPage, setCurrentPage] = useState(1);

  const [totalRecords, setTotalRecords] = useState(0);
  const [lastPage, setLastPage] = useState(1);

  const requestIdRef = useRef(0);

  /* ================= SEARCH DEBOUNCE ================= */

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setCurrentPage(1);
      setDebouncedSearch(search.trim());
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [search]);

  /* ================= COMMON API FILTERS ================= */

  const getReportParams = useCallback(
    (page: number, searchValue = debouncedSearch) => {
      return {
        page,
        per_page: PER_PAGE,
        search: searchValue || undefined,
        delivery_status:
          statusFilter !== "all"
            ? statusFilter
            : undefined,
        from_date: appliedFromDate || undefined,
        to_date: appliedToDate || undefined,
      };
    },
    [
      debouncedSearch,
      statusFilter,
      appliedFromDate,
      appliedToDate,
    ]
  );

  /* ================= FETCH REPORTS ================= */

  const fetchReports = useCallback(
    async (showLoader = true) => {
      const requestId = ++requestIdRef.current;

      try {
        if (showLoader) {
          setLoading(true);
          setRefreshing(false);
        } else {
          setRefreshing(true);
        }

        const response: any = await deliveryReportApi.getAll(
          getReportParams(currentPage)
        );

        if (requestId !== requestIdRef.current) {
          return;
        }

        if (response?.status) {
          const responseData = Array.isArray(response.data)
            ? response.data
            : Array.isArray(response.data?.data)
              ? response.data.data
              : [];

          setReports(responseData);

          setTotalRecords(
            Number(
              response.pagination?.total ??
              response.data?.pagination?.total ??
              responseData.length ??
              0
            )
          );

          setLastPage(
            Math.max(
              Number(
                response.pagination?.last_page ??
                response.data?.pagination?.last_page ??
                1
              ),
              1
            )
          );

          // Read total_orders and total_items from API response.

          setTotalOrders(
            getSummaryCount(response, "total_orders")
          );

          setTotalItems(
            getSummaryCount(response, "total_items")
          );
        } else {
          setReports([]);
          setTotalRecords(0);
          setLastPage(1);
          setTotalOrders(0);
          setTotalItems(0);

          toast.error(
            response?.message ||
            "Unable to fetch delivery report"
          );
        }
      } catch (error: any) {
        if (requestId !== requestIdRef.current) {
          return;
        }

        console.error("Delivery report error:", error);

        setReports([]);
        setTotalRecords(0);
        setLastPage(1);
        setTotalOrders(0);
        setTotalItems(0);

        toast.error(
          error?.response?.data?.message ||
          error?.message ||
          "Failed to fetch delivery report"
        );
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [currentPage, getReportParams]
  );

  /* ================= API CALL ON FILTER CHANGE ================= */

  useEffect(() => {
    if (permissionsLoading) return;

    if (!canViewReport) {
      setLoading(false);
      return;
    }

    void fetchReports(true);
  }, [
    permissionsLoading,
    canViewReport,
    fetchReports,
  ]);

  /* ================= FILTER ACTIONS ================= */

  const handleStatusChange = (value: string) => {
    setCurrentPage(1);
    setStatusFilter(value);
  };

  const applyDateFilter = () => {
    if (fromDate && toDate && fromDate > toDate) {
      toast.error(
        "From date cannot be greater than To date"
      );
      return;
    }

    const nextFromDate = fromDate || "";
    const nextToDate = toDate || "";

    const datesUnchanged =
      nextFromDate === appliedFromDate &&
      nextToDate === appliedToDate;

    if (datesUnchanged && currentPage === 1) {
      void fetchReports(false);
      return;
    }

    setCurrentPage(1);
    setAppliedFromDate(nextFromDate);
    setAppliedToDate(nextToDate);
  };

  const clearFilters = () => {
    setSearch("");
    setDebouncedSearch("");

    setStatusFilter("all");

    setFromDate("");
    setToDate("");

    setAppliedFromDate("");
    setAppliedToDate("");

    setCurrentPage(1);
  };

  /* ================= CSV EXPORT - ALL PAGES ================= */

  const exportCSV = async () => {
    if (!canExport) {
      toast.error(
        "You don't have permission to export this report."
      );
      return;
    }

    if (exporting || loading || refreshing) return;

    setExporting(true);

    setExportProgress("Preparing delivery report...");
    setExportPercent(0);
    setExportFetched(0);
    setExportTotal(null);

    try {
      const exportSearch = search.trim();

      const getExportParams = (page: number) => ({
        page,
        per_page: PER_PAGE,
        search: exportSearch || undefined,
        delivery_status:
          statusFilter !== "all"
            ? statusFilter
            : undefined,
        from_date: appliedFromDate || undefined,
        to_date: appliedToDate || undefined,
      });

      /* ================= STEP 1: FIRST PAGE ================= */

      setExportProgress("Fetching page 1...");

      const firstResponse: any =
        await deliveryReportApi.getAll(
          getExportParams(1)
        );

      if (!firstResponse?.status) {
        throw new Error(
          firstResponse?.message ||
          "Unable to fetch delivery records."
        );
      }

      const firstPageRecords: DeliveryReportItem[] =
        Array.isArray(firstResponse.data)
          ? firstResponse.data
          : [];

      const allRecords: DeliveryReportItem[] = [
        ...firstPageRecords,
      ];

      setExportFetched(firstPageRecords.length);

      /* ================= STEP 2: PAGINATION INFO ================= */

      const rawTotal =
        firstResponse.pagination?.total;

      const rawLastPage =
        firstResponse.pagination?.last_page;

      const parsedTotal = Number(rawTotal);
      const parsedLastPage = Number(rawLastPage);

      const validTotal =
        rawTotal !== undefined &&
        rawTotal !== null &&
        rawTotal !== "" &&
        Number.isFinite(parsedTotal) &&
        parsedTotal >= 0;

      const validLastPage =
        rawLastPage !== undefined &&
        rawLastPage !== null &&
        rawLastPage !== "" &&
        Number.isFinite(parsedLastPage) &&
        parsedLastPage >= 1;

      let totalPages: number | null = null;

      if (validLastPage) {
        totalPages = Math.ceil(parsedLastPage);
      } else if (validTotal) {
        totalPages = Math.max(
          1,
          Math.ceil(parsedTotal / PER_PAGE)
        );
      } else if (firstPageRecords.length < PER_PAGE) {
        totalPages = 1;
      }

      setExportTotal(
        validTotal ? parsedTotal : null
      );

      if (
        totalPages !== null &&
        totalPages > MAX_EXPORT_PAGES
      ) {
        throw new Error(
          "The export exceeds the maximum supported page limit."
        );
      }

      if (totalPages !== null) {
        setExportPercent(
          Math.round((1 / totalPages) * 90)
        );
      }

      /* ================= STEP 3: REMAINING PAGES ================= */

      let page = 2;

      while (
        totalPages === null ||
        page <= totalPages
      ) {
        if (page > MAX_EXPORT_PAGES) {
          throw new Error(
            "Export stopped because the maximum page limit was reached."
          );
        }

        setExportProgress(
          totalPages !== null
            ? `Fetching page ${page} of ${totalPages}...`
            : `Fetching page ${page}...`
        );

        const response: any =
          await deliveryReportApi.getAll(
            getExportParams(page)
          );

        if (!response?.status) {
          throw new Error(
            response?.message ||
            `Failed to fetch delivery report page ${page}.`
          );
        }

        const pageRecords: DeliveryReportItem[] =
          Array.isArray(response.data)
            ? response.data
            : [];

        allRecords.push(...pageRecords);

        setExportFetched(allRecords.length);

        if (totalPages !== null) {
          setExportPercent(
            Math.min(
              90,
              Math.round((page / totalPages) * 90)
            )
          );
        }

        if (
          totalPages === null &&
          pageRecords.length < PER_PAGE
        ) {
          setExportTotal(allRecords.length);
          setExportPercent(90);
          break;
        }

        page += 1;
      }

      /* ================= STEP 4: CHECK RECORDS ================= */

      if (!allRecords.length) {
        toast.error(
          "No delivery records available to export."
        );
        return;
      }

      setExportFetched(allRecords.length);
      setExportTotal(allRecords.length);

      /* ================= STEP 5: CSV HEADERS ================= */

      const headers = [
        "Invoice Number",
        "Order Reference",
        "Item Name",
        "SKU",
        "QTY",
        "Delivery Status",
        "Shipment Number",
        "Carrier",
        "Recipient Name",
        "Recipient Phone",
        "Recipient Email",
        "Pincode",
        "Placed At",
        "Dispatched At",
        "Shipped At",
        "Delivered At",
      ];

      /* ================= STEP 6: CSV ROWS ================= */

      const rows = allRecords.map((item) =>
        headers.map((header) => {
          // Excel header "Pincode" gets its value from API field "postcode".
          const value =
            header === "Pincode"
              ? (
                  item as DeliveryReportItem & {
                    postcode?: string | number | null;
                  }
                ).postcode
              : item[header as keyof DeliveryReportItem];

          return escapeCsv(value);
        })
      );

      /* ================= STEP 7: CREATE CSV ================= */

      setExportProgress("Creating Excel-compatible CSV file...");
      setExportPercent(96);

      const csvContent = [
        headers.map(escapeCsv).join(","),
        ...rows.map((row) => row.join(",")),
      ].join("\r\n");

      const blob = new Blob(
        ["\uFEFF" + csvContent],
        {
          type: "text/csv;charset=utf-8;",
        }
      );

      /* ================= STEP 8: DOWNLOAD ================= */

      setExportProgress("Starting CSV download...");
      setExportPercent(98);

      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");

      link.href = url;

      link.download = `delivery-report-${formatDateInput(
        new Date()
      )}.csv`;

      document.body.appendChild(link);

      link.click();

      document.body.removeChild(link);

      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);

      /* ================= STEP 9: COMPLETED ================= */

      setExportFetched(allRecords.length);
      setExportTotal(allRecords.length);
      setExportPercent(100);
      setExportProgress("Download completed!");

      toast.success(
        `${numberFormat(allRecords.length)} delivery records exported successfully.`
      );
    } catch (error: any) {
      console.error(
        "Delivery CSV export error:",
        error
      );

      toast.error(
        error?.response?.data?.message ||
        error?.message ||
        "Failed to export delivery report."
      );
    } finally {
      setExporting(false);
      setExportProgress("");
      setExportPercent(0);
      setExportFetched(0);
      setExportTotal(null);
    }
  };

  /* ================= PAGINATION ================= */

  const startRecord =
    totalRecords === 0
      ? 0
      : (currentPage - 1) * PER_PAGE + 1;

  const endRecord = Math.min(
    currentPage * PER_PAGE,
    totalRecords
  );

  const goToPreviousPage = () => {
    if (loading || refreshing || exporting) return;

    setCurrentPage((page) => Math.max(1, page - 1));
  };

  const goToNextPage = () => {
    if (loading || refreshing || exporting) return;

    setCurrentPage((page) =>
      Math.min(lastPage, page + 1)
    );
  };

  /* ================= LOADING ================= */

  const pageLoading =
    permissionsLoading || logoLoading;

  if (pageLoading) {
    return (
      <PermissionLoadingState logoUrl={logoUrl} />
    );
  }

  /* ================= ACCESS DENIED ================= */

  if (!canViewReport) {
    return (
      <div className="flex min-h-[60vh] w-full items-center justify-center bg-[#F4F8FD] p-4">
        <div className="max-w-md rounded-2xl border border-[#DCE6F2] bg-white p-8 text-center shadow-lg">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF5FF] text-[#C23B32]">
            <ShieldAlert size={26} />
          </div>

          <h2 className="text-lg font-bold text-gray-900">
            Access Denied
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            You don't have permission to view the Delivery
            Report.
          </p>
        </div>
      </div>
    );
  }

  /* ================= UI ================= */

  return (
    <div
      className="min-h-screen space-y-5 p-3 sm:p-5 lg:p-6"
      style={{
        background: THEME.background,
      }}
    >
      {/* ================= HEADER ================= */}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#2D6FE8]">
            <span>Reports</span>
            <ChevronRight size={13} />
            <span>Delivery Report</span>
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-gray-900">
            Delivery Report
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Track orders, shipment progress and delivery
            information.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* REFRESH */}

          <button
            type="button"
            onClick={() => void fetchReports(false)}
            disabled={refreshing || loading || exporting}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#DCE6F2] bg-white px-4 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-60"
          >
            <RefreshCw
              size={15}
              className={
                refreshing ? "animate-spin" : ""
              }
            />

            Refresh
          </button>

          {/* EXPORT CSV */}

          {canExport && (
            <button
              type="button"
              onClick={() => void exportCSV()}
              disabled={exporting || loading || refreshing}
              className="inline-flex h-10 min-w-[140px] items-center justify-center gap-2 rounded-lg bg-[#2D6FE8] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {exporting ? (
                <>
                  <Loader2
                    size={16}
                    className="animate-spin"
                  />

                  <span>Exporting...</span>
                </>
              ) : (
                <>
                  <Download size={16} />

                  <span>Export CSV</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* ================= SUMMARY CARDS ================= */}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {/* TOTAL ORDERS */}

        <CompactSummaryCard
          title="Total Orders"
          value={totalOrders}
          subtitle="Total successfully delivered orders"
          icon={Package}
          color="#2D6FE8"
          bg="#EAF3FF"
        />

        {/* TOTAL ITEMS */}

        <CompactSummaryCard
          title="Total Items"
          value={totalItems}
          subtitle="Total delivered order items"
          icon={CheckCircle2}
          color="#15803D"
          bg="#DCFCE7"
        />

        {/* CURRENT PAGE */}

        <CompactSummaryCard
          title="Current Page"
          value={`${currentPage} / ${Math.max(lastPage, 1)}`}
          subtitle="Report pagination"
          icon={FileText}
          color="#C2410C"
          bg="#FFEDD5"
        />
      </div>

      {/* ================= FILTERS ================= */}

      <div className="rounded-xl border border-[#DCE6F2] bg-white p-4 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <Filter size={17} className="text-[#2D6FE8]" />

          <h2 className="text-sm font-bold text-gray-800">
            Search & Filters
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(280px,1.6fr)_1fr_1fr_auto]">
          {/* SEARCH */}

          <div className="relative">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="text"
              value={search}
              disabled={exporting}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order, SKU, recipient..."
              className="h-10 w-full rounded-lg border border-[#DCE6F2] bg-white pl-9 pr-3 text-sm text-gray-700 outline-none transition placeholder:text-gray-400 focus:border-[#2D6FE8] focus:ring-2 focus:ring-blue-100 disabled:bg-gray-50"
            />
          </div>

          {/* FROM DATE */}

          <div className="relative">
            <CalendarDays
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="date"
              value={fromDate}
              max={toDate || undefined}
              disabled={exporting}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#DCE6F2] bg-white pl-9 pr-2 text-sm text-gray-700 outline-none focus:border-[#2D6FE8] disabled:bg-gray-50"
            />
          </div>

          {/* TO DATE */}

          <div className="relative">
            <CalendarDays
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="date"
              value={toDate}
              min={fromDate || undefined}
              disabled={exporting}
              onChange={(e) => setToDate(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#DCE6F2] bg-white pl-9 pr-2 text-sm text-gray-700 outline-none focus:border-[#2D6FE8] disabled:bg-gray-50"
            />
          </div>

          {/* ACTIONS */}

          <div className="flex gap-2 sm:col-span-2 xl:col-span-1">
            <button
              type="button"
              onClick={applyDateFilter}
              disabled={loading || exporting}
              className="flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#2D6FE8] px-5 text-sm font-semibold text-white transition hover:bg-[#1E40AF] disabled:opacity-60"
            >
              <Filter size={15} />
              Apply
            </button>

            <button
              type="button"
              onClick={clearFilters}
              disabled={exporting}
              title="Clear filters"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCE6F2] bg-white text-gray-600 transition hover:bg-gray-50 hover:text-red-500 disabled:opacity-50"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        <p className="mt-3 text-[10px] text-gray-400">
          Search is applied automatically. Select a date range and click Apply.
        </p>
      </div>

      {/* ================= TABLE ================= */}

      <div className="overflow-hidden rounded-xl border border-[#DCE6F2] bg-white shadow-sm">
        {/* TABLE HEADER */}

        <div className="flex flex-col justify-between gap-2 border-b border-[#DCE6F2] p-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-gray-900">
              Delivery Records
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              Detailed order and shipment information
            </p>
          </div>
        </div>

        {/* LOADING */}

        {loading ? (
          <div className="flex min-h-[280px] flex-col items-center justify-center">
            <Loader2
              size={32}
              className="animate-spin text-[#2D6FE8]"
            />

            <p className="mt-3 text-sm font-medium text-gray-500">
              Loading delivery report...
            </p>
          </div>
        ) : reports.length === 0 ? (
          /* EMPTY STATE */

          <div className="flex min-h-[280px] flex-col items-center justify-center px-4 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#2D6FE8]">
              <FileText size={25} />
            </div>

            <h3 className="mt-4 text-base font-bold text-gray-800">
              No Delivery Records Found
            </h3>

            <p className="mt-1 max-w-sm text-sm text-gray-500">
              No records match your search or selected filters.
            </p>

            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 rounded-lg bg-[#2D6FE8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <>
            {/* DESKTOP TABLE */}

            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-[#F7FAFE]">
                    {[
                      "Order / Invoice",
                      "Product",
                      "Recipient",
                      "Shipment",
                      "Timeline",
                      "Status",
                    ].map((heading) => (
                      <th
                        key={heading}
                        className="whitespace-nowrap border-b border-[#DCE6F2] px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-gray-500"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {reports.map((item, index) => (
                    <tr
                      key={`${item["Order Reference"]}-${item.SKU}-${index}`}
                      className="transition hover:bg-[#F8FBFF]"
                    >
                      {/* ORDER / INVOICE */}

                      <td className="px-4 py-4 align-top">
                        <p className="text-xs font-bold text-gray-900">
                          {safeValue(item["Order Reference"])}
                        </p>

                        <p className="mt-1 whitespace-nowrap text-[11px] text-gray-500">
                          Invoice:{" "}
                          {safeValue(item["Invoice Number"])}
                        </p>

                        <p className="mt-1 whitespace-nowrap text-[10px] text-gray-400">
                          {formatDate(item["Placed At"])}
                        </p>
                      </td>

                      {/* PRODUCT */}

                      <td className="max-w-[190px] px-4 py-4 align-top">
                        <p className="truncate text-xs font-semibold text-gray-800">
                          {safeValue(item["Item Name"])}
                        </p>

                        <p className="mt-1 text-[11px] text-gray-500">
                          SKU: {safeValue(item.SKU)}
                        </p>

                        <p className="mt-1 text-[10px] text-gray-400">
                          Qty: {safeValue(item.QTY)}
                        </p>
                      </td>

                      {/* RECIPIENT */}

                      <td className="max-w-[190px] px-4 py-4 align-top">
                        <p className="truncate text-xs font-semibold text-gray-800">
                          {safeValue(item["Recipient Name"])}
                        </p>

                        <p className="mt-1 text-[11px] text-gray-500">
                          {safeValue(item["Recipient Phone"])}
                        </p>

                        <p className="mt-1 truncate text-[10px] text-gray-400">
                          {safeValue(item["Recipient Email"])}
                        </p>
                      </td>

                      {/* SHIPMENT */}

                      <td className="px-4 py-4 align-top">
                        <p className="text-xs font-semibold text-gray-800">
                          {safeValue(item.Carrier)}
                        </p>

                        <p className="mt-1 whitespace-nowrap text-[11px] text-gray-500">
                          AWB:{" "}
                          {safeValue(item["Shipment Number"])}
                        </p>
                      </td>

                      {/* TIMELINE */}

                      <td className="px-4 py-4 align-top">
                        <div className="space-y-1.5">
                          <p className="text-[10px] text-gray-500">
                            Delivered:{" "}
                            <span className="font-semibold text-gray-700">
                              {item["Delivered At"]
                                ? formatDate(item["Delivered At"])
                                : "—"}
                            </span>
                          </p>
                        </div>
                      </td>

                      {/* STATUS */}

                      <td className="px-4 py-4 align-top">
                        <StatusBadge
                          status={item["Delivery Status"]}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* MOBILE CARDS */}

            <div className="space-y-3 p-3 lg:hidden">
              {reports.map((item, index) => (
                <MobileDeliveryCard
                  key={`${item["Order Reference"]}-${item.SKU}-${index}`}
                  item={item}
                />
              ))}
            </div>

            {/* PAGINATION */}

            <div className="flex flex-col justify-between gap-3 border-t border-[#DCE6F2] px-4 py-3 sm:flex-row sm:items-center">
              <p className="text-xs text-gray-500">
                Showing{" "}
                <span className="font-semibold text-gray-800">
                  {startRecord}–{endRecord}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-gray-800">
                  {totalRecords}
                </span>{" "}
                records
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1 || loading || exporting}
                  onClick={goToPreviousPage}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE6F2] text-gray-600 transition hover:bg-[#EAF3FF] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={16} />
                </button>

                <span className="min-w-[85px] text-center text-xs font-semibold text-gray-700">
                  Page {currentPage} of {Math.max(lastPage, 1)}
                </span>

                <button
                  type="button"
                  disabled={
                    currentPage >= lastPage ||
                    loading ||
                    exporting
                  }
                  onClick={goToNextPage}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE6F2] text-gray-600 transition hover:bg-[#EAF3FF] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* ================= EXPORT PROGRESS POPUP ================= */}

      {exporting && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[3px]">
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-[#DCE6F2] bg-white shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delivery-export-title"
            aria-describedby="delivery-export-description"
          >
            {/* MODAL HEADER */}

            <div className="border-b border-[#E8EEF6] p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#2D6FE8]">
                  <FileText size={23} />
                </div>

                <div className="min-w-0 flex-1">
                  <h3
                    id="delivery-export-title"
                    className="text-base font-bold text-gray-900"
                  >
                    Preparing Delivery Report
                  </h3>

                  <p className="mt-1 text-xs text-gray-500">
                    Downloading all matching records
                  </p>
                </div>

                <Loader2
                  size={21}
                  className="shrink-0 animate-spin text-[#2D6FE8]"
                />
              </div>
            </div>

            {/* MODAL BODY */}

            <div className="space-y-5 p-5">
              {/* PROGRESS TEXT */}

              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-gray-800">
                    {exportProgress}
                  </p>

                  <p
                    id="delivery-export-description"
                    className="mt-1 text-xs text-gray-400"
                  >
                    Please wait while all pages are being processed.
                  </p>
                </div>

                <span className="shrink-0 text-xl font-bold tabular-nums text-[#2D6FE8]">
                  {exportTotal !== null
                    ? `${exportPercent}%`
                    : "In progress"}
                </span>
              </div>

              {/* PROGRESS BAR */}

              <div
                className="h-3 w-full overflow-hidden rounded-full bg-[#EAF0F8]"
                role="progressbar"
                aria-label="Delivery report export progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={
                  exportTotal !== null
                    ? exportPercent
                    : undefined
                }
              >
                <div
                  className={`h-full rounded-full bg-[#2D6FE8] transition-all duration-500 ease-out ${
                    exportTotal === null
                      ? "w-[35%] animate-pulse"
                      : ""
                  }`}
                  style={{
                    width:
                      exportTotal !== null
                        ? `${exportPercent}%`
                        : "35%",
                  }}
                />
              </div>

              {/* RECORD COUNTS */}

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#E8EEF6] bg-[#F8FAFD] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                    Records Fetched
                  </p>

                  <p className="mt-1 text-lg font-bold tabular-nums text-gray-900">
                    {numberFormat(exportFetched)}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E8EEF6] bg-[#F8FAFD] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                    Total Records
                  </p>

                  <p className="mt-1 text-lg font-bold tabular-nums text-[#2D6FE8]">
                    {exportTotal !== null
                      ? numberFormat(exportTotal)
                      : "Calculating..."}
                  </p>
                </div>
              </div>

              {/* FOOTER */}

              <div className="flex items-center justify-center gap-2 rounded-lg bg-[#EAF3FF] px-3 py-3">
                <Loader2
                  size={15}
                  className="shrink-0 animate-spin text-[#2D6FE8]"
                />

                <p className="text-center text-[11px] font-medium text-[#1E40AF]">
                  Please don't refresh or close this page.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DeliveryReport;