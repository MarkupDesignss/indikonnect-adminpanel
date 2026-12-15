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
  IndianRupee,
  TrendingUp,
  Receipt,
  ChevronLeft,
  ChevronRight,
  X,
  FileText,
  Wallet,
  Loader2,
  Package,
  CalendarDays,
  Filter,
  ShieldAlert,
} from "lucide-react";

import { toast } from "react-hot-toast";

import returnsReportApi, {
  type ReturnsReportItem,
  type ReturnsReportPagination,
  type ReturnsReportFilters,
} from "../../api/endpoints/report/returnsReportApi";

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
const MAX_EXPORT_PAGES = 10000;

/* ================= HELPERS ================= */

const money = (value: number | null | undefined) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
};

const numberFormat = (value: number | null | undefined) => {
  return Number(value || 0).toLocaleString("en-IN");
};

const safeValue = (value: unknown) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  return String(value);
};

const formatDate = (value: string | null) => {
  if (!value) return "—";

  const match = value.match(
    /^(\d{2})-(\d{2})-(\d{4})(?:\s+(\d{2}):(\d{2}))?$/
  );

  if (match) {
    const [, day, month, year, hour, minute] = match;

    const date = new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour || 0),
      Number(minute || 0)
    );

    return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: hour ? "2-digit" : undefined,
      minute: minute ? "2-digit" : undefined,
    });
  }

  const parsed = new Date(value);

  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  return value;
};

const formatDateInput = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const escapeCsv = (value: unknown) => {
  const text =
    value === null || value === undefined ? "" : String(value);

  return `"${text.replace(/"/g, '""')}"`;
};

/* ================= DISTRIBUTOR ID ================= */

const getDistributorId = (item: ReturnsReportItem) => {
  const data = item as any;

  return (
    data["Distributor ID"] ??
    data["Distributor Id"] ??
    data["DistributorID"] ??
    ""
  );
};

/* ================= CLIENT SIDE FILTER HELPER ================= */

const matchesReturnFilters = (
  item: ReturnsReportItem,
  query: string,
  refundFilter: string
) => {
  const matchesSearch =
    !query ||
    [
      item["Original Bill Id"],
      item["Refund Bill Id"],
      getDistributorId(item),
      item["Customer Name"],
      item["Contact Number"],
      item["Item Name"],
      item.SKU,
      item.Email,
      item.Reason,
    ].some((value) =>
      String(value ?? "")
        .toLowerCase()
        .includes(query)
    );

  const refunded =
    Number(item["Refund Amount"] || 0) > 0;

  const matchesRefund =
    refundFilter === "all" ||
    (refundFilter === "refunded" && refunded) ||
    (refundFilter === "not_refunded" && !refunded);

  return matchesSearch && matchesRefund;
};

/* ================= COMPACT SUMMARY CARD ================= */

