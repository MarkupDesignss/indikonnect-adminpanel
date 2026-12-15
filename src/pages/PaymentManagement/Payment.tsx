"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  FiActivity,
  FiAlertCircle,
  FiCalendar,
  FiChevronLeft,
  FiChevronRight,
  FiCreditCard,
  FiDownload,
  FiRefreshCw,
  FiSearch,
  FiUser,
  FiX,
} from "react-icons/fi";
import { motion } from "framer-motion";
import toast from "react-hot-toast";

import paymentManagementApi from "../../api/endpoints/payment";
import type {
  PaymentPagination,
  PaymentRecord,
} from "../../api/endpoints/payment";

import { usePermissions } from "../../pages/permissions/usePermissions";
import logoApi from "../../api/endpoints/logoApi";
import PermissionLoadingState from "@/components/common/PermissionLoadingState";

// =====================================================
// CONFIG
// =====================================================

const DEFAULT_LOGO_URL =
  "https://www.markupdesigns.net/indikonnect/storage/logos/MmVFOudCiVU3Y8C0sf2gEEXna5jSKroCDj8xYMo0.png";

const ITEMS_PER_PAGE = 20;
const SEARCH_DEBOUNCE_MS = 400;
const MAX_EXPORT_PAGES = 10000;

const STATUS_OPTIONS = [
  "all",
  "confirmed",
  "delivered",
  "returned",
] as const;

// =====================================================
// TYPES
// =====================================================

interface ExportProgress {
  fetched: number;
  total: number | null;
  page: number;
  totalPages: number | null;
  percent: number;
  stage: string;
}

// =====================================================
// ANIMATION
// =====================================================

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 15 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring",
      stiffness: 110,
      damping: 15,
    },
  },
};

// =====================================================
// HELPERS
// =====================================================

