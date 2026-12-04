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
  ShoppingCart,
  IndianRupee,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  X,
  FileText,
  Percent,
  Wallet,
  Loader2,
  ShieldAlert,
  Truck,
  CalendarDays,
  Filter,
} from "lucide-react";

import { toast } from "react-hot-toast";

import salesReportApi, {
  SalesReportItem,
} from "../../api/endpoints/report/salesReport";

import { usePermissions } from "../permissions/usePermissions";
import logoApi from "../../api/endpoints/logoApi";
import PermissionLoadingState from "@/components/common/PermissionLoadingState";

import {
  money,
  numberFormat,
  safeValue,
  readField,
  numeric,
  formatDate,
  formatDateInput,
  escapeCsv,
  getOrderReference,
  getInvoiceNumber,
  getInvoiceDate,
  getOrderDate,
  getOrderKey,
  getProductName,
  getProductCode,
  getProductSlug,
  getHsnCode,
  getItemReference,
  getOrderLineId,
  getQuantity,
  getUnitPrice,
  getLineTotal,
  getTaxRate,
  getTotalTax,
  getCouriers,
} from "./salesReportHelpers";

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

const PER_PAGE = 20;
const SEARCH_DEBOUNCE_MS = 400;

/* ================= API SUMMARY ================= */

type ApiSummary = {
  totalOrders: number | null;
  orderAmount: number | null;
  netSales: number | null;
  refunded: number | null;
  grossTotal: number | null;
  totalTax: number | null;
};

const getApiSummary = (
  response: unknown
): ApiSummary | null => {
  const root = (response ?? {}) as Record<string, any>;

  const candidates = [
    root.summary,
    root.data?.summary,
    root.meta?.summary,
    root.totals,
    root.aggregates,
    root.data?.totals,
    root.data?.aggregates,
    root.data?.[0]?.summary,
  ].filter(
    (value) =>
      value &&
      typeof value === "object" &&
      !Array.isArray(value)
  ) as Record<string, unknown>[];

  if (!candidates.length) return null;

  const read = (
    source: Record<string, unknown>,
    keys: string[]
  ) => {
    for (const key of keys) {
      if (
        source[key] !== undefined &&
        source[key] !== null &&
        source[key] !== ""
      ) {
        return numeric(source[key]);
      }
    }

    return null;
  };

  for (const candidate of candidates) {
    const parsed: ApiSummary = {
      totalOrders: read(candidate, [
        "total_orders",
        "totalOrders",
        "Total Orders",
        "orders",
      ]),

      orderAmount: read(candidate, [
        "order_amount",
        "orderAmount",
        "Order Amount",
      ]),

      netSales: read(candidate, [
        "net_sales",
        "netSales",
        "Net Sales",
        "net_order_amount",
      ]),

      refunded: read(candidate, [
        "refunded",
        "refunded_amount",
        "refundedAmount",
        "Refunded",
      ]),

      grossTotal: read(candidate, [
        "gross_total",
        "grossTotal",
        "Gross Total",
      ]),

      totalTax: read(candidate, [
        "total_tax",
        "totalTax",
        "Total GST",
        "Total Tax",
        "total_gst",
      ]),
    };

    if (
      Object.values(parsed).some(
        (value) => value !== null
      )
    ) {
      return parsed;
    }
  }

  return null;
};

/* ================= COURIER DETAILS ================= */

function CourierDetails({
  item,
}: {
  item: SalesReportItem;
}) {
  const couriers = getCouriers(item);

  if (!couriers.length) {
    return (
      <span className="text-[11px] text-gray-400">
        Not assigned
      </span>
    );
  }

  return (
    <div className="min-w-0 space-y-2">
      {couriers.map((courier, index) => (
        <div
          key={`${
            courier.courier_company || "courier"
          }-${
            courier.courier_tracking_number || index
          }-${index}`}
        >
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-800">
            <Truck
              size={13}
              className="shrink-0 text-[#2D6FE8]"
            />

            <span>
              {safeValue(courier.courier_company)}
            </span>
          </p>

          <p className="mt-1 break-all pl-[19px] text-[10px] text-gray-500">
            Tracking:{" "}
            {safeValue(courier.courier_tracking_number)}
          </p>
        </div>
      ))}
    </div>
  );
}

/* ================= STATUS ================= */

const getStatusStyle = (status: string) => {
  const value = (status || "").toLowerCase();

  if (
    ["delivered", "completed", "success"].includes(value)
  ) {
    return {
      bg: THEME.greenSoft,
      color: THEME.green,
    };
  }

  if (
    [
      "cancelled",
      "canceled",
      "failed",
      "refunded",
    ].includes(value)
  ) {
    return {
      bg: THEME.redSoft,
      color: THEME.red,
    };
  }

  if (
    [
      "shipped",
      "processing",
      "partial_delivered",
      "partially_delivered",
      "partial_shipped",
      "partial_refunded",
    ].includes(value)
  ) {
    return {
      bg: THEME.purpleSoft,
      color: THEME.purple,
    };
  }

  if (
    ["dispatched", "confirmed", "pending"].includes(value)
  ) {
    return {
      bg: THEME.orangeSoft,
      color: THEME.orange,
    };
  }

  return {
    bg: "#F3F4F6",
    color: "#4B5563",
  };
};

const statusLabel = (value: string) =>
  value
    .replace(/^partial_/, "partially_")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

const StatusBadge = ({
  status,
}: {
  status: string;
}) => {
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
        style={{
          background: style.color,
        }}
      />

      {status ? statusLabel(status) : "Unknown"}
    </span>
  );
};

/* ================= SUMMARY CARD ================= */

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
        {isMoney && typeof value === "number"
          ? money(value)
          : typeof value === "number"
            ? numberFormat(value)
            : value}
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
      {value ?? "—"}
    </div>
  </div>
);

/* ================= MOBILE CARD ================= */

const MobileSalesCard = ({
  item,
}: {
  item: SalesReportItem;
}) => {
  const orderReference = getOrderReference(item);
  const invoiceNumber = getInvoiceNumber(item);

  const orderStatus = String(
    readField(item, "Order Status") ?? ""
  );

  const accountType =
    readField(item, "User Account Type") ??
    readField(item, "Account Type");

  const shippingAddress = readField(
    item,
    "Delivery Address"
  ) as Record<string, unknown> | null;

  const shippingState =
    readField(item, "Customer Shipping State") ??
    shippingAddress?.state;

  const grossTotal = numeric(
    readField(item, "Gross Total")
  );

  const orderAmount = numeric(
    readField(item, "Order Amount")
  );

  const netOrderAmount = numeric(
    readField(item, "Net Order Amount")
  );

  const refundedAmount = numeric(
    readField(item, "Refunded Amount")
  );

  const totalTax = getTotalTax(item);
  const taxRate = getTaxRate(item);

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
              {safeValue(orderReference)}
            </p>

            <p className="mt-1 text-xs text-gray-500">
              {formatDate(getOrderDate(item))}
            </p>

            {invoiceNumber && (
              <p className="mt-1 break-all text-[10px] font-medium text-[#2D6FE8]">
                Invoice: {invoiceNumber}
              </p>
            )}
          </div>

          <StatusBadge status={orderStatus} />
        </div>

        {/* CUSTOMER */}

        <div className="mt-4 rounded-lg bg-[#F7FAFE] p-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] text-gray-400">
                Customer
              </p>

              <p className="mt-1 break-words text-sm font-semibold text-gray-800">
                {safeValue(
                  readField(item, "Customer Name")
                )}
              </p>

              <p className="mt-1 break-all text-xs text-gray-500">
                {safeValue(
                  readField(item, "Customer Mobile")
                )}
              </p>

              <p className="mt-1 break-all text-[10px] text-gray-400">
                {safeValue(
                  readField(item, "Customer Email")
                )}
              </p>
            </div>

            <div className="shrink-0 text-right">
              <p className="text-[10px] text-gray-400">
                Net Order Amount
              </p>

              <p className="mt-1 text-base font-bold text-[#2D6FE8]">
                {netOrderAmount !== null ||
                orderAmount !== null
                  ? money(
                      netOrderAmount ?? orderAmount
                    )
                  : "—"}
              </p>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap gap-2 border-t border-[#E8EEF6] pt-2">
            <span className="rounded-full bg-white px-2 py-1 text-[9px] font-medium capitalize text-gray-500">
              {safeValue(accountType)}
            </span>

            <span className="rounded-full bg-white px-2 py-1 text-[9px] font-medium text-gray-500">
              User:{" "}
              {safeValue(readField(item, "User Name"))}
            </span>
          </div>
        </div>

        {/* PRODUCT */}

        <div className="mt-3 rounded-lg border border-[#E8EEF6] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-[9px] font-semibold uppercase tracking-wide text-gray-400">
              Product Item
            </p>

            <span className="rounded-full bg-[#EAF3FF] px-2.5 py-1 text-[10px] font-semibold text-[#1E40AF]">
              Qty: {getQuantity(item)}
            </span>
          </div>

          <p className="break-words text-sm font-semibold text-gray-800">
            {getProductName(item)}
          </p>

          <div className="mt-2 grid grid-cols-2 gap-2">
            <DetailItem
              label="Product Code"
              value={getProductCode(item)}
            />

            <DetailItem
              label="HSN Code"
              value={getHsnCode(item)}
            />

            <DetailItem
              label="Order Line ID"
              value={getOrderLineId(item)}
            />

            <DetailItem
              label="Item Reference"
              value={getItemReference(item)}
            />
          </div>
        </div>

        {/* FINANCIAL DETAILS */}

        <div className="mt-4 grid grid-cols-2 gap-3">
          <DetailItem
            label="Order Amount"
            value={
              orderAmount !== null
                ? money(orderAmount)
                : "—"
            }
          />

          <DetailItem
            label="Gross Total"
            value={
              grossTotal !== null
                ? money(grossTotal)
                : "—"
            }
          />

          <DetailItem
            label="Unit Price"
            value={money(getUnitPrice(item))}
          />

          <DetailItem
            label="Line Total"
            value={money(getLineTotal(item))}
          />

          <DetailItem
            label="Total List Price"
            value={money(
              numeric(readField(item, "Total List Price"))
            )}
          />

          <DetailItem
            label="Discount"
            value={money(
              numeric(readField(item, "Discount Amount"))
            )}
          />

          <DetailItem
            label="Total Tax"
            value={
              totalTax !== null ? money(totalTax) : "—"
            }
          />

          <DetailItem
            label="GST Rate"
            value={
              taxRate !== null ? `${taxRate}%` : "—"
            }
          />

          <DetailItem
            label="Shipping Gross"
            value={money(
              numeric(readField(item, "Shipping Gross"))
            )}
          />

          <DetailItem
            label="Shipping Charge"
            value={money(
              numeric(
                readField(item, "Line Shipping Charge")
              ) ??
                numeric(readField(item, "Shipping Charge"))
            )}
          />

          <DetailItem
            label="CV"
            value={numberFormat(
              numeric(readField(item, "CV"))
            )}
          />

          <DetailItem
            label="Refunded Amount"
            value={
              refundedAmount !== null
                ? money(refundedAmount)
                : "—"
            }
          />
        </div>

        {/* CUSTOMER INFORMATION */}

        <div className="mt-3 rounded-lg border border-gray-100 p-3">
          <p className="mb-3 text-xs font-bold text-gray-800">
            Customer Information
          </p>

          <div className="grid grid-cols-2 gap-3">
            <DetailItem
              label="Customer GSTIN"
              value={safeValue(
                readField(item, "Customer GSTIN")
              )}
            />

            <DetailItem
              label="Shipping State"
              value={safeValue(shippingState)}
            />

            <DetailItem
              label="Account Type"
              value={safeValue(accountType)}
            />

            <DetailItem
              label="Payment Gateway"
              value={safeValue(
                readField(item, "Payment Gateway")
              )}
            />
          </div>

          <div className="mt-3">
            <DetailItem
              label="Transaction Gateway ID"
              value={safeValue(
                readField(item, "Transaction Gateway Id")
              )}
            />
          </div>
        </div>

        {/* COURIER */}

        <div className="mt-3 rounded-lg border border-gray-100 p-3">
          <p className="mb-3 flex items-center gap-1 text-xs font-bold text-gray-800">
            <Truck
              size={13}
              className="text-[#2D6FE8]"
            />
            Courier & Tracking
          </p>

          <CourierDetails item={item} />
        </div>

        {/* TIMELINE */}

        <div className="mt-3 rounded-lg border border-gray-100 p-3">
          <p className="mb-3 text-xs font-bold text-gray-800">
            Order Timeline
          </p>

          <div className="grid grid-cols-2 gap-3">
            {[
              "Confirmed At",
              "Dispatched At",
              "Shipping Date",
              "Delivered At",
              "Refunded At",
            ].map((field) => (
              <DetailItem
                key={field}
                label={field}
                value={formatDate(
                  String(readField(item, field) ?? "")
                )}
              />
            ))}
          </div>
        </div>

        {/* REFUND */}

        <div className="mt-3 rounded-lg border border-gray-100 p-3">
          <p className="mb-3 text-xs font-bold text-gray-800">
            Refund Information
          </p>

          <div className="grid grid-cols-2 gap-3">
            <DetailItem
              label="Is Refunded"
              value={safeValue(
                readField(item, "Is Refunded")
              )}
            />

            <DetailItem
              label="Refund Status"
              value={safeValue(
                readField(item, "Refund Status")
              )}
            />

            <DetailItem
              label="Refunded Items"
              value={safeValue(
                readField(item, "Refunded Items")
              )}
            />

            <DetailItem
              label="Last Refund Date"
              value={formatDate(
                String(
                  readField(item, "Last Refund Date") ?? ""
                )
              )}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

/* ================= FILTER FIELD ================= */

const fieldClass =
  "h-10 w-full min-w-0 rounded-lg border border-[#DCE6F2] bg-white px-3 text-sm text-gray-700 outline-none transition focus:border-[#2D6FE8] focus:ring-2 focus:ring-blue-100";

const Field = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <label className="block min-w-0 space-y-1.5">
    <span className="block text-[11px] font-semibold text-gray-600">
      {label}
    </span>

    {children}
  </label>
);

/* ================= DELIVERY STATUS OPTIONS ================= */

const DELIVERY_STATUS_OPTIONS = [
  { value: "all", label: "All Delivery Statuses" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "processing", label: "Processing" },
  { value: "dispatched", label: "Dispatched" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
  { value: "refunded", label: "Refunded" },
];

/* ================= MAIN PAGE ================= */

const SalesReportproducts = () => {
  /* ================= PERMISSIONS ================= */

  const {
    hasPermission,
    isSuperAdmin,
    loading: permissionsLoading,
  } = usePermissions();

  const canViewReport =
    isSuperAdmin || hasPermission("sales_report.view");

  const canExport =
    canViewReport &&
    (isSuperAdmin ||
      hasPermission("sales_report.download"));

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

  const [reports, setReports] = useState<SalesReportItem[]>([]);

  const [apiSummary, setApiSummary] =
    useState<ApiSummary | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [errorMessage, setErrorMessage] = useState("");

  /* ================= FILTER STATES ================= */

  // Search input
  const [search, setSearch] = useState("");

  // Debounced search value sent to API
  const [debouncedSearch, setDebouncedSearch] =
    useState("");

  // Delivery status
  const [deliveryStatus, setDeliveryStatus] =
    useState("all");

  // Date input values
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Applied dates sent to API
  const [appliedFromDate, setAppliedFromDate] =
    useState("");

  const [appliedToDate, setAppliedToDate] =
    useState("");

  /* ================= PAGINATION ================= */

  const [currentPage, setCurrentPage] = useState(1);

  const [totalRecords, setTotalRecords] = useState(0);

  const [lastPage, setLastPage] = useState(1);

  /* ================= REQUEST CONTROL ================= */

  /*
   * Keeps outdated API responses from overwriting
   * the latest search/filter response.
   */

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

  /* ================= FETCH SALES REPORT ================= */

  const fetchReports = useCallback(
    async (
      page = currentPage,
      showLoader = true
    ) => {
      if (!canViewReport || permissionsLoading) {
        return;
      }

      const requestId = ++requestIdRef.current;

      try {
        if (showLoader) {
          setLoading(true);
          setRefreshing(false);
        } else {
          setRefreshing(true);
        }

        setErrorMessage("");

        /*
         * Server-side filters:
         *
         * search
         * delivery_status
         * from_date
         * to_date
         */

        const response = await salesReportApi.getAll({
          page,
          per_page: PER_PAGE,

          search: debouncedSearch || undefined,

          delivery_status:
            deliveryStatus !== "all"
              ? deliveryStatus
              : undefined,

          from_date: appliedFromDate || undefined,

          to_date: appliedToDate || undefined,
        });

        // Ignore outdated responses.
        if (requestId !== requestIdRef.current) {
          return;
        }

        if (
          !response?.success ||
          !Array.isArray(response.data)
        ) {
          throw new Error(
            response?.message ||
              "Unable to fetch sales report"
          );
        }

        const pageRows: SalesReportItem[] =
          response.data.slice(0, PER_PAGE);

        const meta =
          response.meta ?? response.pagination ?? {};

        const responsePage = Number(
          meta.current_page ?? page
        );

        const responseTotal = Number(
          meta.total ?? response.total ?? 0
        );

        const responseLastPage = Number(
          meta.last_page ??
            response.last_page ??
            (responseTotal > 0
              ? Math.ceil(responseTotal / PER_PAGE)
              : 1)
        );

        if (
          !Number.isSafeInteger(responsePage) ||
          responsePage < 1
        ) {
          throw new Error(
            "Invalid sales report page returned by API"
          );
        }

        if (
          !Number.isSafeInteger(responseLastPage) ||
          responseLastPage < 1
        ) {
          throw new Error(
            "Invalid sales report pagination returned by API"
          );
        }

        setReports(pageRows);

        setCurrentPage(responsePage);

        setTotalRecords(
          Number.isFinite(responseTotal) &&
            responseTotal >= 0
            ? responseTotal
            : (responsePage - 1) * PER_PAGE +
                pageRows.length
        );

        setLastPage(responseLastPage);

        // Summary comes directly from API.
        setApiSummary(getApiSummary(response));
      } catch (error: any) {
        if (requestId !== requestIdRef.current) {
          return;
        }

        const message =
          error?.response?.data?.message ||
          error?.message ||
          "Failed to fetch sales report";

        setReports([]);
        setTotalRecords(0);
        setLastPage(1);
        setApiSummary(null);
        setErrorMessage(message);

        toast.error(message);
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      currentPage,
      canViewReport,
      permissionsLoading,
      debouncedSearch,
      deliveryStatus,
      appliedFromDate,
      appliedToDate,
    ]
  );

  /* ================= AUTOMATIC API REQUEST ================= */

  useEffect(() => {
    if (permissionsLoading) return;

    if (!canViewReport) {
      setReports([]);
      setApiSummary(null);
      setLoading(false);
      return;
    }

    void fetchReports(currentPage, true);
  }, [
    permissionsLoading,
    canViewReport,
    currentPage,
    fetchReports,
  ]);

  /* ================= SEARCH HANDLER ================= */

  const handleSearchChange = (
    value: string
  ) => {
    setSearch(value);
  };

  /* ================= STATUS HANDLER ================= */

  const handleStatusChange = (
    value: string
  ) => {
    setCurrentPage(1);
    setDeliveryStatus(value);
  };

  /* ================= DATE FILTER ================= */

  const applyDateFilter = () => {
    if (
      fromDate &&
      toDate &&
      fromDate > toDate
    ) {
      toast.error(
        "From date cannot be greater than To date."
      );
      return;
    }

    const nextFromDate = fromDate || "";
    const nextToDate = toDate || "";

    const datesUnchanged =
      nextFromDate === appliedFromDate &&
      nextToDate === appliedToDate;

    if (datesUnchanged) {
      if (currentPage === 1) {
        void fetchReports(1, false);
      } else {
        setCurrentPage(1);
      }

      return;
    }

    setCurrentPage(1);
    setAppliedFromDate(nextFromDate);
    setAppliedToDate(nextToDate);
  };

  /* ================= CLEAR FILTERS ================= */

  const clearFilters = () => {
    const noFiltersApplied =
      !search &&
      !debouncedSearch &&
      deliveryStatus === "all" &&
      !fromDate &&
      !toDate &&
      !appliedFromDate &&
      !appliedToDate;

    setSearch("");
    setDebouncedSearch("");

    setDeliveryStatus("all");

    setFromDate("");
    setToDate("");

    setAppliedFromDate("");
    setAppliedToDate("");

    setCurrentPage(1);

    if (
      noFiltersApplied &&
      currentPage === 1
    ) {
      void fetchReports(1, false);
    }
  };

  /* ================= PAGINATION ================= */

  const changePage = (page: number) => {
    if (
      page < 1 ||
      page > lastPage ||
      page === currentPage ||
      loading ||
      refreshing
    ) {
      return;
    }

    setCurrentPage(page);
  };

  /* ================= API SUMMARY ================= */

  /*
   * Summary values are from the API.
   * No page-level calculations are used for summary cards.
   */

  const summary = useMemo(
    () => ({
      orders: apiSummary?.totalOrders ?? "—",
      orderAmount: apiSummary?.orderAmount ?? "—",
      netAmount: apiSummary?.netSales ?? "—",
      refunded: apiSummary?.refunded ?? "—",
      grossTotal: apiSummary?.grossTotal ?? "—",
      tax: apiSummary?.totalTax ?? "—",
    }),
    [apiSummary]
  );

  /* ================= CSV EXPORT ================= */

  const exportCSV = () => {
    if (!canExport) {
      toast.error(
        "You don't have permission to export this report."
      );
      return;
    }

    if (
      loading ||
      refreshing ||
      errorMessage ||
      !reports.length
    ) {
      toast.error(
        "No sales records available to export"
      );
      return;
    }

    const headers = [
      "Order Reference",
      "Invoice Number",
      "Invoice Date",
      "Order Date",
      "Customer Name",
      "Customer Mobile",
      "Customer Email",
      "Customer GSTIN",
      "Account Type",
      "Username",
      "Shipping State",
      "Product Name",
      "Product Code",
      "Product Slug",
      "HSN Code",
      "Order Line ID",
      "Item Reference",
      "Quantity",
      "Unit Price",
      "Product Total",
      "Tax Rate",
      "Total Tax",
      "Order Amount",
      "Gross Total",
      "Product Gross",
      "Shipping Gross",
      "Net Order Amount",
      "Total Items",
      "Total List Price",
      "Discount Amount",
      "CV",
      "Line Shipping Charge",
      "Shipping Charge",
      "Courier Company",
      "Tracking Number",
      "Payment Gateway",
      "Transaction Gateway ID",
      "Order Status",
      "Delivery Status",
      "Confirmed At",
      "Dispatched At",
      "Shipping Date",
      "Delivered At",
      "Is Refunded",
      "Refund Status",
      "Refunded Amount",
      "Refunded Items",
      "Refunded At",
      "Last Refund Date",
    ];

    const rows = reports.map((item) => {
      const couriers = getCouriers(item);

      const shippingAddress = readField(
        item,
        "Delivery Address"
      ) as Record<string, unknown> | null;

      const shippingState =
        readField(item, "Customer Shipping State") ??
        shippingAddress?.state;

      const courierCompanies = couriers
        .map(
          (courier) =>
            courier.courier_company || ""
        )
        .join(" | ");

      const trackingNumbers = couriers
        .map(
          (courier) =>
            courier.courier_tracking_number || ""
        )
        .join(" | ");

      const values: unknown[] = [
        getOrderReference(item),
        getInvoiceNumber(item),
        getInvoiceDate(item),
        getOrderDate(item),

        readField(item, "Customer Name"),
        readField(item, "Customer Mobile"),
        readField(item, "Customer Email"),
        readField(item, "Customer GSTIN"),

        readField(item, "User Account Type") ??
          readField(item, "Account Type"),

        readField(item, "User Name"),
        shippingState,

        getProductName(item),
        getProductCode(item),
        getProductSlug(item),
        getHsnCode(item),

        getOrderLineId(item),
        getItemReference(item),

        getQuantity(item),
        getUnitPrice(item),
        getLineTotal(item),

        getTaxRate(item),
        getTotalTax(item),

        readField(item, "Order Amount"),
        readField(item, "Gross Total"),
        readField(item, "Product Gross"),
        readField(item, "Shipping Gross"),
        readField(item, "Net Order Amount"),

        readField(item, "Total Items"),
        readField(item, "Total List Price"),
        readField(item, "Discount Amount"),
        readField(item, "CV"),

        readField(item, "Line Shipping Charge"),
        readField(item, "Shipping Charge"),

        courierCompanies,
        trackingNumbers,

        readField(item, "Payment Gateway"),
        readField(item, "Transaction Gateway Id"),

        readField(item, "Order Status"),
        readField(item, "Delivery Status"),

        readField(item, "Confirmed At"),
        readField(item, "Dispatched At"),
        readField(item, "Shipping Date"),
        readField(item, "Delivered At"),

        readField(item, "Is Refunded"),
        readField(item, "Refund Status"),
        readField(item, "Refunded Amount"),
        readField(item, "Refunded Items"),
        readField(item, "Refunded At"),
        readField(item, "Last Refund Date"),
      ];

      return values.map(escapeCsv).join(",");
    });

    const csv = [
      headers.map(escapeCsv).join(","),
      ...rows,
    ].join("\r\n");

    const blob = new Blob(
      ["\uFEFF" + csv],
      {
        type: "text/csv;charset=utf-8;",
      }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;

    link.download = `sales-report-product-wise-${formatDateInput(
      new Date()
    )}.csv`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);

    toast.success(
      "Product-wise sales report exported successfully"
    );
  };

  /* ================= PAGINATION INFO ================= */

  const startRecord =
    reports.length === 0
      ? 0
      : (currentPage - 1) * PER_PAGE + 1;

  const endRecord =
    reports.length === 0
      ? 0
      : startRecord + reports.length - 1;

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
            You don't have permission to view the Sales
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

            <span>Sales Report</span>
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-gray-900">
            Sales Report
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Monitor product-wise sales, orders, revenue,
            taxes and customer transactions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* REFRESH */}

          <button
            type="button"
            onClick={() =>
              void fetchReports(currentPage, false)
            }
            disabled={refreshing || loading}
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

          {/* EXPORT */}

          {canExport && (
            <button
              type="button"
              onClick={exportCSV}
              disabled={
                loading ||
                refreshing ||
                !!errorMessage ||
                !reports.length
              }
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#2D6FE8] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download size={16} />

              Export CSV
            </button>
          )}
        </div>
      </div>

      {/* ================= SUMMARY CARDS ================= */}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <CompactSummaryCard
          title="Total Orders"
          value={summary.orders}
          subtitle="API report total"
          icon={ShoppingCart}
          color="#2D6FE8"
          bg="#EAF3FF"
        />

        <CompactSummaryCard
          title="Order Amount"
          value={summary.orderAmount}
          subtitle="API summary"
          icon={IndianRupee}
          color="#15803D"
          bg="#DCFCE7"
          isMoney
        />

        <CompactSummaryCard
          title="Net Sales"
          value={summary.netAmount}
          subtitle="API summary"
          icon={TrendingUp}
          color="#6D28D9"
          bg="#EDE9FE"
          isMoney
        />

        <CompactSummaryCard
          title="Refunded"
          value={summary.refunded}
          subtitle="API summary"
          icon={Wallet}
          color="#C23B32"
          bg="#FEE2E2"
          isMoney
        />

        <CompactSummaryCard
          title="Gross Total"
          value={summary.grossTotal}
          subtitle="API summary"
          icon={IndianRupee}
          color="#2D6FE8"
          bg="#EAF3FF"
          isMoney
        />

        <CompactSummaryCard
          title="Total Tax"
          value={summary.tax}
          subtitle="Total GST amount"
          icon={Percent}
          color="#C2410C"
          bg="#FFEDD5"
          isMoney
        />
      </div>

      {/* ================= SEARCH AND FILTERS ================= */}

      <div className="space-y-4 rounded-xl border border-[#DCE6F2] bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter
              size={17}
              className="text-[#2D6FE8]"
            />

            <div>
              <h2 className="text-sm font-bold text-gray-800">
                Search & Filters
              </h2>

              <p className="mt-1 text-xs text-gray-500">
                Search orders, filter delivery status and
                select a date range.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={clearFilters}
            className="flex items-center gap-1 rounded-lg border border-[#DCE6F2] px-3 py-2 text-xs font-semibold text-gray-600 transition hover:bg-gray-50 hover:text-red-600"
          >
            <X size={14} />

            Reset all
          </button>
        </div>

        {/* FILTER ROW */}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[minmax(220px,1.5fr)_1fr_1fr_1fr_auto]">
          {/* SEARCH */}

          <Field label="Search sales records">
            <div className="relative">
              <Search
                size={15}
                className="absolute left-3 top-3 text-gray-400"
              />

              <input
                className={`${fieldClass} pl-9`}
                type="text"
                value={search}
                placeholder="Order, invoice, product, customer, HSN..."
                onChange={(event) =>
                  handleSearchChange(event.target.value)
                }
              />
            </div>
          </Field>

          {/* DELIVERY STATUS */}

          <Field label="Delivery Status">
            <select
              className={fieldClass}
              value={deliveryStatus}
              onChange={(event) =>
                handleStatusChange(event.target.value)
              }
            >
              {DELIVERY_STATUS_OPTIONS.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ))}
            </select>
          </Field>

          {/* FROM DATE */}

          <Field label="From Date">
            <div className="relative">
              <CalendarDays
                size={15}
                className="pointer-events-none absolute left-3 top-3 text-gray-400"
              />

              <input
                type="date"
                className={`${fieldClass} pl-9`}
                value={fromDate}
                max={toDate || undefined}
                onChange={(event) =>
                  setFromDate(event.target.value)
                }
              />
            </div>
          </Field>

          {/* TO DATE */}

          <Field label="To Date">
            <div className="relative">
              <CalendarDays
                size={15}
                className="pointer-events-none absolute left-3 top-3 text-gray-400"
              />

              <input
                type="date"
                className={`${fieldClass} pl-9`}
                value={toDate}
                min={fromDate || undefined}
                onChange={(event) =>
                  setToDate(event.target.value)
                }
              />
            </div>
          </Field>

          {/* APPLY FILTER */}

          <div className="flex items-end">
            <button
              type="button"
              onClick={applyDateFilter}
              disabled={loading}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2D6FE8] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Filter size={15} />

              Apply Filter
            </button>
          </div>
        </div>

        <p className="text-[10px] text-gray-400">
          Search is applied automatically after typing.
          Delivery status updates immediately. Select From
          Date and To Date, then click Apply Filter.
        </p>
      </div>

      {/* ================= TABLE ================= */}

      <div className="overflow-hidden rounded-xl border border-[#DCE6F2] bg-white shadow-sm">
        {/* TABLE HEADER */}

        <div className="flex flex-col justify-between gap-2 border-b border-[#DCE6F2] p-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-gray-900">
              Sales Records
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              Product-wise sales and transaction information
            </p>
          </div>

          <span className="w-fit rounded-full bg-[#EAF3FF] px-3 py-1.5 text-xs font-semibold text-[#1E40AF]">
            {reports.length} Records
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
              Loading sales report...
            </p>
          </div>
        ) : errorMessage ? (
          /* ERROR */

          <div
            className="p-10 text-center text-sm text-red-600"
            role="alert"
          >
            <p>{errorMessage}</p>

            <button
              type="button"
              className="mt-3 rounded-lg bg-[#2D6FE8] px-4 py-2 text-white"
              onClick={() =>
                void fetchReports(currentPage, true)
              }
            >
              Retry
            </button>
          </div>
        ) : reports.length === 0 ? (
          /* EMPTY STATE */

          <div className="flex min-h-[280px] flex-col items-center justify-center px-4 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#2D6FE8]">
              <FileText size={25} />
            </div>

            <h3 className="mt-4 text-base font-bold text-gray-800">
              No Sales Records Found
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

            <div className="hidden w-full overflow-hidden lg:block">
              <table className="w-full table-fixed border-collapse text-left">
                <colgroup>
                  <col style={{ width: "14%" }} />
                  <col style={{ width: "17%" }} />
                  <col style={{ width: "23%" }} />
                  <col style={{ width: "11%" }} />
                  <col style={{ width: "16%" }} />
                  <col style={{ width: "19%" }} />
                </colgroup>

                <thead>
                  <tr className="bg-[#F7FAFE]">
                    {[
                      "Order / Invoice",
                      "Customer",
                      "Product / HSN",
                      "Qty / Price",
                      "Order Amount",
                      "Courier / Tracking",
                    ].map((heading) => (
                      <th
                        key={heading}
                        className="whitespace-normal break-words border-b border-[#DCE6F2] px-3 py-3.5 text-[10px] font-bold uppercase tracking-wide text-gray-600"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {reports.map((item, index) => {
                    const orderReference =
                      getOrderReference(item);

                    const invoiceNumber =
                      getInvoiceNumber(item);

                    return (
                      <tr
                        key={`${getOrderKey(
                          item,
                          index
                        )}-${getOrderLineId(item)}-${index}`}
                        className="border-b border-gray-100 transition last:border-0 hover:bg-[#F8FBFF]"
                      >
                        {/* ORDER / INVOICE */}

                        <td className="min-w-0 px-3 py-4 align-top">
                          <p className="break-all text-[11px] font-bold text-gray-900">
                            {safeValue(orderReference)}
                          </p>

                          <p className="mt-1.5 break-words text-[10px] text-gray-500">
                            {formatDate(getOrderDate(item))}
                          </p>

                          {invoiceNumber && (
                            <p className="mt-1.5 break-all text-[10px] font-semibold text-[#2D6FE8]">
                              {invoiceNumber}
                            </p>
                          )}
                        </td>

                        {/* CUSTOMER */}

                        <td className="min-w-0 px-3 py-4 align-top">
                          <p className="break-words text-[11px] font-semibold text-gray-800">
                            {safeValue(
                              readField(item, "Customer Name")
                            )}
                          </p>

                          <p className="mt-1.5 break-all text-[10px] font-medium text-[#2D6FE8]">
                            {safeValue(
                              readField(item, "Customer Mobile")
                            )}
                          </p>

                          <p className="mt-1.5 break-all text-[10px] text-gray-500">
                            {safeValue(
                              readField(item, "Customer Email")
                            )}
                          </p>

                          <p className="mt-1.5 break-words text-[10px] capitalize text-gray-400">
                            {safeValue(
                              readField(item, "User Account Type") ??
                                readField(item, "Account Type")
                            )}
                          </p>
                        </td>

                        {/* PRODUCT */}

                        <td className="min-w-0 px-3 py-4 align-top">
                          <p className="line-clamp-2 break-words text-[11px] font-semibold text-gray-800">
                            {getProductName(item)}
                          </p>

                          <p className="mt-1.5 break-all text-[10px] text-gray-500">
                            Code: {getProductCode(item)}
                          </p>

                          <p className="mt-1.5 break-all text-[10px] text-gray-500">
                            HSN: {getHsnCode(item)}
                          </p>
                        </td>

                        {/* QTY / PRICE */}

                        <td className="min-w-0 px-3 py-4 align-top">
                          <p className="text-[11px] font-bold text-gray-900">
                            {getQuantity(item)} Qty
                          </p>

                          <p className="mt-1.5 break-words text-[10px] text-gray-600">
                            Unit: {money(getUnitPrice(item))}
                          </p>

                          <p className="mt-1.5 break-words text-[10px] text-gray-500">
                            Line: {money(getLineTotal(item))}
                          </p>
                        </td>

                        {/* ORDER AMOUNT */}

                        <td className="min-w-0 px-3 py-4 align-top">
                          <p className="break-words text-[11px] font-bold text-gray-900">
                            {money(
                              numeric(
                                readField(item, "Order Amount")
                              )
                            )}
                          </p>

                          <p className="mt-1.5 break-words text-[10px] text-gray-500">
                            Gross:{" "}
                            {money(
                              numeric(
                                readField(item, "Gross Total")
                              )
                            )}
                          </p>

                          <p className="mt-1.5 break-words text-[10px] font-semibold text-[#15803D]">
                            Net:{" "}
                            {money(
                              numeric(
                                readField(
                                  item,
                                  "Net Order Amount"
                                )
                              )
                            )}
                          </p>

                          {(numeric(
                            readField(item, "Refunded Amount")
                          ) ?? 0) > 0 && (
                            <p className="mt-1.5 break-words text-[10px] text-red-500">
                              Refund:{" "}
                              {money(
                                numeric(
                                  readField(
                                    item,
                                    "Refunded Amount"
                                  )
                                )
                              )}
                            </p>
                          )}
                        </td>

                        {/* COURIER */}

                        <td className="min-w-0 px-3 py-4 align-top">
                          <CourierDetails item={item} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* ================= MOBILE CARDS ================= */}

            <div className="space-y-3 p-3 lg:hidden">
              {reports.map((item, index) => (
                <MobileSalesCard
                  key={`${getOrderKey(
                    item,
                    index
                  )}-${getOrderLineId(item)}-${index}`}
                  item={item}
                />
              ))}
            </div>

            {/* ================= PAGINATION ================= */}

            <div className="flex flex-col justify-between gap-3 border-t border-[#DCE6F2] px-4 py-3 sm:flex-row sm:items-center">
              <p className="text-xs text-gray-500">
                Showing product rows{" "}

                <span className="font-semibold text-gray-800">
                  {startRecord}–{endRecord}
                </span>{" "}

                of{" "}
                <span className="font-semibold text-gray-800">
                  {totalRecords}
                </span>{" "}
                API records
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-gray-500">
                  20 rows per page
                </span>

                <button
                  type="button"
                  disabled={
                    currentPage <= 1 ||
                    loading ||
                    refreshing
                  }
                  onClick={() =>
                    changePage(currentPage - 1)
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE6F2] text-gray-600 transition hover:bg-[#EAF3FF] disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft size={16} />
                </button>

                <span className="min-w-[85px] text-center text-xs font-semibold text-gray-700">
                  Page {currentPage} of {lastPage}
                </span>

                <button
                  type="button"
                  disabled={
                    currentPage >= lastPage ||
                    loading ||
                    refreshing
                  }
                  onClick={() =>
                    changePage(currentPage + 1)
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
    </div>
  );
};

export default SalesReportproducts;