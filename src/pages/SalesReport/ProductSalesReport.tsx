"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

import {
  Search,
  RefreshCw,
  Download,
  Package,
  ShoppingBag,
  IndianRupee,
  CalendarDays,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  FileText,
  Loader2,
  Filter,
  ShieldAlert,
  X,
  Layers3,
} from "lucide-react";

import { toast } from "react-hot-toast";

import { orderApi } from "../../api/endpoints/orders";
import { usePermissions } from "../../pages/permissions/usePermissions";
import logoApi from "../../api/endpoints/logoApi";
import PermissionLoadingState from "@/components/common/PermissionLoadingState";

/* ================= TYPES ================= */

type Money = number | string | null;

interface ReportItem {
  line_id: number | string;
  item_reference_id?: string;
  product_id?: number;
  product_name: string;
  product_code?: string;
  brand_name?: string;
  category_name?: string;
  quantity: Money;
  unit_price: Money;
  gst_amount?: Money;
  delivery_charges?: Money;
  line_total: Money;
  delivery_status?: string;
  return_status?: string;
  primary_image?: string | null;
  images?: { image_url?: string; is_primary?: boolean }[];
  invoice?: { invoice_number?: string } | null;
}

interface ReportOrder {
  id: number | string;
  order_reference: string;
  order_date: string;
  order_status?: string;
  payment_status?: string;
  order_type?: string;
  total_payable: Money;
  user?: { name?: string; ba_id?: string } | null;
  items: ReportItem[];
}

type DateRange = {
  from: string;
  to: string;
};

interface ReportPagination {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
  from: number | null;
  to: number | null;
}

interface DateRangeSummary {
  orders: number;
  lines: number;
  quantity: number;
  value: number;
}

interface ExportProgress {
  loaded: number;
  total: number;
  fetchedItems: number;
  totalItems: number | null;
  percent: number;
  stage: string;
}

/* ================= CONSTANTS ================= */

const DEFAULT_LOGO_URL =
  "https://www.markupdesigns.net/indikonnect/storage/logos/MmVFOudCiVU3Y8C0sf2gEEXna5jSKroCDj8xYMo0.png";

const TIME_ZONE = "Asia/Kolkata";
const PAGE_SIZE = 100;
const SUMMARY_FETCH_CONCURRENCY = 4;
// Summary must scan the complete all-time result set, just like CSV export.
const SUMMARY_MAX_PAGES = 10000;
const EXPORT_MAX_PAGES = 10000;

const integer = new Intl.NumberFormat("en-IN");

const numberFormat = (
  value: number | string | null | undefined
): string => {
  const numericValue =
    typeof value === "number"
      ? value
      : Number(String(value ?? 0).replace(/,/g, "").trim());

  if (!Number.isFinite(numericValue)) return "0";

  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
  }).format(numericValue);
};

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const num = (value: unknown): number => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

const money = (value: Money | undefined) =>
  value == null || value === "" ? "—" : inr.format(num(value));

const label = (value?: string) =>
  value
    ? value
        .replace(/[_-]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase())
    : "—";

const orderKey = (order: ReportOrder) => String(order.id);

/**
 * Read the shipping postcode from common flattened or nested order fields.
 * Return a string so Excel preserves leading zeroes in postal codes.
 */
function getOrderPostcode(order: ReportOrder): string {
  const source = order as unknown as Record<string, any>;
  const user = source.user ?? {};
  const customer = source.customer ?? {};

  const addresses = [
    source.shipping_address,
    source.shippingAddress,
    source.delivery_address,
    source.deliveryAddress,
    source.delivery,
    source.address,
    user.shipping_address,
    user.shippingAddress,
    user.delivery_address,
    user.deliveryAddress,
    user.address,
    customer.shipping_address,
    customer.shippingAddress,
    customer.delivery_address,
    customer.deliveryAddress,
    customer.address,
  ].filter(
    (value) => value && typeof value === "object" && !Array.isArray(value)
  ) as Record<string, unknown>[];

  const candidates: unknown[] = [
    source.postcode,
    source.post_code,
    source.postal_code,
    source.pincode,
    source.pin_code,
    source.shipping_postcode,
    source.shipping_post_code,
    source.shipping_postal_code,
    source.customer_shipping_postcode,
    user.postcode,
    user.post_code,
    user.postal_code,
    user.pincode,
    user.pin_code,
    customer.postcode,
    customer.post_code,
    customer.postal_code,
    customer.pincode,
    customer.pin_code,
    ...addresses.flatMap((address) => [
      address.postcode,
      address.post_code,
      address.postal_code,
      address.pincode,
      address.pin_code,
      address.zip,
      address.zip_code,
    ]),
  ];

  const postcode = candidates.find(
    (value) =>
      value !== null &&
      value !== undefined &&
      String(value).trim() !== ""
  );

  return postcode === undefined ? "" : String(postcode).trim();
}

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/* ================= DATE HELPERS ================= */