const formatAmount = (
  value: string | number | null | undefined
) => {
  const amount = Number(value || 0);

  return `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatDate = (value?: string | null) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatStatus = (status?: string | null) => {
  if (!status) return "—";

  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const getStatusClass = (status?: string | null) => {
  switch ((status || "").toLowerCase()) {
    case "confirmed":
      return "border-[#2D6FE8]/25 bg-[#EAF3FF] text-[#2D6FE8]";

    case "delivered":
      return "border-[#4F8FF7]/25 bg-[#EAF3FF] text-[#2D6FE8]";

    case "pending":
      return "border-[#FACC15]/30 bg-[#FEF9C3] text-[#A16207]";

    case "returned":
    case "payment_failed":
      return "border-[#C23B32]/25 bg-[#FEF2F2] text-[#C23B32]";

    case "partial_returned":
    case "partial_return_pending":
      return "border-[#FACC15]/25 bg-[#FEF9C3] text-[#A16207]";

    case "partial_delivered":
      return "border-[#4F8FF7]/25 bg-[#EAF3FF] text-[#2D6FE8]";

    default:
      return "border-[#DCE6F2] bg-[#F4F8FD] text-[#6B7280]";
  }
};

const getCustomerName = (payment: PaymentRecord): string => {
  if (
    typeof payment.full_name === "string" &&
    payment.full_name.trim()
  ) {
    return payment.full_name;
  }

  if (
    typeof payment.name === "string" &&
    payment.name.trim()
  ) {
    return payment.name;
  }

  if (
    typeof payment.user?.name === "string" &&
    payment.user.name.trim()
  ) {
    return payment.user.name;
  }

  const email = payment.email || payment.user?.email;

  if (email) return String(email).split("@")[0];

  return "Customer";
};

const getCustomerEmail = (payment: PaymentRecord) =>
  payment.email || payment.user?.email || "";

const getCustomerPhone = (payment: PaymentRecord) =>
  payment.phone || payment.user?.phone || "";

const getInitials = (name: string) => {
  if (!name) return "?";

  const parts = name.trim().split(/\s+/);

  if (parts.length === 1) {
    return parts[0].charAt(0).toUpperCase();
  }

  return (
    parts[0].charAt(0).toUpperCase() +
    parts[parts.length - 1].charAt(0).toUpperCase()
  );
};

const getAccountTypeBadge = (accountType?: string | null) => {
  switch ((accountType || "").toLowerCase()) {
    case "distributor":
      return "border-[#2D6FE8]/20 bg-[#EAF3FF] text-[#2D6FE8]";

    case "customer":
      return "border-[#4F8FF7]/25 bg-[#EAF3FF] text-[#2D6FE8]";

    case "admin":
      return "border-[#FACC15]/25 bg-[#FEF9C3] text-[#A16207]";

    default:
      return "border-[#DCE6F2] bg-[#F4F8FD] text-[#6B7280]";
  }
};

const formatAccountType = (accountType?: string | null) => {
  if (!accountType) return "—";

  return accountType
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const escapeCsvValue = (value: unknown): string => {
  if (value === null || value === undefined) return "";

  const str = String(value);

  if (
    str.includes(",") ||
    str.includes('"') ||
    str.includes("\n") ||
    str.includes("\r")
  ) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
};

// =====================================================
// API RESPONSE NORMALIZATION
// =====================================================

interface PaymentStat {
  label?: string;
  value?: number | string;
  sub?: string;
}

interface PaymentStats {
  total_payments?: PaymentStat;
  confirmed_payments?: PaymentStat;
  delivered_payments?: PaymentStat;
  pending_payments?: PaymentStat;
  total_amount?: PaymentStat;
}

const normalizePaymentResponse = (responseData: any) => {
  const nestedData = responseData?.data;

  const records: PaymentRecord[] = Array.isArray(nestedData)
    ? nestedData
    : Array.isArray(nestedData?.data)
      ? nestedData.data
      : Array.isArray(nestedData?.payments)
        ? nestedData.payments
        : Array.isArray(responseData?.payments)
          ? responseData.payments
          : [];

  const stats: PaymentStats | null =
    responseData?.stats ||
    responseData?.summary ||
    responseData?.payment_summary ||
    nestedData?.stats ||
    nestedData?.summary ||
    nestedData?.payment_summary ||
    null;

  const pagination: PaymentPagination | null =
    responseData?.pagination ||
    responseData?.meta ||
    nestedData?.pagination ||
    nestedData?.meta ||
    null;

  return {
    records,
    stats,
    pagination,
  };
};

// =====================================================
// CSV
// =====================================================

const createCsv = (
  records: PaymentRecord[],
  startIndex: number
) => {
  const headers = [
    "S.No.",
    "Order Reference",
    "Customer Name",
    "Customer Email",
    "Customer Phone",
    "Account Type",
    "Transaction ID",
    "Amount Paid",
    "Status",
    "Payment Gateway",
    "Created At",
  ];

  const rows = [headers.map(escapeCsvValue).join(",")];

  records.forEach((payment, index) => {
    const row = [
      startIndex + index + 1,
      payment.order_reference || "",
      getCustomerName(payment),
      getCustomerEmail(payment),
      getCustomerPhone(payment),
      formatAccountType(payment.account_type),
      payment.gateway_transaction_id || "",
      Number(payment.amount_paid || 0).toFixed(2),
      formatStatus(payment.status),
      payment.payment_gateway || "",
      formatDate(payment.created_at),
    ];

    rows.push(row.map(escapeCsvValue).join(","));
  });

  return rows.join("\r\n");
};

// =====================================================
// STAT CARD
// =====================================================

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle: string;
  icon: React.ReactNode;
  accent: string;
}

const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  accent,
}) => (
  <motion.div
    variants={itemVariants}
    whileHover={{
      y: -4,
      boxShadow: "0 16px 32px -18px rgba(45,111,232,0.28)",
    }}
    className="relative min-h-[100px] overflow-hidden rounded-[20px] border border-[#DCE6F2] bg-white p-5 shadow-[0_8px_24px_rgba(45,111,232,0.06)]"
  >
    <div className={`absolute left-0 right-0 top-0 h-[3px] ${accent}`} />

    <div className="pointer-events-none absolute -right-7 -top-7 h-24 w-24 rounded-full border border-[#4F8FF7]/15" />

    <div className="relative z-10 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6B7280]">
          {title}
        </p>

        <p className="mt-2 break-words text-[27px] font-bold tracking-tight text-[#111827]">
          {value}
        </p>

        <p className="mt-1 text-[11px] text-[#6B7280]">
          {subtitle}
        </p>
      </div>

      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-[#EAF3FF] text-[#2D6FE8]">
        {icon}
      </div>
    </div>
  </motion.div>
);

// =====================================================
// PAYMENT MANAGEMENT
// =====================================================

const Payment: React.FC = () => {
  // ---------------------------------------------------
  // PERMISSIONS
  // ---------------------------------------------------

  const {
    hasPermission,
    isSuperAdmin,
    loading: permissionsLoading,
  } = usePermissions();

  const canViewPayments = useMemo(
    () => isSuperAdmin || hasPermission("Payment.view"),
    [isSuperAdmin, hasPermission]
  );

  const canExportPayments = useMemo(
    () => isSuperAdmin || hasPermission("Payment.export"),
    [isSuperAdmin, hasPermission]
  );

  // ---------------------------------------------------
  // LOGO
  // ---------------------------------------------------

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

  // ---------------------------------------------------
  // DATA + FILTER STATE
  // ---------------------------------------------------

  const [payments, setPayments] = useState<PaymentRecord[]>([]);

  const [statsData, setStatsData] = useState<PaymentStats | null>(
    null
  );

  const [pagination, setPagination] = useState<PaymentPagination>({
    current_page: 1,
    per_page: ITEMS_PER_PAGE,
    total: 0,
    last_page: 1,
    from: 0,
    to: 0,
  });

  const [initialPaymentsLoading, setInitialPaymentsLoading] =
    useState(true);

  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [statusFilter, setStatusFilter] = useState("all");

  const [currentPage, setCurrentPage] = useState(1);

  const [refreshKey, setRefreshKey] = useState(0);

  // CSV EXPORT STATE
  const [downloadingCsv, setDownloadingCsv] = useState(false);
  const [exportProgress, setExportProgress] =
    useState<ExportProgress | null>(null);

  const hasLoadedRef = useRef(false);

  // ---------------------------------------------------
  // SEARCH DEBOUNCE
  // ---------------------------------------------------

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeout);
  }, [search]);

  // ---------------------------------------------------
  // SERVER SIDE API
  // ---------------------------------------------------

  useEffect(() => {
    if (permissionsLoading) return;

    if (!canViewPayments) {
      setLoading(false);
      setInitialPaymentsLoading(false);
      return;
    }

    if (search.trim() !== debouncedSearch) return;

    const controller = new AbortController();
    let active = true;

    const fetchPayments = async () => {
      setLoading(true);

      if (!hasLoadedRef.current) {
        setInitialPaymentsLoading(true);
      }

      try {
        const response = await paymentManagementApi.getAll(
          {
            search: debouncedSearch,
            status: statusFilter,
            page: currentPage,
            per_page: ITEMS_PER_PAGE,
          },
          controller.signal
        );

        if (!active) return;

        if (!response.data?.success) {
          toast.error(
            response.data?.message ||
              "Unable to fetch payment records."
          );
          return;
        }

        const normalized = normalizePaymentResponse(response.data);

        setPayments(normalized.records);
        setStatsData(normalized.stats);

        const apiPagination = normalized.pagination || {};

        const apiTotal = Number(
          apiPagination.total ?? normalized.records.length
        );

        const apiPerPage = Number(
          apiPagination.per_page || ITEMS_PER_PAGE
        );

        const resolvedPagination: PaymentPagination = {
          current_page: Number(
            apiPagination.current_page || currentPage
          ),

          per_page: apiPerPage,

          total: apiTotal,

          last_page: Number(
            apiPagination.last_page ||
              Math.max(1, Math.ceil(apiTotal / apiPerPage))
          ),

          from:
            apiPagination.from ??
            (normalized.records.length
              ? (currentPage - 1) * apiPerPage + 1
              : 0),

          to:
            apiPagination.to ??
            Math.min(currentPage * apiPerPage, apiTotal),
        };

        setPagination(resolvedPagination);

        hasLoadedRef.current = true;

        if (
          resolvedPagination.current_page &&
          resolvedPagination.current_page !== currentPage
        ) {
          setCurrentPage(resolvedPagination.current_page);
        }
      } catch (error: any) {
        if (!active || controller.signal.aborted) return;

        console.error("Fetch payment records error:", error);

        toast.error(
          error?.response?.data?.message ||
            "Unable to fetch payment records."
        );
      } finally {
        if (active) {
          setLoading(false);
          setInitialPaymentsLoading(false);
        }
      }
    };

    void fetchPayments();

    return () => {
      active = false;
      controller.abort();
    };
  }, [
    permissionsLoading,
    canViewPayments,
    search,
    debouncedSearch,
    statusFilter,
    currentPage,
    refreshKey,
  ]);

  // ---------------------------------------------------
  // SUMMARY CARDS - DIRECTLY FROM API STATS
  // ---------------------------------------------------

  const stats = useMemo(() => {
    const loadedAmount = payments.reduce(
      (sum, item) => sum + Number(item.amount_paid || 0),
      0
    );

    return {
      totalPayments: Number(
        statsData?.total_payments?.value ??
          pagination.total ??
          payments.length
      ),

      confirmedPayments: Number(
        statsData?.confirmed_payments?.value ?? 0
      ),

      deliveredPayments: Number(
        statsData?.delivered_payments?.value ?? 0
      ),

      totalAmount: Number(
        statsData?.total_amount?.value ?? loadedAmount
      ),

      totalSubtitle:
        statsData?.total_payments?.sub ||
        "All loaded payment records",

      confirmedSubtitle:
        statsData?.confirmed_payments?.sub ||
        "Successfully confirmed",

      deliveredSubtitle:
        statsData?.delivered_payments?.sub ||
        "Successfully delivered",

      amountSubtitle:
        statsData?.total_amount?.sub ||
        "Across loaded payment records",
    };
  }, [statsData, pagination.total, payments]);

  // ---------------------------------------------------
  // PAGINATION
  // ---------------------------------------------------

  const totalEntries = Number(pagination.total || 0);

  const totalPages = Math.max(
    1,
    Number(
      pagination.last_page ||
        Math.ceil(
          totalEntries /
            Number(pagination.per_page || ITEMS_PER_PAGE)
        )
    )
  );

  const startIndex =
    (currentPage - 1) *
    Number(pagination.per_page || ITEMS_PER_PAGE);

  const startEntry =
    totalEntries === 0
      ? 0
      : Number(pagination.from ?? startIndex + 1);

  const endEntry =
    totalEntries === 0
      ? 0
      : Number(
          pagination.to ??
            Math.min(startIndex + payments.length, totalEntries)
        );

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginationPages = useMemo(() => {
    if (totalPages <= 5) {
      return Array.from(
        { length: totalPages },
        (_, index) => index + 1
      );
    }

    if (currentPage <= 3) {
      return [1, 2, 3, 4, 5];
    }

    if (currentPage >= totalPages - 2) {
      return [
        totalPages - 4,
        totalPages - 3,
        totalPages - 2,
        totalPages - 1,
        totalPages,
      ];
    }

    return [
      currentPage - 2,
      currentPage - 1,
      currentPage,
      currentPage + 1,
      currentPage + 2,
    ];
  }, [currentPage, totalPages]);

  // ---------------------------------------------------
  // CSV EXPORT LABEL
  // ---------------------------------------------------

  const activeFilterLabel = useMemo(() => {
    const parts: string[] = [];

    if (statusFilter !== "all") {
      parts.push(formatStatus(statusFilter));
    }

    if (debouncedSearch) {
      parts.push("Search");
    }

    return parts.length ? parts.join("-") : "all-payments";
  }, [statusFilter, debouncedSearch]);

  // ---------------------------------------------------
  // DOWNLOAD ALL API PAGES
  // ---------------------------------------------------

  const handleDownloadCsv = async () => {
    if (!canExportPayments) {
      toast.error(
        "You do not have permission to export payment records."
      );
      return;
    }

    if (downloadingCsv) return;

    if (search.trim() !== debouncedSearch) {
      toast.error(
        "Please wait for the search results to update before exporting."
      );
      return;
    }

    setDownloadingCsv(true);

    setExportProgress({
      fetched: 0,
      total: null,
      page: 0,
      totalPages: null,
      percent: 3,
      stage: "Connecting to payment records...",
    });

    const controller = new AbortController();

    try {
      // Use the same applied filters as the table.
      const exportSearch = debouncedSearch;
      const exportStatus = statusFilter;

      // -----------------------------------------------
      // FETCH FIRST PAGE
      // -----------------------------------------------

      const firstResponse = await paymentManagementApi.getAll(
        {
          search: exportSearch,
          status: exportStatus,
          page: 1,
          per_page: ITEMS_PER_PAGE,
        },
        controller.signal
      );

      if (!firstResponse.data?.success) {
        throw new Error(
          firstResponse.data?.message ||
            "Unable to fetch payment records for export."
        );
      }

      const firstNormalized = normalizePaymentResponse(
        firstResponse.data
      );

      const allRecords: PaymentRecord[] = [
        ...firstNormalized.records,
      ];

      const firstPagination: any =
        firstNormalized.pagination || {};

      const apiPerPage = Math.max(
        1,
        Number(firstPagination.per_page || ITEMS_PER_PAGE)
      );

      const rawTotal = firstPagination.total;

      let expectedTotal: number | null =
        rawTotal !== undefined &&
        rawTotal !== null &&
        Number.isFinite(Number(rawTotal))
          ? Math.max(0, Number(rawTotal))
          : null;

      if (
        expectedTotal !== null &&
        expectedTotal < firstNormalized.records.length
      ) {
        expectedTotal = firstNormalized.records.length;
      }

      const rawLastPage = Number(firstPagination.last_page || 0);

      let totalPages: number | null =
        rawLastPage > 0
          ? rawLastPage
          : expectedTotal !== null
            ? Math.max(1, Math.ceil(expectedTotal / apiPerPage))
            : firstNormalized.records.length < apiPerPage
              ? 1
              : null;

      setExportProgress({
        fetched: allRecords.length,
        total: expectedTotal,
        page: 1,
        totalPages,
        percent: totalPages
          ? Math.min(
              88,
              8 + Math.round((1 / totalPages) * 80)
            )
          : 10,
        stage: "Fetching payment records...",
      });

      // -----------------------------------------------
      // FETCH REMAINING PAGES
      // -----------------------------------------------

      let currentExportPage = 2;

      while (
        totalPages === null ||
        currentExportPage <= totalPages
      ) {
        if (currentExportPage > MAX_EXPORT_PAGES) {
          throw new Error(
            `Export stopped because the API returned more than ${MAX_EXPORT_PAGES.toLocaleString("en-IN")} pages.`
          );
        }

        const response = await paymentManagementApi.getAll(
          {
            search: exportSearch,
            status: exportStatus,
            page: currentExportPage,
            per_page: ITEMS_PER_PAGE,
          },
          controller.signal
        );

        if (!response.data?.success) {
          throw new Error(
            response.data?.message ||
              `Unable to fetch payment records from page ${currentExportPage}.`
          );
        }

        const normalized = normalizePaymentResponse(
          response.data
        );

        allRecords.push(...normalized.records);

        const pagePagination: any =
          normalized.pagination || {};

        // Update total if the API did not provide it earlier.
        if (
          expectedTotal === null &&
          pagePagination.total !== undefined &&
          pagePagination.total !== null &&
          Number.isFinite(Number(pagePagination.total))
        ) {
          expectedTotal = Math.max(
            0,
            Number(pagePagination.total)
          );
        }

        // Update last page if it becomes available later.
        if (
          totalPages === null &&
          Number(pagePagination.last_page) > 0
        ) {
          totalPages = Number(pagePagination.last_page);
        }

        // For APIs without pagination metadata, stop after
        // the first incomplete or empty page.
        if (
          totalPages === null &&
          normalized.records.length < apiPerPage
        ) {
          totalPages = currentExportPage;
        }

        const progressPercent = totalPages
          ? Math.min(
              88,
              8 +
                Math.round(
                  (currentExportPage / totalPages) * 80
                )
            )
          : Math.min(85, 10 + currentExportPage);

        setExportProgress({
          fetched: allRecords.length,
          total: expectedTotal,
          page: currentExportPage,
          totalPages,
          percent: progressPercent,
          stage: "Fetching payment records...",
        });

        currentExportPage += 1;
      }

      // -----------------------------------------------
      // VERIFY FETCHED RECORDS
      // -----------------------------------------------

      if (allRecords.length === 0) {
        throw new Error(
          "No payment records were found for the selected filters."
        );
      }

      if (
        expectedTotal !== null &&
        expectedTotal > allRecords.length
      ) {
        throw new Error(
          `Export could not fetch all records. Expected ${expectedTotal.toLocaleString("en-IN")}, but received ${allRecords.length.toLocaleString("en-IN")}. Please refresh and try again.`
        );
      }

      // -----------------------------------------------
      // GENERATE CSV
      // -----------------------------------------------

      setExportProgress({
        fetched: allRecords.length,
        total: expectedTotal ?? allRecords.length,
        page: totalPages ?? currentExportPage - 1,
        totalPages: totalPages ?? currentExportPage - 1,
        percent: 92,
        stage: "Preparing CSV file...",
      });

      const csvContent = createCsv(allRecords, 0);

      setExportProgress({
        fetched: allRecords.length,
        total: expectedTotal ?? allRecords.length,
        page: totalPages ?? currentExportPage - 1,
        totalPages: totalPages ?? currentExportPage - 1,
        percent: 96,
        stage: "Creating download...",
      });

      // -----------------------------------------------
      // DOWNLOAD FILE
      // -----------------------------------------------

      const blob = new Blob(
        ["\uFEFF", csvContent],
        { type: "text/csv;charset=utf-8;" }
      );

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;

      const today = new Date()
        .toLocaleDateString("en-CA", {
          timeZone: "Asia/Kolkata",
        });

      const slug = activeFilterLabel
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

      link.download =
        `payments-${slug || "filtered"}-${today}.csv`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Give the browser time to begin the download.
      window.setTimeout(() => {
        window.URL.revokeObjectURL(url);
      }, 1500);

      setExportProgress({
        fetched: allRecords.length,
        total: expectedTotal ?? allRecords.length,
        page: totalPages ?? currentExportPage - 1,
        totalPages: totalPages ?? currentExportPage - 1,
        percent: 100,
        stage: "Download started successfully!",
      });

      toast.success(
        `${allRecords.length.toLocaleString("en-IN")} payment records exported successfully.`
      );

      // Keep the completed state visible briefly.
      await new Promise((resolve) => {
        window.setTimeout(resolve, 700);
      });
    } catch (error: any) {
      console.error("CSV download error:", error);

      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to download CSV. Please try again."
      );
    } finally {
      setDownloadingCsv(false);
      setExportProgress(null);
    }
  };

  // ---------------------------------------------------
  // RESET FILTERS
  // ---------------------------------------------------

  const resetFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setStatusFilter("all");
    setCurrentPage(1);
  };

  const pageLoading =
    permissionsLoading ||
    logoLoading ||
    initialPaymentsLoading;

  // =====================================================
  // ACCESS STATES
  // =====================================================

  if (pageLoading) {
    return <PermissionLoadingState logoUrl={logoUrl} />;
  }

  if (!canViewPayments) {
    return (
      <div className="flex min-h-[60vh] w-full items-center justify-center bg-[#F4F8FD] p-4 font-poppins">
        <div className="max-w-md rounded-2xl border border-[#DCE6F2] bg-white p-8 text-center shadow-lg">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF5FF] text-[#C23B32]">
            <FiAlertCircle size={26} />
          </div>

          <h2 className="text-lg font-bold text-[#111827]">
            Access Denied
          </h2>

          <p className="mt-2 text-sm text-[#6B7280]">
            You don't have permission to access this section.
          </p>
        </div>
      </div>
    );
  }

  // =====================================================
  // UI
  // =====================================================

  return (
    <>
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="min-h-screen bg-white p-4 font-poppins sm:p-5 lg:p-7"
      >
        {/* HEADER */}

        <motion.div
          variants={itemVariants}
          className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center"
        >
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#2D6FE8]" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#FACC15]" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#4F8FF7]" />

              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2D6FE8]">
                Finance &amp; Payments
              </span>
            </div>

            <h1 className="text-[20px] font-medium tracking-tight text-[#111827] sm:text-[22px]">
              Payment Summary
            </h1>

            <p className="mt-0.5 text-sm text-[#111827]">
              Review payment transactions, order references,
              gateway details and payment statuses.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start">
            {canExportPayments && (
              <button
                type="button"
                onClick={handleDownloadCsv}
                disabled={
                  downloadingCsv ||
                  loading ||
                  search.trim() !== debouncedSearch ||
                  payments.length === 0
                }
                title="Export all matching payment records from every API page"
                className="flex h-11 items-center justify-center gap-2 rounded-xl border border-[#2D6FE8]/20 bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] px-4 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:shadow-[0_12px_22px_-8px_rgba(45,111,232,0.6)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {downloadingCsv ? (
                  <FiRefreshCw
                    size={16}
                    className="animate-spin"
                  />
                ) : (
                  <FiDownload size={16} />
                )}

                {downloadingCsv
                  ? "Exporting..."
                  : "Download CSV"}

                <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold">
                  All
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                setRefreshKey((value) => value + 1)
              }
              disabled={loading}
              className="flex h-11 items-center justify-center gap-2 rounded-xl border border-[#2D6FE8]/20 bg-white px-4 text-sm font-bold text-[#2D6FE8] transition hover:border-[#4F8FF7]/40 hover:bg-[#EAF3FF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FiRefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>
        </motion.div>

        {/* API SUMMARY STATS */}

        <motion.div
          variants={containerVariants}
          className="mb-5 mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <StatCard
            title={
              statsData?.total_payments?.label ||
              "Total Payments"
            }
            value={stats.totalPayments.toLocaleString("en-IN")}
            subtitle={stats.totalSubtitle}
            icon={<FiCreditCard size={21} />}
            accent="bg-gradient-to-r from-[#4F8FF7] via-[#2D6FE8] to-[#2D6FE8]"
          />

          <StatCard
            title={
              statsData?.confirmed_payments?.label ||
              "Confirmed Payments"
            }
            value={stats.confirmedPayments.toLocaleString("en-IN")}
            subtitle={stats.confirmedSubtitle}
            icon={<FiActivity size={21} />}
            accent="bg-gradient-to-r from-[#4F8FF7] to-[#2D6FE8]"
          />

          <StatCard
            title={
              statsData?.delivered_payments?.label ||
              "Delivered"
            }
            value={stats.deliveredPayments.toLocaleString("en-IN")}
            subtitle={stats.deliveredSubtitle}
            icon={<FiActivity size={21} />}
            accent="bg-gradient-to-r from-[#4F8FF7] to-[#2D6FE8]"
          />

          <StatCard
            title={
              statsData?.total_amount?.label ||
              "Total Amount"
            }
            value={formatAmount(stats.totalAmount)}
            subtitle={stats.amountSubtitle}
            icon={<FiCreditCard size={21} />}
            accent="bg-gradient-to-r from-[#4F8FF7] via-[#4F8FF7] to-[#2D6FE8]"
          />
        </motion.div>

        {/* MAIN CARD */}

        <motion.div
          variants={itemVariants}
          className="relative overflow-hidden rounded-[22px] border border-[#DCE6F2] bg-white shadow-[0_8px_30px_rgba(45,111,232,0.06)]"
        >
          {/* FILTER BAR */}

          <div className="border-b border-[#DCE6F2] p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-3">
              {/* SEARCH */}

              <div className="relative min-w-[200px] flex-1">
                <FiSearch
                  size={18}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-[#2D6FE8]"
                />

                <input
                  type="text"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search order, transaction, customer, email..."
                  className="h-11 w-full rounded-xl border border-[#DCE6F2] bg-[#F4F8FD] pl-11 pr-10 text-sm text-[#111827] outline-none transition placeholder:text-[#6B7280] focus:border-[#2D6FE8] focus:bg-white focus:ring-2 focus:ring-[#4F8FF7]/10"
                />

                {search && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setDebouncedSearch("");
                      setCurrentPage(1);
                    }}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#6B7280] transition hover:bg-[#EAF3FF] hover:text-[#2D6FE8]"
                  >
                    <FiX size={15} />
                  </button>
                )}
              </div>

              {/* STATUS FILTER */}

              <div className="flex max-w-full flex-nowrap items-center gap-2 overflow-x-auto pb-0.5">
                {STATUS_OPTIONS.map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => {
                      setStatusFilter(status);
                      setCurrentPage(1);
                    }}
                    className={`shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2 text-[11px] font-bold transition ${
                      statusFilter === status
                        ? "bg-gradient-to-r from-[#4F8FF7] to-[#2D6FE8] text-white shadow-[0_6px_14px_-6px_rgba(45,111,232,0.5)]"
                        : "border border-[#DCE6F2] bg-[#F4F8FD] text-[#6B7280] hover:border-[#4F8FF7]/30 hover:bg-[#EAF3FF] hover:text-[#2D6FE8]"
                    }`}
                  >
                    {status === "all"
                      ? "All"
                      : formatStatus(status)}
                  </button>
                ))}
              </div>

              {(search.trim() || statusFilter !== "all") && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-[#DCE6F2] bg-white px-3 text-xs font-bold text-[#6B7280] transition hover:border-[#C23B32]/30 hover:bg-[#FEF2F2] hover:text-[#C23B32]"
                >
                  <FiX size={14} />
                  Clear
                </button>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-[#6B7280]">
                Showing server results for{" "}
                <span className="font-bold text-[#111827]">
                  {statusFilter === "all"
                    ? "All statuses"
                    : formatStatus(statusFilter)}
                </span>

                {debouncedSearch && (
                  <>
                    {" "}matching{" "}
                    <span className="font-bold text-[#111827]">
                      “{debouncedSearch}”
                    </span>
                  </>
                )}
              </p>

              <p className="text-[10px] font-semibold text-[#6B7280]">
                {loading
                  ? "Updating results..."
                  : `${pagination.per_page || ITEMS_PER_PAGE} records per page`}
              </p>
            </div>
          </div>

          {/* DESKTOP TABLE */}

          <div className="hidden lg:block">
            <table className="w-full table-fixed border-collapse">
              <colgroup>
                <col className="w-[4%]" />
                <col className="w-[12%]" />
                <col className="w-[18%]" />
                <col className="w-[10%]" />
                <col className="w-[13%]" />
                <col className="w-[10%]" />
                <col className="w-[10%]" />
                <col className="w-[8%]" />
                <col className="w-[15%]" />
              </colgroup>

              <thead>
                <tr className="bg-[#4F8FF7]">
                  <th className="rounded-tl-2xl px-2 py-3.5 text-left text-[9px] font-bold uppercase tracking-[0.1em] text-white">
                    S.No.
                  </th>

                  <th className="px-2 py-3.5 text-left text-[9px] font-bold uppercase tracking-[0.1em] text-white">
                    Order Ref.
                  </th>

                  <th className="px-2 py-3.5 text-left text-[9px] font-bold uppercase tracking-[0.1em] text-white">
                    User
                  </th>

                  <th className="px-2 py-3.5 text-center text-[9px] font-bold uppercase tracking-[0.1em] text-white">
                    Account
                  </th>

                  <th className="px-2 py-3.5 text-left text-[9px] font-bold uppercase tracking-[0.1em] text-white">
                    Transaction ID
                  </th>

                  <th className="px-2 py-3.5 text-right text-[9px] font-bold uppercase tracking-[0.1em] text-white">
                    Amount
                  </th>

                  <th className="px-2 py-3.5 text-center text-[9px] font-bold uppercase tracking-[0.1em] text-white">
                    Status
                  </th>

                  <th className="px-2 py-3.5 text-center text-[9px] font-bold uppercase tracking-[0.1em] text-white">
                    Gateway
                  </th>

                  <th className="rounded-tr-2xl px-2 py-3.5 text-center text-[9px] font-bold uppercase tracking-[0.1em] text-white">
                    Created At
                  </th>
                </tr>
              </thead>

              <tbody
                className={
                  loading
                    ? "opacity-60 transition-opacity"
                    : "transition-opacity"
                }
              >
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-5 py-16 text-center">
                      <div className="flex flex-col items-center">
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#2D6FE8]">
                          {loading ? (
                            <FiRefreshCw
                              size={24}
                              className="animate-spin"
                            />
                          ) : (
                            <FiSearch size={24} />
                          )}
                        </div>

                        <p className="mt-4 text-sm font-bold text-[#111827]">
                          {loading
                            ? "Loading payments..."
                            : "No payment records found"}
                        </p>

                        <p className="mt-1 text-xs text-[#6B7280]">
                          {loading
                            ? "Please wait while payment records are fetched."
                            : "Try another search or status filter."}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  payments.map((payment, index) => {
                    const customerName = getCustomerName(payment);
                    const customerEmail = getCustomerEmail(payment);
                    const customerPhone = getCustomerPhone(payment);

                    return (
                      <motion.tr
                        key={`${payment.order_reference}-${payment.gateway_transaction_id}-${index}`}
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.02 }}
                        className="border-b border-[#DCE6F2] bg-white transition hover:bg-[#F8FBFF]"
                      >
                        <td className="px-2 py-3">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EAF3FF] text-[11px] font-bold text-[#2D6FE8]">
                            {startIndex + index + 1}
                          </span>
                        </td>

                        <td className="px-2 py-3">
                          <div className="flex items-center gap-2">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] text-white">
                              <FiCreditCard size={14} />
                            </div>

                            <p
                              className="truncate text-xs font-bold text-[#111827]"
                              title={payment.order_reference || ""}
                            >
                              {payment.order_reference || "—"}
                            </p>
                          </div>
                        </td>

                        <td className="px-2 py-3">
                          <div className="flex items-center gap-2">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] text-[10px] font-bold text-white">
                              {getInitials(customerName)}
                            </div>

                            <div className="min-w-0">
                              <p
                                className="truncate text-xs font-bold text-[#111827]"
                                title={customerName}
                              >
                                {customerName}
                              </p>

                              {customerEmail && (
                                <p
                                  className="truncate text-[10px] text-[#6B7280]"
                                  title={customerEmail}
                                >
                                  {customerEmail}
                                </p>
                              )}

                              {customerPhone && (
                                <p className="truncate text-[10px] font-semibold text-[#6B7280]">
                                  {customerPhone}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-2 py-3 text-center">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[9px] font-bold ${getAccountTypeBadge(payment.account_type)}`}
                          >
                            <FiUser size={10} />
                            {formatAccountType(payment.account_type)}
                          </span>
                        </td>

                        <td className="px-2 py-3">
                          <p
                            className="truncate text-[11px] font-semibold text-[#6B7280]"
                            title={payment.gateway_transaction_id || ""}
                          >
                            {payment.gateway_transaction_id || "—"}
                          </p>
                        </td>

                        <td className="px-2 py-3 text-right">
                          <span className="text-xs font-bold text-[#2D6FE8]">
                            {formatAmount(payment.amount_paid)}
                          </span>
                        </td>

                        <td className="px-2 py-3 text-center">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[9px] font-bold ${getStatusClass(payment.status)}`}
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-current" />
                            {formatStatus(payment.status)}
                          </span>
                        </td>

                        <td className="px-2 py-3 text-center">
                          <span
                            className="inline-flex max-w-full items-center truncate rounded-lg border border-[#DCE6F2] bg-[#F4F8FD] px-2 py-1 text-[9px] font-bold capitalize text-[#6B7280]"
                            title={payment.payment_gateway || ""}
                          >
                            {payment.payment_gateway || "—"}
                          </span>
                        </td>

                        <td className="px-2 py-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <FiCalendar
                              size={12}
                              className="shrink-0 text-[#2D6FE8]"
                            />

                            <span className="text-[10px] font-semibold text-[#6B7280]">
                              {formatDate(payment.created_at)}
                            </span>
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* MOBILE CARDS */}

          <div className="block lg:hidden">
            {payments.length > 0 ? (
              <div
                className={
                  loading
                    ? "opacity-60 transition-opacity"
                    : "transition-opacity"
                }
              >
                {payments.map((payment, index) => {
                  const customerName = getCustomerName(payment);
                  const customerEmail = getCustomerEmail(payment);
                  const customerPhone = getCustomerPhone(payment);

                  return (
                    <motion.div
                      key={`${payment.order_reference}-${payment.gateway_transaction_id}-${index}`}
                      variants={itemVariants}
                      className="border-b border-[#DCE6F2] bg-white p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] text-white">
                            <FiCreditCard size={17} />
                          </div>

                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-[#111827]">
                              {payment.order_reference || "—"}
                            </p>

                            <p className="mt-1 max-w-[220px] truncate text-[10px] text-[#6B7280]">
                              {payment.gateway_transaction_id || "—"}
                            </p>
                          </div>
                        </div>

                        <span className="text-[10px] font-bold text-[#6B7280]">
                          #{startIndex + index + 1}
                        </span>
                      </div>

                      {/* CUSTOMER */}

                      <div className="mt-3 flex items-center gap-3 rounded-xl border border-[#DCE6F2] bg-[#F8FBFF] p-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] text-[12px] font-bold text-white">
                          {getInitials(customerName)}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-[#111827]">
                            {customerName}
                          </p>

                          {customerEmail && (
                            <p className="mt-0.5 truncate text-[11px] text-[#6B7280]">
                              {customerEmail}
                            </p>
                          )}

                          {customerPhone && (
                            <p className="mt-0.5 text-[11px] font-semibold text-[#6B7280]">
                              {customerPhone}
                            </p>
                          )}
                        </div>

                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[9px] font-bold ${getAccountTypeBadge(payment.account_type)}`}
                        >
                          <FiUser size={10} />
                          {formatAccountType(payment.account_type)}
                        </span>
                      </div>

                      {/* PAYMENT DETAILS */}

                      <div className="mt-4 grid grid-cols-2 gap-3">
                        <div className="rounded-xl border border-[#4F8FF7]/20 bg-[#EAF3FF] p-3">
                          <p className="text-[9px] font-bold uppercase tracking-wide text-[#2D6FE8]">
                            Amount Paid
                          </p>

                          <p className="mt-1 text-sm font-bold text-[#2D6FE8]">
                            {formatAmount(payment.amount_paid)}
                          </p>
                        </div>

                        <div className="rounded-xl border border-[#DCE6F2] bg-[#F4F8FD] p-3">
                          <p className="text-[9px] font-bold uppercase tracking-wide text-[#6B7280]">
                            Status
                          </p>

                          <span
                            className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9px] font-bold ${getStatusClass(payment.status)}`}
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-current" />
                            {formatStatus(payment.status)}
                          </span>
                        </div>

                        <div className="rounded-xl border border-[#DCE6F2] bg-[#F4F8FD] p-3">
                          <p className="text-[9px] font-bold uppercase tracking-wide text-[#6B7280]">
                            Gateway
                          </p>

                          <p className="mt-1 text-sm font-bold capitalize text-[#6B7280]">
                            {payment.payment_gateway || "—"}
                          </p>
                        </div>

                        <div className="rounded-xl border border-[#DCE6F2] bg-[#F4F8FD] p-3">
                          <p className="text-[9px] font-bold uppercase tracking-wide text-[#6B7280]">
                            Created At
                          </p>

                          <p className="mt-1 text-xs font-semibold text-[#6B7280]">
                            {formatDate(payment.created_at)}
                          </p>
                        </div>
                      </div>

                      {/* TRANSACTION ID */}

                      <div className="mt-3 rounded-xl border border-[#DCE6F2] bg-[#F4F8FD] p-3">
                        <p className="text-[9px] font-bold uppercase tracking-wide text-[#6B7280]">
                          Transaction ID
                        </p>

                        <p className="mt-1 break-all text-xs font-semibold text-[#6B7280]">
                          {payment.gateway_transaction_id || "—"}
                        </p>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center bg-white px-5 py-16 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#2D6FE8]">
                  {loading ? (
                    <FiRefreshCw
                      size={24}
                      className="animate-spin"
                    />
                  ) : (
                    <FiSearch size={24} />
                  )}
                </div>

                <p className="mt-4 text-sm font-bold text-[#111827]">
                  {loading
                    ? "Loading payments..."
                    : "No payment records found"}
                </p>

                <p className="mt-1 text-xs text-[#6B7280]">
                  {loading
                    ? "Please wait while payment records are fetched."
                    : "Try another search or status filter."}
                </p>
              </div>
            )}
          </div>

          {/* SERVER PAGINATION */}

          {totalEntries > 0 && (
            <div className="border-t border-[#DCE6F2] bg-[#F8FBFF] px-4 py-4 sm:px-5">
              <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
                <p className="text-xs text-[#6B7280]">
                  Showing{" "}
                  <span className="font-bold text-[#111827]">
                    {startEntry}
                  </span>{" "}
                  to{" "}
                  <span className="font-bold text-[#111827]">
                    {endEntry}
                  </span>{" "}
                  of{" "}
                  <span className="font-bold text-[#111827]">
                    {totalEntries.toLocaleString("en-IN")}
                  </span>{" "}
                  entries
                </p>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((page) =>
                        Math.max(1, page - 1)
                      )
                    }
                    disabled={currentPage <= 1 || loading}
                    aria-label="Previous page"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE6F2] bg-white text-[#2D6FE8] transition hover:bg-[#EAF3FF] disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <FiChevronLeft size={17} />
                  </button>

                  {paginationPages.map((page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setCurrentPage(page)}
                      disabled={loading}
                      aria-current={
                        currentPage === page ? "page" : undefined
                      }
                      className={`flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-xs font-bold disabled:cursor-not-allowed ${
                        currentPage === page
                          ? "bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] text-white shadow-[0_6px_14px_-6px_rgba(45,111,232,0.5)]"
                          : "text-[#6B7280] hover:bg-[#EAF3FF] hover:text-[#2D6FE8]"
                      }`}
                    >
                      {page}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((page) =>
                        Math.min(totalPages, page + 1)
                      )
                    }
                    disabled={
                      currentPage >= totalPages || loading
                    }
                    aria-label="Next page"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE6F2] bg-white text-[#2D6FE8] transition hover:bg-[#EAF3FF] disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <FiChevronRight size={17} />
                  </button>
                </div>
              </div>
            </div>
          )}
        </motion.div>

        <div className="h-4" />
      </motion.div>

      {/* =================================================
          CENTER EXPORT PROGRESS POPUP
      ================================================= */}

      {exportProgress && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#111827]/55 p-4 backdrop-blur-[3px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-export-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.2 }}
            className="w-full max-w-[440px] overflow-hidden rounded-[24px] border border-[#DCE6F2] bg-white shadow-[0_25px_80px_rgba(15,23,42,0.25)]"
          >
            {/* POPUP HEADER */}

            <div className="relative overflow-hidden border-b border-[#DCE6F2] bg-[#F8FBFF] px-6 py-5">
              <div className="pointer-events-none absolute -right-8 -top-12 h-36 w-36 rounded-full border border-[#4F8FF7]/15" />

              <div className="relative flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] text-white shadow-lg shadow-[#2D6FE8]/20">
                  {exportProgress.percent >= 100 ? (
                    <FiDownload size={21} />
                  ) : (
                    <FiRefreshCw
                      size={21}
                      className="animate-spin"
                    />
                  )}
                </div>

                <div className="min-w-0">
                  <h3
                    id="payment-export-title"
                    className="text-base font-bold text-[#111827]"
                  >
                    Preparing Payment Export
                  </h3>

                  <p className="mt-0.5 text-xs text-[#6B7280]">
                    Exporting all matching payment records
                  </p>
                </div>
              </div>
            </div>

            {/* POPUP BODY */}

            <div className="p-6">
              <div className="mb-3 flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#6B7280]">
                  {exportProgress.stage}
                </span>

                <span className="shrink-0 text-sm font-extrabold text-[#2D6FE8]">
                  {exportProgress.percent}%
                </span>
              </div>

              {/* PROGRESS BAR */}

              <div className="h-3 w-full overflow-hidden rounded-full bg-[#EAF3FF]">
                <motion.div
                  initial={{ width: "0%" }}
                  animate={{
                    width: `${exportProgress.percent}%`,
                  }}
                  transition={{
                    duration: 0.35,
                    ease: "easeOut",
                  }}
                  className="h-full rounded-full bg-gradient-to-r from-[#4F8FF7] to-[#2D6FE8]"
                />
              </div>

              {/* EXPORT COUNTS */}

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[#DCE6F2] bg-[#F8FBFF] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#6B7280]">
                    Records Fetched
                  </p>

                  <p className="mt-2 text-xl font-extrabold text-[#111827]">
                    {exportProgress.fetched.toLocaleString("en-IN")}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#DCE6F2] bg-[#F8FBFF] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#6B7280]">
                    Total Records
                  </p>

                  <p className="mt-2 text-xl font-extrabold text-[#2D6FE8]">
                    {exportProgress.total === null
                      ? "Calculating..."
                      : exportProgress.total.toLocaleString("en-IN")}
                  </p>
                </div>
              </div>

              {/* PAGE COUNTER */}

              <div className="mt-3 flex items-center justify-between rounded-xl border border-[#DCE6F2] bg-white px-4 py-3">
                <span className="text-xs font-semibold text-[#6B7280]">
                  Pages processed
                </span>

                <span className="text-xs font-extrabold text-[#111827]">
                  {exportProgress.page.toLocaleString("en-IN")}
                  {" / "}
                  {exportProgress.totalPages === null
                    ? "Detecting..."
                    : exportProgress.totalPages.toLocaleString("en-IN")}
                </span>
              </div>

              <p className="mt-4 text-center text-[11px] leading-5 text-[#6B7280]">
                All records matching your current search and status
                filters are being collected. Please keep this tab open
                until the download starts.
              </p>
            </div>

            {/* POPUP FOOTER */}

            <div className="flex items-center justify-center gap-2 border-t border-[#DCE6F2] bg-[#F8FBFF] px-6 py-3">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#2D6FE8]" />

              <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#6B7280]">
                IndieKonnect Payment Management
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </>
  );
};

export default Payment;