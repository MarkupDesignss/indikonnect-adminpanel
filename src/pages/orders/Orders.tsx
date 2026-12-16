// src/pages/orders/Orders.tsx
import React, {
  useMemo,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { createPortal } from "react-dom";
import {
  FiSearch,
  FiChevronDown,
  FiChevronUp,
  FiFilter,
  FiChevronLeft,
  FiChevronRight,
  FiX,
  FiEye,
  FiTruck,
  FiPackage,
  FiUser,
  FiCalendar,
  FiMapPin,
  FiCheck,
  FiLoader,
  FiAlertCircle,
  FiSend,
  FiCheckCircle,
  FiFileText,
  FiDownload,
  FiMoreVertical,
  FiCreditCard,
  FiClock,
  FiRefreshCw,
  FiRotateCcw,
  FiEdit,
} from "react-icons/fi";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "react-hot-toast";
import { useNavigate, useLocation } from "react-router-dom";

import {
  orderApi,
  toApiAccountType,
  type OrderFilters,
  type OrderPagination,
  type OrderStats,
} from "../../api/endpoints/orders";
import orderInvoiceApi from "../../api/endpoints/orderInvoice";

import GlobalModal from "@/components/common/GlobalModal";
import { categoryApi } from "../../api/endpoints/category";
import brandsApi from "../../api/endpoints/brands";
import logoApi from "../../api/endpoints/logoApi";
import { moneyPaise, formatMoney, normalizeName, refundStatus, toNum, getRefundSummary, getLegacyInvoiceNumber } from "./orderMoney";
import { usePermissions } from "../../pages/permissions/usePermissions";
import PermissionLoadingState from "@/components/common/PermissionLoadingState";

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35 } },
};

const DEFAULT_LOGO_URL =
  "https://www.markupdesigns.net/indiekonnect/storage/logos/MmVFOudCiVU3Y8C0sf2gEEXna5jSKroCDj8xYMo0.png";

/* =====================================================
   STATUS HELPERS (shared by table + popup)
   ===================================================== */

const formatStatus = (status: string) => {
  if (!status) return "N/A";
  return status.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
};

const getStatusBadge = (status: string) => {
  switch (status?.toLowerCase() || "") {
    case "delivered":
    case "partial_delivered":
      return "border-[#2D6FE8]/25 bg-[#EAF3FF] text-[#2D6FE8]";
    case "cancelled":
      return "border-[#C23B32]/25 bg-[#EEF5FF] text-[#C23B32]";
    case "confirmed":
    case "processing":
    case "dispatched":
    case "shipped":
      return "border-[#2D6FE8]/30 bg-[#EAF3FF] text-[#2D6FE8]";
    case "pending":
    case "partial_return":
    case "partial_dispatched":
    case "partial_shipped":
    case "undelivered":
      return "border-[#F2C94C]/40 bg-[#FFF7D6] text-[#A16207]";
    default:
      return "border-[#D6E2F0] bg-[#F3F4F6] text-[#6B7280]";
  }
};

/** Light card border in the listing, same colour family as the status badge */
const getStatusCardBorder = (status: string) => {
  switch (status?.toLowerCase() || "") {
    case "confirmed":
      return "border-[#60A5FA]/60";
    case "delivered":
    case "partial_delivered":
    case "processing":
    case "dispatched":
    case "shipped":
      return "border-[#2D6FE8]/35";
    case "cancelled":
      return "border-[#C23B32]/40";
    case "pending":
    case "partial_return":
    case "partial_dispatched":
    case "partial_shipped":
    case "undelivered":
      return "border-[#F2C94C]/70";
    default:
      return "border-[#D6E2F0]";
  }
};

/** user.is_distributor = true means Distributor, whatever the order_type is */
const isDistributorUser = (user: any) =>
  [true, 1, "1", "true"].includes(user?.is_distributor);

/** true when the order was placed today (browser's local date) */
const isTodayOrder = (raw?: string | null) => {
  const date = raw ? parseApiDate(raw) : null;
  return Boolean(date) && toYMD(date as Date) === toYMD(new Date());
};

/* =====================================================
   SEARCH SETTINGS (API search + debounce)
   ===================================================== */

/** API search runs only after at least this many characters */
const MIN_SEARCH_CHARS = 2;
/** API call fires this many ms after typing stops */
const SEARCH_DEBOUNCE_MS = 500;

const PER_PAGE_OPTIONS = [10, 20, 50, 100];
const DEFAULT_PER_PAGE = 20;

/* =====================================================
   DATE HELPERS
   ===================================================== */

type DateRangeKey = "all" | "week" | "month" | "year" | "custom";

const DATE_RANGE_OPTIONS: { value: DateRangeKey; label: string }[] = [
  { value: "all", label: "All Time" },
  { value: "week", label: "This Week" },
  { value: "month", label: "This Month" },
  { value: "year", label: "This Year" },
  { value: "custom", label: "Custom Range" },
];

const pad2 = (n: number) => String(n).padStart(2, "0");
/** Date -> YYYY-MM-DD (local time) — the format the API expects */
const toYMD = (d: Date) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

/** "2026-11-30 19:43:12" (Safari-safe) -> Date */
const parseApiDate = (value?: string | null): Date | null => {
  if (!value) return null;
  const normalized = value.includes("T") ? value : value.trim().replace(" ", "T");
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const formatYMDLabel = (ymd?: string) => {
  if (!ymd) return "";
  const d = new Date(`${ymd}T00:00:00`);
  if (Number.isNaN(d.getTime())) return ymd;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

/** Preset -> { from, to } as YYYY-MM-DD strings (undefined = no bound) */
const getPresetRange = (
  key: DateRangeKey,
): { from?: string; to?: string } => {
  if (key === "all" || key === "custom") return {};
  const now = new Date();
  const start = new Date(now);
  if (key === "week") {
    const day = now.getDay(); // 0 = Sunday, Monday is the first day
    start.setDate(now.getDate() - (day === 0 ? 6 : day - 1));
  } else if (key === "month") {
    start.setDate(1);
  } else {
    start.setMonth(0, 1);
  }
  return { from: toYMD(start), to: toYMD(now) };
};

/* =====================================================
   API RESPONSE NORMALISERS
   ===================================================== */

type DashboardStats = OrderStats & { total_orders: number };

const normalizeStats = (body: any): DashboardStats | null => {
  const s = body?.stats ?? (body && "total_items" in body ? body : null);
  if (!s) return null;
  return {
    total_items: toNum(s.total_items),
    total_orders: toNum(s.total_orders),
    confirmed: toNum(s.confirmed),
    delivered: toNum(s.delivered),
    net_collections: toNum(s.net_collections),
  };
};

const normalizePagination = (
  body: any,
  count: number,
  page: number,
  perPage: number,
): OrderPagination => {
  const p = body?.pagination ?? body ?? {};
  const pp = toNum(p.per_page) || perPage;
  const total = p.total != null ? toNum(p.total) : count;
  const last = Math.max(1, toNum(p.last_page) || Math.ceil(total / pp) || 1);
  const cur = toNum(p.current_page) || page;
  return {
    current_page: cur,
    per_page: pp,
    total,
    last_page: last,
    from: count ? (p.from != null ? toNum(p.from) : (cur - 1) * pp + 1) : null,
    to: count ? (p.to != null ? toNum(p.to) : (cur - 1) * pp + count) : null,
    has_more: cur < last,
    next_page_url: p.next_page_url ?? null,
    prev_page_url: p.prev_page_url ?? null,
  };
};

const extractOrders = (body: any): any[] =>
  (Array.isArray(body?.data) ? body.data : [])
    .map((item: any) => item?.order ?? item)
    .filter((o: any) => o && typeof o === "object");

/* =====================================================
   SKELETON PRIMITIVES
   ===================================================== */

const SkeletonBlock: React.FC<{
  className?: string;
  style?: React.CSSProperties;
}> = ({ className = "", style }) => (
  <div
    style={style}
    className={`animate-pulse rounded-md bg-[#E5EDF7] ${className}`}
  />
);

/** Skeleton for one collapsed order card */
const TableRowSkeleton: React.FC = () => (
  <div className="rounded-2xl border border-[#DCE6F2] bg-white px-5 py-4 shadow-sm">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <SkeletonBlock className="h-9 w-9 rounded-xl" />
        <SkeletonBlock className="h-10 w-10 rounded-xl" />
        <div>
          <SkeletonBlock className="h-4 w-36" />
          <SkeletonBlock className="mt-1.5 h-3 w-64" />
        </div>
      </div>
      <div className="flex items-center gap-4">
        <SkeletonBlock className="h-8 w-28" />
        <SkeletonBlock className="h-8 w-20" />
        <SkeletonBlock className="h-8 w-8 rounded-lg" />
        <SkeletonBlock className="h-8 w-8 rounded-lg" />
      </div>
    </div>
  </div>
);

const MobileRowSkeleton: React.FC = () => (
  <div className="border-b border-[#2D6FE8]/10 bg-white p-4">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <SkeletonBlock className="h-4 w-24" />
        <SkeletonBlock className="mt-2 h-3 w-16" />
        <SkeletonBlock className="mt-1 h-3 w-28" />
      </div>
      <SkeletonBlock className="h-6 w-20 rounded-full" />
    </div>
    <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-[#2D6FE8]/10 bg-[#FAFBFF] p-3">
      <SkeletonBlock className="h-10 w-10 rounded-lg" />
      <div className="min-w-0 flex-1">
        <SkeletonBlock className="h-3 w-40" />
        <SkeletonBlock className="mt-1.5 h-2.5 w-28" />
      </div>
      <SkeletonBlock className="h-4 w-12" />
    </div>
  </div>
);

const StatCardSkeleton: React.FC = () => (
  <div className="relative min-h-[100px] overflow-hidden rounded-2xl border border-[#DCE6F2] bg-white p-5 shadow-sm">
    <SkeletonBlock className="absolute left-0 top-0 h-1 w-full" />
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0 flex-1">
        <SkeletonBlock className="h-2.5 w-24" />
        <SkeletonBlock className="mt-2.5 h-7 w-16" />
        <SkeletonBlock className="mt-1.5 h-3 w-32" />
      </div>
      <SkeletonBlock className="h-8 w-8 rounded-lg" />
    </div>
  </div>
);

/* =====================================================
   ICONS
   ===================================================== */

const ClipboardIcon = () => (
  <svg width="34" height="34" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M16 4H18C19.1046 4 20 4.89543 20 6V20C20 21.1046 19.1046 22 18 22H6C4.89543 22 4 21.1046 4 20V6C4 4.89543 4.89543 4 6 4H8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M15 2H9C8.44772 2 8 2.44772 8 3V5C8 5.55228 8.44772 6 9 6H15C15.5523 6 16 5.55228 16 5V3C16 2.44772 15.5523 2 15 2Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M8 13H16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M8 17H12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

const CheckCircleIcon = () => (
  <svg width="34" height="34" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.8" />
    <path d="M9 12L11.5 14.5L16 9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

const DollarIcon = () => (
  <svg width="34" height="34" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.8" />
    <path d="M8 8H16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M8 12H16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M8 16H16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

// =====================================================
// TYPES
// =====================================================

export interface OrderItem {
  id: string;
  invoiceNumber?: string;
  legacyInvoiceNumber?: string;
  invoice_number?: string;
  shipmentNumber?: string;
  productName: string;
  sku: string;
  quantity: number;
  price: string;
  total: string;
  status: string;
  image?: string;
  lineId?: number;
  orderReference?: string;
  itemReferenceId?: string;
  delivery_status?: string;
  unitPrice?: number;
  lineTotal?: number;
  productId?: number;
  isReturnable?: number;
  availableForReturn?: number;
  gstRate?: number;
  gstAmount?: number;
  categoryId?: number | string;
  brandId?: number | string;
  categoryName?: string;
  brandName?: string;
  is_cancel_return_allowed?: boolean;
  courier_tracking_id?: string;
  courierTrackingNumber?: string;
  shipping_details?: {
    courier_tracking_id?: string | null;
    courier_company?: string | null;
    delivery_notes?: string | null;
    courier_delivery_date?: string | null;
    status?: string | null;
  } | null;
  indiaPost?: IndiaPostOrderSummary | null;
  invoice?: { id: number; invoice_number: string } | null;
}

export interface IndiaPostOrderSummary {
  shipment_id: number | null;
  order_id?: number;
  order_reference?: string;
  order_line_id?: number;
  courier: string;
  awb: string;
  booking_status: string;
  tracking_status: string;
  provider_accepted: boolean;
  provider_batch_id: string | null;
  latest_event: string | null;
  latest_event_code: string | null;
  latest_event_at: string | null;
  tracking_source: "stored_tracking" | "webhook" | "allocation";
  local_record_updated_at: string | null;
}

// Never inherit an AWB from the parent order or another product.
function verifiedItemIndiaPost(
  parent: any,
  item: any,
): IndiaPostOrderSummary | null {
  const info = item?.indiapost;
  const oid = Number(parent?.id);
  const lid = Number(item?.line_id);
  const ref = parent?.order_reference;
  if (
    !info ||
    !Number.isSafeInteger(oid) ||
    oid <= 0 ||
    !Number.isSafeInteger(lid) ||
    lid <= 0 ||
    (item.order_id != null && Number(item.order_id) !== oid) ||
    (item.order_reference != null && item.order_reference !== ref) ||
    typeof ref !== "string" ||
    !ref ||
    Number(info.order_id) !== oid ||
    info.order_reference !== ref ||
    Number(info.order_line_id) !== lid ||
    typeof info.awb !== "string" ||
    !/^[A-Z]{2}\d{9}IN$/.test(info.awb)
  )
    return null;
  return info;
}

function itemTrackingNumber(parent: any, item: any): string | undefined {
  const info = verifiedItemIndiaPost(parent, item);
  if (info) return info.awb;

  const manual =
    item?.courier_tracking_id ?? item?.shipping_details?.courier_tracking_id;

  if (
    typeof manual !== "string" ||
    !manual.trim() ||
    /^[A-Z]{2}\d{9}IN$/i.test(manual.trim())
  ) {
    return undefined;
  }
  return manual.trim();
}

function indiaPostStatus(info: IndiaPostOrderSummary): string {
  const status = info.tracking_status || info.booking_status || "pending";
  if (status === "submitted") return "Booking submitted";
  if (status === "allocated") return "AWB assigned";
  if (["unknown", "submitting", "needs_reconciliation"].includes(status))
    return "Needs reconciliation";
  return status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export interface Order {
  id: string;
  date: string;
  customer: string;
  customerName: string;
  total: string;
  paymentStatus: string;
  orderStatus: string;
  items?: OrderItem[];
  shippingAddress?: string;
  trackingNumber?: string;
  orderType: string;
  isDistributor?: boolean;
  amountPaid: number;
  refundAmount?: number | null;
  netPaidAmount?: number | null;
  hasRefund?: boolean;
  refundDataMissing?: boolean;
  subtotal: number;
  totalGst: number;
  shippingCharge: number;
  userId: number;
  userEmail: string;
  userPhone: string;
  orderId?: number;
  orderReference?: string;
  totalPayable?: number;
  shippingAddressFull?: string;
  courierCompany?: string;
  courierTrackingNumber?: string;
  courierDeliveryDate?: string;
  shippingDetails?: any;
  indiaPost?: IndiaPostOrderSummary | null;
  paymentGateway?: string;
  gatewayTransactionId?: string;
  categoryId?: number | string;
  brandId?: number | string;
  /** Raw DB date */
  orderDateRaw?: string | null;
}

/** One order with its items nested inside */
type OrderGroup = Order & { items: OrderItem[] };

interface ModalLoaderProps {
  message?: string;
  icon?: React.ReactNode;
}

const ModalLoader: React.FC<ModalLoaderProps> = ({
  message = "Loading...",
  icon,
}) => (
  <div className="flex min-h-[230px] flex-col items-center justify-center p-8">
    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#2D6FE8]">
      {icon || <FiLoader size={27} className="animate-spin" />}
    </div>
    <p className="mt-4 text-sm font-semibold text-[#111827]">{message}</p>
    <p className="mt-1 text-xs text-[#111827]">
      Please wait while the information is loaded.
    </p>
  </div>
);

interface ModalErrorProps {
  error?: string;
  onClose?: () => void;
  defaultMessage?: string;
}

const ModalError: React.FC<ModalErrorProps> = ({
  error,
  onClose,
  defaultMessage = "Something went wrong",
}) => (
  <div className="flex min-h-[230px] flex-col items-center justify-center p-8 text-center">
    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF5FF] text-[#C23B32]">
      <FiAlertCircle size={27} />
    </div>
    <p className="mt-4 text-sm font-semibold text-[#C23B32]">
      {error || defaultMessage}
    </p>
    {onClose && (
      <button
        type="button"
        onClick={onClose}
        className="mt-6 rounded-xl bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] px-6 py-2.5 text-sm font-bold text-white shadow-[0_8px_18px_-8px_rgba(45,111,232,0.5)] transition hover:-translate-y-0.5"
      >
        Close
      </button>
    )}
  </div>
);

// =====================================================
// CUSTOM SELECT (portal based – always on top of the UI)
// =====================================================

interface CustomSelectOption {
  value: string;
  label: string;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: CustomSelectOption[];
  placeholder?: string;
  icon?: React.ReactNode;
  className?: string;
  size?: "sm" | "md";
}

const CustomSelect: React.FC<CustomSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = "Select",
  icon,
  className = "",
  size = "sm",
}) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
    placement: "above" | "below";
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const selected = options.find((o) => o.value === value);

  const computePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const pad = 12;
    const gap = 6;
    const desiredHeight = Math.min(
      280,
      (panelRef.current?.scrollHeight || options.length * 36 + 8) + 2,
    );

    const spaceBelow = window.innerHeight - rect.bottom - pad;
    const spaceAbove = rect.top - pad;
    const placement: "above" | "below" =
      spaceBelow >= Math.min(desiredHeight, 160) || spaceBelow >= spaceAbove
        ? "below"
        : "above";

    const maxHeight = Math.max(
      120,
      Math.min(
        desiredHeight,
        (placement === "below" ? spaceBelow : spaceAbove) - gap,
      ),
    );

    const width = Math.max(rect.width, 180);
    const left = Math.max(
      pad,
      Math.min(rect.left, window.innerWidth - width - pad),
    );
    const top =
      placement === "below"
        ? rect.bottom + gap
        : Math.max(pad, rect.top - maxHeight - gap);

    setPos({ top, left, width, maxHeight, placement });
  }, [options.length]);

  const toggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    computePosition();
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;

    computePosition();

    const onScrollOrResize = (e: Event) => {
      if (
        panelRef.current &&
        e.target instanceof Node &&
        panelRef.current.contains(e.target)
      ) {
        return;
      }
      if (!triggerRef.current?.isConnected) {
        setOpen(false);
        return;
      }
      computePosition();
    };

    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        (triggerRef.current?.contains(target) ||
          panelRef.current?.contains(target))
      ) {
        return;
      }
      setOpen(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, computePosition]);

  const triggerSize =
    size === "md"
      ? "px-4 pr-10 text-sm"
      : `${icon ? "pl-8" : "pl-3"} pr-8 text-xs`;

  return (
    <div className={`relative ${className}`}>
      {icon && (
        <span className="pointer-events-none absolute left-3 top-1/2 z-[1] -translate-y-1/2 text-[#2D6FE8]">
          {icon}
        </span>
      )}

      <button
        ref={triggerRef}
        type="button"
        onClick={toggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex h-11 w-full cursor-pointer items-center rounded-xl border bg-[#F4F8FD] text-left text-[#111827] outline-none transition-all ${triggerSize} ${open
          ? "border-[#2D6FE8] bg-white ring-2 ring-[#2D6FE8]/15"
          : "border-[#D6E2F0] hover:border-[#2D6FE8]/40"
          }`}
      >
        <span className="block truncate">{selected?.label ?? placeholder}</span>
      </button>

      <FiChevronDown
        size={size === "md" ? 16 : 14}
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-[#9CA3AF] transition-transform duration-200 ${size === "md" ? "right-3" : "right-2.5"
          } ${open ? "rotate-180 text-[#2D6FE8]" : ""}`}
      />

      {open &&
        pos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={panelRef}
            role="listbox"
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              width: pos.width,
              maxHeight: pos.maxHeight,
              zIndex: 2147483000,
              transformOrigin:
                pos.placement === "above" ? "bottom left" : "top left",
            }}
            className="custom-select-portal overflow-y-auto rounded-xl border border-[#DCE6F2] bg-white py-1 shadow-[0_18px_40px_-12px_rgba(30,58,138,0.35)]"
          >
            {options.map((opt) => {
              const isActive = opt.value === value;
              return (
                <button
                  key={opt.value || "__all"}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                  className={`flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left transition ${size === "md" ? "text-sm" : "text-xs"
                    } ${isActive
                      ? "bg-[#EAF3FF] font-semibold text-[#2D6FE8]"
                      : "text-[#111827] hover:bg-[#F4F8FD] hover:text-[#2D6FE8]"
                    }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isActive && <FiCheck size={13} className="shrink-0" />}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
};

// =====================================================
// VIEW ORDER POPUP
// =====================================================

interface ViewOrderPopupProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: string | null;
  orderData?: any;
  onViewInvoice?: (orderId: number, itemId?: number) => void;
}

const normalizeOrderDetailsPayload = (raw: any) => {
  if (!raw) return null;
  let data = raw?.data ?? raw;
  if (Array.isArray(data)) data = data[0];
  if (data?.order && typeof data.order === "object") data = data.order;
  if (Array.isArray(data)) data = data[0]?.order || data[0];
  return data && typeof data === "object" ? data : null;
};

/**
 * delivery_notes can be plain text or a raw JSON string from the legacy system.
 * JSON is converted into readable label/value rows, text is returned as-is.
 */
type ParsedDeliveryNotes =
  | { kind: "text"; text: string }
  | {
    kind: "legacy";
    rows: { label: string; value: string; wide?: boolean }[];
  };

const parseDeliveryNotes = (raw: unknown): ParsedDeliveryNotes => {
  const text = String(raw ?? "").trim();
  if (!text.startsWith("{")) return { kind: "text", text };

  try {
    const parsed = JSON.parse(text);
    const d = parsed?.legacy_delivery;
    const li = parsed?.legacy_delivery_item;
    if (!d && !li) return { kind: "text", text };

    const fmtDateTime = (v: unknown) => {
      if (!v) return "";
      const dt = parseApiDate(String(v));
      if (!dt) return String(v);
      return dt.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    };

    const candidates: { label: string; value: unknown; wide?: boolean }[] = [
      { label: "Shipment Status", value: d?.shipment_status },
      { label: "Shipment Date", value: fmtDateTime(d?.shipment_date) },
      { label: "Carrier", value: d?.carrier_name },
      { label: "Invoice No.", value: d?.invoice_number },
      { label: "Invoice Date", value: fmtDateTime(d?.invoice_date) },
      { label: "E-way Bill", value: d?.eway_bill_number },
      { label: "Contact Person", value: d?.delivery_contact_person },
      { label: "Contact Phone", value: d?.delivery_contact_phone },
      { label: "Item", value: li?.item_name, wide: true },
      { label: "SKU", value: li?.product_code_sku },
      { label: "Quantity", value: li?.quantity },
      { label: "Delivery Address", value: d?.delivery_address, wide: true },
    ];

    const rows = candidates
      .filter((c) => c.value !== null && c.value !== undefined && c.value !== "")
      .map((c) => ({ label: c.label, value: String(c.value), wide: c.wide }));

    return rows.length > 0 ? { kind: "legacy", rows } : { kind: "text", text };
  } catch {
    return { kind: "text", text };
  }
};

/** Refund boxes shown in the "Items" and "Payment" tabs */
const RefundBlock: React.FC<{ refund: ReturnType<typeof getRefundSummary> }> = ({
  refund,
}) => {
  if (!refund.hasRefund) return null;
  return (
    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="rounded-xl border border-[#DCE6F2] bg-white p-3">
        <p className="text-xs text-[#6B7280]">Actual Refund Amount</p>
        <p className="mt-1 font-bold text-[#C23B32]">
          {refund.refundAmount === null
            ? "Not available"
            : formatMoney(refund.refundAmount)}
        </p>
      </div>
      <div className="rounded-xl border border-[#DCE6F2] bg-white p-3">
        <p className="text-xs text-[#6B7280]">Net Amount Retained</p>
        <p className="mt-1 font-bold text-[#111827]">
          {refund.netAmount === null
            ? "Not available"
            : formatMoney(refund.netAmount)}
        </p>
      </div>
      {refund.missing && (
        <p className="text-xs text-[#A16207] sm:col-span-2">
          Actual refund details are missing or incomplete in the API. No
          estimated amount is used.
        </p>
      )}
    </div>
  );
};

type TimelineEventDefinition = {
  key: string;
  title: string;
  description: string;
  category: "order" | "shipping" | "cancel" | "return" | "buyback";
};

const TIMELINE_EVENTS: TimelineEventDefinition[] = [
  { key: "order_placed", title: "Order Placed", description: "The order was successfully placed.", category: "order" },
  { key: "order_confirmed", title: "Order Confirmed", description: "The order was confirmed successfully.", category: "order" },
  { key: "dispatched_at", title: "Dispatched", description: "The order was handed over for dispatch.", category: "shipping" },
  { key: "shipped_at", title: "Shipped", description: "The shipment was marked as shipped.", category: "shipping" },
  { key: "delivered_at", title: "Delivered", description: "The order was marked as delivered.", category: "shipping" },
  { key: "cancelled_at", title: "Order Cancelled", description: "The order cancellation was recorded.", category: "cancel" },
  { key: "return_requested_at", title: "Return Requested", description: "A return request was submitted.", category: "return" },
  { key: "return_approved_at", title: "Return Approved", description: "The return request was approved.", category: "return" },
  { key: "return_rejected_at", title: "Return Rejected", description: "The return request was rejected.", category: "return" },
  { key: "return_completed_at", title: "Return Completed", description: "The return process was completed.", category: "return" },
  { key: "buyback_requested_at", title: "Buyback Requested", description: "A buyback request was submitted.", category: "buyback" },
  { key: "buyback_approved_at", title: "Buyback Approved", description: "The buyback request was approved.", category: "buyback" },
  { key: "buyback_rejected_at", title: "Buyback Rejected", description: "The buyback request was rejected.", category: "buyback" },
  { key: "buyback_refunded_at", title: "Buyback Refund Processed", description: "The buyback refund was processed.", category: "buyback" },
];

const formatTimelineDateTime = (value: string) => {
  const parsedDate = parseApiDate(value);
  if (!parsedDate) return value || "Date unavailable";
  return parsedDate.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
};

const ViewOrderPopup: React.FC<ViewOrderPopupProps> = ({
  isOpen,
  onClose,
  orderId,
  orderData,
  onViewInvoice,
}) => {
  const [activeTab, setActiveTab] = useState<
    "items" | "details" | "tracking" | "payment"
  >("items");
  const [orderDetails, setOrderDetails] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchOrderDetails = useCallback(
    async (id: string, silent = false) => {
      if (silent) setRefreshing(true);
      else {
        setLoading(true);
        setError(null);
      }

      try {
        const initial = normalizeOrderDetailsPayload(orderData);
        const initialId = Number(initial?.id);
        const numericId =
          Number.isSafeInteger(initialId) &&
            initialId > 0 &&
            (String(initial.order_reference) === id || String(initialId) === id)
            ? String(initialId)
            : id;
        const response = await orderApi.getOrderDetails(numericId);
        const payload = response?.data?.data ?? response?.data ?? response;
        const data = normalizeOrderDetailsPayload(payload);

        if (
          data &&
          (!initial ||
            (Number(data.id) === Number(initial.id) &&
              data.order_reference === initial.order_reference))
        ) {
          const originalItems = Array.isArray(initial?.items) ? initial.items : [];
          const mergedItems = Array.isArray(data.items)
            ? data.items.map((item: any) => {
              const old = originalItems.find(
                (x: any) => Number(x.line_id) === Number(item.line_id),
              );
              if (!old) return item;
              return {
                ...item,
                courier_tracking_id:
                  item.courier_tracking_id ??
                  (item.indiapost
                    ? undefined
                    : itemTrackingNumber(initial, { ...old, indiapost: null })),
                shipping_details: item.shipping_details ?? old.shipping_details,
                invoice: item.invoice === undefined ? old.invoice : item.invoice,
              };
            })
            : data.items;
          setOrderDetails({
            ...initial,
            ...data,
            items: mergedItems ?? initial?.items,
            returns: data.returns ?? initial?.returns,
          });
          setLastRefreshedAt(new Date());
        } else if (!silent) {
          setError("No data received from API");
        }
      } catch (err: any) {
        console.error("API Error:", err);
        if (!silent) {
          setError(
            err?.response?.data?.message ||
            err?.message ||
            "An error occurred while fetching order details",
          );
        }
      } finally {
        if (silent) setRefreshing(false);
        else setLoading(false);
      }
    },
    [orderData],
  );

  useEffect(() => {
    if (!isOpen || !orderId) return;
    const initialData = normalizeOrderDetailsPayload(orderData);
    if (initialData) {
      setOrderDetails(initialData);
      setLoading(false);
      setError(null);
      fetchOrderDetails(orderId, true);
    } else {
      setOrderDetails(null);
      fetchOrderDetails(orderId);
    }
    setActiveTab("items");
  }, [isOpen, orderId, orderData, fetchOrderDetails]);

  useEffect(() => {
    if (!isOpen || !orderId) return;
    const refreshTimer = window.setInterval(() => {
      fetchOrderDetails(orderId, true);
    }, 30000);
    return () => window.clearInterval(refreshTimer);
  }, [isOpen, orderId, fetchOrderDetails]);

  if (!isOpen) return null;

  if (loading) {
    return (
      <GlobalModal isOpen={isOpen} onClose={onClose} closeOnOverlayClick={false}>
        <div className="w-full max-w-5xl overflow-hidden rounded-2xl border border-[#DCE6F2] bg-white shadow-2xl">
          <div className="h-1 w-full bg-gradient-to-r from-[#2D6FE8] via-[#5A95F6] to-[#8BB7FF]" />
          <ModalLoader message="Loading order details..." />
        </div>
      </GlobalModal>
    );
  }

  if (error || !orderDetails) {
    return (
      <GlobalModal isOpen={isOpen} onClose={onClose} closeOnOverlayClick={false}>
        <div className="w-full max-w-5xl overflow-hidden rounded-2xl border border-[#DCE6F2] bg-white shadow-2xl">
          <div className="h-1 w-full bg-gradient-to-r from-[#2D6FE8] via-[#5A95F6] to-[#8BB7FF]" />
          <ModalError error={error || "Order not found"} onClose={onClose} />
        </div>
      </GlobalModal>
    );
  }

  const {
    user,
    items,
    payment,
    delivery_address,
    order_status,
    order_reference,
    order_date,
    shipping_address,
    shipping_details,
    payment_gateway,
    gateway_transaction_id,
    amount_paid,
    payment_status,
  } = orderDetails;

  const subtotal = orderDetails.subtotal || 0;
  const shippingCharge = orderDetails.shipping_charge || 0;
  const totalGst = orderDetails.total_gst || 0;
  const totalPayable = orderDetails.total_payable || 0;
  const refund = getRefundSummary(orderDetails);
  const inr = (v: unknown) => `₹${Number(v || 0).toLocaleString("en-IN")}`;

  const formatDate = (dateStr: string) => {
    const date = parseApiDate(dateStr);
    if (!date) return "N/A";
    return date.toLocaleDateString("en-IN", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const rawTimelineItems = Array.isArray(items) ? items : [];
  const timelineSourceItems =
    rawTimelineItems.length > 0
      ? rawTimelineItems
      : [
        {
          timeline: orderDetails?.timeline || {},
          order_date,
          confirmed_date: orderDetails?.confirmed_date,
          product_name: "Order",
        },
      ];

  const timelineEventMap = new Map<
    string,
    {
      key: string;
      title: string;
      description: string;
      category: TimelineEventDefinition["category"];
      timestamp: string;
      sortAt: number;
      itemNames: string[];
      sequence: number;
    }
  >();

  timelineSourceItems.forEach((item: any) => {
    const itemTimeline = item?.timeline || {};
    const itemName = String(
      item?.product_name || item?.name || item?.item_reference_id || "Order",
    );

    const eventValues: Record<string, any> = {
      ...itemTimeline,
      order_placed:
        itemTimeline.order_placed ||
        item?.order_date ||
        orderDetails?.order_date ||
        order_date,
      order_confirmed:
        itemTimeline.order_confirmed ||
        item?.confirmed_date ||
        orderDetails?.confirmed_date,
    };

    TIMELINE_EVENTS.forEach((definition, sequence) => {
      const timestamp = eventValues[definition.key];
      const parsedDate = parseApiDate(typeof timestamp === "string" ? timestamp : null);
      if (!parsedDate) return;

      const eventId = `${definition.key}_${parsedDate.getTime()}`;
      const existingEvent = timelineEventMap.get(eventId);

      if (existingEvent) {
        if (!existingEvent.itemNames.includes(itemName)) {
          existingEvent.itemNames.push(itemName);
        }
        return;
      }

      timelineEventMap.set(eventId, {
        ...definition,
        timestamp: String(timestamp),
        sortAt: parsedDate.getTime(),
        itemNames: [itemName],
        sequence,
      });
    });
  });

  const timelineEvents = Array.from(timelineEventMap.values()).sort(
    (a, b) => a.sortAt - b.sortAt || a.sequence - b.sequence,
  );

  const returnWindowMap = new Map<number, { timestamp: string; itemNames: string[] }>();
  timelineSourceItems.forEach((item: any) => {
    const returnUntil = item?.timeline?.return_applicable_till;
    const parsedDate = parseApiDate(returnUntil);
    if (!parsedDate) return;

    const key = parsedDate.getTime();
    const existingWindow = returnWindowMap.get(key);
    const itemName = String(
      item?.product_name || item?.name || item?.item_reference_id || "Order",
    );

    if (existingWindow) {
      if (!existingWindow.itemNames.includes(itemName)) {
        existingWindow.itemNames.push(itemName);
      }
    } else {
      returnWindowMap.set(key, {
        timestamp: String(returnUntil),
        itemNames: [itemName],
      });
    }
  });

  const returnWindows = Array.from(returnWindowMap.values()).sort(
    (a, b) =>
      (parseApiDate(a.timestamp)?.getTime() || 0) -
      (parseApiDate(b.timestamp)?.getTime() || 0),
  );

  const timelineCurrentStatus =
    order_status ||
    rawTimelineItems[0]?.delivery_status ||
    rawTimelineItems[0]?.return_status ||
    "pending";

  const uiItems: OrderItem[] = (items || []).map((item: any) => ({
    id: String(item.line_id || ""),
    lineId: item.line_id,
    orderReference: item.order_reference || orderDetails?.order_reference || "N/A",
    itemReferenceId: item.item_reference_id || "N/A",
    productName: item.product_name || "N/A",
    categoryName: item.category_name || undefined,
    brandName: item.brand_name || undefined,
    sku: item.product_code || "N/A",
    quantity: item.quantity || 0,
    price: inr(item.unit_price),
    total: inr(item.line_total),
    unitPrice: item.unit_price || 0,
    lineTotal: item.line_total || 0,
    status: formatStatus(item.delivery_status || "pending"),
    delivery_status: item.delivery_status || "pending",
    image: item.primary_image || undefined,
    productId: item.product_id,
    isReturnable: item.is_returnable,
    availableForReturn: item.available_for_return,
    gstRate: item.gst_rate,
    gstAmount: item.gst_amount,
    is_cancel_return_allowed: Boolean(item.is_cancel_return_allowed),
    indiaPost: verifiedItemIndiaPost(orderDetails, item),
    courier_tracking_id: itemTrackingNumber(orderDetails, item),
    courierTrackingNumber: itemTrackingNumber(orderDetails, item),
    legacyInvoiceNumber: getLegacyInvoiceNumber(item),
    invoiceNumber: item.invoice?.invoice_number || undefined,
    invoice_number: item.invoice?.invoice_number || undefined,
  }));

  const addr = delivery_address || shipping_address || null;
  const trackingInfo =
    Array.isArray(items) && items.length === 1
      ? items[0].shipping_details || shipping_details
      : null;
  const indiaPostItems = uiItems.filter((item) => item.indiaPost);
  const isDistributor =
    isDistributorUser(orderDetails?.user) ||
    isDistributorUser(normalizeOrderDetailsPayload(orderData)?.user);
  const isRetail = !isDistributor && orderDetails?.order_type === "retail";

  const tabs: {
    key: typeof activeTab;
    label: string;
    icon: React.ReactNode;
  }[] = [
      { key: "items", label: `Items (${items?.length || 0})`, icon: <FiPackage size={13} /> },
      {
        key: "details",
        label: isRetail ? "Customer Details" : "Distributor Details",
        icon: <FiUser size={13} />,
      },
      { key: "tracking", label: "Tracking", icon: <FiTruck size={13} /> },
      { key: "payment", label: "Payment", icon: <FiCreditCard size={13} /> },
    ];

  const itemHeaders: { label: string; align: string }[] = [
    { label: "#", align: "text-left" },
    { label: "Item Ref", align: "text-left" },
    { label: "Product", align: "text-left" },
    { label: "SKU", align: "text-left" },
    { label: "Qty", align: "text-center" },
    { label: "Price", align: "text-right" },
    { label: "Total", align: "text-right" },
    { label: "Tracking", align: "text-left" },
    { label: "Status", align: "text-center" },
    { label: "Invoice", align: "text-center" },
  ];

  const infoRows: { label: string; value: React.ReactNode }[] = [
    { label: "Name", value: user?.name || "N/A" },
    { label: "Email", value: user?.email || "N/A" },
    { label: "Phone", value: user?.phone || "N/A" },
    {
      label: "Order Type",
      value: (
        <span className="capitalize text-[#2D6FE8]">
          {isDistributor
            ? "Distributor"
            : isRetail ? "Customer" : orderDetails?.order_type || "N/A"}
        </span>
      ),
    },
  ];

  return (
    <GlobalModal isOpen={isOpen} onClose={onClose} closeOnOverlayClick={false}>
      <div className="w-full max-w-5xl overflow-hidden rounded-2xl border border-[#DCE6F2] bg-white shadow-2xl">
        <div className="h-1 w-full bg-gradient-to-r from-[#2D6FE8] via-[#5A95F6] to-[#8BB7FF]" />

        <div className="sticky top-0 z-10 border-b border-[#2D6FE8]/10 bg-white/95 px-6 py-3 backdrop-blur-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="mb-1 flex items-center gap-2">
                <div className="h-1.5 w-1.5 rounded-full bg-[#2D6FE8]" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#2D6FE8]">
                  Order Management
                </span>
              </div>
              <h2 className="flex items-center gap-2 text-xl font-bold text-[#111827]">
                <FiPackage className="text-[#2D6FE8]" />
                Order Details
              </h2>
              <p className="mt-1 text-sm text-[#111827]">
                {order_reference || "N/A"} • {formatDate(order_date)}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#2D6FE8]/15 bg-[#F4F8FD] text-[#2D6FE8] transition hover:border-[#2D6FE8]/30 hover:bg-[#EAF3FF]"
            >
              <FiX size={19} />
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all ${activeTab === tab.key
                  ? "bg-gradient-to-r from-[#4F8FF7] to-[#2D6FE8] text-white shadow-[0_6px_14px_-6px_rgba(45,111,232,0.5)]"
                  : "bg-[#F4F8FD] text-[#111827] hover:bg-[#EAF3FF] hover:text-[#2D6FE8]"
                  }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-[calc(95vh-190px)] overflow-y-auto overflow-x-hidden p-5 sm:p-6">
          {/* ---------------- ITEMS ---------------- */}
          {activeTab === "items" && (
            <div className="space-y-5">
              <div className="overflow-hidden rounded-2xl border border-[#2D6FE8]/15">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1000px] border-collapse">
                    <thead>
                      <tr className="bg-[#4F8FF7]">
                        {itemHeaders.map((h) => (
                          <th
                            key={h.label}
                            className={`whitespace-nowrap px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-white ${h.align}`}
                          >
                            {h.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {uiItems.length > 0 ? (
                        uiItems.map((item, idx) => {
                          const hasInvoice = Boolean(item.invoiceNumber);
                          return (
                            <tr
                              key={item.id}
                              className="border-b border-[#2D6FE8]/10 transition hover:bg-[#FAFBFF]"
                            >
                              <td className="px-3 py-3 text-xs text-[#2D6FE8]">{idx + 1}</td>
                              <td className="px-3 py-3">
                                <span className="inline-flex whitespace-nowrap rounded-lg bg-[#EAF3FF] px-2 py-1 text-[10px] font-bold tracking-wide text-[#2D6FE8]">
                                  {item.itemReferenceId || "N/A"}
                                </span>
                              </td>
                              <td className="px-3 py-3">
                                <div className="flex items-center gap-2.5">
                                  {item.image ? (
                                    <img
                                      src={item.image}
                                      alt={item.productName}
                                      className="h-8 w-8 flex-shrink-0 rounded-lg border border-[#2D6FE8]/15 object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[#EAF3FF] text-[#2D6FE8]">
                                      <FiPackage size={13} />
                                    </div>
                                  )}
                                  <div className="min-w-0 max-w-[220px]">
                                    <p title={item.productName} className="truncate text-xs leading-4 text-[#111827]">
                                      {item.productName}
                                    </p>
                                    {(item.categoryName || item.brandName) && (
                                      <div className="mt-0.5 space-y-0.5 text-[10px] leading-3.5 text-[#4B5563]">
                                        {item.categoryName && (
                                          <p className="truncate" title={item.categoryName}>
                                            <span className="font-medium text-[#374151]">Category:</span>{" "}
                                            {item.categoryName}
                                          </p>
                                        )}
                                        {item.brandName && (
                                          <p className="truncate" title={item.brandName}>
                                            <span className="font-medium text-[#374151]">Brand:</span>{" "}
                                            {item.brandName}
                                          </p>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="px-3 py-3">
                                <span className="inline-flex whitespace-nowrap rounded-lg bg-[#F4F8FD] px-2 py-1 text-[11px] font-semibold text-[#111827]">
                                  {item.sku}
                                </span>
                              </td>
                              <td className="px-3 py-3 text-center text-xs text-[#111827]">{item.quantity}</td>
                              <td className="whitespace-nowrap px-3 py-3 text-right text-xs text-[#111827]">{item.price}</td>
                              <td className="whitespace-nowrap px-3 py-3 text-right text-xs font-bold text-[#111827]">{item.total}</td>
                              <td className="px-3 py-3">
                                {item.courier_tracking_id ? (
                                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#EAF3FF] px-2 py-1 text-[10px] font-bold text-[#2D6FE8]">
                                    <FiTruck size={11} />
                                    {item.courier_tracking_id}
                                  </span>
                                ) : (
                                  <span className="text-xs text-[#6B7280]">—</span>
                                )}
                              </td>
                              <td className="px-3 py-3 text-center">
                                <span
                                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-bold ${getStatusBadge(item.delivery_status || item.status)}`}
                                >
                                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                  {formatStatus(item.delivery_status || item.status)}
                                </span>
                              </td>
                              <td className="px-3 py-3 text-center">
                                {hasInvoice && orderDetails?.id && onViewInvoice && (
                                  <button
                                    type="button"
                                    onClick={() => onViewInvoice(orderDetails.id, item.lineId)}
                                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#EAF3FF] px-3 py-1.5 text-[11px] font-bold text-[#2D6FE8] transition hover:bg-[#2D6FE8] hover:text-white"
                                  >
                                    <FiFileText size={13} />
                                    {item.invoiceNumber || "Invoice"}
                                  </button>
                                )}
                                {!hasInvoice && item.legacyInvoiceNumber && (
                                  <span
                                    className="text-[11px] text-[#6B7280]"
                                    title="Legacy invoice reference; PDF not available from current API"
                                  >
                                    {item.legacyInvoiceNumber} (Legacy)
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={10} className="px-4 py-8 text-center text-sm text-[#6B7280]">
                            No items found in this order
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="relative overflow-hidden rounded-2xl border border-[#2D6FE8]/15 bg-[#F4F8FD] p-5">
                <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full border border-[#2D6FE8]/20" />
                <div className="mb-4 flex items-center gap-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-[#2D6FE8]" />
                  <h4 className="text-sm font-bold text-[#111827]">Order Summary</h4>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { label: "Subtotal", value: subtotal },
                    { label: "Shipping", value: shippingCharge },
                    { label: "Tax (GST)", value: totalGst },
                  ].map((s) => (
                    <div key={s.label} className="rounded-xl border border-[#2D6FE8]/10 bg-white p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6B7280]">{s.label}</p>
                      <p className="mt-1 text-base font-bold text-[#111827]">{inr(s.value)}</p>
                    </div>
                  ))}
                  <div className="rounded-xl border border-[#2D6FE8]/20 bg-gradient-to-br from-[#EAF3FF] to-[#DBEAFE] p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-[#2D6FE8]">Total Payable</p>
                    <p className="mt-1 text-xl font-bold text-[#1E40AF]">{inr(totalPayable)}</p>
                  </div>
                </div>
                <RefundBlock refund={refund} />
              </div>
            </div>
          )}

          {/* ---------------- DETAILS ---------------- */}
          {activeTab === "details" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-[#2D6FE8]/10 bg-[#F4F8FD] p-5">
                  <div className="mb-4 flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#2D6FE8]">
                      <FiUser size={17} />
                    </div>
                    <h4 className="font-bold text-[#111827]">
                      {isRetail ? "Customer Information" : "Distributor Information"}
                    </h4>
                  </div>
                  <div className="space-y-3">
                    {infoRows.map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between gap-3 border-b border-[#2D6FE8]/10 pb-2.5"
                      >
                        <span className="text-xs text-[#6B7280]">{row.label}</span>
                        <span className="max-w-[65%] truncate text-right text-sm font-semibold text-[#111827]">
                          {row.value}
                        </span>
                      </div>
                    ))}
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-[#6B7280]">Payment Status</span>
                      <span className="rounded-full border border-[#2D6FE8]/20 bg-white px-2.5 py-1 text-xs font-bold capitalize text-[#2D6FE8]">
                        {payment?.payment_status || orderDetails?.payment_status || "N/A"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#2D6FE8]/10 bg-[#F4F8FD] p-5">
                  <div className="mb-4 flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#2D6FE8]">
                      <FiMapPin size={17} />
                    </div>
                    <h4 className="font-bold text-[#111827]">Shipping Address</h4>
                  </div>
                  {addr ? (
                    <>
                      <p className="text-sm leading-6 text-[#111827]">
                        {addr.full_address || "No address provided"}
                      </p>
                      <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-[#2D6FE8]/10 bg-white p-3 text-xs">
                        {[
                          ["Address Line 1", addr.address_line_1],
                          ["Address Line 2", addr.address_line_2],
                          ["City", addr.city],
                          ["State", addr.state],
                          ["Country", addr.country],
                          ["Pincode", addr.postal_code || addr.pincode],
                        ].map(([label, val]) => (
                          <div key={label as string}>
                            <span className="text-[#6B7280]">{label}:</span>
                            <span className="ml-1 font-semibold text-[#111827]">{val || "N/A"}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-[#6B7280]">No address provided</p>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-[#2D6FE8]/10 bg-[#F4F8FD] p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#2D6FE8]">
                      <FiCalendar size={17} />
                    </div>
                    <div>
                      <h4 className="font-bold text-[#111827]">Order Timeline</h4>
                      <p className="mt-0.5 text-[11px] text-[#6B7280]">
                        All recorded milestones in chronological order
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2D6FE8]/15 bg-white px-2.5 py-1 text-[10px] font-semibold text-[#2D6FE8]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#2D6FE8]" />
                      Auto refresh: 30 sec
                    </span>
                    <button
                      type="button"
                      onClick={() => orderId && fetchOrderDetails(orderId, true)}
                      disabled={refreshing || !orderId}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#2D6FE8]/20 bg-white px-3 py-1.5 text-[11px] font-bold text-[#2D6FE8] transition hover:bg-[#EAF3FF] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {refreshing ? <FiLoader size={12} className="animate-spin" /> : <FiRefreshCw size={12} />}
                      {refreshing ? "Refreshing..." : "Refresh"}
                    </button>
                  </div>
                </div>

                <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#2D6FE8]/10 bg-white p-3">
                  <span className="text-xs text-[#6B7280]">Current Order Status:</span>
                  <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${getStatusBadge(timelineCurrentStatus)}`}>
                    {formatStatus(timelineCurrentStatus)}
                  </span>
                  {lastRefreshedAt && (
                    <span className="ml-auto text-[10px] text-[#9CA3AF]">
                      Last synced{" "}
                      {lastRefreshedAt.toLocaleTimeString("en-IN", {
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })}
                    </span>
                  )}
                </div>

                {returnWindows.length > 0 && (
                  <div className="mb-4 space-y-2">
                    {returnWindows.map((windowItem, index) => (
                      <div
                        key={`return-window-${index}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F2C94C]/30 bg-[#FFFDF3] p-3"
                      >
                        <div className="flex items-center gap-2">
                          <FiClock className="text-[#A16207]" size={15} />
                          <div>
                            <p className="text-xs font-bold text-[#92400E]">Return Window Ends</p>
                            <p className="mt-0.5 text-[10px] text-[#A16207]">
                              {windowItem.itemNames.length > 1
                                ? `${windowItem.itemNames.length} items`
                                : windowItem.itemNames[0]}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-[#92400E]">
                          {formatTimelineDateTime(windowItem.timestamp)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {timelineEvents.length > 0 ? (
                  <div className="relative">
                    {timelineEvents.map((event, index) => {
                      const isLast = index === timelineEvents.length - 1;
                      const tone =
                        event.category === "cancel"
                          ? { line: "bg-[#C23B32]/20", marker: "border-[#C23B32]/20 bg-[#FDECEC] text-[#C23B32]", card: "border-[#C23B32]/15", title: "text-[#B42318]" }
                          : event.category === "return"
                            ? { line: "bg-[#D69E36]/25", marker: "border-[#F2C94C]/40 bg-[#FFF7D6] text-[#A16207]", card: "border-[#F2C94C]/25", title: "text-[#92400E]" }
                            : event.category === "buyback"
                              ? { line: "bg-[#8B5CF6]/20", marker: "border-[#8B5CF6]/20 bg-[#F3EFFF] text-[#6D28D9]", card: "border-[#8B5CF6]/15", title: "text-[#6D28D9]" }
                              : { line: "bg-[#2D6FE8]/20", marker: "border-[#2D6FE8]/20 bg-[#EAF3FF] text-[#2D6FE8]", card: "border-[#2D6FE8]/15", title: "text-[#111827]" };

                      return (
                        <div key={`${event.key}-${event.sortAt}`} className="relative flex gap-3 pb-4 last:pb-0">
                          {!isLast && (
                            <div className={`absolute bottom-0 left-[15px] top-8 w-px ${tone.line}`} />
                          )}
                          <div className={`relative z-[1] flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${tone.marker}`}>
                            <FiCheck size={15} strokeWidth={2.5} />
                          </div>
                          <div className={`min-w-0 flex-1 rounded-xl border bg-white p-3 ${tone.card}`}>
                            <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                              <div className="min-w-0">
                                <p className={`text-sm font-bold ${tone.title}`}>{event.title}</p>
                                <p className="mt-0.5 text-[11px] text-[#6B7280]">{event.description}</p>
                                {event.itemNames.length > 0 &&
                                  !["order_placed", "order_confirmed"].includes(event.key) && (
                                    <p className="mt-1 truncate text-[10px] text-[#2D6FE8]" title={event.itemNames.join(", ")}>
                                      {event.itemNames.length > 1
                                        ? `${event.itemNames.length} items`
                                        : event.itemNames[0]}
                                    </p>
                                  )}
                              </div>
                              <span className="shrink-0 text-[11px] font-semibold text-[#374151] sm:text-right">
                                {formatTimelineDateTime(event.timestamp)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-[#D6E2F0] bg-white px-4 py-8 text-center">
                    <FiClock className="mx-auto text-[#9CA3AF]" size={22} />
                    <p className="mt-2 text-sm font-semibold text-[#374151]">No timeline events available yet</p>
                    <p className="mt-1 text-xs text-[#6B7280]">
                      Timeline milestones will appear here as soon as the API records them.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ---------------- TRACKING ---------------- */}
          {activeTab === "tracking" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-[#2D6FE8]/10 bg-[#F4F8FD] p-5">
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#2D6FE8]">
                    <FiTruck size={17} />
                  </div>
                  <h4 className="font-bold text-[#111827]">Tracking Information</h4>
                </div>
                <div className="space-y-2.5">
                  {indiaPostItems.map((item) => (
                    <div key={item.id} className="rounded-xl border border-[#2D6FE8]/20 bg-[#EAF3FF] p-4 text-xs text-[#111827]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold">{item.productName} · India Post</span>
                        <span className="rounded-full bg-white px-2 py-1 font-semibold text-[#2D6FE8]">
                          {indiaPostStatus(item.indiaPost!)}
                        </span>
                      </div>
                      <p className="mt-2 font-semibold">AWB: {item.indiaPost!.awb}</p>
                      <p className="mt-1 text-[#4B5563]">
                        Latest event: {item.indiaPost!.latest_event || "No carrier scan received yet"}
                      </p>
                      {item.indiaPost!.latest_event_at && (
                        <p className="mt-1 text-[#4B5563]">Event at: {item.indiaPost!.latest_event_at}</p>
                      )}
                    </div>
                  ))}

                  {trackingInfo ? (
                    <>
                      {[
                        { label: "Courier Company", value: trackingInfo.courier_company || "N/A", breakAll: false },
                        { label: "Tracking Number", value: trackingInfo.courier_tracking_id || "N/A", breakAll: true },
                      ].map((row) => (
                        <div
                          key={row.label}
                          className="flex flex-col gap-1 rounded-xl border border-[#2D6FE8]/10 bg-white p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                        >
                          <span className="shrink-0 text-xs text-[#6B7280]">{row.label}</span>
                          <span className={`min-w-0 text-sm font-semibold text-[#111827] sm:text-right ${row.breakAll ? "break-all" : "break-words"}`}>
                            {row.value}
                          </span>
                        </div>
                      ))}
                      {trackingInfo.status && (
                        <div className="flex flex-col gap-1 rounded-xl border border-[#2D6FE8]/10 bg-white p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                          <span className="shrink-0 text-xs text-[#6B7280]">Shipment Status</span>
                          <span className={`inline-flex w-fit rounded-full border px-2.5 py-1 text-[11px] font-bold ${getStatusBadge(String(trackingInfo.status))}`}>
                            {formatStatus(String(trackingInfo.status))}
                          </span>
                        </div>
                      )}
                      {trackingInfo.courier_delivery_date && (
                        <div className="flex flex-col gap-1 rounded-xl border border-[#2D6FE8]/10 bg-white p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                          <span className="shrink-0 text-xs text-[#6B7280]">Expected Delivery</span>
                          <span className="text-sm font-semibold text-[#111827]">
                            {formatDate(trackingInfo.courier_delivery_date)}
                          </span>
                        </div>
                      )}
                      {trackingInfo.delivery_notes &&
                        (() => {
                          const notes = parseDeliveryNotes(trackingInfo.delivery_notes);
                          return (
                            <div className="rounded-xl border border-[#2D6FE8]/10 bg-white p-3">
                              <span className="text-xs font-semibold text-[#6B7280]">Delivery Notes</span>
                              {notes.kind === "legacy" ? (
                                <dl className="mt-2.5 grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
                                  {notes.rows.map((row) => (
                                    <div
                                      key={row.label}
                                      className={`min-w-0 rounded-lg bg-[#F4F8FD] px-3 py-2 ${row.wide ? "sm:col-span-2" : ""}`}
                                    >
                                      <dt className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">{row.label}</dt>
                                      <dd className="mt-0.5 break-words text-xs font-semibold leading-5 text-[#111827]">{row.value}</dd>
                                    </div>
                                  ))}
                                </dl>
                              ) : (
                                <p className="mt-2 whitespace-pre-wrap break-words text-sm font-medium leading-6 text-[#111827]">
                                  {notes.text}
                                </p>
                              )}
                            </div>
                          );
                        })()}
                    </>
                  ) : indiaPostItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-6 text-center">
                      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#2D6FE8]">
                        <FiTruck size={22} />
                      </div>
                      <p className="text-sm font-semibold text-[#111827]">No Tracking Info Available</p>
                      <p className="text-xs text-[#6B7280]">
                        This order has not been dispatched yet or tracking details are pending.
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          )}

          {/* ---------------- PAYMENT ---------------- */}
          {activeTab === "payment" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-[#2D6FE8]/10 bg-[#F4F8FD] p-5">
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#2D6FE8]">
                    <FiCreditCard size={17} />
                  </div>
                  <h4 className="font-bold text-[#111827]">Payment Details</h4>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="flex items-center justify-between rounded-xl border border-[#2D6FE8]/10 bg-white p-3">
                    <span className="text-xs text-[#6B7280]">Payment Gateway</span>
                    <span className="text-sm font-semibold capitalize text-[#111827]">{payment_gateway || "N/A"}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-[#2D6FE8]/10 bg-white p-3">
                    <span className="text-xs text-[#6B7280]">Transaction ID</span>
                    <span className="max-w-[200px] truncate text-sm font-semibold text-[#111827]" title={gateway_transaction_id}>
                      {gateway_transaction_id || "N/A"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-[#2D6FE8]/10 bg-white p-3">
                    <span className="text-xs text-[#6B7280]">Amount Paid</span>
                    <span className="text-sm font-bold text-[#2D6FE8]">{inr(amount_paid)}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-[#2D6FE8]/10 bg-white p-3">
                    <span className="text-xs text-[#6B7280]">Payment Status</span>
                    <span className="rounded-full border border-[#2D6FE8]/20 bg-[#EAF3FF] px-2.5 py-1 text-xs font-bold capitalize text-[#2D6FE8]">
                      {payment_status || "N/A"}
                    </span>
                  </div>
                </div>
                <RefundBlock refund={refund} />
                <div className="mt-4 border-t border-[#2D6FE8]/10 pt-4">
                  <h5 className="mb-3 text-xs font-bold uppercase tracking-wide text-[#111827]">Order Breakdown</h5>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                      ["Subtotal", subtotal],
                      ["Shipping", shippingCharge],
                      ["Tax (GST)", totalGst],
                    ].map(([label, val]) => (
                      <div key={label as string} className="rounded-xl border border-[#2D6FE8]/10 bg-white p-2 text-center">
                        <p className="text-[10px] text-[#6B7280]">{label}</p>
                        <p className="text-sm font-bold text-[#111827]">{inr(val)}</p>
                      </div>
                    ))}
                    <div className="rounded-xl border border-[#2D6FE8]/20 bg-[#EAF3FF] p-2 text-center">
                      <p className="text-[10px] font-bold text-[#2D6FE8]">Total</p>
                      <p className="text-sm font-bold text-[#1E40AF]">{inr(totalPayable)}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="sticky bottom-0 flex justify-end border-t border-[#2D6FE8]/10 bg-[#FAFBFF]/95 px-6 py-3 backdrop-blur-sm">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] px-6 py-2.5 text-sm font-bold text-white shadow-[0_8px_18px_-8px_rgba(45,111,232,0.5)] transition hover:-translate-y-0.5"
          >
            Close
          </button>
        </div>
      </div>
    </GlobalModal>
  );
};

// =====================================================
// SHARED MODAL PIECES
// =====================================================

const ModalShell: React.FC<{
  onClose: () => void;
  maxWidth?: string;
  eyebrow: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ onClose, maxWidth = "max-w-3xl", eyebrow, title, subtitle, children, footer }) => (
  <GlobalModal isOpen onClose={onClose} closeOnOverlayClick={false}>
    <div className={`w-full ${maxWidth} overflow-hidden rounded-2xl border border-[#DCE6F2] bg-white shadow-2xl`}>
      <div className="h-1 w-full bg-gradient-to-r from-[#2D6FE8] via-[#5A95F6] to-[#8BB7FF]" />
      <div className="sticky top-0 z-10 border-b border-[#2D6FE8]/10 bg-white/95 px-6 py-3 backdrop-blur-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <div className="h-1.5 w-1.5 rounded-full bg-[#2D6FE8]" />
              <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#2D6FE8]">
                {eyebrow}
              </span>
            </div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-[#111827]">{title}</h2>
            {subtitle && <p className="mt-1 text-sm text-[#6B7280]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#2D6FE8]/15 bg-[#F4F8FD] text-[#2D6FE8] transition hover:border-[#2D6FE8]/30 hover:bg-[#EAF3FF]"
          >
            <FiX size={19} />
          </button>
        </div>
      </div>
      {children}
      {footer}
    </div>
  </GlobalModal>
);

const ErrorBanner: React.FC<{ message: string }> = ({ message }) => (
  <div className="rounded-xl border border-[#C23B32]/20 bg-[#EEF5FF] p-4 text-sm text-[#C23B32]">
    <FiAlertCircle className="mr-2 inline" size={16} />
    {message}
  </div>
);

const inputClass =
  "h-12 w-full rounded-xl border border-[#D6E2F0] bg-[#F4F8FD] px-4 text-sm text-[#111827] outline-none transition-all placeholder:text-[#9CA3AF] focus:border-[#2D6FE8] focus:bg-white focus:ring-2 focus:ring-[#2D6FE8]/15";
const labelClass = "mb-2 block text-xs font-bold uppercase tracking-wide text-[#111827]";

const normalizeItemStatus = (item: OrderItem) =>
  String(item.delivery_status || item.status || "pending")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");

const canBeDispatched = (item: OrderItem) =>
  ["confirmed", "undelivered"].includes(normalizeItemStatus(item));

/** Return a real tracking value; API/UI placeholders must never count as an AWB. */
const getUsableTrackingNumber = (...values: unknown[]): string => {
  for (const value of values) {
    if (typeof value !== "string") continue;
    const tracking = value.trim();
    if (!tracking) continue;
    if (["n/a", "na", "null", "undefined", "-"].includes(tracking.toLowerCase())) {
      continue;
    }
    return tracking;
  }
  return "";
};

const itemHasTrackingNumber = (item: OrderItem) =>
  Boolean(
    getUsableTrackingNumber(
      item.courier_tracking_id,
      item.shipping_details?.courier_tracking_id,
    ),
  );

/**
 * Can the tracking details of this item be edited?
 * - shipped    : always (even when no tracking ID is stored yet)
 * - dispatched : only when a real tracking ID already exists
 */
const canEditTrackingForItem = (item: OrderItem) => {
  const status = normalizeItemStatus(item);
  if (status === "shipped") return true;
  return status === "dispatched" && itemHasTrackingNumber(item);
};

// =====================================================
// DISPATCH CHOICE POPUP
// =====================================================

interface DispatchChoicePopupProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
  item: OrderItem | null;
  onChooseIndiaPost?: () => void; // temporarily disabled (see below)
  onChooseManual: () => void;
}

const DispatchChoicePopup: React.FC<DispatchChoicePopupProps> = ({
  isOpen,
  onClose,
  order,
  item,
  onChooseManual,
}) => {
  if (!isOpen || !order || !item) return null;

  return (
    <ModalShell
      onClose={onClose}
      maxWidth="max-w-lg"
      eyebrow="Dispatch Mode"
      title={
        <>
          <FiTruck className="text-[#2D6FE8]" />
          Choose Dispatch Method
        </>
      }
      subtitle={`${order.id} • ${order.customer}`}
      footer={
        <div className="sticky bottom-0 flex justify-end border-t border-[#2D6FE8]/10 bg-[#FAFBFF]/95 px-6 py-3 backdrop-blur-sm">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#2D6FE8]/20 bg-white px-5 py-2.5 text-sm font-semibold text-[#111827] transition hover:border-[#2D6FE8]/30 hover:bg-[#F4F8FD] hover:text-[#2D6FE8]"
          >
            Cancel
          </button>
        </div>
      }
    >
      <div className="space-y-4 p-5 sm:p-6">
        <div className="rounded-xl border border-[#2D6FE8]/15 bg-[#F4F8FD] p-4">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">Item</p>
          <p className="mt-1 break-words text-sm font-semibold text-[#111827]">{item.productName}</p>
          <p className="mt-0.5 text-[11px] text-[#4B5563]">
            SKU: {item.sku} • Qty: {item.quantity}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-[#2D6FE8]">Item Ref: {item.itemReferenceId}</p>
        </div>

        <p className="text-sm font-medium text-[#111827]">How would you like to dispatch this item?</p>

        <div className="grid grid-cols-1 gap-3">
          {/* Automated India Post dispatch is temporarily disabled.
              Re-enable by rendering a button that calls onChooseIndiaPost. */}
          <button
            type="button"
            onClick={onChooseManual}
            className="group flex items-start gap-3 rounded-xl border border-[#D6E2F0] bg-white p-4 text-left transition hover:border-[#2D6FE8] hover:bg-[#F4F8FD]"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#2D6FE8]">
              <FiPackage size={20} />
            </div>
            <div>
              <p className="text-sm font-bold text-[#111827]">Manual Dispatch</p>
              <p className="mt-0.5 text-[11px] leading-4 text-[#4B5563]">
                Enter your own courier details — tracking number, courier name, expected delivery, and notes.
              </p>
            </div>
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

// =====================================================
// DISPATCH POPUP (Manual)
// =====================================================

interface DispatchPopupProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
  selectedItems?: OrderItem[];
  onDispatch: (trackingDetails: any) => void | Promise<void>;
  isFullOrder?: boolean;
}

const DispatchPopup: React.FC<DispatchPopupProps> = ({
  isOpen,
  onClose,
  order,
  selectedItems = [],
  onDispatch,
  isFullOrder = false,
}) => {
  const [trackingNumber, setTrackingNumber] = useState("");
  const [courierName, setCourierName] = useState("");
  const [otherCourierName, setOtherCourierName] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Items selected for dispatch or tracking update
  const sourceItems = isFullOrder
    ? order?.items || []
    : selectedItems;

  // Eligible actions:
  // - confirmed: first dispatch
  // - dispatched / shipped + a real tracking ID: edit tracking details
  // - undelivered or delivered: re-dispatch; the current tracking ID may be reused
  const itemsToDispatch = sourceItems.filter((dispatchItem) => {
    const status = normalizeItemStatus(dispatchItem);
    const isNewDispatch = canBeDispatched(dispatchItem);
    const isRedispatchable = ["undelivered", "delivered"].includes(status);
    const isExistingTrackingEdit = canEditTrackingForItem(dispatchItem);

    return isNewDispatch || isRedispatchable || isExistingTrackingEdit;
  });

  const isRedispatch = itemsToDispatch.some((dispatchItem) =>
    ["undelivered", "delivered"].includes(normalizeItemStatus(dispatchItem)),
  );

  const isTrackingEdit = itemsToDispatch.some((dispatchItem) =>
    canEditTrackingForItem(dispatchItem),
  );

  const oldTracking = getUsableTrackingNumber(
    itemsToDispatch[0]?.courier_tracking_id,
    itemsToDispatch[0]?.shipping_details?.courier_tracking_id,
  );

  // Prefill existing tracking information for both edit and re-dispatch.
  useEffect(() => {
    if (!isOpen) return;

    const eligibleStatuses = [
      "confirmed",
      "dispatched",
      "shipped",
      "undelivered",
      "delivered",
    ];
    const firstItem = (isFullOrder ? order?.items || [] : selectedItems).find((item) =>
      eligibleStatuses.includes(normalizeItemStatus(item)),
    );

    const existingCourier = firstItem?.shipping_details?.courier_company || "";
    const existingTracking = getUsableTrackingNumber(
      firstItem?.courier_tracking_id,
      firstItem?.shipping_details?.courier_tracking_id,
    );

    setTrackingNumber(existingTracking);

    if (existingCourier === "India Post" || existingCourier === "BVC") {
      setCourierName(existingCourier);
      setOtherCourierName("");
    } else if (existingCourier) {
      setCourierName("Other");
      setOtherCourierName(existingCourier);
    } else {
      setCourierName("");
      setOtherCourierName("");
    }

    setNotes("");
    setError(null);
  }, [isOpen, isFullOrder, order?.id, selectedItems]);

  if (!isOpen || !order) return null;

  const finalCourierName =
    courierName === "Other"
      ? otherCourierName.trim()
      : courierName;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (loading) return;

    setError(null);

    if (itemsToDispatch.length === 0) {
      setError("No eligible items found for dispatch or tracking update.");
      return;
    }

    if (!trackingNumber.trim()) {
      setError("Please enter a tracking number.");
      return;
    }

    if (!courierName || !finalCourierName) {
      setError("Please select or enter a courier name.");
      return;
    }

    // Re-dispatch may reuse the existing tracking ID or submit a new one.
    // In both cases, handleDispatch sends the final entered value to
    // POST /orders/update-courier-details as `new_tracking_id`.
    setLoading(true);

    try {
      const trackingDetails = {
        orderId: order.id,

        trackingNumber: trackingNumber.trim(),

        courierName: finalCourierName,

        notes: notes.trim(),

        items: itemsToDispatch,

        itemIds: itemsToDispatch.map(
          (dispatchItem) =>
            dispatchItem.lineId ?? dispatchItem.id
        ),

        oldTrackingNumber: oldTracking,

        isFullOrder,

        isRedispatch,

        isTrackingEdit,

        action: isRedispatch
          ? "redispatch"
          : isTrackingEdit
            ? "update_tracking"
            : "dispatch",
      };

      await onDispatch(trackingDetails);

      onClose();
    } catch (err: any) {
      setError(
        err?.message ||
          "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const popupTitle = isRedispatch
    ? "Re-dispatch Item"
    : isTrackingEdit
      ? "Edit Tracking Details"
      : isFullOrder
        ? "Dispatch Entire Order"
        : `Dispatch ${itemsToDispatch.length} Items`;

  const submitLabel = loading
    ? "Processing..."
    : isRedispatch
      ? "Update Tracking"
      : isTrackingEdit
        ? "Save Tracking Changes"
        : isFullOrder
          ? `Dispatch Entire Order (${itemsToDispatch.length} Items)`
          : `Dispatch ${itemsToDispatch.length} Items`;

  return (
    <ModalShell
      onClose={onClose}
      maxWidth="max-w-4xl"
      eyebrow="Fulfillment"
      title={
        <>
          <FiTruck className="text-[#2D6FE8]" />
          {popupTitle}
        </>
      }
      subtitle={`${order.id} • ${order.customer}`}
    >
      <div className="max-h-[calc(95vh-180px)] overflow-y-auto">
        <form
          onSubmit={handleSubmit}
          className="space-y-6 p-5 sm:p-7"
        >
          {error && <ErrorBanner message={error} />}

          {isRedispatch && (
            <div className="rounded-xl border border-[#FACC15]/40 bg-[#FFF7D6] p-3">
              <p className="text-xs font-semibold text-[#A16207]">
                Previous Tracking Number
              </p>
              <p className="mt-1 text-sm font-bold text-[#92400E]">
                {oldTracking || "N/A"}
              </p>
              <p className="mt-1 text-xs text-[#A16207]">
                You can keep the existing tracking number or enter a new one.
                The entered value will be sent to the courier update API.
              </p>
            </div>
          )}

          {isTrackingEdit && (
            <div className="rounded-xl border border-[#2D6FE8]/20 bg-[#EAF3FF] p-3">
              <div className="flex items-center gap-2">
                <FiEdit size={15} className="text-[#2D6FE8]" />
                <p className="text-xs font-bold text-[#2D6FE8]">
                  Edit Existing Tracking Details
                </p>
              </div>
              <p className="mt-1 text-xs text-[#4B5563]">
                You can update the tracking number, courier name and
                notes. The existing tracking number can also remain unchanged.
              </p>
            </div>
          )}

          {/* Tracking Details */}
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#2D6FE8]">
                <FiTruck size={20} />
              </div>

              <div>
                <h3 className="text-lg font-bold text-[#111827]">
                  Tracking Details
                </h3>
                <p className="text-xs text-[#6B7280]">
                  Enter courier and shipment information.
                </p>
              </div>
            </div>

            {/* Tracking Number & Courier */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className={labelClass}>
                  Tracking Number{" "}
                  <span className="text-[#C23B32]">*</span>
                </label>

                <input
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => {
                    setTrackingNumber(e.target.value);
                    setError(null);
                  }}
                  placeholder="Enter tracking number"
                  className={inputClass}
                  required
                  disabled={loading}
                />
              </div>

              <div>
                <label
                  htmlFor="dispatch-courier-name"
                  className={labelClass}
                >
                  Courier Name{" "}
                  <span className="text-[#C23B32]">*</span>
                </label>

                <div className="relative">
                  <select
                    id="dispatch-courier-name"
                    value={courierName}
                    onChange={(e) => {
                      setCourierName(e.target.value);
                      setOtherCourierName("");
                      setError(null);
                    }}
                    className={`${inputClass} appearance-none pr-10 ${
                      courierName
                        ? "text-[#111827]"
                        : "text-[#9CA3AF]"
                    }`}
                    required
                    disabled={loading}
                  >
                    <option value="" disabled>
                      Select courier
                    </option>

                    <option value="India Post">
                      India Post
                    </option>

                    <option value="BVC">
                      BVC
                    </option>

                    <option value="Other">
                      Other
                    </option>
                  </select>

                  <FiChevronDown
                    aria-hidden="true"
                    size={17}
                    className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#6B7280]"
                  />
                </div>

                {courierName === "Other" && (
                  <div className="mt-3">
                    <label
                      htmlFor="dispatch-other-courier-name"
                      className={labelClass}
                    >
                      Other Courier Name{" "}
                      <span className="text-[#C23B32]">*</span>
                    </label>

                    <input
                      id="dispatch-other-courier-name"
                      type="text"
                      value={otherCourierName}
                      onChange={(e) => {
                        setOtherCourierName(e.target.value);
                        setError(null);
                      }}
                      placeholder="Enter courier name"
                      className={inputClass}
                      required
                      disabled={loading}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className={labelClass}>
                Notes (Optional)
              </label>

              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add any additional notes..."
                rows={3}
                className="w-full resize-none rounded-xl border border-[#D6E2F0] bg-[#F4F8FD] px-4 py-3 text-sm text-[#111827] outline-none transition-all placeholder:text-[#9CA3AF] focus:border-[#2D6FE8] focus:bg-white focus:ring-2 focus:ring-[#2D6FE8]/15"
                disabled={loading}
              />
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="flex flex-col gap-3 border-t border-[#2D6FE8]/10 pt-5 sm:flex-row">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex-1 rounded-xl border border-[#2D6FE8]/20 bg-white px-4 py-3 text-sm font-semibold text-[#111827] transition hover:border-[#2D6FE8]/30 hover:bg-[#F4F8FD] hover:text-[#2D6FE8] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading || itemsToDispatch.length === 0}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] px-4 py-3 text-sm font-bold text-white shadow-[0_8px_18px_-8px_rgba(45,111,232,0.6)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_22px_-8px_rgba(45,111,232,0.7)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <FiLoader
                  size={17}
                  className="animate-spin"
                />
              ) : (
                <FiTruck size={17} />
              )}

              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </ModalShell>
  );
};

// =====================================================
// UNDELIVERED CONFIRM POPUP
// =====================================================

interface UndeliveredPopupProps {
  order: Order | null;
  item: OrderItem | null;
  onClose: () => void;
  /** Returns an error message, or null on success */
  onConfirm: (order: Order, item: OrderItem) => Promise<string | null>;
}

const UndeliveredPopup: React.FC<UndeliveredPopupProps> = ({
  order,
  item,
  onClose,
  onConfirm,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
  }, [order?.id, item?.id]);

  if (!order || !item) return null;

  const handleClose = () => {
    if (!loading) onClose();
  };

  const handleSubmit = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const message = await onConfirm(order, item);
      if (message) setError(message);
      else onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell
      onClose={handleClose}
      maxWidth="max-w-lg"
      eyebrow="Delivery"
      title={
        <>
          <FiRotateCcw className="text-[#C23B32]" />
          Mark as Undelivered
        </>
      }
      subtitle={`${order.id} • ${order.customer}`}
    >
      <div className="max-h-[calc(95vh-180px)] space-y-5 overflow-y-auto p-5 sm:p-6">
        {error && <ErrorBanner message={error} />}

        <p className="text-sm text-[#111827]">
          Are you sure you want to mark this item as <strong>undelivered</strong>?
        </p>

        <div className="flex items-center gap-3 rounded-xl border border-[#2D6FE8]/15 bg-[#F4F8FD] p-3">
          {item.image ? (
            <img
              src={item.image}
              alt={item.productName}
              className="h-10 w-10 flex-shrink-0 rounded-lg border border-[#2D6FE8]/10 object-cover"
            />
          ) : (
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-[#EAF3FF] text-[#2D6FE8]">
              <FiPackage size={14} />
            </div>
          )}
          <div className="min-w-0">
            <span className="block break-words text-sm font-semibold text-[#111827]">
              {item.productName}
            </span>
            <span className="block text-xs text-[#6B7280]">
              Qty: {item.quantity} • SKU: {item.sku}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-[#2D6FE8]/10 pt-5 sm:flex-row">
          <button
            type="button"
            onClick={handleClose}
            disabled={loading}
            className="flex-1 rounded-xl border border-[#2D6FE8]/20 bg-white px-4 py-3 text-sm font-semibold text-[#111827] transition hover:bg-[#F4F8FD] disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#C23B32] px-4 py-3 text-sm font-bold text-white transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {loading ? <FiLoader size={17} className="animate-spin" /> : <FiRotateCcw size={17} />}
            {loading ? "Saving..." : "Yes, Undelivered"}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

// =====================================================
// SHIP / DELIVER POPUP (one shared component)
// =====================================================

interface ItemsActionPopupProps {
  mode: "ship" | "deliver";
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
  selectedItems?: OrderItem[];
  onSuccess: (data: any) => void;
  isFullOrder?: boolean;
}

const ACTION_CONFIG = {
  ship: {
    eyebrow: "Shipment",
    verb: "Ship",
    past: "shipped",
    Icon: FiSend,
    listTitle: { all: "All Items in Order", selected: "Selected Items to Ship" },
  },
  deliver: {
    eyebrow: "Delivery",
    verb: "Deliver",
    past: "delivered",
    Icon: FiCheckCircle,
    listTitle: { all: "All Items in Order", selected: "Selected Items to Deliver" },
  },
} as const;

const ItemsActionPopup: React.FC<ItemsActionPopupProps> = ({
  mode,
  isOpen,
  onClose,
  order,
  selectedItems = [],
  onSuccess,
  isFullOrder = false,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cfg = ACTION_CONFIG[mode];

  useEffect(() => {
    if (isOpen) setError(null);
  }, [isOpen, order?.id]);

  if (!isOpen || !order) return null;

  const source = isFullOrder ? order.items || [] : selectedItems;
  const items =
    mode === "ship"
      ? source.filter((item) => normalizeItemStatus(item) === "dispatched")
      : source;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const payload: any = { order_reference: order.id };
      if (!isFullOrder) {
        payload.items = items.map((item) => ({
          order_line_id: item.lineId || parseInt(item.id),
        }));
      }
      const response =
        mode === "ship"
          ? await orderApi.shipOrder(payload)
          : await orderApi.deliverOrder(payload);

      if (response.data.success) {
        toast.success(`Successfully ${cfg.past} ${items.length} item(s)`);
        onSuccess({
          orderId: order.id,
          items: items.map((item) => ({
            id: item.id,
            name: item.productName,
            lineId: item.lineId || parseInt(item.id),
          })),
          itemCount: items.length,
          isFullOrder,
        });
        onClose();
      } else {
        const msg = response.data.message || `Failed to ${cfg.verb.toLowerCase()} order`;
        setError(msg);
        toast.error(msg);
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        `An error occurred while trying to ${cfg.verb.toLowerCase()}`;
      setError(msg);
      toast.error(msg);
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell
      onClose={onClose}
      eyebrow={cfg.eyebrow}
      title={
        <>
          <cfg.Icon className="text-[#2D6FE8]" />
          {isFullOrder ? `${cfg.verb} Entire Order` : `${cfg.verb} ${items.length} Items`}
        </>
      }
      subtitle={`${order.id} • ${order.customer}`}
    >
      <div className="max-h-[calc(95vh-180px)] overflow-y-auto">
        <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
          {error && <ErrorBanner message={error} />}

          <div className="relative overflow-hidden rounded-2xl border border-[#2D6FE8]/15 bg-[#F4F8FD] p-5">
            <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full border border-[#2D6FE8]/20" />
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">Order Total</span>
                <p className="mt-1 text-lg font-bold text-[#111827]">{order.total}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">Items</span>
                <p className="mt-1 text-lg font-bold text-[#2D6FE8]">
                  {items.length}{" "}
                  <span className="text-xs font-semibold text-[#6B7280]">
                    {isFullOrder ? "(All)" : "(Selected)"}
                  </span>
                </p>
              </div>
              <div className="col-span-2">
                <span className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">Shipping Address</span>
                <p className="mt-1 text-sm font-semibold leading-6 text-[#111827]">
                  {order.shippingAddress || "N/A"}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#2D6FE8]/15 bg-[#EAF3FF] p-5">
            <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#111827]">
              <FiPackage className="text-[#2D6FE8]" />
              {isFullOrder ? cfg.listTitle.all : cfg.listTitle.selected}
            </h4>
            <div className="max-h-48 space-y-2 overflow-y-auto">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-[#2D6FE8]/10 bg-white p-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.productName}
                        className="h-8 w-8 flex-shrink-0 rounded-lg border border-[#2D6FE8]/10 object-cover"
                      />
                    ) : (
                      <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[#EAF3FF] text-[#2D6FE8]">
                        <FiPackage size={12} />
                      </div>
                    )}
                    <div className="min-w-0">
                      <span className="block break-words text-sm leading-5 text-[#111827]">{item.productName}</span>
                      {item.categoryName && (
                        <span className="mt-0.5 block truncate text-[10px] text-[#4B5563]" title={item.categoryName}>
                          Category: {item.categoryName}
                        </span>
                      )}
                      {item.brandName && (
                        <span className="block truncate text-[10px] text-[#4B5563]" title={item.brandName}>
                          Brand: {item.brandName}
                        </span>
                      )}
                      <span className="block truncate text-[10px] font-semibold text-[#2D6FE8]">
                        Item: {item.itemReferenceId}
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs text-[#6B7280]">
                    Qty: {item.quantity} • SKU: {item.sku}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-[#2D6FE8]/10 pt-5 sm:flex-row">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-[#2D6FE8]/20 bg-white px-4 py-3 text-sm font-semibold text-[#111827] transition hover:border-[#2D6FE8]/30 hover:bg-[#F4F8FD] hover:text-[#2D6FE8]"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || items.length === 0}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] px-4 py-3 text-sm font-bold text-white shadow-[0_8px_18px_-8px_rgba(45,111,232,0.6)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? <FiLoader size={17} className="animate-spin" /> : <cfg.Icon size={17} />}
              {loading
                ? "Processing..."
                : isFullOrder
                  ? `${cfg.verb} Entire Order (${items.length} items)`
                  : `${cfg.verb} ${items.length} Items`}
            </button>
          </div>
        </form>
      </div>
    </ModalShell>
  );
};

interface ShipPopupProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
  selectedItems?: OrderItem[];
  onShip: (data: any) => void;
  isFullOrder?: boolean;
}

const ShipPopup: React.FC<ShipPopupProps> = ({ onShip, ...rest }) => (
  <ItemsActionPopup mode="ship" onSuccess={onShip} {...rest} />
);

interface DeliverPopupProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
  selectedItems?: OrderItem[];
  onDeliver: (data: any) => void;
  isFullOrder?: boolean;
}

const DeliverPopup: React.FC<DeliverPopupProps> = ({ onDeliver, ...rest }) => (
  <ItemsActionPopup mode="deliver" onSuccess={onDeliver} {...rest} />
);

// =====================================================
// ORDERS TABLE — ORDER-WISE VIEW (items nested inside each order)
// ALL filtering / search / pagination happens on the SERVER:
//   GET /admin/all-orders?filter=status:confirmed,account_type:customer,
//       category:Mobile,brand:Apple,from:2026-05-01,to:2026-05-30
//       &search=...&page=1&per_page=20
// =====================================================

interface OrdersTableProps {
  onSelectOrder: (order: Order) => void;
  selectedOrderId?: string;
  onStatsChange?: (stats: DashboardStats | null) => void;
  canExport?: boolean;
  refreshKey?: number;
  onRefreshComplete?: () => void;
  initialSearchOrderReference?: string | null;
  initialSearchOrderId?: number | null;
  initialSearchAutoOpenView?: boolean;
  onInitialSearchConsumed?: () => void;
}

type CancelReturnState = "allowed" | "not_allowed" | "partial" | "closed";

interface FilterState {
  status: string; // "" = all
  accountType: string; // "" | "retail" | "distributor"
  category: string; // category title, "" = all
  brand: string; // brand title, "" = all
  dateRange: DateRangeKey;
  from: string; // custom range, YYYY-MM-DD
  to: string; // custom range, YYYY-MM-DD
}

const EMPTY_FILTERS: FilterState = {
  status: "",
  accountType: "",
  category: "",
  brand: "",
  dateRange: "all",
  from: "",
  to: "",
};

const TERMINAL_STATUSES = [
  "return_pending",
  "return_initiated",
  "return_approved",
  "return_received",
  "return_rejected",
  "returned",
  "partial_return",
  "refunded",
  "partial_refunded",
  "replacement_pending",
  "replacement_approved",
  "replacement_rejected",
  "replaced",
  "buyback_pending",
  "buyback_approved",
  "buyback_rejected",
  "buyback_refunded",
  "buyback_cancelled",
  "cancelled",
  "cancel_pending",
  "cancel_rejected",
  "closed",
  "completed",
];

const FilterField: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <div className="min-w-0">
    <p className="mb-1 px-0.5 text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
      {label}
    </p>
    {children}
  </div>
);

const dateInputClass =
  "h-11 w-full rounded-xl border border-[#D6E2F0] bg-[#F4F8FD] px-3 text-xs text-[#111827] outline-none transition-all focus:border-[#2D6FE8] focus:bg-white focus:ring-2 focus:ring-[#2D6FE8]/15";

const OrdersTable: React.FC<OrdersTableProps> = ({
  onSelectOrder,
  selectedOrderId,
  onStatsChange,
  canExport = false,
  refreshKey = 0,
  onRefreshComplete,
  initialSearchOrderReference = null,
  initialSearchOrderId = null,
  initialSearchAutoOpenView = false,
  onInitialSearchConsumed,
}) => {
  const { hasPermission, isSuperAdmin } = usePermissions();
  const navigate = useNavigate();

  const canDispatch = useMemo(
    () => isSuperAdmin || hasPermission("order.dispatch"),
    [isSuperAdmin, hasPermission],
  );
  const canShip = useMemo(
    () => isSuperAdmin || hasPermission("order.shipped"),
    [isSuperAdmin, hasPermission],
  );
  const canDeliver = useMemo(
    () => isSuperAdmin || hasPermission("order.delivered"),
    [isSuperAdmin, hasPermission]
  );

  // A user who can manage delivery can choose either delivery outcome.
  // Keep support for a dedicated order.undelivered permission as well.
  const canMarkUndelivered = useMemo(
    () =>
      isSuperAdmin ||
      hasPermission("order.undelivered") ||
      hasPermission("order.delivered"),
    [isSuperAdmin, hasPermission],
  );
  const canToggleCancelReturn = useMemo(
    () => isSuperAdmin || hasPermission("order.allow"),
    [isSuperAdmin, hasPermission],
  );
  const canViewInvoice = useMemo(
    () =>
      isSuperAdmin ||
      hasPermission("order.view") ||
      hasPermission("order.details"),
    [isSuperAdmin, hasPermission],
  );

  /* ---------------- query state (everything sent to the API) ---------------- */

  /** Raw value of the search box (updates on every keystroke) */
  const [search, setSearch] = useState("");
  /** Debounced + validated search term (min 2 chars). "" = no search. */
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const debouncedSearchRef = useRef("");
  debouncedSearchRef.current = debouncedSearch;

  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(DEFAULT_PER_PAGE);

  const setFilter = useCallback((patch: Partial<FilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setCurrentPage(1);
  }, []);

  /** Filters in the shape the API wants (see buildOrderFilter) */
  const apiFilters = useMemo<OrderFilters>(() => {
    const range =
      filters.dateRange === "custom"
        ? { from: filters.from || undefined, to: filters.to || undefined }
        : getPresetRange(filters.dateRange);
    return {
      status: filters.status || undefined,
      account_type: filters.accountType
        ? toApiAccountType(filters.accountType)
        : undefined,
      category: filters.category || undefined,
      brand: filters.brand || undefined,
      from: range.from,
      to: range.to,
    };
  }, [filters]);

  /* ---------------- data state ---------------- */

  const [orders, setOrders] = useState<any[]>([]);
  const [pagination, setPagination] = useState<OrderPagination | null>(null);
  // Item total supplied by /admin/all-orders stats (with a current-page fallback).
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const orderRequestIdRef = useRef(0);

  const [availableStatuses, setAvailableStatuses] = useState<string[]>([]);
  const [categories, setCategories] = useState<{ id: number; title: string }[]>([]);
  const [brands, setBrands] = useState<{ id: number; title: string }[]>([]);

  /* ---------------- popup state ---------------- */

  const [showViewPopup, setShowViewPopup] = useState(false);
  const [showDispatchPopup, setShowDispatchPopup] = useState(false);
  const [showShipPopup, setShowShipPopup] = useState(false);
  const [showDeliverPopup, setShowDeliverPopup] = useState(false);
  const [selectedOrderForView, setSelectedOrderForView] = useState<string | null>(null);
  const [selectedOrderDataForView, setSelectedOrderDataForView] = useState<any>(null);
  const [selectedOrderForDispatch, setSelectedOrderForDispatch] = useState<Order | null>(null);
  const [selectedOrderForShip, setSelectedOrderForShip] = useState<Order | null>(null);
  const [selectedOrderForDeliver, setSelectedOrderForDeliver] = useState<Order | null>(null);
  const [selectedItemsForDispatch, setSelectedItemsForDispatch] = useState<OrderItem[]>([]);
  const [selectedItemsForShip, setSelectedItemsForShip] = useState<OrderItem[]>([]);
  const [selectedItemsForDeliver, setSelectedItemsForDeliver] = useState<OrderItem[]>([]);

  const [showDispatchChoicePopup, setShowDispatchChoicePopup] = useState(false);
  const [selectedOrderForDispatchChoice, setSelectedOrderForDispatchChoice] =
    useState<Order | null>(null);
  const [selectedItemForDispatchChoice, setSelectedItemForDispatchChoice] =
    useState<OrderItem | null>(null);

  const [togglingCancelReturn, setTogglingCancelReturn] = useState<Set<string>>(new Set());
  const [markingUndelivered, setMarkingUndelivered] = useState<Set<string>>(new Set());
  const [undeliveredTarget, setUndeliveredTarget] = useState<{
    order: Order;
    item: OrderItem;
  } | null>(null);

  // openMenuId: `order:${orderRef}` | `item:${orderRef}:${itemId}`
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
    placement: "above" | "below";
  } | null>(null);
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const menuPanelRef = useRef<HTMLDivElement | null>(null);

  const onStatsChangeRef = useRef(onStatsChange);
  useEffect(() => {
    onStatsChangeRef.current = onStatsChange;
  }, [onStatsChange]);

  const getActionMenuPosition = useCallback(
    (trigger: HTMLButtonElement, preferredHeight = 88) => {
      const rect = trigger.getBoundingClientRect();
      const viewportPadding = 12;
      const menuWidth = 192;
      const menuHeight = Math.min(
        preferredHeight,
        Math.max(40, window.innerHeight - viewportPadding * 2),
      );

      const spaceBelow = window.innerHeight - rect.bottom - viewportPadding;
      const spaceAbove = rect.top - viewportPadding;

      const placement: "above" | "below" =
        spaceBelow >= menuHeight || spaceBelow >= spaceAbove ? "below" : "above";

      const rawTop =
        placement === "above" ? rect.top - menuHeight - 8 : rect.bottom + 8;

      const top = Math.max(
        viewportPadding,
        Math.min(rawTop, window.innerHeight - menuHeight - viewportPadding),
      );
      const left = Math.max(
        viewportPadding,
        Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - viewportPadding),
      );

      return { top, left, placement };
    },
    [],
  );

  /* =====================================================
     FETCHERS
     ===================================================== */

  // Statuses / categories / brands only once (on mount)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await orderApi.getOrderStatuses();
        if (!cancelled && response.data.success) setAvailableStatuses(response.data.data || []);
      } catch (err) {
        console.error("Failed to fetch order statuses:", err);
      }
    })();
    (async () => {
      try {
        const response = await categoryApi.getLookup();
        if (!cancelled && response.data.success) {
          setCategories(
            (response.data.data || []).map((c: any) => ({ id: c.id, title: c.title })),
          );
        }
      } catch (err) {
        console.error("Failed to fetch categories:", err);
      }
    })();
    (async () => {
      try {
        const response = await brandsApi.getLookup();
        if (!cancelled && response.data.success) {
          setBrands(
            (response.data.data || []).map((b: any) => ({ id: b.id, title: b.title })),
          );
        }
      } catch (err) {
        console.error("Failed to fetch brands:", err);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // DEBOUNCE: raw `search` -> `debouncedSearch`
  //  - < 2 characters : search off (all orders come back)
  //  - >= 2 characters: API search fires after typing stops
  useEffect(() => {
    const trimmed = search.trim();

    if (trimmed.length < MIN_SEARCH_CHARS) {
      if (debouncedSearchRef.current !== "") setCurrentPage(1);
      setDebouncedSearch("");
      return;
    }

    const timer = window.setTimeout(() => {
      if (debouncedSearchRef.current !== trimmed) setCurrentPage(1);
      setDebouncedSearch(trimmed);
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [search]);

  /** Orders API — filters + search + page + per_page all go to the server */
  const loadOrders = useCallback(async () => {
    const requestId = ++orderRequestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const response = await orderApi.getOrders({
        filters: apiFilters,
        search: debouncedSearch,
        page: currentPage,
        perPage,
      });

      // a newer request has started — ignore this stale response
      if (requestId !== orderRequestIdRef.current) return;

      const body: any = response.data;
      if (body?.success === false) {
        throw new Error(body?.message || "Failed to load orders");
      }

      const rows = extractOrders(body);
      const pg = normalizePagination(body, rows.length, currentPage, perPage);

      // current page no longer exists (e.g. after a filter change) -> go to last page
      if (rows.length === 0 && currentPage > pg.last_page) {
        setCurrentPage(pg.last_page);
        return;
      }

      setOrders(rows);
      setPagination(pg);
      const normalizedStats = normalizeStats(body);
      setTotalItems(
        normalizedStats?.total_items ??
          rows.reduce(
            (count: number, order: any) =>
              count + (Array.isArray(order?.items) ? order.items.length : 0),
            0,
          ),
      );
      onStatsChangeRef.current?.(normalizedStats);
    } catch (err: any) {
      if (requestId !== orderRequestIdRef.current) return;
      setError(
        err?.response?.data?.message ||
        err?.message ||
        "An error occurred while fetching orders",
      );
      console.error(err);
    } finally {
      if (requestId === orderRequestIdRef.current) setLoading(false);
    }
  }, [apiFilters, debouncedSearch, currentPage, perPage]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  // A refresh requested by the page header reuses this component's current
  // filters, search term, page, and page size when calling the Orders GET API.
  useEffect(() => {
    if (refreshKey === 0) return;

    let active = true;
    const refreshOrders = async () => {
      try {
        await loadOrders();
      } finally {
        if (active) onRefreshComplete?.();
      }
    };

    void refreshOrders();
    return () => {
      active = false;
    };
  }, [refreshKey, loadOrders, onRefreshComplete]);

  /** Export EVERY order matching the current filters/search (all pages) */
  const handleExportAll = async () => {
    if (exporting) return;
    setExporting(true);
    const toastId = toast.loading("Preparing CSV...");
    try {
      const all: any[] = [];
      let page = 1;
      let last = 1;
      do {
        const res = await orderApi.getOrders({
          filters: apiFilters,
          search: debouncedSearch,
          page,
          perPage: 100,
        });
        const body: any = res.data;
        if (body?.success === false) throw new Error(body?.message || "Export failed");
        const rows = extractOrders(body);
        all.push(...rows);
        last = normalizePagination(body, rows.length, page, 100).last_page;
        page++;
      } while (page <= last && page <= 200);

      if (all.length === 0) {
        toast.error("No orders match the current filters to export.", { id: toastId });
        return;
      }

      const exportedItemsCount = all.reduce(
        (count: number, order: any) =>
          count + (Array.isArray(order?.items) ? order.items.length : 0),
        0,
      );

      const slug = activeFilterLabel
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      const { downloadOrdersCsv } = await import("./csvUtils");
      downloadOrdersCsv(all.map(convertToOrderGroup), `orders-${slug || "filtered"}`);
      toast.success(
        `Exported ${exportedItemsCount.toLocaleString("en-IN")} items from ${all.length.toLocaleString("en-IN")} orders`,
        { id: toastId },
      );
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "CSV export failed", {
        id: toastId,
      });
    } finally {
      setExporting(false);
    }
  };

  /* =====================================================
     MENU (three-dot) EFFECTS
     ===================================================== */

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (!target?.closest(".action-menu-container, .orders-action-menu-portal")) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!openMenuId) return;

    const updateMenuPosition = () => {
      const trigger = menuTriggerRef.current;
      if (!trigger?.isConnected) {
        setOpenMenuId(null);
        return;
      }
      const measuredHeight = menuPanelRef.current?.offsetHeight || 88;
      setMenuPosition(getActionMenuPosition(trigger, measuredHeight));
    };

    updateMenuPosition();
    window.addEventListener("scroll", updateMenuPosition, true);
    window.addEventListener("resize", updateMenuPosition);
    return () => {
      window.removeEventListener("scroll", updateMenuPosition, true);
      window.removeEventListener("resize", updateMenuPosition);
    };
  }, [openMenuId, getActionMenuPosition]);

  /* =====================================================
     API ORDER -> UI GROUP
     ===================================================== */

  const convertToOrderGroup = (apiOrder: any): OrderGroup => {
    const refund = getRefundSummary(apiOrder);
    const orderDate = parseApiDate(apiOrder.order_date);

    const items: OrderItem[] =
      apiOrder.items?.map((item: any) => ({
        id: String(item.line_id || item.id || ""),
        lineId: item.line_id || item.id,
        orderReference: item.order_reference || apiOrder.order_reference || "N/A",
        itemReferenceId: item.item_reference_id || "N/A",
        productName: item.product_name || "N/A",
        categoryName:
          item.category_name ||
          categories.find((c) => String(c.id) === String(item.category_id))?.title ||
          undefined,
        brandName:
          item.brand_name ||
          brands.find((b) => String(b.id) === String(item.brand_id))?.title ||
          undefined,
        sku: item.product_code || "N/A",
        quantity: item.quantity || 0,
        price: `₹${Number(item.unit_price || 0).toLocaleString("en-IN")}`,
        total: `₹${Number(item.line_total || 0).toLocaleString("en-IN")}`,
        unitPrice: item.unit_price || 0,
        lineTotal: item.line_total || 0,
        status: formatStatus(item.delivery_status || "pending"),
        delivery_status: item.delivery_status || "pending",
        image: item.primary_image || item.product_image || undefined,
        productId: item.product_id,
        isReturnable: item.is_returnable,
        availableForReturn: item.available_for_return,
        gstRate: item.gst_rate,
        gstAmount: item.gst_amount,
        categoryId: item.category_id,
        brandId: item.brand_id,
        is_cancel_return_allowed: Boolean(item.is_cancel_return_allowed),
        indiaPost: verifiedItemIndiaPost(apiOrder, item),
        courier_tracking_id:
          getUsableTrackingNumber(
            item.courier_tracking_id,
            item.shipping_details?.courier_tracking_id,
          ) || undefined,
        courierTrackingNumber:
          getUsableTrackingNumber(
            item.courier_tracking_id,
            item.shipping_details?.courier_tracking_id,
          ) || undefined,
        shipping_details: item.shipping_details || null,
        legacyInvoiceNumber: getLegacyInvoiceNumber(item),
        invoiceNumber: item.invoice?.invoice_number || undefined,
        invoice_number: item.invoice?.invoice_number || undefined,
        invoice: item.invoice || null,
      })) || [];

    return {
      id: apiOrder.order_reference,
      orderId: apiOrder.id,
      orderReference: apiOrder.order_reference,
      date: orderDate
        ? orderDate.toLocaleDateString("en-IN", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
        : "N/A",
      orderDateRaw: apiOrder.order_date ?? null,
      customer: apiOrder.user?.name || "N/A",
      customerName: apiOrder.user?.name || "N/A",
      total: `₹${Number(apiOrder.total_payable || 0).toLocaleString("en-IN")}`,
      totalPayable: Number(apiOrder.total_payable || 0),
      paymentStatus: apiOrder.payment_status || "N/A",
      orderStatus: apiOrder.order_status || "N/A",
      orderType: apiOrder.order_type || "retail",
      isDistributor: isDistributorUser(apiOrder.user),
      amountPaid: Number(apiOrder.amount_paid || 0),
      refundAmount: refund.refundAmount,
      netPaidAmount: refund.netAmount,
      hasRefund: refund.hasRefund,
      refundDataMissing: refund.missing,
      subtotal: apiOrder.subtotal || 0,
      totalGst: apiOrder.total_gst || 0,
      shippingCharge: apiOrder.shipping_charge || 0,
      userId: apiOrder.user?.id || 0,
      userEmail: apiOrder.user?.email || "N/A",
      userPhone: apiOrder.user?.phone || "N/A",
      shippingAddress: apiOrder.shipping_address?.full_address || "N/A",
      shippingAddressFull: apiOrder.shipping_address?.full_address || "N/A",
      trackingNumber: apiOrder.courier_tracking_id || "N/A",
      paymentGateway: apiOrder.payment_gateway || undefined,
      gatewayTransactionId: apiOrder.gateway_transaction_id || undefined,
      courierCompany: apiOrder.shipping_details?.courier_company || apiOrder.courier_company || undefined,
      courierTrackingNumber: apiOrder.courier_tracking_id || apiOrder.shipping_details?.courier_tracking_id || undefined,
      indiaPost: null,
      courierDeliveryDate: apiOrder.courier_delivery_date || undefined,
      shippingDetails: apiOrder.shipping_details || undefined,
      items,
    };
  };
  /** The server already filtered + paginated — these are exactly the rows to show */
  const orderGroups = useMemo(
    () => orders.map(convertToOrderGroup),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [orders, categories, brands],
  );

  const itemCountOnPage = useMemo(
    () => orderGroups.reduce((sum, g) => sum + g.items.length, 0),
    [orderGroups],
  );

  const getItemStatus = (item: OrderItem) => normalizeItemStatus(item);

  /* =====================================================
     INITIAL SEARCH (navigated here from another page)
     ===================================================== */

  const initialSearchHandledRef = useRef<string | null>(null);

  // 1) put the reference into the search box -> API search
  useEffect(() => {
    if (!initialSearchOrderReference) return;
    setSearch(initialSearchOrderReference);
    setDebouncedSearch(initialSearchOrderReference);
    setCurrentPage(1);
  }, [initialSearchOrderReference]);

  // 2) once the API result is in, select it / open the view popup
  useEffect(() => {
    if (!initialSearchOrderReference && !initialSearchOrderId) return;
    if (loading) return;
    if (initialSearchOrderReference && debouncedSearch !== initialSearchOrderReference) return;

    const searchKey = `${initialSearchOrderReference || ""}-${initialSearchOrderId || ""}`;
    if (initialSearchHandledRef.current === searchKey) return;
    initialSearchHandledRef.current = searchKey;

    const matchedApiOrder = orders.find((o) =>
      initialSearchOrderReference
        ? o.order_reference === initialSearchOrderReference ||
        o.master_order_id === initialSearchOrderReference
        : o.id === initialSearchOrderId,
    );

    if (matchedApiOrder) {
      const uiOrder = orderGroups.find((r) => r.id === matchedApiOrder.order_reference);
      if (uiOrder) onSelectOrder(uiOrder);

      if (initialSearchAutoOpenView) {
        setSelectedOrderForView(matchedApiOrder.order_reference);
        setSelectedOrderDataForView(matchedApiOrder);
        setShowViewPopup(true);
      }

      window.setTimeout(() => {
        try {
          window.scrollTo({ top: 0, behavior: "smooth" });
        } catch {
          window.scrollTo(0, 0);
        }
      }, 300);
    } else if (initialSearchOrderId && initialSearchAutoOpenView) {
      // not in the list — popup loads the order by id on its own
      setSelectedOrderForView(String(initialSearchOrderId));
      setSelectedOrderDataForView(null);
      setShowViewPopup(true);
    }

    onInitialSearchConsumed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    initialSearchOrderReference,
    initialSearchOrderId,
    loading,
    debouncedSearch,
    orders,
  ]);

  /* =====================================================
     FILTER OPTIONS + CHIPS
     ===================================================== */

  const uniqueTitles = (list: { title: string }[]) => {
    const seen = new Set<string>();
    return list.filter((entry) => {
      const key = normalizeName(entry.title);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };

  const statusOptions: CustomSelectOption[] = [
    { value: "", label: "All Status" },
    ...availableStatuses.map((s) => ({ value: s, label: formatStatus(s) })),
  ];
  const accountTypeOptions: CustomSelectOption[] = [
    { value: "", label: "All Accounts" },
    { value: "retail", label: "Customer" },
    { value: "distributor", label: "Distributor" },
  ];
  const categoryOptions: CustomSelectOption[] = [
    { value: "", label: "All Categories" },
    ...uniqueTitles(categories).map((c) => ({ value: c.title.trim(), label: c.title })),
  ];
  const brandOptions: CustomSelectOption[] = [
    { value: "", label: "All Brands" },
    ...uniqueTitles(brands).map((b) => ({ value: b.title.trim(), label: b.title })),
  ];
  const dateRangeOptions: CustomSelectOption[] = DATE_RANGE_OPTIONS.map((o) => ({
    value: o.value,
    label: o.label,
  }));
  const perPageOptions: CustomSelectOption[] = PER_PAGE_OPTIONS.map((n) => ({
    value: String(n),
    label: `${n} / page`,
  }));

  const rangeLabel = useMemo(() => {
    if (filters.dateRange === "all") return "";
    if (filters.dateRange === "custom") {
      if (!filters.from && !filters.to) return "";
      return `${filters.from ? formatYMDLabel(filters.from) : "Start"} → ${filters.to ? formatYMDLabel(filters.to) : "Today"
        }`;
    }
    return DATE_RANGE_OPTIONS.find((o) => o.value === filters.dateRange)?.label || "";
  }, [filters.dateRange, filters.from, filters.to]);

  const chips = useMemo(() => {
    const list: { key: string; label: string; onRemove: () => void }[] = [];
    if (debouncedSearch)
      list.push({
        key: "search",
        label: `Search: ${debouncedSearch}`,
        onRemove: () => {
          setSearch("");
          setDebouncedSearch("");
          setCurrentPage(1);
        },
      });
    if (filters.status)
      list.push({
        key: "status",
        label: `Status: ${formatStatus(filters.status)}`,
        onRemove: () => setFilter({ status: "" }),
      });
    if (filters.accountType)
      list.push({
        key: "accountType",
        label: filters.accountType === "retail" ? "Customer" : "Distributor",
        onRemove: () => setFilter({ accountType: "" }),
      });
    if (filters.category)
      list.push({
        key: "category",
        label: `Category: ${filters.category}`,
        onRemove: () => setFilter({ category: "" }),
      });
    if (filters.brand)
      list.push({
        key: "brand",
        label: `Brand: ${filters.brand}`,
        onRemove: () => setFilter({ brand: "" }),
      });
    if (rangeLabel)
      list.push({
        key: "date",
        label: rangeLabel,
        onRemove: () => setFilter({ dateRange: "all", from: "", to: "" }),
      });
    return list;
  }, [debouncedSearch, filters, rangeLabel, setFilter]);

  const activeFilterLabel = chips.length
    ? chips.map((c) => c.label).join(" • ")
    : "All Orders";

  const hasActiveFilters = chips.length > 0 || search.trim() !== "";

  const clearFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setFilters(EMPTY_FILTERS);
    setCurrentPage(1);
  };

  /* =====================================================
     PAGINATION
     ===================================================== */

  const totalPages = pagination?.last_page ?? 1;
  const totalOrders = pagination?.total ?? 0;

  const changePage = (page: number) => {
    setCurrentPage(Math.min(Math.max(page, 1), totalPages));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  /** windowed page numbers: 1 … 4 5 6 … 20 */
  const pageNumbers = useMemo<(number | "dots-l" | "dots-r")[]>(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | "dots-l" | "dots-r")[] = [1];
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    if (start > 2) pages.push("dots-l");
    for (let p = start; p <= end; p++) pages.push(p);
    if (end < totalPages - 1) pages.push("dots-r");
    pages.push(totalPages);
    return pages;
  }, [currentPage, totalPages]);

  /* =====================================================
     ACTIONS
     ===================================================== */

  const handleViewOrder = (orderRef: string) => {
    const apiOrder = orders.find((o) => o.order_reference === orderRef);
    if (apiOrder) {
      setSelectedOrderForView(apiOrder.order_reference);
      setSelectedOrderDataForView(apiOrder);
      setShowViewPopup(true);
      const uiOrder = orderGroups.find((o) => o.id === orderRef);
      if (uiOrder) onSelectOrder(uiOrder);
    }
  };

  const handleOpenInvoicePdf = async (orderId: number, itemId?: number) => {
    if (!itemId || !Number.isFinite(Number(itemId)) || Number(itemId) <= 0) {
      toast.error("Item ID is required to fetch the invoice.");
      return;
    }

    const pdfWindow = window.open("", "_blank");
    if (pdfWindow) {
      pdfWindow.document.title = "Preparing Indiekonnect invoice";
      pdfWindow.document.body.textContent = "Loading item invoice and generating PDF...";
    }

    try {
      toast.loading("Loading item invoice...", { id: "invoice-pdf" });

      const [invoiceResult, detailsResult] = await Promise.allSettled([
        orderInvoiceApi.getByOrderId(orderId, itemId),
        orderApi.getOrderDetails(String(orderId)),
      ]);

      if (invoiceResult.status !== "fulfilled") {
        throw invoiceResult.reason;
      }
      const response = invoiceResult.value;
      if (!response?.data?.success || !response?.data?.data) {
        throw new Error(response?.data?.message || "Invoice data unavailable");
      }

      const payload = response.data.data;
      const invoiceType = payload.invoice_type; // "single_item" | "full_order"
      const existingOrder = payload.order || {};
      const detailResponse: any =
        detailsResult.status === "fulfilled"
          ? detailsResult.value?.data?.data || detailsResult.value?.data
          : null;
      const detailOrder = detailResponse?.order || detailResponse || {};

      const toArray = (raw: any): any[] =>
        Array.isArray(raw) ? raw : raw && typeof raw === "object" ? [raw] : [];

      const invoiceItemsArray = toArray(existingOrder.order_items ?? existingOrder.items);
      const detailItemsArray = toArray(detailOrder.order_items ?? detailOrder.items);

      const normalizedDetailItems = detailItemsArray.map((item: any) => ({
        ...item,
        id: item.id ?? item.line_id ?? item.order_line_id,
        product_name: item.product_name ?? item.name,
        product_code: item.product_code ?? item.sku,
        unit_price: item.unit_price,
        taxable_value:
          item.taxable_value ?? Number(item.unit_price || 0) * Number(item.quantity || 0),
        total_shipping_charge: item.total_shipping_charge ?? item.total_delivery_charge,
      }));

      const fullItems =
        invoiceType === "single_item"
          ? invoiceItemsArray
          : invoiceItemsArray.length
            ? invoiceItemsArray
            : normalizedDetailItems;

      if (!fullItems.length) {
        throw new Error("Invoice response did not include order items. Cannot generate PDF.");
      }

      const mergedOrder = {
        ...detailOrder,
        ...existingOrder,
        billing_address:
          existingOrder.billing_address ||
          detailOrder.billing_address ||
          detailOrder.user?.billing_address,
        delivery_address:
          existingOrder.delivery_address ||
          detailOrder.delivery_address ||
          detailOrder.user?.delivery_address,
        user: existingOrder.user || detailOrder.user,
        order_items: fullItems,
      };

      if (detailsResult.status === "rejected") {
        console.warn("Order details request failed; using invoice response", detailsResult.reason);
      }

      const { openInvoicePdfInNewTab } = await import("./csvUtils");
      await openInvoicePdfInNewTab({ ...payload, order: mergedOrder }, itemId, pdfWindow);
    } catch (err: any) {
      pdfWindow?.close();
      console.error("Invoice PDF error:", err);
      toast.error(err?.response?.data?.message || err?.message || "Failed to load invoice.");
    } finally {
      toast.dismiss("invoice-pdf");
    }
  };

  const canItemDispatch = (item: OrderItem) => getItemStatus(item) === "confirmed";
  const canItemShip = (item: OrderItem) => getItemStatus(item) === "dispatched";
  const canItemDeliver = (item: OrderItem) => {
    const status = normalizeItemStatus(item);
    return status === "shipped" || status === "undelivered";
  };

  const canItemMarkUndelivered = (item: OrderItem) => {
    const status = normalizeItemStatus(item);
    return status === "shipped";
  };
  const isFullyDelivered = (item: OrderItem) => getItemStatus(item) === "delivered";
  const isTerminalStatus = (item: OrderItem) => TERMINAL_STATUSES.includes(getItemStatus(item));

  /** Cancel/Return state for the WHOLE order (looks at non-closed items) */
  const getOrderCancelReturnState = (group: OrderGroup): CancelReturnState => {
    const eligible = group.items.filter((it) => !isTerminalStatus(it));
    if (eligible.length === 0) return "closed";
    const allowedCount = eligible.filter((it) => Boolean(it.is_cancel_return_allowed)).length;
    if (allowedCount === eligible.length) return "allowed";
    if (allowedCount === 0) return "not_allowed";
    return "partial";
  };

  const handleToggleOrderCancelReturn = async (group: OrderGroup) => {
    const eligible = group.items.filter((it) => !isTerminalStatus(it));

    if (eligible.length === 0) {
      toast.error("This order is closed. Cancel/Return cannot be changed.");
      return;
    }

    const allAllowed = eligible.every((it) => Boolean(it.is_cancel_return_allowed));
    const newValue = !allAllowed;
    const orderReference = group.orderReference || group.id;
    const key = `order-${group.id}`;

    setTogglingCancelReturn((prev) => new Set(prev).add(key));

    try {
      const response = await orderApi.toggleCancelReturnByReference(orderReference, newValue);
      if (!response?.data?.success) {
        throw new Error(response?.data?.message || "Failed to update");
      }

      const eligibleLineIds = new Set(eligible.map((it) => Number(it.lineId || it.id)));
      setOrders((prevOrders) =>
        prevOrders.map((o) =>
          o.order_reference !== orderReference
            ? o
            : {
              ...o,
              items: (o.items || []).map((it: any) =>
                eligibleLineIds.has(Number(it.line_id || it.id))
                  ? { ...it, is_cancel_return_allowed: newValue }
                  : it,
              ),
            },
        ),
      );

      toast.success(
        newValue
          ? "Cancel/Return allowed for this order"
          : "Cancel/Return not allowed for this order",
      );
    } catch (err: any) {
      console.error(err);
      toast.error(
        err?.response?.data?.message || err?.message || "Failed to update cancel/return option",
      );
    } finally {
      setTogglingCancelReturn((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };

  const handleMarkUndelivered = async (
    order: Order,
    item: OrderItem,
  ): Promise<string | null> => {
    const lineId = Number(item.lineId ?? item.id);
    if (!Number.isSafeInteger(lineId) || lineId <= 0) {
      toast.error("Invalid order line ID");
      return "Invalid order line ID";
    }

    const orderReference = order.orderReference || order.id;
    const key = `${order.id}-${lineId}`;
    setMarkingUndelivered((prev) => new Set(prev).add(key));

    // Optimistically update only the matching order line.
    setOrders((prevOrders) =>
      prevOrders.map((currentOrder) =>
        currentOrder.order_reference !== orderReference
          ? currentOrder
          : {
            ...currentOrder,
            items: (currentOrder.items || []).map((currentItem: any) => {
              const currentLineId = Number(
                currentItem.line_id ?? currentItem.lineId ?? currentItem.id,
              );
              return currentLineId === lineId
                ? { ...currentItem, delivery_status: "undelivered" }
                : currentItem;
            }),
          },
      ),
    );

    let errorMessage: string | null = null;

    try {
      const response = await orderApi.markUndelivered(lineId);

      // The undelivered endpoint currently returns `message`, `order_line`, and
      // `order` at the response root; it may omit a `success` boolean.
      // Treat an explicit success:false as failure, but an omitted flag as success.
      if (response?.data?.success === false) {
        throw new Error(response?.data?.message || "Failed to mark as undelivered");
      }

      toast.success(response?.data?.message || "Item marked as undelivered.");
    } catch (err: any) {
      console.error("Mark item undelivered error:", err);
      const message: string =
        err?.response?.data?.message || err?.message || "Failed to mark as undelivered";
      errorMessage = message;
      toast.error(message);
    } finally {
      // Reload server data to confirm the final state (or revert an optimistic update).
      try {
        await loadOrders();
      } finally {
        setMarkingUndelivered((prev) => {
          const next = new Set(prev);
          next.delete(key);
          return next;
        });
      }
    }

    return errorMessage;
  };

  /**
   * Save manual courier details. First dispatch uses /orders/dispatch;
   * tracking edits (dispatched or shipped) and re-dispatches use
   * /orders/update-courier-details once per order line. Re-dispatch accepts
   * either the same or a new tracking number and sends that value as
   * `new_tracking_id`.
   */
  const handleDispatch = async (trackingDetails: any) => {
    const orderReference = String(
      selectedOrderForDispatch?.orderReference ||
        selectedOrderForDispatch?.id ||
        trackingDetails?.orderId ||
        "",
    ).trim();

    if (!orderReference) {
      throw new Error("Order reference is missing. Please refresh the order and try again.");
    }

    const itemIds = Array.from(
      new Set(
        (trackingDetails?.itemIds || [])
          .map((id: unknown) => Number(id))
          .filter((id: number) => Number.isSafeInteger(id) && id > 0),
      ),
    ) as number[];

    if (!itemIds.length) {
      throw new Error("A valid order item is required for this courier update.");
    }

    const trackingNumber = String(trackingDetails?.trackingNumber || "").trim();
    const courierCompany = String(trackingDetails?.courierName || "").trim();
    const deliveryNotes = String(trackingDetails?.notes || "").trim();

    if (!trackingNumber || !courierCompany) {
      throw new Error("Tracking number and courier company are required.");
    }

    if (trackingDetails?.action === "dispatch") {
      const response = await orderApi.dispatchOrder({
        order_reference: orderReference,
        dispatch_all: Boolean(trackingDetails.isFullOrder),
        items: itemIds.map((order_line_id) => ({ order_line_id })),
        courier_tracking_id: trackingNumber,
        courier_company: courierCompany,
        ...(deliveryNotes ? { delivery_notes: deliveryNotes } : {}),
      });

      if (response?.data?.success === false || !response?.data?.success) {
        throw new Error(response?.data?.message || "Courier dispatch failed.");
      }

      toast.success(response?.data?.message || "Order dispatched successfully.");
    } else {
      // The endpoint accepts one order line per request. Do not use the regular
      // dispatch endpoint for an existing or delivered order line.
      for (const orderLineId of itemIds) {
        const response = await orderApi.updateCourierDetails({
          order_reference: orderReference,
          order_line_id: orderLineId,
          new_tracking_id: trackingNumber,
          courier_company: courierCompany,
          ...(deliveryNotes ? { delivery_notes: deliveryNotes } : {}),
        });

        const updateBody: any = response?.data;
        const updateResult: any = updateBody?.data ?? updateBody;
        if (updateBody?.success === false || updateResult?.success === false) {
          throw new Error(
            updateBody?.message ||
              updateResult?.message ||
              "Courier tracking update failed.",
          );
        }
      }

      toast.success(
        trackingDetails?.action === "redispatch"
          ? "Order re-dispatched and tracking details updated."
          : "Tracking details updated successfully.",
      );
    }

    await loadOrders();
  };

  const closeViewPopup = () => {
    setShowViewPopup(false);
    setSelectedOrderForView(null);
    setSelectedOrderDataForView(null);
  };
  const closeDispatchPopup = () => {
    setShowDispatchPopup(false);
    setSelectedOrderForDispatch(null);
    setSelectedItemsForDispatch([]);
  };
  const closeShipPopup = () => {
    setShowShipPopup(false);
    setSelectedOrderForShip(null);
    setSelectedItemsForShip([]);
  };
  const closeDeliverPopup = () => {
    setShowDeliverPopup(false);
    setSelectedOrderForDeliver(null);
    setSelectedItemsForDeliver([]);
  };

  const openDispatchChoicePopup = (group: OrderGroup, item: OrderItem) => {
    setSelectedOrderForDispatchChoice(group);
    setSelectedItemForDispatchChoice(item);
    setShowDispatchChoicePopup(true);
  };
  const closeDispatchChoicePopup = () => {
    setShowDispatchChoicePopup(false);
    setSelectedOrderForDispatchChoice(null);
    setSelectedItemForDispatchChoice(null);
  };

  // India Post automated dispatch (button currently disabled in the choice popup)
  const handleChooseIndiaPost = () => {
    const row = selectedOrderForDispatchChoice;
    if (!row) return;
    const orderId = Number(row.orderId);
    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
      toast.error("Invalid database order ID. Please refresh the orders list.");
      return;
    }
    closeDispatchChoicePopup();
    navigate(`/orders/${orderId}/dispatch`);
  };

  const handleChooseManual = () => {
    const row = selectedOrderForDispatchChoice;
    const item = selectedItemForDispatchChoice;
    if (!row || !item) return;
    closeDispatchChoicePopup();
    setSelectedOrderForDispatch(row);
    setSelectedItemsForDispatch([item]);
    setShowDispatchPopup(true);
  };

  const openRedispatch = (group: OrderGroup, item: OrderItem) => {
    setSelectedOrderForDispatch(group);
    setSelectedItemsForDispatch([item]);
    setShowDispatchPopup(true);
  };

  const openShip = (group: OrderGroup, item: OrderItem) => {
    setSelectedOrderForShip(group);
    setSelectedItemsForShip([item]);
    setShowShipPopup(true);
  };
  const openDeliver = (group: OrderGroup, item: OrderItem) => {
    setSelectedOrderForDeliver(group);
    setSelectedItemsForDeliver([item]);
    setShowDeliverPopup(true);
  };

  /* =====================================================
     EXPAND / COLLAPSE (accordion)
     - first order open by default
     - page / filter / search change -> only the first order is open again
     ===================================================== */

  const showSkeletonRows = loading && orders.length === 0;
  const isRefreshing = loading && orders.length > 0;

  const [expandedOrders, setExpandedOrders] = useState<Set<string>>(() => new Set());

  const visibleGroups = orderGroups;
  const firstVisibleId = visibleGroups[0]?.id ?? null;
  const expandKey = [currentPage, perPage, JSON.stringify(apiFilters), debouncedSearch, firstVisibleId].join("|");
  const lastExpandKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!firstVisibleId) return;
    if (lastExpandKeyRef.current === expandKey) return;
    lastExpandKeyRef.current = expandKey;
    setExpandedOrders(new Set([firstVisibleId]));
  }, [expandKey, firstVisibleId]);

  const toggleOrderExpanded = (id: string) => {
    setExpandedOrders((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const expandAllOrders = () => setExpandedOrders(new Set(visibleGroups.map((g) => g.id)));
  const collapseAllOrders = () => setExpandedOrders(new Set());

  const allVisibleExpanded =
    visibleGroups.length > 0 && visibleGroups.every((g) => expandedOrders.has(g.id));
  const anyVisibleExpanded = visibleGroups.some((g) => expandedOrders.has(g.id));

  /** delivered / total progress for the order header */
  const getOrderProgress = (group: OrderGroup) => {
    const total = group.items.length;
    const delivered = group.items.filter((it) => getItemStatus(it) === "delivered").length;
    return { total, delivered, percent: total > 0 ? Math.round((delivered / total) * 100) : 0 };
  };

  /* =====================================================
     SMALL RENDERERS
     ===================================================== */

  const renderCancelReturnPill = (state: CancelReturnState) => {
    if (state === "closed") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-[#D6E2F0] bg-[#F3F4F6] px-2 py-0.5 text-[10px] font-bold text-[#9CA3AF]">
          Cancel/Return: Closed
        </span>
      );
    }
    if (state === "allowed") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-[#2D6FE8]/25 bg-[#EAF3FF] px-2 py-0.5 text-[10px] font-bold text-[#2D6FE8]">
          <FiCheckCircle size={10} /> Cancel/Return: Allowed
        </span>
      );
    }
    if (state === "partial") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-[#F2C94C]/40 bg-[#FFF7D6] px-2 py-0.5 text-[10px] font-bold text-[#A16207]">
          Cancel/Return: Partial
        </span>
      );
    }
  };

  const toggleMenu = (menuId: string, trigger: HTMLButtonElement, estimatedHeight: number) => {
    if (openMenuId === menuId) {
      setOpenMenuId(null);
      return;
    }
    menuTriggerRef.current = trigger;
    setMenuPosition(getActionMenuPosition(trigger, estimatedHeight));
    setOpenMenuId(menuId);
  };

  /** Floating menu (portal) – order-level OR item-level */
  const renderActionMenuPortal = () => {
    if (!openMenuId || !menuPosition || typeof document === "undefined") return null;

    let content: React.ReactNode = null;

    if (openMenuId.startsWith("order:")) {
      const orderRef = openMenuId.slice("order:".length);
      const group = orderGroups.find((g) => g.id === orderRef);
      if (!group) return null;

      const state = getOrderCancelReturnState(group);
      const isToggling = togglingCancelReturn.has(`order-${group.id}`);

      content =
        state === "closed" ? (
          <div className="flex w-full cursor-not-allowed items-center gap-2 px-4 py-2 text-left text-xs text-[#9CA3AF]">
            <FiCheckCircle size={13} />
            Closed
          </div>
        ) : canToggleCancelReturn ? (
          <button
            type="button"
            onClick={() => {
              setOpenMenuId(null);
              handleToggleOrderCancelReturn(group);
            }}
            disabled={isToggling}
            className={`flex w-full items-center justify-between px-4 py-2 text-left text-xs hover:bg-[#F4F8FD] disabled:opacity-60 ${state === "allowed" ? "text-[#2D6FE8]" : "text-[#6B7280]"
              }`}
          >
            <div className="flex items-center gap-2">
              {isToggling ? (
                <FiLoader size={13} className="animate-spin" />
              ) : state === "allowed" ? (
                <FiCheckCircle size={13} />
              ) : (
                <FiX size={13} />
              )}
              Cancel/Return
            </div>
            <span className="text-[10px] font-semibold">
              {state === "allowed" ? "Allowed" : state === "partial" ? "Partial" : "Not Allowed"}
            </span>
          </button>
        ) : (
          <div className="px-4 py-2 text-xs text-[#9CA3AF]">No actions available</div>
        );
    } else if (openMenuId.startsWith("item:")) {
      const [, orderRef, itemId] = openMenuId.split(":");
      const group = orderGroups.find((g) => g.id === orderRef);
      const item = group?.items.find((it) => it.id === itemId);
      if (!group || !item) return null;

      content =
        item.invoiceNumber && group.orderId && canViewInvoice ? (
          <button
            type="button"
            onClick={() => {
              setOpenMenuId(null);
              handleOpenInvoicePdf(group.orderId!, item.lineId || parseInt(item.id));
            }}
            className="flex w-full items-center gap-2 px-4 py-2 text-left text-xs text-[#111827] hover:bg-[#F4F8FD]"
          >
            <FiFileText size={13} className="text-[#2D6FE8]" />
            View Invoice
          </button>
        ) : (
          <div className="px-4 py-2 text-xs text-[#9CA3AF]">No invoice available</div>
        );
    }

    if (!content) return null;

    return createPortal(
      <AnimatePresence>
        <motion.div
          ref={menuPanelRef}
          initial={{ opacity: 0, scale: 0.95, y: menuPosition.placement === "above" ? 8 : -8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: menuPosition.placement === "above" ? 8 : -8 }}
          transition={{ duration: 0.15 }}
          style={{
            top: menuPosition.top,
            left: menuPosition.left,
            transformOrigin: menuPosition.placement === "above" ? "bottom right" : "top right",
          }}
          className="orders-action-menu-portal fixed z-[2147483000] max-h-[calc(100vh-24px)] w-48 overflow-y-auto rounded-xl border border-[#DCE6F2] bg-white py-1 shadow-xl"
        >
          {content}
        </motion.div>
      </AnimatePresence>,
      document.body,
    );
  };

  const renderItemActionButtons = (group: OrderGroup, item: OrderItem) => {
    const status = normalizeItemStatus(item);
    const isDispatchable = status === "confirmed" && canDispatch;
    const isShipable = status === "dispatched" && canShip;

    // For shipped or delivered items, show BOTH actions together when the user has delivery access.
    const isDeliverable = (status === "shipped" || status === "undelivered") && canDeliver;
    const isUndeliverable = (status === "shipped" || status === "delivered") && canMarkUndelivered;
    const canRedispatchItem =
      (status === "undelivered" || status === "delivered") && canDispatch;
    // Edit Tracking: SHIPPED -> always (tracking ID optional, can be added);
    // DISPATCHED -> only when a real tracking ID already exists.
    const canEditTracking = canEditTrackingForItem(item) && canDispatch;
    const isMarking = markingUndelivered.has(`${group.id}-${Number(item.lineId ?? item.id)}`);
    const hasInvoice = Boolean(item.invoiceNumber);
    const itemMenuId = `item:${group.id}:${item.id}`;

    const base =
      "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-[11px] font-bold transition-all";
    const blue =
      "border-[#2D6FE8]/20 bg-[#F4F8FD] text-[#2D6FE8] hover:border-transparent hover:bg-[#2D6FE8] hover:text-white";
    const blueStrong =
      "border-[#2D6FE8]/30 bg-[#EAF3FF] text-[#2D6FE8] hover:border-transparent hover:bg-[#2D6FE8] hover:text-white";
    const red =
      "border-[#C23B32]/25 bg-[#FDF0EF] text-[#C23B32] hover:border-transparent hover:bg-[#C23B32] hover:text-white disabled:cursor-not-allowed disabled:opacity-60";

    return (
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {isDispatchable && (
          <button
            type="button"
            onClick={() => openDispatchChoicePopup(group, item)}
            className={`${base} ${blue}`}
            title="Dispatch item"
          >
            <FiTruck size={14} /> Dispatch
          </button>
        )}

        {isShipable && (
          <button
            type="button"
            onClick={() => openShip(group, item)}
            className={`${base} ${blue}`}
            title="Ship item"
          >
            <FiSend size={14} /> Ship
          </button>
        )}

        {canRedispatchItem && (
          <button
            type="button"
            onClick={() => openRedispatch(group, item)}
            disabled={isMarking}
            className={`${base} ${blue} disabled:cursor-not-allowed disabled:opacity-60`}
            title="Re-dispatch using the current or a new tracking number"
          >
            <FiTruck size={14} /> Re-dispatch
          </button>
        )}

        {isDeliverable && (
          <button
            type="button"
            onClick={() => openDeliver(group, item)}
            disabled={isMarking}
            className={`${base} ${blueStrong} disabled:cursor-not-allowed disabled:opacity-60`}
            title="Mark as delivered"
          >
            <FiCheckCircle size={14} /> Deliver
          </button>
        )}

        {isUndeliverable && (
          <button
            type="button"
            onClick={() => setUndeliveredTarget({ order: group, item })}
            disabled={isMarking}
            className={`${base} ${red}`}
            title="Mark as undelivered"
          >
            {isMarking ? (
              <FiLoader size={14} className="animate-spin" />
            ) : (
              <FiRotateCcw size={14} />
            )}
            {isMarking ? "Saving..." : "Undelivered"}
          </button>
        )}

        {/* Edit is available while the item is dispatched or shipped and has a real tracking ID. */}
        {canEditTracking && (
          <button
            type="button"
            onClick={() => openRedispatch(group, item)}
            disabled={isMarking}
            className={`${base} ${blueStrong} disabled:cursor-not-allowed disabled:opacity-60`}
            title="Edit tracking details"
          >
            <FiEdit size={14} /> Edit Tracking
          </button>
        )}
        {hasInvoice && group.orderId && canViewInvoice && (
          <div className="action-menu-container relative">
            <button
              type="button"
              onClick={(event) => toggleMenu(itemMenuId, event.currentTarget, 48)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#2D6FE8]/20 bg-[#F4F8FD] text-[#2D6FE8] transition-all hover:border-transparent hover:bg-[#2D6FE8] hover:text-white"
              title="Item Actions (Invoice)"
            >
              <FiMoreVertical size={14} />
            </button>
          </div>
        )}
      </div>
    );
  };

  /** small stacked product thumbnails shown in the order header */
  const renderThumbStack = (group: OrderGroup) => {
    const shown = group.items.slice(0, 3);
    const extra = group.items.length - shown.length;
    return (
      <div className="flex items-center -space-x-2">
        {shown.map((it) =>
          it.image ? (
            <img
              key={it.id}
              src={it.image}
              alt={it.productName}
              title={it.productName}
              className="h-8 w-8 rounded-lg border-2 border-white bg-white object-cover shadow-sm"
            />
          ) : (
            <div
              key={it.id}
              title={it.productName}
              className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-white bg-[#DBEAFE] text-[#2D6FE8] shadow-sm"
            >
              <FiPackage size={12} />
            </div>
          ),
        )}
        {extra > 0 && (
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-white bg-[#2D6FE8] text-[10px] font-bold text-white shadow-sm">
            +{extra}
          </div>
        )}
      </div>
    );
  };

  /** one order = one expandable card */
  const renderOrderCard = (group: OrderGroup) => {
    const cancelState = getOrderCancelReturnState(group);
    const orderMenuId = `order:${group.id}`;
    const isExpanded = expandedOrders.has(group.id);
    const isSelected = selectedOrderId === group.id;
    const progress = getOrderProgress(group);
    const panelId = `order-panel-${group.id}`;
    const statusKey = group.orderStatus?.toLowerCase() || "";
    const isConfirmed = statusKey === "confirmed";
    const isPaymentFailed = statusKey === "payment_failed";
    const isCancelled = statusKey === "cancelled";
    const isToday = isTodayOrder(group.orderDateRaw);
    const orderTime = isToday
      ? parseApiDate(group.orderDateRaw as string)?.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      })
      : "";

    return (
      <motion.div
        layout="position"
        key={group.id}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className={`overflow-hidden rounded-2xl border bg-white transition-shadow ${getStatusCardBorder(group.orderStatus)} ${isExpanded
          ? "shadow-[0_14px_34px_-18px_rgba(45,111,232,0.45)]"
          : "shadow-sm hover:shadow-[0_10px_24px_-16px_rgba(45,111,232,0.35)]"
          } ${isSelected ? "ring-2 ring-[#2D6FE8]/25" : ""}`}
      >
        {/* ---------- ORDER HEADER ---------- */}
        <div
          role="button"
          tabIndex={0}
          aria-expanded={isExpanded}
          aria-controls={panelId}
          onClick={() => toggleOrderExpanded(group.id)}
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              toggleOrderExpanded(group.id);
            }
          }}
          className={`relative flex cursor-pointer select-none flex-col gap-3 px-4 py-3.5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2D6FE8]/40 sm:px-5 lg:flex-row lg:items-center lg:justify-between ${isPaymentFailed && !isExpanded
            ? `${isToday ? "opacity-75" : "opacity-55 grayscale-[40%]"} transition-all hover:opacity-100 hover:grayscale-0 focus-within:opacity-100 `
            : ""
            }${isExpanded
              ? "bg-gradient-to-r from-[#EAF3FF] via-[#F1F7FF] to-white"
              : isCancelled
                ? "bg-gradient-to-r from-[#FEF2F2] via-[#FFF8F8] to-white hover:from-[#FDE8E8]"
                : isConfirmed
                  ? "bg-gradient-to-r from-[#EFF6FF] via-[#F7FAFF] to-white hover:from-[#E6F0FF]"
                  : isToday
                    ? "bg-gradient-to-r from-[#F5F3FF] via-[#FBFAFF] to-white hover:from-[#EDE9FE]"
                    : "bg-white hover:bg-[#F8FBFF]"
            }`}
        >
          <span
            className={`absolute left-0 top-0 h-full w-1 transition-colors ${isToday
              ? "bg-gradient-to-b from-[#A78BFA] to-[#7C3AED]"
              : isExpanded ? "bg-[#2D6FE8]" : "bg-transparent"
              }`}
          />

          {/* LEFT */}
          <div className="flex min-w-0 items-start gap-3 sm:items-center">
            <button
              type="button"
              aria-label={isExpanded ? "Collapse order" : "Expand order"}
              title={isExpanded ? "Collapse" : "Expand"}
              onClick={(e) => {
                e.stopPropagation();
                toggleOrderExpanded(group.id);
              }}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-all ${isExpanded
                ? "border-transparent bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] text-white shadow-[0_8px_16px_-8px_rgba(45,111,232,0.6)]"
                : "border-[#2D6FE8]/20 bg-[#F4F8FD] text-[#2D6FE8] hover:border-transparent hover:bg-[#2D6FE8] hover:text-white"
                }`}
            >
              {isExpanded ? <FiChevronUp size={18} strokeWidth={2.5} /> : <FiChevronDown size={18} strokeWidth={2.5} />}
            </button>

            <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#2D6FE8] shadow-sm sm:flex">
              <FiPackage size={18} />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-bold tracking-tight text-[#111827]">{group.id}</p>
                {isToday && (
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white ">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75 motion-reduce:hidden" />
                      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
                    </span>
                    Today
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${getStatusBadge(group.orderStatus)}`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  {formatStatus(group.orderStatus)}
                </span>
                {renderCancelReturnPill(cancelState)}
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11px] text-[#4B5563]">
                <span className="inline-flex items-center gap-1 font-semibold text-[#111827]">
                  <FiUser size={11} className="text-[#2D6FE8]" />
                  {group.customer}
                </span>
                <span className="text-[#9CA3AF]">•</span>
                <span className="inline-flex items-center gap-1">
                  <FiCalendar size={11} className="text-[#2D6FE8]" />
                  {isToday ? `Today, ${orderTime}` : group.date}
                </span>
                <span className="text-[#9CA3AF]">•</span>
                <span className="capitalize">
                  {group.isDistributor
                    ? "Distributor"
                    : group.orderType === "retail" ? "Customer" : group.orderType}
                </span>
                <span className="text-[#9CA3AF]">•</span>
                <span>
                  {group.items.length} item{group.items.length > 1 ? "s" : ""}
                </span>
              </p>
            </div>
          </div>

          {/* RIGHT */}
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 pl-12 lg:justify-end lg:pl-0">
            <div className="flex items-center gap-4">
              {!isExpanded && renderThumbStack(group)}

              <div className="w-[120px]">
                <div className="flex items-center justify-between text-[10px] font-semibold text-[#4B5563]">
                  <span>Delivered</span>
                  <span className="text-[#111827]">
                    {progress.delivered}/{progress.total}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#DCE6F2]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#4F8FF7] to-[#2D6FE8] transition-all duration-500"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6B7280]">Order Total</p>
                <p className="text-sm font-bold text-[#1E40AF]">{group.total}</p>
                {group.hasRefund && (
                  <p className="mt-1 text-[11px] font-semibold text-[#C23B32]">
                    Refund: {group.refundAmount == null ? "Not available" : formatMoney(group.refundAmount)}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleViewOrder(group.id);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#2D6FE8]/20 bg-white text-[#2D6FE8] transition-all hover:border-transparent hover:bg-[#2D6FE8] hover:text-white hover:shadow-[0_6px_14px_-6px_rgba(45,111,232,0.5)]"
                title="View Order"
              >
                <FiEye size={14} />
              </button>

              <div className="action-menu-container relative" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={(event) => toggleMenu(orderMenuId, event.currentTarget, 48)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#2D6FE8]/20 bg-white text-[#2D6FE8] transition-all hover:border-transparent hover:bg-[#2D6FE8] hover:text-white"
                  title="Order Actions"
                >
                  <FiMoreVertical size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ---------- ORDER BODY ---------- */}
        <AnimatePresence initial={false}>
          {isExpanded && (
            <motion.div
              id={panelId}
              key="body"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.28, ease: [0.4, 0, 0.2, 1] }}
              className="overflow-hidden"
            >
              <div className="border-t border-[#2D6FE8]/10">
                {/* DESKTOP: items table */}
                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full min-w-[1040px] border-collapse">
                    <thead>
                      <tr className="bg-[#F4F8FD]">
                        {[
                          { label: "Item Ref", align: "text-left" },
                          { label: "Product", align: "text-left" },
                          { label: "SKU", align: "text-left" },
                          { label: "Qty", align: "text-center" },
                          { label: "Amount", align: "text-right" },
                          { label: "Tracking No.", align: "text-left" },
                          { label: "Status", align: "text-center" },
                          { label: "Item Actions", align: "text-center" },
                        ].map((col) => (
                          <th
                            key={col.label}
                            className={`whitespace-nowrap px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-[#4B5563] ${col.align}`}
                          >
                            {col.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {group.items.map((item) => {
                        const st = item.delivery_status || item.status || "pending";
                        return (
                          <tr
                            key={`${group.id}-${item.id}`}
                            className="border-t border-[#2D6FE8]/10 bg-white transition hover:bg-[#FAFBFF]"
                          >
                            <td className="px-3 py-3">
                              <div className="flex items-center gap-2">
                                <span className="h-6 w-0.5 rounded-full bg-[#2D6FE8]/30" />
                                <span className="inline-flex whitespace-nowrap rounded-lg bg-[#EAF3FF] px-2 py-1 text-[10px] font-bold tracking-wide text-[#2D6FE8]">
                                  {item.itemReferenceId || "N/A"}
                                </span>
                              </div>
                            </td>

                            <td className="px-3 py-3">
                              <div className="flex items-center gap-2.5">
                                {item.image ? (
                                  <img
                                    src={item.image}
                                    alt={item.productName}
                                    className="h-9 w-9 flex-shrink-0 rounded-lg border border-[#2D6FE8]/10 object-cover"
                                  />
                                ) : (
                                  <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-[#EAF3FF] text-[#2D6FE8]">
                                    <FiPackage size={14} />
                                  </div>
                                )}
                                <div className="min-w-0 max-w-[260px]">
                                  <p title={item.productName} className="break-words text-xs font-medium leading-4 text-[#111827]">
                                    {item.productName}
                                  </p>
                                  {(item.categoryName || item.brandName) && (
                                    <div className="mt-0.5 flex flex-wrap items-center gap-1">
                                      {item.categoryName && (
                                        <span title={item.categoryName} className="rounded-md bg-[#F4F8FD] px-1.5 py-0.5 text-[10px] text-[#4B5563]">
                                          {item.categoryName}
                                        </span>
                                      )}
                                      {item.brandName && (
                                        <span title={item.brandName} className="rounded-md bg-[#FFF7D6] px-1.5 py-0.5 text-[10px] text-[#A16207]">
                                          {item.brandName}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="px-3 py-3">
                              <span className="inline-flex whitespace-nowrap rounded-lg bg-[#F4F8FD] px-2 py-1 text-[11px] font-bold tracking-wide text-[#111827]">
                                {item.sku}
                              </span>
                            </td>
                            <td className="px-3 py-3 text-center text-xs font-semibold text-[#111827]">{item.quantity}</td>
                            <td className="whitespace-nowrap px-3 py-3 text-right text-xs font-bold text-[#111827]">{item.total}</td>
                            <td className="px-3 py-3">
                              {item.courier_tracking_id ? (
                                <div className="space-y-1">
                                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#EAF3FF] px-2 py-1 text-[10px] font-bold text-[#2D6FE8]">
                                    <FiTruck size={11} />
                                    {item.courier_tracking_id}
                                  </span>
                                  {item.indiaPost && (
                                    <>
                                      <p className="text-[10px] font-semibold text-[#4B5563]">
                                        India Post · {indiaPostStatus(item.indiaPost)}
                                      </p>
                                      <p className="max-w-[200px] truncate text-[10px] text-[#6B7280]" title={item.indiaPost.latest_event || ""}>
                                        {item.indiaPost.latest_event || "Awaiting courier scan"}
                                      </p>
                                    </>
                                  )}
                                </div>
                              ) : (
                                <span className="text-xs text-[#6B7280]">—</span>
                              )}
                            </td>
                            <td className="px-3 py-3 text-center">
                              <span
                                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-bold ${getStatusBadge(st)}`}
                              >
                                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                {formatStatus(st)}
                              </span>
                            </td>
                            <td className="px-3 py-3 text-center">{renderItemActionButtons(group, item)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* MOBILE: item cards */}
                <div className="space-y-3 bg-[#FAFBFF] p-3 lg:hidden">
                  {group.items.map((item) => {
                    const st = item.delivery_status || item.status || "pending";
                    // Action buttons are shared with the desktop table below.

                    return (
                      <div key={`${group.id}-${item.id}`} className="rounded-xl border border-[#2D6FE8]/10 bg-white p-3 shadow-sm">
                        <div className="flex items-start justify-between gap-2">
                          <span className="inline-flex rounded-lg bg-[#EAF3FF] px-2 py-0.5 text-[11px] font-bold text-[#2D6FE8]">
                            {item.itemReferenceId || "N/A"}
                          </span>
                          <span className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-bold ${getStatusBadge(st)}`}>
                            {formatStatus(st)}
                          </span>
                        </div>

                        <div className="mt-2 flex items-center gap-2.5">
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.productName}
                              className="h-10 w-10 flex-shrink-0 rounded-lg border border-[#2D6FE8]/10 object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-[#EAF3FF] text-[#2D6FE8]">
                              <FiPackage size={14} />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="break-words text-xs font-medium leading-4 text-[#111827]">{item.productName}</p>
                            {(item.categoryName || item.brandName) && (
                              <div className="mt-0.5 space-y-0.5 text-[10px] leading-4 text-[#4B5563]">
                                {item.categoryName && (
                                  <p className="break-words">
                                    <span className="font-medium text-[#374151]">Category:</span> {item.categoryName}
                                  </p>
                                )}
                                {item.brandName && (
                                  <p className="break-words">
                                    <span className="font-medium text-[#374151]">Brand:</span> {item.brandName}
                                  </p>
                                )}
                              </div>
                            )}
                            <p className="mt-1 break-words text-[11px] text-[#4B5563]">
                              SKU: {item.sku} • Qty: {item.quantity}
                            </p>
                          </div>
                          <span className="ml-auto shrink-0 text-xs font-bold text-[#2D6FE8]">{item.total}</span>
                        </div>

                        {item.indiaPost && item.courier_tracking_id && (
                          <div className="mt-2 rounded-xl border border-[#2D6FE8]/15 bg-[#EAF3FF] p-2.5 text-[11px]">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-[#2D6FE8]">India Post: {item.indiaPost.awb}</span>
                              <span className="font-semibold text-[#111827]">{indiaPostStatus(item.indiaPost)}</span>
                            </div>
                            <p className="mt-1 text-[#4B5563]">{item.indiaPost.latest_event || "Awaiting courier scan"}</p>
                          </div>
                        )}

                        {!item.indiaPost && item.courier_tracking_id && (
                          <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#EAF3FF] px-2 py-1 text-[11px] font-semibold text-[#2D6FE8]">
                            <FiTruck size={11} />
                            {item.courier_tracking_id}
                          </div>
                        )}

                        <div className="mt-2">
                          {renderItemActionButtons(group, item)}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* ORDER FOOTER */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2D6FE8]/10 bg-[#F8FBFF] px-4 py-2.5 sm:px-5">
                  <p className="min-w-0 truncate text-[11px] text-[#6B7280]">
                    {group.userEmail !== "N/A" && <span className="mr-3">{group.userEmail}</span>}
                    {group.userPhone !== "N/A" && <span>{group.userPhone}</span>}
                  </p>
                  <button
                    type="button"
                    onClick={() => toggleOrderExpanded(group.id)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold text-[#2D6FE8] transition hover:bg-[#EAF3FF]"
                  >
                    <FiChevronUp size={14} />
                    Collapse
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    );
  };

  /* =====================================================
     RENDER
     ===================================================== */

  const from = pagination?.from ?? 0;
  const to = pagination?.to ?? 0;

  return (
    <>
      <div className="space-y-5">
        {/* ---------------- FILTER BAR ---------------- */}
        <div className="relative rounded-2xl border border-[#DCE6F2] bg-white p-4 shadow-sm sm:p-5">
          <div className="relative z-10 space-y-4">

            {/* filters */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              <FilterField label="Status">
                <CustomSelect value={filters.status} onChange={(v) => setFilter({ status: v })} options={statusOptions} />
              </FilterField>
              <FilterField label="Account Type">
                <CustomSelect value={filters.accountType} onChange={(v) => setFilter({ accountType: v })} options={accountTypeOptions} />
              </FilterField>
              <FilterField label="Category">
                <CustomSelect value={filters.category} onChange={(v) => setFilter({ category: v })} options={categoryOptions} />
              </FilterField>
              <FilterField label="Brand">
                <CustomSelect value={filters.brand} onChange={(v) => setFilter({ brand: v })} options={brandOptions} />
              </FilterField>
              <FilterField label="Order Date">
                <CustomSelect
                  icon={<FiCalendar size={13} />}
                  value={filters.dateRange}
                  onChange={(v) => {
                    const key = v as DateRangeKey;
                    setFilter(
                      key === "custom"
                        ? { dateRange: key }
                        : { dateRange: key, from: "", to: "" },
                    );
                  }}
                  options={dateRangeOptions}
                />
              </FilterField>
            </div>

            {/* custom date range */}
            <AnimatePresence initial={false}>
              {filters.dateRange === "custom" && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="grid grid-cols-1 gap-3 rounded-xl border border-dashed border-[#2D6FE8]/25 bg-[#F8FBFF] p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                    <FilterField label="From date">
                      <input
                        type="date"
                        value={filters.from}
                        max={filters.to || undefined}
                        onChange={(e) => setFilter({ from: e.target.value })}
                        className={dateInputClass}
                      />
                    </FilterField>
                    <FilterField label="To date">
                      <input
                        type="date"
                        value={filters.to}
                        min={filters.from || undefined}
                        onChange={(e) => setFilter({ to: e.target.value })}
                        className={dateInputClass}
                      />
                    </FilterField>
                    <button
                      type="button"
                      onClick={() => setFilter({ from: "", to: "" })}
                      disabled={!filters.from && !filters.to}
                      className="h-11 rounded-xl border border-[#2D6FE8]/20 bg-white px-4 text-xs font-bold text-[#2D6FE8] transition hover:bg-[#EAF3FF] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Reset dates
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* active filter chips */}
            {hasActiveFilters && (
              <div className="flex flex-wrap items-center gap-2 border-t border-[#2D6FE8]/10 pt-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">Active</span>
                {chips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={chip.onRemove}
                    className="group inline-flex items-center gap-1.5 rounded-full border border-[#2D6FE8]/25 bg-[#EAF3FF] px-2.5 py-1 text-[11px] font-semibold text-[#2D6FE8] transition hover:border-[#C23B32]/30 hover:bg-[#FDF0EF] hover:text-[#C23B32]"
                    title="Remove filter"
                  >
                    {chip.label}
                    <FiX size={12} />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={clearFilters}
                  className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-[#2D6FE8] transition hover:bg-[#EAF3FF]"
                >
                  <FiFilter size={13} />
                  Clear all
                </button>
              </div>
            )}
          </div>

          {/* thin refresh bar */}
          {isRefreshing && (
            <div className="absolute inset-x-4 bottom-0 h-0.5 overflow-hidden rounded-full bg-[#DCE6F2]">
              <div className="h-full w-1/3 animate-pulse rounded-full bg-[#2D6FE8]" />
            </div>
          )}
        </div>

        {/* ---------------- LIST TOOLBAR ---------------- */}
        {!showSkeletonRows && !error && orderGroups.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            {/* search + summary */}
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
              {/* search */}
              <div className="relative w-full sm:w-[420px] lg:w-[520px] xl:w-[600px]">
                <FiSearch size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#2D6FE8]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by Order Reference, Mobile, Tracking No., Product, SKU... (min 2 characters)"
                  className="h-11 w-full rounded-xl border border-[#D6E2F0] bg-[#F4F8FD] pl-10 pr-9 text-xs text-[#111827] outline-none transition-all placeholder:text-[#9CA3AF] focus:border-[#2D6FE8] focus:bg-white focus:ring-2 focus:ring-[#2D6FE8]/15"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setDebouncedSearch("");
                      setCurrentPage(1);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] transition hover:text-[#2D6FE8]"
                    aria-label="Clear search"
                  >
                    <FiX size={14} />
                  </button>
                )}
                {search.trim().length > 0 && search.trim().length < MIN_SEARCH_CHARS && (
                  <p className="pointer-events-none absolute left-1 top-full mt-0.5 text-[10px] font-medium text-[#A16207]">
                    Type at least {MIN_SEARCH_CHARS} characters to search
                  </p>
                )}
              </div>


            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Expand/Collapse toggle switch */}
              <label
                className={`inline-flex h-9 cursor-pointer select-none items-center gap-2 rounded-xl border px-3 text-xs font-bold transition ${allVisibleExpanded
                  ? "border-[#2D6FE8] bg-[#EAF3FF] text-[#2D6FE8]"
                  : "border-[#2D6FE8]/20 bg-white text-[#2D6FE8] hover:bg-[#EAF3FF]"
                  }`}
                title={allVisibleExpanded ? "Collapse all orders" : "Expand all orders"}
              >
                <span className="relative inline-flex h-4 w-7 items-center">
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    checked={allVisibleExpanded}
                    onChange={(e) => {
                      if (e.target.checked) expandAllOrders();
                      else collapseAllOrders();
                    }}
                  />
                  <span className="absolute inset-0 rounded-full bg-[#D6E2F0] transition-colors peer-checked:bg-[#2D6FE8]" />
                  <span className="absolute left-0.5 h-3 w-3 rounded-full bg-white shadow transition-transform peer-checked:translate-x-3" />
                </span>
                {allVisibleExpanded ? "Collapse all" : "Expand all"}
              </label>

              {canExport && (
                <button
                  type="button"
                  onClick={handleExportAll}
                  disabled={exporting || loading}
                  title={`Export CSV containing ${totalItems.toLocaleString("en-IN")} items`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] px-4 text-xs font-bold text-white  transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {exporting ? <FiLoader size={14} className="animate-spin" /> : <FiDownload size={14} />}
                  {exporting ? "Exporting..." : `Download CSV (${totalItems.toLocaleString("en-IN")} Items)`}
                </button>
              )}
            </div>
          </div>
        )}

        {/* ---------------- ORDER LIST ---------------- */}
        <div className={`space-y-3 transition-opacity ${isRefreshing ? "opacity-60" : "opacity-100"}`}>
          {showSkeletonRows ? (
            <>
              <div className="hidden space-y-3 lg:block">
                {[...Array(6)].map((_, i) => (
                  <TableRowSkeleton key={`skeleton-${i}`} />
                ))}
              </div>
              <div className="block overflow-hidden rounded-2xl border border-[#DCE6F2] lg:hidden">
                {[...Array(4)].map((_, i) => (
                  <MobileRowSkeleton key={`m-skeleton-${i}`} />
                ))}
              </div>
            </>
          ) : error ? (
            <div className="rounded-2xl border border-[#C23B32]/15 bg-white p-10 shadow-sm">
              <div className="flex flex-col items-center justify-center text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF5FF] text-[#C23B32]">
                  <FiAlertCircle size={27} />
                </div>
                <p className="mt-4 text-sm font-bold text-[#C23B32]">{error}</p>
                <button
                  type="button"
                  onClick={() => loadOrders()}
                  className="mt-5 rounded-xl bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] px-6 py-2.5 text-sm font-bold text-white shadow-[0_8px_18px_-8px_rgba(45,111,232,0.5)] transition hover:-translate-y-0.5"
                >
                  Retry
                </button>
              </div>
            </div>
          ) : visibleGroups.length > 0 ? (
            visibleGroups.map((group) => renderOrderCard(group))
          ) : (
            <div className="flex flex-col items-center rounded-2xl border border-[#DCE6F2] bg-white px-6 py-16 text-center shadow-sm">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#2D6FE8]">
                <FiSearch size={24} />
              </div>
              <p className="mt-4 text-sm font-bold text-[#111827]">No orders found</p>
              <p className="mt-1 text-xs text-[#6B7280]">Try adjusting your filters or search criteria.</p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-4 rounded-xl bg-[#EAF3FF] px-4 py-2 text-xs font-bold text-[#2D6FE8] transition hover:bg-[#DBEAFE]"
                >
                  Clear all filters
                </button>
              )}
            </div>
          )}
        </div>

        {/* ---------------- PAGINATION (server-side) ---------------- */}
        {!showSkeletonRows && !error && totalOrders > 0 && (
          <div className="rounded-2xl border border-[#DCE6F2] bg-white px-5 py-3 shadow-sm">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-xs text-[#6B7280]">
                  Showing <span className="font-bold text-[#111827]">{from}</span> to{" "}
                  <span className="font-bold text-[#111827]">{to}</span> of{" "}
                  <span className="font-bold text-[#111827]">{totalOrders.toLocaleString("en-IN")}</span> orders
                </p>
                <CustomSelect
                  className="w-[120px]"
                  value={String(perPage)}
                  onChange={(v) => {
                    setPerPage(Number(v));
                    setCurrentPage(1);
                  }}
                  options={perPageOptions}
                />
              </div>

              <div className="flex items-center justify-center gap-1.5">
                <button
                  type="button"
                  onClick={() => changePage(currentPage - 1)}
                  disabled={currentPage === 1 || loading}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#2D6FE8]/15 bg-white text-[#2D6FE8] transition hover:border-[#2D6FE8]/30 hover:bg-[#EAF3FF] disabled:cursor-not-allowed disabled:opacity-30"
                  aria-label="Previous page"
                >
                  <FiChevronLeft size={17} />
                </button>

                {pageNumbers.map((p) =>
                  typeof p === "number" ? (
                    <button
                      key={p}
                      type="button"
                      onClick={() => changePage(p)}
                      disabled={loading}
                      className={`flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-xs font-bold transition-all ${currentPage === p
                        ? "bg-gradient-to-br from-[#4F8FF7] to-[#2D6FE8] text-white shadow-[0_6px_14px_-6px_rgba(45,111,232,0.5)]"
                        : "text-[#111827] hover:bg-[#F4F8FD] hover:text-[#2D6FE8]"
                        }`}
                    >
                      {p}
                    </button>
                  ) : (
                    <span key={p} className="px-1 text-xs text-[#6B7280]">
                      ...
                    </span>
                  ),
                )}

                <button
                  type="button"
                  onClick={() => changePage(currentPage + 1)}
                  disabled={currentPage >= totalPages || loading}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#2D6FE8]/15 bg-white text-[#2D6FE8] transition hover:border-[#2D6FE8]/30 hover:bg-[#EAF3FF] disabled:cursor-not-allowed disabled:opacity-30"
                  aria-label="Next page"
                >
                  <FiChevronRight size={17} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* three-dot floating menu (order-level or item-level) */}
      {renderActionMenuPortal()}

      {/* POPUPS */}
      <ViewOrderPopup
        isOpen={showViewPopup}
        onClose={closeViewPopup}
        orderId={selectedOrderForView}
        orderData={selectedOrderDataForView}
        onViewInvoice={handleOpenInvoicePdf}
      />

      <DispatchChoicePopup
        isOpen={showDispatchChoicePopup}
        onClose={closeDispatchChoicePopup}
        order={selectedOrderForDispatchChoice}
        item={selectedItemForDispatchChoice}
        onChooseIndiaPost={handleChooseIndiaPost}
        onChooseManual={handleChooseManual}
      />

      <DispatchPopup
        isOpen={showDispatchPopup}
        onClose={closeDispatchPopup}
        order={selectedOrderForDispatch}
        selectedItems={selectedItemsForDispatch}
        onDispatch={handleDispatch}
        isFullOrder={false}
      />
      <ShipPopup
        isOpen={showShipPopup}
        onClose={closeShipPopup}
        order={selectedOrderForShip}
        selectedItems={selectedItemsForShip}
        onShip={() => {
          loadOrders();
        }}
        isFullOrder={false}
      />
      <UndeliveredPopup
        order={undeliveredTarget?.order ?? null}
        item={undeliveredTarget?.item ?? null}
        onClose={() => setUndeliveredTarget(null)}
        onConfirm={handleMarkUndelivered}
      />
      <DeliverPopup
        isOpen={showDeliverPopup}
        onClose={closeDeliverPopup}
        order={selectedOrderForDeliver}
        selectedItems={selectedItemsForDeliver}
        onDeliver={() => {
          loadOrders();
        }}
        isFullOrder={false}
      />
    </>
  );
};

// =====================================================
// STAT CARD
// =====================================================

interface StatCardProps {
  title: string;
  value: number | string;
  subtitle: string;
  icon: React.ReactNode;
  accent: string;
  tileClass?: string;
  tileIconClass?: string;
}

const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  accent,
  tileClass = "bg-[#EAF3FF]",
  tileIconClass = "text-[#111827]",
}) => {
  return (
    <motion.div
      variants={itemVariants}
      whileHover={{
        y: -4,
        boxShadow: "0 16px 30px -18px rgba(30,58,138,0.28)",
      }}
      className="relative min-h-[100px] overflow-hidden rounded-2xl border border-[#DCE6F2] bg-white p-5 shadow-sm"
    >
      <div className={`absolute left-0 top-0 h-1 w-full ${accent}`} />
      <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full border border-[#2D6FE8]/10" />
      <div className="pointer-events-none absolute -right-3 -top-3 h-14 w-14 rounded-full border border-[#2D6FE8]/10" />

      <div className="relative z-10 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#111827]">
            {title}
          </p>
          <p className="mt-2 text-2xl font-semibold text-[#111827]">
            {typeof value === "number" ? value.toLocaleString("en-IN") : value}
          </p>
          <p className="mt-1 text-xs text-[#111827]">{subtitle}</p>
        </div>

        {icon && (
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tileClass} ${tileIconClass}`}
          >
            <span className="flex h-5 w-5 items-center justify-center [&>svg]:h-5 [&>svg]:w-5">
              {icon}
            </span>
          </div>
        )}
      </div>
    </motion.div>
  );
};

// =====================================================
// MAIN ORDERS COMPONENT
// =====================================================

const Orders: React.FC = () => {
  const location = useLocation();

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshingOrders, setRefreshingOrders] = useState(false);

  // Stats come straight from the API (`stats` object of /admin/all-orders)
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statsLoaded, setStatsLoaded] = useState(false);

  const [logoUrl, setLogoUrl] = useState<string | null>(DEFAULT_LOGO_URL);
  const [logoLoading, setLogoLoading] = useState(true);

  const [initialSearchOrderReference, setInitialSearchOrderReference] =
    useState<string | null>(null);
  const [initialSearchOrderId, setInitialSearchOrderId] = useState<number | null>(null);
  const [initialSearchAutoOpenView, setInitialSearchAutoOpenView] =
    useState<boolean>(false);

  useEffect(() => {
    const navState = (location.state || {}) as {
      order?: any;
      orderId?: number;
      orderReference?: string;
      openView?: boolean;
      _ts?: number;
    };

    const ref = navState.orderReference || navState.order?.master_order_id || null;
    const id = navState.orderId ?? navState.order?.id ?? null;

    if (!ref && !id) return;

    setInitialSearchOrderReference(ref);
    setInitialSearchOrderId(id);
    setInitialSearchAutoOpenView(Boolean(navState.openView));

    window.history.replaceState({}, document.title);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key, (location.state as any)?._ts]);

  const {
    hasPermission,
    hasModuleAccess,
    isSuperAdmin,
    loading: permissionsLoading,
  } = usePermissions();

  const canViewOrders = useMemo(
    () => isSuperAdmin || hasModuleAccess("order") || hasPermission("order.view"),
    [isSuperAdmin, hasModuleAccess, hasPermission],
  );

  const canExport = useMemo(
    () =>
      isSuperAdmin ||
      hasModuleAccess("order") ||
      hasPermission("order.details") ||
      hasPermission("order.view"),
    [isSuperAdmin, hasModuleAccess, hasPermission],
  );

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
            typeof value === "string" && /^https?:\/\//i.test(value.trim()),
        );

        if (!cancelled && resolvedLogo) setLogoUrl(resolvedLogo.trim());
      } catch (error) {
        console.error("Logo API error:", error);
      } finally {
        if (!cancelled) setLogoLoading(false);
      }
    };

    void fetchLogo();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleStatsChange = useCallback((next: DashboardStats | null) => {
    setStats(next);
    setStatsLoaded(true);
  }, []);

  const handleSelectOrder = useCallback((order: Order) => {
    setSelectedOrder(order);
  }, []);

  const handleRefreshComplete = useCallback(() => {
    setRefreshingOrders(false);
  }, []);

  const handleRefreshOrders = () => {
    if (refreshingOrders) return;
    setRefreshingOrders(true);
    setRefreshKey((current) => current + 1);
  };

  const pageLoading = permissionsLoading || logoLoading;

  if (pageLoading) {
    return <PermissionLoadingState logoUrl={logoUrl} />;
  }

  if (!canViewOrders) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F8FD] p-4 font-poppins">
        <div className="max-w-md rounded-2xl border border-[#DCE6F2] bg-white p-8 text-center shadow-lg">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF5FF] text-[#C23B32]">
            <FiAlertCircle size={26} />
          </div>
          <h2 className="text-lg font-bold text-[#111827]">Access Denied</h2>
          <p className="mt-2 text-sm text-[#6B7280]">
            You don't have permission to access this section.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white p-4 font-poppins sm:p-5">
      <div className="mb-5 flex flex-col justify-between gap-4 md:flex-row md:items-start">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#4F8FF7]" />
            <span className="h-1.5 w-1.5 rounded-full bg-[#FACC15]" />
            <span className="h-1.5 w-1.5 rounded-full bg-[#2D6FE8]" />
            <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#2D6FE8]">
              Order Management
            </span>
          </div>
          <h1 className="text-[20px] font-medium tracking-tight text-[#111827] sm:text-[22px]">
            Orders
          </h1>
          <p className="mt-0.5 text-sm text-[#111827]">
            Manage orders, dispatch, shipping, and delivery from one place.
          </p>
        </div>
        {/* Refresh orders from the GET API without resetting filters or pagination. */}
        <div className="ml-auto mt-6 flex justify-end self-start">
          <button
            type="button"
            onClick={handleRefreshOrders}
            disabled={refreshingOrders}
            aria-label="Refresh orders data"
            title="Fetch the latest orders from the API"
            className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-[#2D6FE8]/20 bg-white px-3.5 text-xs font-semibold text-[#2D6FE8] shadow-sm transition hover:border-[#2D6FE8]/40 hover:bg-[#EAF3FF] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {refreshingOrders ? (
              <FiLoader size={14} className="animate-spin" />
            ) : (
              <FiRefreshCw size={14} />
            )}
            {refreshingOrders ? "Refreshing..." : "Refresh Data"}
          </button>
        </div>

      </div>

      {statsLoaded ? (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5"
        >
          <StatCard
            title="Total Items"
            value={stats?.total_items ?? 0}
            subtitle="All order items across every status"
            icon={<ClipboardIcon />}
            accent="bg-gradient-to-r from-[#3B82F6] via-[#2563EB] to-[#1E3A8A]"
            tileClass="bg-[#EAF1FF]"
            tileIconClass="text-[#1E3A8A]"
          />
          <StatCard
            title="Total Orders"
            value={stats?.total_orders ?? 0}
            subtitle="All orders across every status"
            icon={<FiPackage size={21} />}
            accent="bg-gradient-to-r from-[#818CF8] to-[#4F46E5]"
            tileClass="bg-[#EEF2FF]"
            tileIconClass="text-[#3730A3]"
          />

          <StatCard
            title="Total Delivered"
            value={stats?.delivered ?? 0}
            subtitle="Successfully delivered"
            icon={<CheckCircleIcon />}
            accent="bg-gradient-to-r from-[#8C97B2] to-[#4A5778]"
            tileClass="bg-[#F3F6FB]"
            tileIconClass="text-[#4A5778]"
          />
          <StatCard
            title="Confirmed"
            value={stats?.confirmed ?? 0}
            subtitle="Confirmed / processing"
            icon={<FiCheckCircle size={21} />}
            accent="bg-gradient-to-r from-[#FDE047] to-[#FACC15]"
            tileClass="bg-[#FEF9C3]"
            tileIconClass="text-[#1E293B]"
          />
          <StatCard
            title="Net Collections"
            value={formatMoney(stats?.net_collections ?? 0)}
            subtitle="Paid amount less completed refunds"
            icon={null}
            accent="bg-gradient-to-r from-[#60A5FA] to-[#2563EB]"
          />
        </motion.div>
      ) : (
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[...Array(5)].map((_, i) => (
            <StatCardSkeleton key={`stat-skeleton-${i}`} />
          ))}
        </div>
      )}

      <div className="min-w-0">
        <OrdersTable
          onSelectOrder={handleSelectOrder}
          selectedOrderId={selectedOrder?.id}
          onStatsChange={handleStatsChange}
          canExport={canExport}
          refreshKey={refreshKey}
          onRefreshComplete={handleRefreshComplete}
          initialSearchOrderReference={initialSearchOrderReference}
          initialSearchOrderId={initialSearchOrderId}
          initialSearchAutoOpenView={initialSearchAutoOpenView}
          onInitialSearchConsumed={() => { }}
        />
      </div>
    </div>
  );
};

export default Orders;