const CompactSummaryCard = ({
  title,
  value,
  subtitle,
  icon: Icon,
  color,
  bg,
  isMoney = false,
}: {
  title: string;
  value: number | string;
  subtitle: string;
  icon: React.ElementType;
  color: string;
  bg: string;
  isMoney?: boolean;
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
        {typeof value === "string"
          ? value
          : isMoney
            ? money(value)
            : numberFormat(value)}
      </h3>

      <p className="mt-0.5 truncate text-[9px] text-gray-400">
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

const MobileReturnCard = ({
  item,
  index,
}: {
  item: ReturnsReportItem;
  index: number;
}) => {
  return (
    <div className="overflow-hidden rounded-xl border border-[#DCE6F2] bg-white shadow-sm">
      <div className="p-4">
        {/* ORDER INFORMATION */}

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
              Original Bill ID
            </p>

            <p className="mt-1 break-all text-sm font-bold text-[#2D6FE8]">
              {safeValue(item["Original Bill Id"])}
            </p>

            <p className="mt-1 text-xs text-gray-500">
              {formatDate(item["Refund Date"])}
            </p>
          </div>

          <div className="min-w-0 text-right">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
              Refund Bill ID
            </p>

            <p className="mt-1 break-all text-xs font-semibold text-gray-700">
              {safeValue(item["Refund Bill Id"])}
            </p>

            <p className="mt-1 text-[10px] text-gray-400">
              #{index}
            </p>
          </div>
        </div>

        {/* CUSTOMER */}

        <div className="mt-4 rounded-lg bg-[#F7FAFE] p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] text-gray-400">
                Customer
              </p>

              <p className="mt-1 truncate text-sm font-semibold text-gray-800">
                {safeValue(item["Customer Name"])}
              </p>

              <p className="mt-1 text-xs text-gray-500">
                {safeValue(item["Contact Number"])}
              </p>

              <p className="mt-1 truncate text-[10px] text-gray-400">
                {safeValue(item.Email)}
              </p>
            </div>

            <div className="shrink-0 text-right">
              <p className="text-[10px] text-gray-400">
                Refund Amount
              </p>

              <p className="mt-1 text-base font-bold text-[#15803D]">
                {money(Number(item["Refund Amount"]))}
              </p>
            </div>
          </div>
        </div>

        {/* PRODUCT */}

        <div className="mt-4 rounded-lg border border-gray-100 p-3">
          <div className="flex items-start gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EAF3FF] text-[#2D6FE8]">
              <Package size={15} />
            </div>

            <div className="min-w-0">
              <p className="break-words text-xs font-semibold text-gray-800">
                {safeValue(item["Item Name"])}
              </p>

              <p className="mt-1 break-all text-[10px] text-gray-400">
                SKU: {safeValue(item.SKU)}
              </p>
            </div>
          </div>
        </div>

        {/* DETAILS */}

        <div className="mt-4 grid grid-cols-2 gap-3">
          <DetailItem
            label="QTY"
            value={safeValue(item.QTY)}
          />

          <DetailItem
            label="Distributor ID"
            value={safeValue(getDistributorId(item))}
          />
        </div>

        {/* REASON */}

        <div className="mt-4 rounded-lg border border-gray-100 p-3">
          <p className="mb-1 text-xs font-bold text-gray-800">
            Return Reason
          </p>

          <p className="break-words text-xs leading-5 text-gray-600">
            {safeValue(item.Reason)}
          </p>
        </div>
      </div>
    </div>
  );
};

/* ================= MAIN PAGE ================= */

const ReturnsReportPage = () => {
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
      hasModuleAccess("return_refund_report") ||
      hasModuleAccess("reports") ||
      hasAnyPermission([
        "return_refund_report.view",
        "return_refund_report.return_refund.view",
        "return_refund.view",
        "return_refund.report",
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
      hasModuleAccess("return_refund_report") ||
      hasAnyPermission([
        "return_refund_report.download",
        "return_refund_report.return_refund.download",
        "return_refund.download",
        "return_refund.export",
        "return_refund.report",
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

  const [rows, setRows] = useState<ReturnsReportItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  /* ================= EXPORT STATE ================= */

  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState("");
  const [exportPercent, setExportPercent] = useState(0);
  const [exportFetched, setExportFetched] = useState(0);
  const [exportTotal, setExportTotal] = useState<number | null>(null);

  /* ================= FILTER STATES ================= */

  const [search, setSearch] = useState("");
  const [refundFilter, setRefundFilter] = useState("all");

  const [draftFrom, setDraftFrom] = useState("");
  const [draftTo, setDraftTo] = useState("");

  const [appliedFrom, setAppliedFrom] = useState("");
  const [appliedTo, setAppliedTo] = useState("");

  const hasUnappliedDateChanges =
    draftFrom !== appliedFrom ||
    draftTo !== appliedTo;

  /* ================= PAGINATION ================= */

  const [currentPage, setCurrentPage] = useState(1);
  const perPage = PER_PAGE;

  const [pagination, setPagination] =
    useState<ReturnsReportPagination>({
      current_page: 1,
      per_page: PER_PAGE,
      total: 0,
      last_page: 1,
    });

  /* ================= REQUEST CONTROL ================= */

  const requestIdRef = useRef(0);

  /* ================= FETCH API ================= */

  const fetchReports = useCallback(
    async (showLoader = true) => {
      if (!canViewReport || permissionsLoading) return;

      const requestId = ++requestIdRef.current;

      try {
        if (showLoader) {
          setLoading(true);
          setRefreshing(false);
        } else {
          setRefreshing(true);
        }

        setError("");

        const filters: ReturnsReportFilters = {
          from_date: appliedFrom || "",
          to_date: appliedTo || "",
          page: currentPage,
          per_page: perPage,
        };

        const response = await returnsReportApi.getAll(filters);

        if (requestId !== requestIdRef.current) return;

        if (Array.isArray(response.data)) {
          setRows(response.data);

          if (response.pagination) {
            setPagination(response.pagination);

            if (
              response.pagination.current_page &&
              response.pagination.current_page !== currentPage
            ) {
              setCurrentPage(
                response.pagination.current_page
              );
            }
          } else {
            setPagination({
              current_page: currentPage,
              per_page: perPage,
              total: response.data.length,
              last_page: 1,
            });
          }
        } else {
          setRows([]);

          setPagination({
            current_page: 1,
            per_page: perPage,
            total: 0,
            last_page: 1,
          });

          toast.error(
            "Unable to fetch returns report"
          );
        }
      } catch (err: any) {
        if (requestId !== requestIdRef.current) return;

        console.error("Returns report API error:", err);

        setRows([]);

        const message =
          err?.response?.data?.message ||
          err?.message ||
          "Failed to fetch returns report";

        setError(message);
        toast.error(message);
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      canViewReport,
      permissionsLoading,
      currentPage,
      perPage,
      appliedFrom,
      appliedTo,
    ]
  );

  /* ================= INITIAL FETCH ================= */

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

  /* ================= FILTER DATA ================= */

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();

    return rows.filter((item) =>
      matchesReturnFilters(item, query, refundFilter)
    );
  }, [rows, search, refundFilter]);

  /* ================= SUMMARY ================= */

  const summary = useMemo(() => {
    return rows.reduce(
      (acc, item) => {
        acc.refundAmount += Number(
          item["Refund Amount"] || 0
        );

        acc.quantity += Number(item.QTY || 0);

        return acc;
      },
      {
        refundAmount: 0,
        quantity: 0,
      }
    );
  }, [rows]);

  const refundedRows = useMemo(
    () =>
      rows.filter(
        (r) => Number(r["Refund Amount"] || 0) > 0
      ).length,
    [rows]
  );

  /* ================= FILTER ACTIONS ================= */

  const clearFilters = () => {
    const nothingToClear =
      !search &&
      refundFilter === "all" &&
      !draftFrom &&
      !draftTo &&
      !appliedFrom &&
      !appliedTo &&
      currentPage === 1;

    setSearch("");
    setRefundFilter("all");

    setDraftFrom("");
    setDraftTo("");

    setAppliedFrom("");
    setAppliedTo("");

    setCurrentPage(1);

    if (nothingToClear) {
      void fetchReports(false);
    }
  };

  /* ================= APPLY DATE FILTER ================= */

  const applyDateFilter = () => {
    if (
      draftFrom &&
      draftTo &&
      draftFrom > draftTo
    ) {
      toast.error(
        "From date cannot be greater than To date"
      );
      return;
    }

    const nextFrom = draftFrom || "";
    const nextTo = draftTo || "";

    const unchanged =
      nextFrom === appliedFrom &&
      nextTo === appliedTo;

    if (unchanged) {
      if (currentPage === 1) {
        void fetchReports(false);
      } else {
        setCurrentPage(1);
      }

      return;
    }

    setAppliedFrom(nextFrom);
    setAppliedTo(nextTo);
    setCurrentPage(1);
  };

  /* ================= EXPORT ALL PAGES ================= */

  const exportCSV = async () => {
    if (!canExport) {
      toast.error(
        "You don't have permission to export this report."
      );
      return;
    }

    if (loading || refreshing || exporting) return;

    if (hasUnappliedDateChanges) {
      toast.error(
        "Please click Apply before exporting the report."
      );
      return;
    }

    setExporting(true);

    setExportProgress("Preparing returns report...");
    setExportPercent(0);
    setExportFetched(0);
    setExportTotal(null);

    try {
      /*
       * Search and refund filtering are client-side.
       * Date filtering is applied through API parameters.
       *
       * Always fetch from page 1 to the last API page.
       */

      const exportSearch = search.trim().toLowerCase();
      const exportRefundFilter = refundFilter;

      const getExportParams = (
        page: number
      ): ReturnsReportFilters => ({
        from_date: appliedFrom || "",
        to_date: appliedTo || "",
        page,
        per_page: PER_PAGE,
      });

      /* ================= STEP 1: FIRST PAGE ================= */

      setExportProgress("Fetching page 1...");

      const firstResponse: any =
        await returnsReportApi.getAll(
          getExportParams(1)
        );

      if (!Array.isArray(firstResponse?.data)) {
        throw new Error(
          firstResponse?.message ||
            "Unable to fetch returns records."
        );
      }

      const firstPageRecords: ReturnsReportItem[] =
        firstResponse.data;

      const allRecords: ReturnsReportItem[] = [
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
      } else if (
        firstPageRecords.length < PER_PAGE
      ) {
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
          "Export exceeds the maximum supported page limit."
        );
      }

      if (totalPages !== null) {
        setExportPercent(
          Math.round((1 / totalPages) * 85)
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
          await returnsReportApi.getAll(
            getExportParams(page)
          );

        if (!Array.isArray(response?.data)) {
          throw new Error(
            response?.message ||
              `Failed to fetch returns report page ${page}.`
          );
        }

        const pageRecords: ReturnsReportItem[] =
          response.data;

        allRecords.push(...pageRecords);

        setExportFetched(allRecords.length);

        /*
         * Update progress based on actual fetched page.
         */

        if (totalPages !== null) {
          setExportPercent(
            Math.min(
              85,
              Math.round((page / totalPages) * 85)
            )
          );
        }

        /*
         * When API pagination metadata is missing,
         * stop once a page contains fewer than PER_PAGE records.
         */

        if (
          totalPages === null &&
          pageRecords.length < PER_PAGE
        ) {
          setExportTotal(allRecords.length);
          setExportPercent(85);
          break;
        }

        page += 1;
      }

      /* ================= STEP 4: APPLY CLIENT FILTERS ================= */

      setExportProgress("Applying search and refund filters...");

      const exportRows = allRecords.filter((item) =>
        matchesReturnFilters(
          item,
          exportSearch,
          exportRefundFilter
        )
      );

      if (!exportRows.length) {
        toast.error(
          "No return records match the selected filters."
        );
        return;
      }

      /* ================= STEP 5: PREPARE CSV ================= */

      setExportFetched(allRecords.length);

      setExportProgress(
        `Preparing ${numberFormat(exportRows.length)} matching records...`
      );

      setExportPercent(90);

      const headers = [
        "Original Bill Id",
        "Refund Bill Id",
        "Distributor ID",
        "Refund Amount",
        "Reason",
        "Refund Date",
        "Customer Name",
        "Contact Number",
        "Item Name",
        "SKU",
        "QTY",
        "Email",
      ];

      /* ================= STEP 6: CSV ROWS ================= */

      const csvRows = exportRows.map((item) => {
        return headers.map((header) => {
          if (header === "Distributor ID") {
            return escapeCsv(getDistributorId(item));
          }

          return escapeCsv(
            item[header as keyof ReturnsReportItem]
          );
        });
      });

      /* ================= STEP 7: CREATE CSV ================= */

      setExportProgress("Creating Excel-compatible CSV file...");
      setExportPercent(96);

      const csvContent = [
        headers.map(escapeCsv).join(","),
        ...csvRows.map((row) => row.join(",")),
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

      link.download = `returns-report-all-pages-${formatDateInput(
        new Date()
      )}.csv`;

      document.body.appendChild(link);

      link.click();

      document.body.removeChild(link);

      /*
       * Allow the browser to start the download.
       */

      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);

      /* ================= STEP 9: SUCCESS ================= */

      setExportPercent(100);

      toast.success(
        `${numberFormat(exportRows.length)} return records exported successfully.`
      );
    } catch (err: any) {
      console.error(
        "Returns CSV export error:",
        err
      );

      toast.error(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to export returns report."
      );
    } finally {
      setExporting(false);
      setExportProgress("");
      setExportPercent(0);
      setExportFetched(0);
      setExportTotal(null);
    }
  };

  /* ================= PAGINATION INFO ================= */

  const startRecord =
    pagination.total === 0
      ? 0
      : (pagination.current_page - 1) *
          pagination.per_page +
        1;

  const endRecord = Math.min(
    pagination.current_page * pagination.per_page,
    pagination.total
  );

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
            You don't have permission to view the Returns Report.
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

            <span>Returns Report</span>
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-gray-900">
            Returns Report
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            View return details, refund information and customer product
            records.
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

          {/* EXPORT ALL CSV */}

          {canExport && (
            <button
              type="button"
              onClick={() => void exportCSV()}
              disabled={
                loading ||
                refreshing ||
                exporting ||
                pagination.total === 0 ||
                hasUnappliedDateChanges
              }
              className="inline-flex h-10 min-w-[140px] items-center justify-center gap-2 rounded-lg bg-[#2D6FE8] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50"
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

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <CompactSummaryCard
          title="Total Returns"
          value={pagination.total}
          subtitle="Total records"
          icon={Receipt}
          color="#2D6FE8"
          bg="#EAF3FF"
        />

        <CompactSummaryCard
          title="Refund Amount"
          value={summary.refundAmount}
          subtitle="Loaded page"
          icon={IndianRupee}
          color="#15803D"
          bg="#DCFCE7"
          isMoney
        />

        <CompactSummaryCard
          title="Total QTY"
          value={summary.quantity}
          subtitle="Items on page"
          icon={Package}
          color="#6D28D9"
          bg="#EDE9FE"
        />

        <CompactSummaryCard
          title="Refunded Rows"
          value={refundedRows}
          subtitle="Rows with refund"
          icon={Wallet}
          color="#C23B32"
          bg="#FEE2E2"
        />

        <CompactSummaryCard
          title="Avg Refund"
          value={
            rows.length
              ? summary.refundAmount / rows.length
              : 0
          }
          subtitle="Per record"
          icon={TrendingUp}
          color="#2D6FE8"
          bg="#EAF3FF"
          isMoney
        />

        <CompactSummaryCard
          title="Current Page"
          value={`${pagination.current_page} / ${Math.max(
            pagination.last_page,
            1
          )}`}
          subtitle="Pagination"
          icon={FileText}
          color="#C2410C"
          bg="#FFEDD5"
        />
      </div>

      {/* ================= FILTERS ================= */}

      <div className="rounded-xl border border-[#DCE6F2] bg-white p-4 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <Search
            size={17}
            className="text-[#2D6FE8]"
          />

          <h2 className="text-sm font-bold text-gray-800">
            Search & Filters
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1.5fr)_1fr_1fr_1fr_auto]">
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
              onChange={(e) =>
                setSearch(e.target.value)
              }
              placeholder="Search customer, bill ID, SKU..."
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
              value={draftFrom}
              disabled={exporting}
              max={draftTo || undefined}
              onChange={(e) =>
                setDraftFrom(e.target.value)
              }
              className="h-10 w-full rounded-lg border border-[#DCE6F2] bg-white pl-9 pr-3 text-sm text-gray-700 outline-none focus:border-[#2D6FE8] disabled:bg-gray-50"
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
              value={draftTo}
              disabled={exporting}
              min={draftFrom || undefined}
              onChange={(e) =>
                setDraftTo(e.target.value)
              }
              className="h-10 w-full rounded-lg border border-[#DCE6F2] bg-white pl-9 pr-3 text-sm text-gray-700 outline-none focus:border-[#2D6FE8] disabled:bg-gray-50"
            />
          </div>

          {/* REFUND FILTER */}

          <select
            value={refundFilter}
            disabled={exporting}
            onChange={(e) =>
              setRefundFilter(e.target.value)
            }
            className="h-10 w-full rounded-lg border border-[#DCE6F2] bg-white px-3 text-sm text-gray-700 outline-none focus:border-[#2D6FE8] disabled:bg-gray-50"
          >
            <option value="all">All Refunds</option>
            <option value="refunded">Refunded</option>
            <option value="not_refunded">Not Refunded</option>
          </select>

          {/* ACTIONS */}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={applyDateFilter}
              disabled={loading || exporting}
              className="flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#2D6FE8] px-4 text-sm font-semibold text-white transition hover:bg-[#1E40AF] disabled:opacity-60"
            >
              <Filter size={15} />

              Apply
            </button>

            <button
              type="button"
              onClick={clearFilters}
              disabled={exporting}
              title="Clear filters"
              className="flex h-10 items-center justify-center gap-2 rounded-lg border border-[#DCE6F2] bg-white px-3 text-sm font-semibold text-gray-600 transition hover:bg-gray-50 hover:text-red-500 disabled:opacity-50"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-1 border-t border-gray-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[10px] text-gray-400">
            Search and refund filters apply automatically. Select dates and
            click Apply.
          </p>

          <p className="text-[10px] font-semibold text-[#2D6FE8]">
            Applied Date:{" "}
            {appliedFrom && appliedTo
              ? `${appliedFrom} to ${appliedTo}`
              : appliedFrom
                ? `From ${appliedFrom}`
                : appliedTo
                  ? `Up to ${appliedTo}`
                  : "All dates"}
          </p>
        </div>

        {hasUnappliedDateChanges && (
          <p className="mt-2 text-[10px] font-medium text-orange-600">
            Date range changed. Click Apply before exporting.
          </p>
        )}
      </div>

      {/* ================= TABLE ================= */}

      <div className="overflow-hidden rounded-xl border border-[#DCE6F2] bg-white shadow-sm">
        {/* TABLE HEADER */}

        <div className="flex flex-col justify-between gap-2 border-b border-[#DCE6F2] p-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-gray-900">
              Returns Records
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              Complete return, refund and product information
            </p>
          </div>

          <span className="w-fit rounded-full bg-[#EAF3FF] px-3 py-1.5 text-xs font-semibold text-[#1E40AF]">
            {filteredRows.length} Records
          </span>
        </div>

        {/* LOADING */}

        {loading ? (
          <div className="flex min-h-[280px] flex-col items-center justify-center">
            <Loader2
              size={32}
              className="animate-spin text-[#2D6FE8]"
            />

            <p className="mt-3 text-sm font-medium text-gray-500">
              Loading returns report...
            </p>
          </div>
        ) : error ? (
          <div className="flex min-h-[280px] flex-col items-center justify-center px-4 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-500">
              <X size={25} />
            </div>

            <h3 className="mt-4 text-base font-bold text-gray-800">
              Unable to load returns report
            </h3>

            <p className="mt-1 max-w-sm text-sm text-gray-500">
              {error}
            </p>

            <button
              type="button"
              onClick={() => void fetchReports(true)}
              className="mt-4 rounded-lg bg-[#2D6FE8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              Retry
            </button>
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="flex min-h-[280px] flex-col items-center justify-center px-4 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#2D6FE8]">
              <FileText size={25} />
            </div>

            <h3 className="mt-4 text-base font-bold text-gray-800">
              No Return Records Found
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
            {/* ================= DESKTOP TABLE ================= */}

            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-[#F7FAFE]">
                    {[
                      "Order Reference",
                      "Customer",
                      "Refund Amount",
                      "QTY",
                      "Product",
                      "Reason",
                      "Refund Date",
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
                  {filteredRows.map((item, index) => {
                    const key = `${
                      item["Refund Bill Id"] ??
                      item["Original Bill Id"] ??
                      "row"
                    }-${item.SKU ?? ""}-${index}`;

                    return (
                      <tr
                        key={key}
                        className="transition hover:bg-[#F8FBFF]"
                      >
                        {/* ORDER REFERENCE */}

                        <td className="px-4 py-4 align-top">
                          <p className="text-xs font-bold text-[#2D6FE8]">
                            {safeValue(item["Original Bill Id"])}
                          </p>

                          <p className="mt-1 whitespace-nowrap text-[11px] text-gray-500">
                            Refund:{" "}
                            {safeValue(item["Refund Bill Id"])}
                          </p>

                          <p className="mt-1 text-[10px] text-gray-400">
                            Distributor:{" "}
                            {safeValue(getDistributorId(item))}
                          </p>
                        </td>

                        {/* CUSTOMER */}

                        <td className="max-w-[180px] px-4 py-4 align-top">
                          <p className="truncate text-xs font-semibold text-gray-800">
                            {safeValue(item["Customer Name"])}
                          </p>

                          <p className="mt-1 text-[11px] text-gray-500">
                            {safeValue(item["Contact Number"])}
                          </p>

                          <p className="mt-1 truncate text-[10px] text-gray-400">
                            {safeValue(item.Email)}
                          </p>
                        </td>

                        {/* REFUND AMOUNT */}

                        <td className="px-4 py-4 align-top">
                          <p className="whitespace-nowrap text-xs font-bold text-[#15803D]">
                            {money(
                              Number(item["Refund Amount"])
                            )}
                          </p>
                        </td>

                        {/* QTY */}

                        <td className="px-4 py-4 align-top">
                          <p className="text-xs font-semibold text-gray-800">
                            {safeValue(item.QTY)}
                          </p>
                        </td>

                        {/* PRODUCT */}

                        <td className="max-w-[220px] px-4 py-4 align-top">
                          <p className="line-clamp-2 text-xs font-semibold text-gray-800">
                            {safeValue(item["Item Name"])}
                          </p>

                          <p className="mt-1 truncate text-[10px] text-gray-400">
                            SKU: {safeValue(item.SKU)}
                          </p>
                        </td>

                        {/* REASON */}

                        <td className="max-w-[180px] px-4 py-4 align-top">
                          <p className="line-clamp-2 text-[11px] leading-5 text-gray-600">
                            {safeValue(item.Reason)}
                          </p>
                        </td>

                        {/* REFUND DATE */}

                        <td className="px-4 py-4 align-top">
                          <p className="whitespace-nowrap text-[11px] text-gray-600">
                            {formatDate(item["Refund Date"])}
                          </p>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* ================= MOBILE CARDS ================= */}

            <div className="space-y-3 p-3 lg:hidden">
              {filteredRows.map((item, index) => (
                <MobileReturnCard
                  key={`${
                    item["Refund Bill Id"] ??
                    item["Original Bill Id"] ??
                    "row"
                  }-${item.SKU ?? ""}-${index}`}
                  item={item}
                  index={startRecord + index}
                />
              ))}
            </div>

            {/* ================= PAGINATION ================= */}

            <div className="flex flex-col justify-between gap-3 border-t border-[#DCE6F2] px-4 py-3 sm:flex-row sm:items-center">
              <p className="text-xs text-gray-500">
                Showing{" "}
                <span className="font-semibold text-gray-800">
                  {startRecord}–{endRecord}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-gray-800">
                  {pagination.total.toLocaleString("en-IN")}
                </span>{" "}
                records
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={
                    currentPage <= 1 ||
                    loading ||
                    refreshing ||
                    exporting
                  }
                  onClick={() =>
                    setCurrentPage((page) =>
                      Math.max(1, page - 1)
                    )
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE6F2] text-gray-600 transition hover:bg-[#EAF3FF] disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft size={16} />
                </button>

                <span className="min-w-[85px] text-center text-xs font-semibold text-gray-700">
                  Page {pagination.current_page} of{" "}
                  {Math.max(pagination.last_page, 1)}
                </span>

                <button
                  type="button"
                  disabled={
                    currentPage >= pagination.last_page ||
                    loading ||
                    refreshing ||
                    exporting
                  }
                  onClick={() =>
                    setCurrentPage((page) =>
                      Math.min(
                        pagination.last_page,
                        page + 1
                      )
                    )
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE6F2] text-gray-600 transition hover:bg-[#EAF3FF] disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Next page"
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
            aria-labelledby="returns-export-title"
            aria-describedby="returns-export-description"
          >
            {/* MODAL HEADER */}

            <div className="border-b border-[#E8EEF6] p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#2D6FE8]">
                  <FileText size={23} />
                </div>

                <div className="min-w-0 flex-1">
                  <h3
                    id="returns-export-title"
                    className="text-base font-bold text-gray-900"
                  >
                    Preparing Returns Report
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
                    id="returns-export-description"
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
                aria-label="Returns report export progress"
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

export default ReturnsReportPage;