function indiaDateKey(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${get("year")}-${get("month")}-${get("day")}`;
}

function dateKeyValid(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;

  const date = new Date(`${key}T00:00:00Z`);

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === key
  );
}

function orderDay(value: string): string | null {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  const raw = value.trim();

  /*
   * Laravel timestamps without an offset
   * are treated as India business-time values.
   */

  const local =
    /^(\d{4}-\d{2}-\d{2})(?:[ T](?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?)?$/.exec(
      raw
    );

  if (local) {
    return dateKeyValid(local[1]) ? local[1] : null;
  }

  /*
   * Explicitly zoned timestamps are interpreted as instants.
   */

  if (
    !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw) ||
    !dateKeyValid(raw.slice(0, 10))
  ) {
    return null;
  }

  const date = new Date(raw.replace(" ", "T"));

  return Number.isFinite(date.getTime())
    ? indiaDateKey(date)
    : null;
}

function formatDateKey(key: string): string {
  if (!dateKeyValid(key)) return key;

  return dateFormat.format(
    new Date(`${key}T00:00:00Z`)
  );
}

function formatDateRange(range: DateRange): string {
  if (!range.from && !range.to) return "All dates";

  if (range.from && range.to) {
    return `${formatDateKey(range.from)} – ${formatDateKey(range.to)}`;
  }

  return range.from
    ? `From ${formatDateKey(range.from)}`
    : `Until ${formatDateKey(range.to)}`;
}

/* ================= CSV HELPERS ================= */

function escapeCsv(value: unknown) {
  let text = value == null ? "" : String(value);

  // Prevent spreadsheet formula injection.
  if (
    typeof value === "string" &&
    (/^[\s]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text))
  ) {
    text = "'" + text;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCsv(rows: unknown[][], filename: string) {
  const csv = rows
    .map((row) => row.map(escapeCsv).join(","))
    .join("\r\n");

  const blob = new Blob(["\uFEFF", csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;

  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

/* ================= STATUS FILTER ================= */

const normalizeOrderStatus = (value: unknown): string =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");

/**
 * Only these order statuses are reportable.
 * Any other, empty, pending, cancelled, refunded, or failed order status
 * is excluded from the order list, summary totals, and CSV export.
 */
const REPORTABLE_ORDER_STATUSES = new Set([
  "confirmed",
  "delivered",
  "dispatched",
  "partial_delivered",
  "partial_dispatched",
  "partial_shipped",
  "shipped",
]);

const normalizeOrderStatusKey = (value: unknown): string =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
    .replace(/_+/g, "_");

function shouldIncludeOrder(record: any): boolean {
  const order = record?.order ?? record;

  // Filter by the order's lifecycle status only. Payment status is a
  // separate field (for example, paid/COD) and must not hide valid orders.
  const orderStatus = normalizeOrderStatusKey(
    order?.order_status || order?.status
  );

  return REPORTABLE_ORDER_STATUSES.has(orderStatus);
}

/* ================= SERVER-PAGINATED FETCH ================= */

async function fetchOrdersPage(
  page: number,
  dateRange: DateRange,
  search?: string
): Promise<any> {
  // Empty date fields mean all-time orders. Do not send a default
  // from/to date to the API unless the user explicitly applies a range.
  const filters: Record<string, string> = {};
  if (dateRange.from) filters.from = dateRange.from;
  if (dateRange.to) filters.to = dateRange.to;

  const response = await orderApi.getOrders({
    filters,
    search: search?.trim() || undefined,
    page,
    perPage: PAGE_SIZE,
  });

  const payload: any = response.data;

  if (
    payload?.success !== true ||
    !Array.isArray(payload.data)
  ) {
    throw new Error(
      payload?.message ||
        "Invalid orders response. Expected an array of orders."
    );
  }

  return payload;
}

const pageMeta = (payload: any) =>
  payload?.pagination ?? payload?.meta ?? payload;

function normalizeReportOrders(
  records: any[]
): ReportOrder[] {
  return records.filter(shouldIncludeOrder).map((record) => {
    const order = record?.order ?? record;

    if (
      !order ||
      order.id == null ||
      !Array.isArray(order.items)
    ) {
      throw new Error(
        "An order is missing its ID or items. Cannot generate the report."
      );
    }

    if (!orderDay(String(order.order_date ?? ""))) {
      throw new Error(
        "An order has an invalid order date. Please check the API response."
      );
    }

    for (const item of order.items) {
      if (!item || item.line_id == null) {
        throw new Error(
          "An order item is missing its line ID."
        );
      }
    }

    return {
      ...order,
      items: order.items,
    } as ReportOrder;
  });
}

interface ReportItemEntry {
  order: ReportOrder;
  item: ReportItem;
}

/** Count each order line once, using order ID + line ID as its identity. */
function collectUniqueReportItems(
  orders: ReportOrder[]
): ReportItemEntry[] {
  const seen = new Set<string>();
  const entries: ReportItemEntry[] = [];

  for (const order of orders) {
    for (const item of order.items) {
      const key = `${String(order.id)}::${String(item.line_id)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push({ order, item });
    }
  }

  return entries;
}

/* ================= COMPLETE DATE-RANGE SUMMARY ================= */

async function fetchDateRangeSummary(
  dateRange: DateRange,
  search?: string
): Promise<DateRangeSummary> {
  const firstPayload = await fetchOrdersPage(
    1,
    dateRange,
    search
  );

  const firstMeta = pageMeta(firstPayload);

  const totalOrders = Math.max(
    0,
    num(
      firstMeta?.total ??
        firstPayload?.total ??
        firstPayload.data.length
    )
  );

  const lastPage = Math.max(
    1,
    num(firstMeta?.last_page) ||
      Math.ceil(totalOrders / PAGE_SIZE) ||
      1
  );

  if (lastPage > SUMMARY_MAX_PAGES) {
    throw new Error(
      `The selected range contains too many pages (${lastPage}) to calculate totals safely. Narrow the date range.`
    );
  }

  const orderMap = new Map<string, ReportOrder>();
  const allOrderIds = new Set<string>();

  const addRecords = (records: any[]) => {
    // Track all returned orders for pagination completeness.
    for (const record of records) {
      const order = record?.order ?? record;

      if (order?.id != null) {
        allOrderIds.add(String(order.id));
      }
    }

    // Excluded statuses never enter report calculations.
    for (const order of normalizeReportOrders(records)) {
      orderMap.set(String(order.id), order);
    }
  };

  addRecords(firstPayload.data);

  for (
    let startPage = 2;
    startPage <= lastPage;
    startPage += SUMMARY_FETCH_CONCURRENCY
  ) {
    const pageNumbers = Array.from(
      {
        length: Math.min(
          SUMMARY_FETCH_CONCURRENCY,
          lastPage - startPage + 1
        ),
      },
      (_, index) => startPage + index
    );

    const payloads = await Promise.all(
      pageNumbers.map((pageNumber) =>
        fetchOrdersPage(pageNumber, dateRange, search)
      )
    );

    payloads.forEach((payload) =>
      addRecords(payload.data)
    );
  }

  if (
    totalOrders > 0 &&
    allOrderIds.size < totalOrders
  ) {
    throw new Error(
      `Could not calculate complete date-range totals. Loaded ${allOrderIds.size} of ${totalOrders} matching orders.`
    );
  }

  const reportableOrders = [...orderMap.values()];

  // Summary and export share the same unique order-line counting rule.
  const allItems = collectUniqueReportItems(reportableOrders);

  return {
    orders: reportableOrders.length,
    lines: allItems.length,
    quantity: allItems.reduce(
      (sum, entry) => sum + num(entry.item.quantity),
      0
    ),
    value: reportableOrders.reduce(
      (sum, order) => sum + num(order.total_payable),
      0
    ),
  };
}

/* ================= SMALL UI COMPONENTS ================= */

function Status({ value }: { value?: string }) {
  const status = normalizeOrderStatus(value);

  const color = [
    "paid",
    "delivered",
    "completed",
  ].includes(status)
    ? "bg-green-50 text-green-700"
    : [
        "cancelled",
        "canceled",
        "failed",
        "refunded",
        "payment failed",
      ].includes(status)
      ? "bg-red-50 text-red-700"
      : [
          "pending",
          "processing",
          "undelivered",
        ].includes(status)
        ? "bg-amber-50 text-amber-700"
        : "bg-[#EAF3FF] text-[#2D6FE8]";

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${color}`}
    >
      {label(value)}
    </span>
  );
}

/* ================= PRODUCT IMAGE ================= */

function ProductImage({ item }: { item: ReportItem }) {
  const src =
    item.primary_image ||
    item.images?.find((image) => image.is_primary)?.image_url ||
    item.images?.[0]?.image_url;

  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#DCE6F2] bg-[#F4F8FD] text-slate-400">
      {src && !failed ? (
        <img
          src={src}
          alt={item.product_name}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <Package size={19} />
      )}
    </div>
  );
}

/* ================= SKELETONS ================= */

function SkeletonPulse({
  className,
}: {
  className?: string;
}) {
  return (
    <span
      className={`block animate-pulse rounded bg-slate-200 ${
        className ?? ""
      }`}
    />
  );
}

function SummaryCardSkeleton({ tone }: { tone: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-[#DCE6F2] bg-white p-3.5 shadow-sm sm:p-4">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:h-11 sm:w-11 ${tone}`}
      >
        <SkeletonPulse className="h-5 w-5 bg-white/70" />
      </div>

      <div className="min-w-0 flex-1 space-y-1.5">
        <SkeletonPulse className="h-2.5 w-20" />
        <SkeletonPulse className="h-5 w-28 max-w-full" />
        <SkeletonPulse className="h-2 w-32 max-w-full" />
      </div>
    </div>
  );
}

function OrderCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-[#DCE6F2] bg-white">
      <div className="flex flex-col gap-2 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3 sm:p-3.5">
        <div className="flex w-full items-start gap-3 sm:w-auto sm:flex-1">
          <SkeletonPulse className="h-9 w-9 shrink-0 rounded-lg sm:h-10 sm:w-10" />

          <div className="min-w-0 flex-1 space-y-2">
            <SkeletonPulse className="h-3.5 w-36 max-w-full" />
            <SkeletonPulse className="h-2.5 w-48 max-w-full" />
          </div>
        </div>

        <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-end sm:gap-4">
          <SkeletonPulse className="h-5 w-20 rounded-full" />

          <div className="space-y-1.5">
            <SkeletonPulse className="h-2 w-14" />
            <SkeletonPulse className="h-3.5 w-20" />
          </div>

          <SkeletonPulse className="h-4 w-4 shrink-0" />
        </div>
      </div>
    </div>
  );
}

function OrdersListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3 bg-[#F8FAFD] p-2.5 sm:space-y-4 sm:p-4">
      {Array.from({ length: rows }).map((_, index) => (
        <OrderCardSkeleton key={index} />
      ))}
    </div>
  );
}

/* ================= SUMMARY CARD ================= */

function SummaryCard({
  title,
  value,
  detail,
  icon: Icon,
  tone,
}: {
  title: string;
  value: string;
  detail: string;
  icon: React.ElementType;
  tone: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-[#DCE6F2] bg-white p-3.5 shadow-sm sm:p-4">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:h-11 sm:w-11 ${tone}`}
      >
        <Icon size={20} />
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium text-slate-500 sm:text-xs">
          {title}
        </p>

        <p className="mt-0.5 break-words text-base font-bold text-slate-900 sm:mt-1 sm:text-lg">
          {value}
        </p>

        <p className="mt-0.5 text-[10px] leading-tight text-slate-500">
          {detail}
        </p>
      </div>
    </div>
  );
}

/* ================= BUTTON STYLES ================= */

const buttonClass =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#DCE6F2] bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

const primaryClass =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#2D6FE8] px-4 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50";

const inputClass =
  "h-10 w-full rounded-lg border border-[#DCE6F2] bg-white px-3 text-sm text-slate-800 outline-none focus:border-[#2D6FE8] focus:ring-2 focus:ring-blue-100";

/* ================= REPORT ================= */

const ProductSalesReport = () => {
  /* ================= PERMISSIONS ================= */

  const {
    hasPermission,
    hasAnyPermission,
    hasModuleAccess,
    isSuperAdmin,
    loading: permissionsLoading,
  } = usePermissions();

  const canViewReport =
    isSuperAdmin ||
    hasPermission("sales.view") ||
    hasAnyPermission([
      "sales.view",
      "sales_product_report.view",
      "product_sales_report.view",
      "sales_report.view",
      "sales_report.products.view",
      "reports.sales.view",
      "reports.view",
    ]) ||
    [
      "sales_product_report",
      "product_sales_report",
      "sales_report",
      "reports",
    ].some((module) => hasModuleAccess(module));

  const canExport =
    isSuperAdmin ||
    hasAnyPermission([
      "sales_product_report.download",
      "sales_product_report.export",
      "product_sales_report.download",
      "sales_report.download",
      "sales_report.export",
    ]) ||
    hasModuleAccess("sales_product_report.download") ||
    hasModuleAccess("sales_report.download");

  /* ================= DATE STATES ================= */

  const today = indiaDateKey(new Date());

  // No default date filter: show all available orders on first load.
  const [draftRange, setDraftRange] =
    useState<DateRange>({
      from: "",
      to: "",
    });

  const [appliedRange, setAppliedRange] =
    useState<DateRange>({
      from: "",
      to: "",
    });

  /* ================= REPORT STATES ================= */

  const [orders, setOrders] = useState<ReportOrder[]>([]);

  const [pagination, setPagination] =
    useState<ReportPagination>({
      current_page: 1,
      per_page: PAGE_SIZE,
      total: 0,
      last_page: 1,
      from: null,
      to: null,
    });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /* ================= SEARCH ================= */

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  /* ================= PAGINATION ================= */

  const [page, setPage] = useState(1);

  /* ================= ORDER ACCORDION ================= */

  const [collapsed, setCollapsed] = useState<Set<string>>(
    new Set()
  );

  /* ================= EXPORT STATES ================= */

  const [exportLoading, setExportLoading] = useState(false);

  const [exportProgress, setExportProgress] =
    useState<ExportProgress | null>(null);

  /* ================= SUMMARY STATES ================= */

  const [rangeSummary, setRangeSummary] =
    useState<DateRangeSummary | null>(null);

  const [summaryLoading, setSummaryLoading] = useState(true);

  const [summaryError, setSummaryError] =
    useState<string | null>(null);

  const [summaryRefreshKey, setSummaryRefreshKey] =
    useState(0);

  /* ================= LOGO ================= */

  const [logoUrl, setLogoUrl] = useState(DEFAULT_LOGO_URL);

  /* ================= REQUEST CONTROL ================= */

  const requestId = useRef(0);
  const summaryRequestId = useRef(0);

  /* ================= LOGO API ================= */

  useEffect(() => {
    let active = true;

    if (!permissionsLoading && canViewReport) {
      void (async () => {
        try {
          const response: any = await logoApi.getLogo();

          const candidates: unknown[] = [
            response?.data?.data?.logo,
            response?.data?.logo,
            response?.data?.data?.logo_url,
            response?.data?.logo_url,
          ];

          const source = candidates.find(
            (candidate): candidate is string =>
              typeof candidate === "string" &&
              /^https?:\/\//i.test(candidate)
          );

          if (active && source) {
            setLogoUrl(source);
          }
        } catch {
          // Keep default logo.
        }
      })();
    }

    return () => {
      active = false;
    };
  }, [permissionsLoading, canViewReport]);

  /* ================= SEARCH DEBOUNCE ================= */

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 400);

    return () => window.clearTimeout(timer);
  }, [search]);

  /* ================= FETCH CURRENT PAGE ================= */

  const fetchOrders = useCallback(async () => {
    const id = ++requestId.current;

    setLoading(true);
    setError(null);

    try {
      const payload = await fetchOrdersPage(
        page,
        appliedRange,
        debouncedSearch
      );

      if (id !== requestId.current) return;

      const meta = pageMeta(payload);
      const records = normalizeReportOrders(payload.data);

      const apiTotal = Math.max(
        0,
        num(meta?.total ?? payload?.total ?? payload.data.length)
      );

      const currentPage = Math.max(
        1,
        num(meta?.current_page) || page
      );

      const lastPage = Math.max(
        1,
        num(meta?.last_page) ||
          Math.ceil(apiTotal / PAGE_SIZE) ||
          1
      );

      setOrders(records);

      // First order is expanded; following orders start collapsed.
      setCollapsed(
        new Set(records.slice(1).map(orderKey))
      );

      setPagination({
        current_page: currentPage,
        per_page: Math.min(
          PAGE_SIZE,
          num(meta?.per_page) || PAGE_SIZE
        ),
        total: apiTotal,
        last_page: lastPage,
        from:
          meta?.from == null
            ? records.length
              ? (currentPage - 1) * PAGE_SIZE + 1
              : null
            : num(meta.from),
        to:
          meta?.to == null
            ? records.length
              ? (currentPage - 1) * PAGE_SIZE + records.length
              : null
            : num(meta.to),
      });
    } catch (fetchError: any) {
      if (id !== requestId.current) return;

      const message =
        fetchError?.response?.data?.message ||
        fetchError?.message ||
        "Failed to load orders.";

      setError(message);
      setOrders([]);

      setPagination({
        current_page: 1,
        per_page: PAGE_SIZE,
        total: 0,
        last_page: 1,
        from: null,
        to: null,
      });

      toast.error(message);
    } finally {
      if (id === requestId.current) {
        setLoading(false);
      }
    }
  }, [appliedRange, debouncedSearch, page]);

  /* ================= AUTOMATIC REPORT FETCH ================= */

  useEffect(() => {
    if (permissionsLoading || !canViewReport) {
      ++requestId.current;
      setOrders([]);
      setLoading(false);
      return;
    }

    void fetchOrders();

    return () => {
      ++requestId.current;
    };
  }, [permissionsLoading, canViewReport, fetchOrders]);

  /* ================= COMPLETE DATE-RANGE SUMMARY ================= */

  useEffect(() => {
    const id = ++summaryRequestId.current;

    if (permissionsLoading || !canViewReport) {
      setRangeSummary(null);
      setSummaryError(null);
      setSummaryLoading(false);
      return;
    }

    let active = true;

    setRangeSummary(null);
    setSummaryError(null);
    setSummaryLoading(true);

    void (async () => {
      try {
        const result = await fetchDateRangeSummary(
          appliedRange,
          debouncedSearch
        );

        if (!active || id !== summaryRequestId.current) {
          return;
        }

        setRangeSummary(result);
      } catch (summaryFetchError: any) {
        if (!active || id !== summaryRequestId.current) {
          return;
        }

        const message =
          summaryFetchError?.response?.data?.message ||
          summaryFetchError?.message ||
          "Unable to calculate totals for the selected date range.";

        setSummaryError(message);
        setRangeSummary(null);
      } finally {
        if (
          active &&
          id === summaryRequestId.current
        ) {
          setSummaryLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [
    permissionsLoading,
    canViewReport,
    appliedRange.from,
    appliedRange.to,
    debouncedSearch,
    summaryRefreshKey,
  ]);

  /* ================= DERIVED DATA ================= */

  const pending =
    draftRange.from !== appliedRange.from ||
    draftRange.to !== appliedRange.to;

  const visibleOrders = orders;

  const totalPages = Math.max(
    1,
    pagination.last_page
  );

  const safePage = Math.min(page, totalPages);

  const reportableTotal =
    summaryLoading || summaryError
      ? null
      : rangeSummary?.orders ?? pagination.total;

  /* ================= REFRESH ================= */

  function refreshReport() {
    void fetchOrders();

    setSummaryRefreshKey((current) => current + 1);
  }

  /* ================= APPLY FILTERS ================= */

  function applyFilters() {
    const hasFrom = Boolean(draftRange.from);
    const hasTo = Boolean(draftRange.to);

    // Both dates empty means all-time report; otherwise require a full range.
    if (!hasFrom && !hasTo) {
      setAppliedRange({ from: "", to: "" });
      setPage(1);
      setCollapsed(new Set());
      return;
    }

    if (
      !hasFrom ||
      !hasTo ||
      !dateKeyValid(draftRange.from) ||
      !dateKeyValid(draftRange.to) ||
      draftRange.from > draftRange.to ||
      draftRange.to > today
    ) {
      toast.error(
        "Select both valid dates. From Date must not be after To Date."
      );
      return;
    }

    setAppliedRange({ ...draftRange });
    setPage(1);
    setCollapsed(new Set());
  }

  /* ================= RESET FILTERS ================= */

  function resetFilters() {
    // Reset means all dates, not today's date.
    const range = { from: "", to: "" };

    setDraftRange(range);
    setAppliedRange(range);
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
    setCollapsed(new Set());
  }

  /* ================= TOGGLE ORDER ================= */

  function toggleOrder(id: string) {
    setCollapsed((previous) => {
      const next = new Set(previous);

      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }

      return next;
    });
  }

  /* ================= EXPORT ALL PAGES - ITEM WISE ================= */

  async function exportCSV() {
    if (
      !canViewReport ||
      !canExport ||
      loading ||
      pending ||
      error ||
      !pagination.total ||
      exportLoading
    ) {
      return;
    }

    if (summaryLoading || !rangeSummary) {
      toast.error(
        "Please wait until the total item count is calculated before exporting."
      );
      return;
    }

    if (summaryError) {
      toast.error(
        "The report item total could not be verified. Refresh the report and try again."
      );
      return;
    }

    const expectedItemCount = rangeSummary.lines;

    setExportLoading(true);
    setExportProgress({
      loaded: 0,
      total: Math.max(1, pagination.last_page),
      fetchedItems: 0,
      totalItems: expectedItemCount,
      percent: 0,
      stage: "Preparing item-wise sales report...",
    });

    try {
      const exportOrderMap = new Map<string, ReportOrder>();
      const itemCountByOrder = new Map<string, number>();
      let fetchedUniqueItems = 0;

      const addPageRecords = (records: any[]) => {
        const normalizedOrders = normalizeReportOrders(records);

        for (const order of normalizedOrders) {
          const orderId = String(order.id);
          const uniqueLineIds = new Set(
            order.items.map((item) => String(item.line_id))
          );

          // Replace a repeated order's prior line count so page overlap is
          // removed without collapsing distinct item lines in that order.
          const previousItemCount = itemCountByOrder.get(orderId) ?? 0;
          fetchedUniqueItems -= previousItemCount;
          fetchedUniqueItems += uniqueLineIds.size;
          itemCountByOrder.set(orderId, uniqueLineIds.size);
          exportOrderMap.set(orderId, order);
        }
      };

      const updateProgress = (
        loadedPages: number,
        totalPages: number,
        stage: string
      ) => {
        const pagePercent = Math.round(
          (loadedPages / Math.max(1, totalPages)) * 90
        );
        const itemPercent = expectedItemCount > 0
          ? Math.round(
              (fetchedUniqueItems / expectedItemCount) * 90
            )
          : pagePercent;

        setExportProgress({
          loaded: loadedPages,
          total: totalPages,
          fetchedItems: fetchedUniqueItems,
          totalItems: expectedItemCount,
          percent: Math.min(90, Math.max(0, itemPercent)),
          stage,
        });
      };

      /* ================= FETCH FIRST PAGE ================= */

      setExportProgress({
        loaded: 0,
        total: Math.max(1, pagination.last_page),
        fetchedItems: 0,
        totalItems: expectedItemCount,
        percent: 0,
        stage: "Fetching page 1...",
      });

      const firstPayload = await fetchOrdersPage(
        1,
        appliedRange,
        debouncedSearch
      );

      const firstMeta = pageMeta(firstPayload);
      const apiTotal = Math.max(
        0,
        num(
          firstMeta?.total ??
            firstPayload?.total ??
            firstPayload.data.length
        )
      );

      const lastPage = Math.max(
        1,
        num(firstMeta?.last_page) ||
          Math.ceil(apiTotal / PAGE_SIZE) ||
          1
      );

      if (lastPage > EXPORT_MAX_PAGES) {
        throw new Error(
          `The selected range contains ${lastPage} pages. Please narrow the date range before exporting.`
        );
      }

      addPageRecords(firstPayload.data);
      updateProgress(1, lastPage, `Fetching page 1 of ${lastPage}...`);

      /* ================= FETCH REMAINING PAGES ================= */

      for (
        let exportPage = 2;
        exportPage <= lastPage;
        exportPage += 1
      ) {
        const payload = await fetchOrdersPage(
          exportPage,
          appliedRange,
          debouncedSearch
        );

        addPageRecords(payload.data);
        updateProgress(
          exportPage,
          lastPage,
          `Fetching page ${exportPage} of ${lastPage}...`
        );
      }

      /* ================= NORMALIZE UNIQUE ORDERS & ITEMS ================= */

      const exportOrders = [...exportOrderMap.values()].sort((a, b) => {
        const daySort = (
          orderDay(b.order_date) || ""
        ).localeCompare(orderDay(a.order_date) || "");

        return (
          daySort ||
          String(b.order_date).localeCompare(String(a.order_date))
        );
      });

      const exportItems = collectUniqueReportItems(exportOrders);
      const exportItemCount = exportItems.length;

      if (!exportOrders.length || exportItemCount === 0) {
        throw new Error(
          "No reportable order items are available for the selected date range."
        );
      }

      // Do not download a CSV that differs from the Total Order Items card.
      if (exportItemCount !== expectedItemCount) {
        throw new Error(
          `Item count mismatch. Summary shows ${integer.format(expectedItemCount)} items, but the export found ${integer.format(exportItemCount)} unique items. No file was downloaded.`
        );
      }

      setExportProgress({
        loaded: lastPage,
        total: lastPage,
        fetchedItems: exportItemCount,
        totalItems: expectedItemCount,
        percent: 94,
        stage: `Preparing ${integer.format(exportItemCount)} item rows from ${integer.format(exportOrders.length)} orders...`,
      });

      /* ================= CSV HEADER ================= */

      const rows: unknown[][] = [
        [
          "Order ID",
          "Order Reference",
          "Order Date",
          "Customer",
          "BA ID",
          "Postcode",
          "Order Status",
          "Payment Status",
          "Item Reference",
          "Product",
          "SKU",
          "Brand",
          "Category",
          "Invoice",
          "Quantity",
          "Unit Price (INR)",
          "GST Amount (INR)",
          "Delivery Charge (INR)",
          "Item Total (INR)",
          "Item Status",
          "Return Status",
          "Order Value (INR; once per order)",
        ],
      ];

      /* ================= ONE CSV ROW PER UNIQUE ITEM ================= */

      const orderValueWritten = new Set<string>();

      for (const entry of exportItems) {
        const { order, item } = entry;
        const orderId = String(order.id);
        const includeOrderValue = !orderValueWritten.has(orderId);
        orderValueWritten.add(orderId);

        rows.push([
          order.id,
          order.order_reference,
          order.order_date,
          order.user?.name,
          order.user?.ba_id,
          getOrderPostcode(order),
          order.order_status,
          order.payment_status,
          item.item_reference_id,
          item.product_name,
          item.product_code,
          item.brand_name,
          item.category_name,
          item.invoice?.invoice_number,
          item.quantity,
          item.unit_price,
          item.gst_amount,
          item.delivery_charges,
          item.line_total,
          item.delivery_status,
          item.return_status,
          includeOrderValue ? order.total_payable : "",
        ]);
      }

      const generatedDataRows = rows.length - 1;
      if (generatedDataRows !== expectedItemCount) {
        throw new Error(
          `CSV row count mismatch. Expected ${integer.format(expectedItemCount)} items, generated ${integer.format(generatedDataRows)} rows. No file was downloaded.`
        );
      }

      /* ================= CREATE & DOWNLOAD CSV ================= */

      setExportProgress({
        loaded: lastPage,
        total: lastPage,
        fetchedItems: generatedDataRows,
        totalItems: expectedItemCount,
        percent: 97,
        stage: "Creating Excel-compatible item-wise CSV...",
      });

      const exportFileName =
        appliedRange.from && appliedRange.to
          ? `product-sales-${appliedRange.from}-to-${appliedRange.to}.csv`
          : "product-sales-all-dates.csv";

      downloadCsv(rows, exportFileName);

      setExportProgress({
        loaded: lastPage,
        total: lastPage,
        fetchedItems: generatedDataRows,
        totalItems: expectedItemCount,
        percent: 100,
        stage: "Download completed successfully!",
      });

      toast.success(
        `${integer.format(generatedDataRows)} unique item rows from ${integer.format(exportOrders.length)} eligible orders exported successfully.`
      );

      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 500);
      });
    } catch (exportError: any) {
      console.error("Product Sales CSV export error:", exportError);

      const message =
        exportError?.response?.data?.message ||
        exportError?.message ||
        "Failed to export report.";

      toast.error(message);
    } finally {
      setExportLoading(false);
      setExportProgress(null);
    }
  }

  /* ================= LOADING ================= */

  if (permissionsLoading) {
    return (
      <PermissionLoadingState logoUrl={logoUrl} />
    );
  }

  /* ================= ACCESS DENIED ================= */

  if (!canViewReport) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-[#F4F8FD] p-4 sm:p-5">
        <div className="w-full max-w-sm rounded-2xl border border-[#DCE6F2] bg-white p-6 text-center sm:p-8">
          <ShieldAlert
            className="mx-auto mb-3 text-red-600"
            size={32}
          />

          <h2 className="font-bold text-slate-900">
            Access Denied
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            You don't have permission to view the Product Sales Report.
          </p>
        </div>
      </div>
    );
  }

  /* ================= UI ================= */

  return (
    <div className="min-h-screen space-y-4 bg-[#F4F8FD] p-3 sm:space-y-5 sm:p-5 lg:p-6">

      {/* ================= HEADER ================= */}

      <header className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#2D6FE8] sm:text-xs">
            Sales
            <ChevronRight size={13} />
            Sales Report
            <ChevronRight size={13} />
            Product Sales
          </div>

          <h1 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 sm:mt-2 sm:text-2xl">
            Product Sales Report
          </h1>

          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            All orders are shown by default. Use the date filter to narrow the report.
          </p>
        </div>

        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          {/* REFRESH */}

          <button
            type="button"
            className={`${buttonClass} flex-1 sm:flex-none`}
            disabled={loading || exportLoading}
            onClick={refreshReport}
          >
            <RefreshCw
              size={15}
              className={loading ? "animate-spin" : ""}
            />

            Refresh
          </button>

          {/* DOWNLOAD ALL CSV */}

          {canExport && (
            <button
              type="button"
              className={`${primaryClass} flex-1 sm:flex-none`}
              disabled={
                loading ||
                !!error ||
                pending ||
                !pagination.total ||
                summaryLoading ||
                !!summaryError ||
                !rangeSummary ||
                exportLoading
              }
              onClick={() => void exportCSV()}
            >
              {exportLoading ? (
                <Loader2
                  size={16}
                  className="animate-spin"
                />
              ) : (
                <Download size={16} />
              )}

              {exportLoading
                ? `Exporting ${exportProgress?.loaded ?? 0}/${exportProgress?.total ?? "…"}`
                : "Download CSV"}
            </button>
          )}
        </div>
      </header>

       {/* ================= SUMMARY CARDS ================= */}

       <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4">
            {summaryLoading ? (
              <>
                <SummaryCardSkeleton tone="bg-blue-50 text-[#2D6FE8]" />
                <SummaryCardSkeleton tone="bg-violet-50 text-violet-700" />
                <SummaryCardSkeleton tone="bg-amber-50 text-amber-700" />
                <SummaryCardSkeleton tone="bg-green-50 text-green-700" />
              </>
            ) : (
              <>
                <SummaryCard
                  title="Total Orders"
                  value={
                    summaryError
                      ? "—"
                      : integer.format(rangeSummary?.orders ?? 0)
                  }
                  detail="Orders after status exclusions"
                  icon={ShoppingBag}
                  tone="bg-blue-50 text-[#2D6FE8]"
                />

                <SummaryCard
                  title="Total Order Items"
                  value={
                    summaryError
                      ? "—"
                      : integer.format(rangeSummary?.lines ?? 0)
                  }
                  detail={
                    summaryError
                      ? "Unable to calculate range total"
                      : "Product item rows included in the report"
                  }
                  icon={Layers3}
                  tone="bg-violet-50 text-violet-700"
                />

                <SummaryCard
                  title="Total Quantity"
                  value={
                    summaryError
                      ? "—"
                      : integer.format(rangeSummary?.quantity ?? 0)
                  }
                  detail={
                    summaryError
                      ? "Unable to calculate range total"
                      : "Units in selected date range"
                  }
                  icon={Package}
                  tone="bg-amber-50 text-amber-700"
                />

                <SummaryCard
                  title="Total Order Value"
                  value={
                    summaryError
                      ? "—"
                      : inr.format(rangeSummary?.value ?? 0)
                  }
                  detail={
                    summaryError
                      ? "Unable to calculate range total"
                      : "Order value in selected date range"
                  }
                  icon={IndianRupee}
                  tone="bg-green-50 text-green-700"
                />
              </>
            )}
          </div>


      {/* ================= DATE FILTER ================= */}

      <section className="rounded-xl border border-[#DCE6F2] bg-white p-3.5 shadow-sm sm:p-4">
        <div className="mb-3 flex items-center gap-2 sm:mb-4">
          <CalendarDays
            size={18}
            className="text-[#2D6FE8]"
          />

          <h2 className="text-sm font-semibold text-slate-900">
            Custom Date Range
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
          {/* FROM DATE */}

          <label className="min-w-0 text-xs font-medium text-slate-600">
            From Date

            <input
              type="date"
              className={`${inputClass} mt-1.5`}
              value={draftRange.from}
              max={today}
              disabled={exportLoading}
              onChange={(event) =>
                setDraftRange((previous) => ({
                  ...previous,
                  from: event.target.value,
                }))
              }
            />
          </label>

          {/* TO DATE */}

          <label className="min-w-0 text-xs font-medium text-slate-600">
            To Date

            <input
              type="date"
              className={`${inputClass} mt-1.5`}
              value={draftRange.to}
              min={draftRange.from}
              max={today}
              disabled={exportLoading}
              onChange={(event) =>
                setDraftRange((previous) => ({
                  ...previous,
                  to: event.target.value,
                }))
              }
            />
          </label>



          {/* FILTER ACTIONS */}

          <div className="flex gap-2 sm:col-span-2 lg:col-span-1">
            <button
              type="button"
              onClick={applyFilters}
              disabled={
                Boolean(draftRange.from) !== Boolean(draftRange.to) ||
                (Boolean(draftRange.from) &&
                  (!dateKeyValid(draftRange.from) ||
                    !dateKeyValid(draftRange.to) ||
                    draftRange.from > draftRange.to ||
                    draftRange.to > today)) ||
                loading ||
                exportLoading
              }
              className={`${primaryClass} flex-1 lg:flex-none`}
            >
              <Filter size={15} />
              Apply Filter
            </button>

            <button
              type="button"
              onClick={resetFilters}
              className={`${buttonClass} flex-1 lg:flex-none`}
              disabled={loading || exportLoading}
            >
              <X size={15} />
              Reset
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-1.5 border-t border-slate-100 pt-3 text-[11px] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:text-xs">
          <span className="text-slate-500">
            Selected dates:{" "}
            <strong className="text-slate-800">
              {formatDateRange(draftRange)}
            </strong>
          </span>

          {pending && (
            <span className="font-medium text-amber-700">
              Apply filters to update the report.
            </span>
          )}
        </div>
      </section>

      {/* ================= REPORT CONTENT ================= */}

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-red-100 bg-white p-6 text-center sm:p-8"
        >
          <ShieldAlert
            size={28}
            className="mx-auto mb-3 text-red-600"
          />

          <h3 className="font-semibold text-slate-900">
            Unable to load report
          </h3>

          <p className="my-3 text-sm text-slate-500">
            {error}
          </p>

          <button
            type="button"
            className={buttonClass}
            onClick={() => void fetchOrders()}
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          {/* ================= SUMMARY ERROR ================= */}

          {summaryError && (
            <div
              role="status"
              className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-800 sm:px-4 sm:py-3 sm:text-xs"
            >
              Report totals could not be calculated completely:{" "}
              {summaryError}

              <button
                type="button"
                className="ml-2 font-semibold underline underline-offset-2"
                onClick={() =>
                  setSummaryRefreshKey((current) => current + 1)
                }
              >
                Retry
              </button>
            </div>
          )}

         
          {/* ================= ORDERS LIST ================= */}

          <section className="overflow-hidden rounded-xl border border-[#DCE6F2] bg-white shadow-sm">
            {/* LIST HEADER */}

            <div className="flex flex-col gap-3 border-b border-[#DCE6F2] p-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-4">
              <div>
                <h2 className="font-semibold text-slate-900">
                  Orders & Products
                </h2>

                <p className="mt-0.5 text-[11px] text-slate-500 sm:mt-1 sm:text-xs">
                  {formatDateRange(appliedRange)} ·{" "}
                  {loading
                    ? "Loading…"
                    : summaryLoading
                      ? "Calculating report total…"
                      : summaryError
                        ? "Report total unavailable"
                        : `${(reportableTotal ?? 0).toLocaleString("en-IN")} eligible orders`}
                </p>
              </div>

              {/* SEARCH */}

              <div className="relative w-full sm:w-80">
                <Search
                  size={16}
                  className="absolute left-3 top-3 text-slate-400"
                />

                <input
                  aria-label="Search orders and products"
                  className={`${inputClass} pl-9 pr-9`}
                  placeholder="Search order, product, SKU…"
                  value={search}
                  disabled={exportLoading}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                />

                {search && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    className="absolute right-3 top-3 text-slate-400"
                    onClick={() => setSearch("")}
                    disabled={exportLoading}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>

            {/* ================= LOADING ================= */}

            {loading ? (
              <OrdersListSkeleton rows={5} />
            ) : !visibleOrders.length ? (
              <div className="flex min-h-[240px] flex-col items-center justify-center p-6 text-center sm:min-h-[260px]">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#2D6FE8]">
                  <FileText size={23} />
                </div>

                <h3 className="font-semibold text-slate-900">
                  No orders found
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  {debouncedSearch
                    ? "Try a different search term."
                    : "No orders with the selected reportable statuses were found on this API page."}
                </p>
              </div>
            ) : (
              <div className="space-y-3 bg-[#F8FAFD] p-2.5 sm:space-y-4 sm:p-4">
                {visibleOrders.map((order) => {
                  const id = orderKey(order);
                  const isOpen = !collapsed.has(id);

                  const units = order.items.reduce(
                    (sum, item) =>
                      sum + num(item.quantity),
                    0
                  );

                  return (
                    <article
                      key={id}
                      className="overflow-hidden rounded-xl border border-[#DCE6F2] bg-white"
                    >
                      {/* ================= ORDER SUMMARY BAR ================= */}

                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggleOrder(id)}
                        className="flex w-full flex-col gap-2 bg-white p-3 text-left hover:bg-[#F8FAFD] sm:flex-row sm:flex-wrap sm:items-center sm:gap-3 sm:p-3.5"
                      >
                        <div className="flex w-full items-start gap-3 sm:w-auto sm:flex-1">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EAF3FF] text-[#2D6FE8] sm:h-10 sm:w-10">
                            <ShoppingBag size={18} />
                          </span>

                          <span className="min-w-0 flex-1">
                            <span className="block break-all text-sm font-bold text-[#2D6FE8]">
                              {order.order_reference ||
                                `#${order.id}`}
                            </span>

                            <span className="mt-0.5 block text-[11px] leading-tight text-slate-500 sm:mt-1 sm:text-xs">
                              {orderDay(order.order_date)} ·{" "}
                              {order.user?.name || "—"} ·{" "}
                              {order.items.length} items / {units} units
                            </span>
                          </span>
                        </div>

                        <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-end sm:gap-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <Status value={order.order_status} />
                            <Status value={order.payment_status} />
                          </div>

                          <span className="text-right">
                            <span className="block text-[10px] text-slate-500">
                              Order value
                            </span>

                            <span className="block text-sm font-bold text-slate-900">
                              {money(order.total_payable)}
                            </span>
                          </span>

                          <ChevronDown
                            size={17}
                            className={`shrink-0 text-slate-400 transition-transform ${
                              isOpen ? "rotate-180" : ""
                            }`}
                          />
                        </div>
                      </button>

                      {/* ================= ORDER ITEMS ================= */}

                      {isOpen && (
                        <div className="border-t border-[#DCE6F2]">
                          {/* DESKTOP TABLE */}

                          <div className="hidden overflow-x-auto lg:block">
                            <table className="w-full min-w-[950px] text-left text-xs">
                              <thead className="bg-[#F4F8FD] text-[11px] uppercase tracking-wide text-slate-500">
                                <tr>
                                  {[
                                    "Product",
                                    "Brand / Category",
                                    "Qty",
                                    "Unit Price",
                                    "GST",
                                    "Delivery",
                                    "Item Total",
                                    "Item Status",
                                  ].map((heading, index) => (
                                    <th
                                      key={heading}
                                      scope="col"
                                      className={`whitespace-nowrap px-3 py-3 font-semibold ${
                                        index >= 2 && index <= 6
                                          ? "text-right"
                                          : ""
                                      }`}
                                    >
                                      {heading}
                                    </th>
                                  ))}
                                </tr>
                              </thead>

                              <tbody className="divide-y divide-slate-100">
                                {order.items.length ? (
                                  order.items.map((item) => (
                                    <tr
                                      key={String(item.line_id)}
                                      className="hover:bg-slate-50/70"
                                    >
                                      <td className="px-3 py-3">
                                        <div className="flex items-center gap-2.5">
                                          <ProductImage item={item} />

                                          <div className="min-w-[140px] max-w-[250px]">
                                            <p className="font-semibold text-slate-900">
                                              {item.product_name || "—"}
                                            </p>

                                            <p className="mt-1 text-[11px] text-slate-500">
                                              SKU:{" "}
                                              {item.product_code || "—"}
                                            </p>

                                            {item.invoice?.invoice_number && (
                                              <p className="mt-0.5 text-[10px] text-slate-500">
                                                {item.invoice.invoice_number}
                                              </p>
                                            )}
                                          </div>
                                        </div>
                                      </td>

                                      <td className="px-3 py-3">
                                        <p className="font-medium text-slate-800">
                                          {item.brand_name || "—"}
                                        </p>

                                        <p className="mt-1 text-[11px] text-slate-500">
                                          {item.category_name || "—"}
                                        </p>
                                      </td>

                                      <td className="px-3 py-3 text-right tabular-nums">
                                        {item.quantity ?? "—"}
                                      </td>

                                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                                        {money(item.unit_price)}
                                      </td>

                                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                                        {money(item.gst_amount)}
                                      </td>

                                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                                        {money(item.delivery_charges)}
                                      </td>

                                      <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums text-slate-900">
                                        {money(item.line_total)}
                                      </td>

                                      <td className="px-3 py-3">
                                        <Status value={item.delivery_status} />

                                        {item.return_status &&
                                          item.return_status !== "none" && (
                                            <p className="mt-1 text-[10px] text-amber-700">
                                              Return:{" "}
                                              {label(item.return_status)}
                                            </p>
                                          )}
                                      </td>
                                    </tr>
                                  ))
                                ) : (
                                  <tr>
                                    <td
                                      colSpan={8}
                                      className="p-5 text-center text-slate-500"
                                    >
                                      No items returned for this order.
                                    </td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>

                          {/* MOBILE / TABLET ITEMS */}

                          <div className="divide-y divide-[#DCE6F2] lg:hidden">
                            {order.items.length ? (
                              order.items.map((item) => (
                                <div
                                  key={String(item.line_id)}
                                  className="bg-white p-3 sm:p-4"
                                >
                                  <div className="flex items-start gap-3">
                                    <ProductImage item={item} />

                                    <div className="min-w-0 flex-1">
                                      <p className="text-sm font-semibold leading-snug text-slate-900">
                                        {item.product_name || "—"}
                                      </p>

                                      <p className="mt-0.5 text-[11px] text-slate-500">
                                        SKU: {item.product_code || "—"}
                                      </p>

                                      {item.invoice?.invoice_number && (
                                        <p className="mt-0.5 text-[10px] text-slate-400">
                                          {item.invoice.invoice_number}
                                        </p>
                                      )}
                                    </div>
                                  </div>

                                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
                                    <span>
                                      Brand:{" "}
                                      <span className="font-medium text-slate-700">
                                        {item.brand_name || "—"}
                                      </span>
                                    </span>

                                    <span>
                                      Category:{" "}
                                      <span className="font-medium text-slate-700">
                                        {item.category_name || "—"}
                                      </span>
                                    </span>
                                  </div>

                                  <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-lg bg-[#F8FAFD] p-2.5 text-[11px] sm:grid-cols-4 sm:text-xs">
                                    <div>
                                      <span className="block text-[10px] text-slate-500">
                                        Qty
                                      </span>

                                      <span className="font-semibold tabular-nums text-slate-900">
                                        {item.quantity ?? "—"}
                                      </span>
                                    </div>

                                    <div>
                                      <span className="block text-[10px] text-slate-500">
                                        Unit Price
                                      </span>

                                      <span className="font-semibold tabular-nums text-slate-900">
                                        {money(item.unit_price)}
                                      </span>
                                    </div>

                                    <div>
                                      <span className="block text-[10px] text-slate-500">
                                        GST
                                      </span>

                                      <span className="font-semibold tabular-nums text-slate-900">
                                        {money(item.gst_amount)}
                                      </span>
                                    </div>

                                    <div>
                                      <span className="block text-[10px] text-slate-500">
                                        Delivery
                                      </span>

                                      <span className="font-semibold tabular-nums text-slate-900">
                                        {money(item.delivery_charges)}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-xs text-slate-500">
                                      Item Total:{" "}
                                      <strong className="text-sm text-slate-900">
                                        {money(item.line_total)}
                                      </strong>
                                    </span>

                                    <div className="flex items-center gap-2">
                                      <Status value={item.delivery_status} />

                                      {item.return_status &&
                                        item.return_status !== "none" && (
                                          <span className="text-[10px] text-amber-700">
                                            Return:{" "}
                                            {label(item.return_status)}
                                          </span>
                                        )}
                                    </div>
                                  </div>
                                </div>
                              ))
                            ) : (
                              <div className="p-4 text-center text-sm text-slate-500">
                                No items returned for this order.
                              </div>
                            )}
                          </div>

                          {/* ORDER FOOTER */}

                          <div className="flex flex-col gap-1.5 border-t border-[#DCE6F2] bg-[#FAFCFF] px-3 py-2.5 text-[11px] text-slate-500 sm:flex-row sm:flex-wrap sm:justify-between sm:px-4 sm:text-xs">
                            <span className="flex items-center gap-1.5">
                              Payment:{" "}
                              <Status value={order.payment_status} />
                            </span>

                            <span>
                              Items total:{" "}
                              <strong className="text-slate-900">
                                {inr.format(
                                  order.items.reduce(
                                    (sum, item) =>
                                      sum + num(item.line_total),
                                    0
                                  )
                                )}
                              </strong>
                            </span>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            {/* ================= PAGINATION ================= */}

            <div className="flex flex-col gap-2.5 border-t border-[#DCE6F2] p-3 text-[11px] text-slate-500 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-4 sm:text-xs">
              <span className="text-center sm:text-left">
                {loading
                  ? "Loading orders…"
                  : `Showing ${visibleOrders.length} eligible orders on API page ${safePage} · ${reportableTotal === null ? "report total calculating" : `${reportableTotal.toLocaleString("en-IN")} eligible orders total`} · ${PAGE_SIZE} per page`}
              </span>

              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  aria-label="Previous page"
                  disabled={
                    safePage <= 1 ||
                    loading ||
                    exportLoading
                  }
                  onClick={() => setPage(safePage - 1)}
                  className={buttonClass}
                >
                  <ChevronLeft size={15} />
                </button>

                <span className="whitespace-nowrap">
                  Page {safePage} of {totalPages}
                </span>

                <button
                  type="button"
                  aria-label="Next page"
                  disabled={
                    safePage >= totalPages ||
                    loading ||
                    exportLoading
                  }
                  onClick={() => setPage(safePage + 1)}
                  className={buttonClass}
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      {/* ================= EXPORT PROGRESS POPUP ================= */}

      {exportLoading && exportProgress && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[3px]">
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-[#DCE6F2] bg-white shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-export-title"
            aria-describedby="product-export-description"
          >
            {/* MODAL HEADER */}

            <div className="border-b border-[#E8EEF6] p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#2D6FE8]">
                  <FileText size={23} />
                </div>

                <div className="min-w-0 flex-1">
                  <h3
                    id="product-export-title"
                    className="text-base font-bold text-gray-900"
                  >
                    Preparing Product Sales Report
                  </h3>

                  <p className="mt-1 text-xs text-gray-500">
                    Downloading all matching order items
                  </p>
                </div>

                {exportProgress.percent >= 100 ? (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
                    <Download size={19} />
                  </span>
                ) : (
                  <Loader2
                    size={22}
                    className="shrink-0 animate-spin text-[#2D6FE8]"
                  />
                )}
              </div>
            </div>

            {/* MODAL BODY */}

            <div className="space-y-5 p-5">
              {/* PROGRESS TITLE */}

              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-gray-800">
                    {exportProgress.stage}
                  </p>

                  <p
                    id="product-export-description"
                    className="mt-1 text-xs text-gray-400"
                  >
                    {exportProgress.percent >= 100
                      ? "Your CSV file has been generated successfully."
                      : "Please wait while all pages and unique item rows are processed."}
                  </p>
                </div>

                <span className="shrink-0 text-xl font-bold tabular-nums text-[#2D6FE8]">
                  {exportProgress.percent}%
                </span>
              </div>
              {/* PAGE INFORMATION */}

              <div className="rounded-xl border border-[#E8EEF6] bg-[#F8FAFD] p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] font-medium text-gray-500">
                    API Pages Processed
                  </span>

                  <span className="text-xs font-bold tabular-nums text-gray-900">
                    {exportProgress.loaded} / {exportProgress.total}
                  </span>
                </div>

                <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-[#E5EDF8]">
                  <div
                    className="rounded-full bg-[#2D6FE8] transition-all duration-500"
                    style={{
                      width: `${
                        exportProgress.total > 0
                          ? Math.min(
                              100,
                              (exportProgress.loaded /
                                exportProgress.total) *
                                100
                            )
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>

              {/* RECORD COUNTS */}

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#E8EEF6] bg-[#F8FAFD] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                    Items Fetched
                  </p>

                  <p className="mt-1 text-lg font-bold tabular-nums text-gray-900">
                    {numberFormat(exportProgress.fetchedItems)}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E8EEF6] bg-[#F8FAFD] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                    Total Items
                  </p>

                  <p className="mt-1 text-lg font-bold tabular-nums text-[#2D6FE8]">
                    {exportProgress.totalItems !== null
                      ? numberFormat(exportProgress.totalItems)
                      : "Calculating..."}
                  </p>
                </div>
              </div>

              {/* STATUS FOOTER */}

              <div
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-3 ${
                  exportProgress.percent >= 100
                    ? "bg-green-50"
                    : "bg-[#EAF3FF]"
                }`}
              >
                {exportProgress.percent >= 100 ? (
                  <Download
                    size={15}
                    className="shrink-0 text-green-700"
                  />
                ) : (
                  <Loader2
                    size={15}
                    className="shrink-0 animate-spin text-[#2D6FE8]"
                  />
                )}

                <p
                  className={`text-center text-[11px] font-medium ${
                    exportProgress.percent >= 100
                      ? "text-green-700"
                      : "text-[#1E40AF]"
                  }`}
                >
                  {exportProgress.percent >= 100
                    ? "Download completed successfully!"
                    : "Please don't refresh or close this page."}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductSalesReport;