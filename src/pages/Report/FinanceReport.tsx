"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  RefreshCw,
  Download,
  FileText,
  ChevronLeft,
  ChevronRight,
  Filter,
  CalendarDays,
  Loader2,
  ShieldAlert,
  Receipt,
  Wallet,
  CreditCard,
  Truck,
} from "lucide-react";
import { toast } from "react-hot-toast";
import ExcelJS from "exceljs";
import financeReportApi, {
  FinanceReportItem,
} from "../../api/endpoints/report/financeReport";
import { usePermissions } from "../../pages/permissions/usePermissions";
import logoApi from "../../api/endpoints/logoApi";
import PermissionLoadingState from "@/components/common/PermissionLoadingState";

/* ================================================================
   THEME & CONSTANTS
================================================================ */

const THEME = {
  primary: "#2D6FE8",
  primaryDark: "#1E40AF",
  primarySoft: "#EAF3FF",
  background: "#F4F8FD",
  border: "#DCE6F2",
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

type LineCourier = {
  courier_company?: string | null;
  courier_tracking_number?: string | null;
};

type FinanceRow = FinanceReportItem & {
  [key: string]: any;
  line_couriers?: LineCourier[] | null;
  courier_company?: string | null;
  courier_tracking_number?: string | null;
  tax_breakdown?: {
    cgst?: number | string | null;
    sgst?: number | string | null;
    igst?: number | string | null;
  } | null;
  line_tax_breakdown?: {
    cgst?: number | string | null;
    sgst?: number | string | null;
    igst?: number | string | null;
  } | null;
};

type ApiSummary = {
  total_sales?: number | string | null;
  sub_total?: number | string | null;
  total_gst?: number | string | null;
  shipping_charges?: number | string | null;
};

type ReportDateRange = { from: string; to: string };
type GstRegistrationFilter = "" | "URP" | "Registered";
type PageResponse = {
  rows: FinanceReportItem[];
  summary: ApiSummary | null;
  currentPage: number;
  lastPage: number;
  total: number;
  perPage: number;
};
type CachedPage = PageResponse;

const EMPTY_DATE_RANGE: ReportDateRange = { from: "", to: "" };

/* ================================================================
   GENERAL HELPERS
================================================================ */

const asRow = (item: FinanceReportItem): FinanceRow => item as FinanceRow;

const money = (value: unknown) => {
  const parsed = Number(value ?? 0);
  return `₹${(Number.isFinite(parsed) ? parsed : 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const optionalNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const numberValue = (value: unknown) => optionalNumber(value) ?? 0;
const roundMoney = (value: number) =>
  Math.round((value + Number.EPSILON) * 100) / 100;
const valueOrDash = (value: unknown) =>
  value === null || value === undefined || value === "" ? "—" : String(value);
const trimmedValue = (value: unknown) =>
  value == null ? "" : String(value).trim();

const formatReportValue = (field: string, value: unknown): string => {
  const raw = value == null ? "" : String(value);
  if (field === "Account Type") {
    return raw
      .trim()
      .replace(/_/g, " ")
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
  }
  return ["Order Status", "Item Delivery Status"].includes(field)
    ? raw.replace(/_/g, " ")
    : raw;
};

const formatDate = (value: string | null | undefined) => {
  if (!value) return "—";
  const dmy = value.match(/^(\d{2})-(\d{2})-(\d{4})(.*)$/);
  if (dmy) return `${dmy[1]}-${dmy[2]}-${dmy[3]}${dmy[4] || ""}`;
  const parsed = new Date(value.replace(" ", "T"));
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

const formatDateInput = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const normalizeReportDate = (value: unknown): string => {
  const raw = trimmedValue(value);
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?=$|[T ])/);
  const dmy = raw.match(/^(\d{2})-(\d{2})-(\d{4})(?=$|[T ])/);
  const key = iso
    ? `${iso[1]}-${iso[2]}-${iso[3]}`
    : dmy
      ? `${dmy[3]}-${dmy[2]}-${dmy[1]}`
      : "";
  if (!key) return "";
  const parsed = new Date(`${key}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === key
    ? key
    : "";
};

/* ================================================================
   PRODUCT / GST / SHIPPING HELPERS
================================================================ */

const getProductName = (item: FinanceReportItem) => {
  const row = asRow(item);
  if (trimmedValue(row.product_name)) return trimmedValue(row.product_name);
  if (Array.isArray(row.products) && row.products.length) {
    return row.products
      .map(
        (p: any) =>
          trimmedValue(p?.name) || trimmedValue(p?.product_code) || "Product",
      )
      .join(" | ");
  }
  return trimmedValue(row.product_names);
};

const getProductCode = (item: FinanceReportItem) => {
  const row = asRow(item);
  if (trimmedValue(row.product_code)) return trimmedValue(row.product_code);
  if (Array.isArray(row.products) && row.products.length) {
    return row.products
      .map((p: any) => trimmedValue(p?.product_code))
      .filter(Boolean)
      .join(" | ");
  }
  return "";
};

const isValidHsn = (value: string) => /^\d{4}(?:\d{2}){0,2}$/.test(value);
const getHsnCode = (item: FinanceReportItem) => {
  const row = asRow(item);
  const direct = trimmedValue(row.hsn_code);
  if (direct && isValidHsn(direct)) return direct;
  if (Array.isArray(row.products) && row.products.length) {
    return row.products
      .map((p: any) => trimmedValue(p?.hsn_code))
      .filter((v: string) => v && isValidHsn(v))
      .join(" | ");
  }
  return "";
};

const getProductCategory = (item: FinanceReportItem) => {
  const row = asRow(item);
  const product =
    row.product && typeof row.product === "object" ? row.product : {};
  const values = [
    row.category_name,
    row.product_category_name,
    row.product_head,
    row.product_head_name,
    product.category_name,
    product.product_head,
  ];
  return values.map(trimmedValue).find(Boolean) || "";
};

const getQuantity = (item: FinanceReportItem) => {
  const row = asRow(item);
  if (
    row.quantity !== null &&
    row.quantity !== undefined &&
    row.quantity !== ""
  )
    return numberValue(row.quantity);
  if (Array.isArray(row.products))
    return row.products.reduce(
      (sum: number, product: any) => sum + numberValue(product?.quantity),
      0,
    );
  return 0;
};

const getCouriers = (item: FinanceReportItem): LineCourier[] => {
  const row = asRow(item);
  if (Array.isArray(row.line_couriers) && row.line_couriers.length)
    return row.line_couriers;
  if (row.courier_company || row.courier_tracking_number) {
    return [
      {
        courier_company: row.courier_company,
        courier_tracking_number: row.courier_tracking_number,
      },
    ];
  }
  return [];
};

const getPlaceOfSupply = (item: FinanceReportItem) => {
  const row = asRow(item);
  return trimmedValue(row.place_of_supply) || trimmedValue(row.delivery_state);
};

const getGstinNumber = (item: FinanceReportItem) =>
  trimmedValue(asRow(item).customer_gstin) || "—";
const getGstPercentage = (item: FinanceReportItem) => {
  const rate = optionalNumber(asRow(item).line_tax_rate);
  return rate === null ? "" : `${rate}%`;
};

/* ================================================================
   LINE AMOUNTS
   Prefer the amounts returned by the API. Calculations are only used
   for the detail/export row when the corresponding API value is absent.
================================================================ */

const getLineSubtotal = (item: FinanceReportItem) => {
  const row = asRow(item);
  const supplied = optionalNumber(
    row.product_subtotal ?? row.line_total_without_gst,
  );
  return (
    supplied ??
    roundMoney(numberValue(row.unit_price_without_gst) * getQuantity(item))
  );
};

const getLineShipping = (item: FinanceReportItem) => {
  const row = asRow(item);
  return (
    optionalNumber(
      row.line_shipping_charge_without_gst ?? row.shipping_charge_without_gst,
    ) ?? 0
  );
};

const getLineGst = (item: FinanceReportItem) => {
  const row = asRow(item);
  const supplied = optionalNumber(row.product_gst ?? row.line_gst_amount);
  return (
    supplied ??
    roundMoney((getLineSubtotal(item) * numberValue(row.line_tax_rate)) / 100)
  );
};

const getShippingTaxRate = (item: FinanceReportItem) => {
  const row = asRow(item);
  return numberValue(
    row.line_shipping_tax_rate ??
      row.shipping_tax_rate ??
      row.shipping_gst_rate ??
      row.line_tax_rate,
  );
};

const getLineShippingGst = (item: FinanceReportItem) => {
  const row = asRow(item);
  const supplied = optionalNumber(row.shipping_gst ?? row.line_shipping_gst);
  return (
    supplied ??
    roundMoney((getLineShipping(item) * getShippingTaxRate(item)) / 100)
  );
};

const getLineServiceCharge = (item: FinanceReportItem) => {
  const row = asRow(item);
  const supplied = optionalNumber(row.total_service_charge);
  return (
    supplied ??
    roundMoney(numberValue(row.service_charge_per_unit) * getQuantity(item))
  );
};

const getTaxRegime = (item: FinanceReportItem): "intra" | "inter" | null => {
  const row = asRow(item);
  const type = trimmedValue(row.tax_type ?? row.gst_type)
    .toLowerCase()
    .replace(/[^a-z]/g, "");
  if (["igst", "inter", "interstate"].includes(type)) return "inter";
  if (["cgstsgst", "sgstcgst", "intra", "intrastate"].includes(type))
    return "intra";
  const supplier = trimmedValue(
    row.supplier_state ?? row.seller_state,
  ).toLowerCase();
  const supply = trimmedValue(
    row.place_of_supply ?? row.delivery_state ?? row.billing_state,
  ).toLowerCase();
  if (supplier && supply) return supplier === supply ? "intra" : "inter";
  const hint = row.line_tax_breakdown ?? row.tax_breakdown;
  if (
    numberValue(hint?.igst) > 0 &&
    numberValue(hint?.cgst) === 0 &&
    numberValue(hint?.sgst) === 0
  )
    return "inter";
  if (
    numberValue(hint?.cgst) > 0 &&
    numberValue(hint?.sgst) > 0 &&
    numberValue(hint?.igst) === 0
  )
    return "intra";
  return null;
};

const getSalesLineTax = (item: FinanceReportItem) => {
  const row = asRow(item);
  const breakdown = row.line_tax_breakdown ?? row.tax_breakdown;
  const suppliedTotal = optionalNumber(row.total_gst);
  const calculatedTotal = roundMoney(
    getLineGst(item) + getLineShippingGst(item),
  );
  const total = suppliedTotal ?? calculatedTotal;
  const suppliedCgst = optionalNumber(breakdown?.cgst);
  const suppliedSgst = optionalNumber(breakdown?.sgst);
  const suppliedIgst = optionalNumber(breakdown?.igst);
  if (suppliedCgst !== null || suppliedSgst !== null || suppliedIgst !== null) {
    return {
      total,
      cgst: suppliedCgst ?? 0,
      sgst: suppliedSgst ?? 0,
      igst: suppliedIgst ?? 0,
    };
  }
  const regime = getTaxRegime(item);
  if (total === 0) return { total, cgst: 0, sgst: 0, igst: 0 };
  if (regime === "inter") return { total, cgst: 0, sgst: 0, igst: total };
  if (regime === "intra") {
    const central = Math.ceil(Math.round(total * 100) / 2);
    return {
      total,
      cgst: central / 100,
      sgst: (Math.round(total * 100) - central) / 100,
      igst: 0,
    };
  }
  return { total, cgst: null, sgst: null, igst: null };
};

const getLineGross = (item: FinanceReportItem) => {
  const row = asRow(item);
  const supplied = optionalNumber(row.total_item_amount);
  return (
    supplied ??
    roundMoney(
      getLineSubtotal(item) +
        getLineShipping(item) +
        getSalesLineTax(item).total +
        getLineServiceCharge(item),
    )
  );
};

const hasMissingCalculationInputs = (item: FinanceReportItem) => {
  const row = asRow(item);
  return [
    row.quantity,
    row.unit_price_without_gst,
    row.line_tax_rate,
    row.line_shipping_charge_without_gst ?? row.shipping_charge_without_gst,
  ].some((value) => optionalNumber(value) === null);
};

/* ================================================================
   GST FILTER HELPERS
================================================================ */

const salesGstRegistration = (
  item: FinanceReportItem,
): "URP" | "Registered" | "" => {
  const gstin = trimmedValue(asRow(item).customer_gstin).toUpperCase();
  return !gstin ? "" : gstin === "URP" ? "URP" : "Registered";
};

const isReportableSale = (item: FinanceReportItem) => {
  const row = asRow(item);
  return (
    trimmedValue(row.order_status).toLowerCase() !== "confirmed" &&
    trimmedValue(
      row.item_delivery_status ?? row.line_delivery_status,
    ).toLowerCase() !== "confirmed"
  );
};

const filterByGstRegistration = (
  items: FinanceReportItem[],
  filter: GstRegistrationFilter,
) =>
  items.filter(
    (item) =>
      isReportableSale(item) &&
      (!filter || salesGstRegistration(item) === filter),
  );

/* ================================================================
   API RESPONSE NORMALIZER
   Supports common Laravel paginator response wrappers without making
   extra API requests. Summary is read from the API and never calculated.
================================================================ */

const isObject = (value: unknown): value is Record<string, any> =>
  Boolean(value && typeof value === "object" && !Array.isArray(value));

const parseFinancePageResponse = (
  response: any,
  requestedPage: number,
  strictExport = false,
): PageResponse => {
  const root = isObject(response?.data) ? response.data : response;
  if (root?.success === false || root?.status === false)
    throw new Error(root?.message || "Unable to load finance report");

  const candidates = [
    root?.data?.data,
    root?.data?.rows,
    root?.data?.items,
    root?.data,
    root?.rows,
    root?.items,
    root?.records,
    root?.result?.data,
    response?.data?.data?.data,
    response?.data?.data?.rows,
    response?.data?.data,
  ];
  const rows = candidates.find((value) => Array.isArray(value)) as
    FinanceReportItem[] | undefined;
  if (!rows)
    throw new Error("Invalid finance report response: records were not found");

  const summaryCandidates = [
    root?.summary,
    root?.data?.summary,
    root?.data?.data?.summary,
    response?.summary,
    response?.data?.summary,
    response?.data?.data?.summary,
  ];
  const rawSummary = summaryCandidates.find(
    (value) =>
      isObject(value) &&
      ("total_sales" in value ||
        "sub_total" in value ||
        "total_gst" in value ||
        "shipping_charges" in value),
  );
  const summary: ApiSummary | null = rawSummary
    ? {
        total_sales: rawSummary.total_sales,
        sub_total: rawSummary.sub_total,
        total_gst: rawSummary.total_gst,
        shipping_charges: rawSummary.shipping_charges,
      }
    : null;

  const metaCandidates = [
    root?.meta,
    root?.pagination,
    root?.data?.meta,
    root?.data?.pagination,
    root?.data?.data?.meta,
    root?.data?.data?.pagination,
    root?.data?.data,
    root?.data,
    root?.result,
    root,
    response?.meta,
    response?.data?.meta,
  ];
  const paginationCandidates = metaCandidates.filter(isObject);
  const meta =
    paginationCandidates.find(
      (value) =>
        (value.total ?? value.total_records ?? value.totalRecords) != null &&
        (value.last_page ??
          value.lastPage ??
          value.per_page ??
          value.perPage) != null,
    ) ||
    paginationCandidates.find(
      (value) =>
        value.current_page !== undefined ||
        value.last_page !== undefined ||
        value.total !== undefined ||
        value.per_page !== undefined ||
        value.currentPage !== undefined ||
        value.lastPage !== undefined ||
        value.totalRecords !== undefined ||
        value.perPage !== undefined,
    ) ||
    {};

  if (strictExport) {
    const rawTotal = meta.total ?? meta.total_records ?? meta.totalRecords;
    const rawPage = meta.current_page ?? meta.currentPage;
    const rawPerPage = meta.per_page ?? meta.perPage;
    const rawLastPage = meta.last_page ?? meta.lastPage;
    const isInteger = (value: unknown, minimum: number) =>
      (typeof value === "number" ||
        (typeof value === "string" && value.trim() !== "")) &&
      Number.isSafeInteger(Number(value)) &&
      Number(value) >= minimum;
    if (
      !isInteger(rawTotal, 0) ||
      (rawLastPage == null && rawPerPage == null) ||
      (rawPage != null &&
        (!isInteger(rawPage, 1) || Number(rawPage) !== requestedPage)) ||
      (rawPerPage != null && !isInteger(rawPerPage, 1)) ||
      (rawLastPage != null && !isInteger(rawLastPage, 1))
    ) {
      throw new Error(
        `Invalid pagination metadata for page ${requestedPage}. CSV was not downloaded.`,
      );
    }
  }

  const currentPage = Math.max(
    1,
    Number(meta.current_page ?? meta.currentPage ?? requestedPage) ||
      requestedPage,
  );
  const perPage = Math.max(
    1,
    Number(meta.per_page ?? meta.perPage ?? PER_PAGE) || PER_PAGE,
  );
  const total = Math.max(
    0,
    Number(
      meta.total ??
        meta.total_records ??
        meta.totalRecords ??
        (currentPage - 1) * perPage + rows.length,
    ) || 0,
  );
  const inferredLastPage = Math.max(1, Math.ceil(total / perPage));
  const lastPage = Math.max(
    1,
    Number(meta.last_page ?? meta.lastPage ?? inferredLastPage) ||
      inferredLastPage,
  );

  return { rows, summary, currentPage, lastPage, total, perPage };
};

/* Prefer one unpaginated request; if Laravel paginates, finish all pages. */
const fetchAllFinanceRows = async (
  knownOrderTotal: number,
  range: ReportDateRange,
  onProgress: (page: number, pages: number) => void,
): Promise<FinanceReportItem[]> => {
  const first = await financeReportApi.getAllForExport(range);
  const allRows: FinanceReportItem[] = [];
  const seenOrders = new Set<string>();
  const seenLines = new Set<string>();
  const integer = (value: unknown, minimum: number, label: string) => {
    if (
      (typeof value !== "number" && typeof value !== "string") ||
      String(value).trim() === "" ||
      !Number.isSafeInteger(Number(value)) ||
      Number(value) < minimum
    ) {
      throw new Error(`Invalid ${label}. CSV was not downloaded.`);
    }
    return Number(value);
  };
  const addPage = (
    response: typeof first,
    expectedOrders: number,
    page: number,
  ) => {
    if (response?.success !== true || !Array.isArray(response.data)) {
      throw new Error(
        response?.message || `Invalid finance response on page ${page}.`,
      );
    }
    if (
      response.meta?.rows_returned != null &&
      integer(response.meta.rows_returned, 0, "rows_returned") !==
        response.data.length
    ) {
      throw new Error(`Product-line count mismatch on page ${page}.`);
    }
    const orders = new Set<string>();
    for (const item of response.data) {
      const row = asRow(item);
      const order = trimmedValue(row.order_reference);
      const line =
        trimmedValue(row.order_line_id) || trimmedValue(row.item_reference_id);
      if (!order || !line)
        throw new Error(`Missing order or item reference on page ${page}.`);
      if (seenLines.has(line))
        throw new Error(
          `Duplicate product line on page ${page}. Please retry.`,
        );
      seenLines.add(line);
      orders.add(order);
      allRows.push(item);
    }
    if (orders.size !== expectedOrders)
      throw new Error(
        `Unexpected order count on page ${page}: ${orders.size} of ${expectedOrders}. Please retry.`,
      );
    for (const order of orders) {
      if (seenOrders.has(order))
        throw new Error(
          `Repeated order across pages on page ${page}. Please retry.`,
        );
      seenOrders.add(order);
    }
  };
  if (first?.success !== true || !Array.isArray(first.data)) {
    throw new Error(first?.message || "Invalid finance export response.");
  }
  const meta = first.meta;
  const total = integer(meta?.total ?? knownOrderTotal, 0, "total orders");
  const pages =
    meta?.last_page == null ? 1 : integer(meta.last_page, 1, "last page");
  if (pages === 1) {
    if (
      meta?.current_page != null &&
      integer(meta.current_page, 1, "current page") !== 1
    ) {
      throw new Error("Unexpected current page. CSV was not downloaded.");
    }
    addPage(first, total, 1);
    onProgress(1, 1);
  } else {
    const perPage = integer(meta?.per_page, 1, "per page");
    if (
      integer(meta?.current_page, 1, "current page") !== 1 ||
      pages !== Math.max(1, Math.ceil(total / perPage))
    ) {
      throw new Error("Invalid finance pagination. CSV was not downloaded.");
    }
    addPage(first, Math.min(perPage, total), 1);
    onProgress(1, pages);
    for (let page = 2; page <= pages; page += 1) {
      const response = await financeReportApi.getAll({
        ...range,
        page,
        per_page: perPage,
      });
      const m = response?.meta;
      if (
        integer(m?.total, 0, "total orders") !== total ||
        integer(m?.last_page, 1, "last page") !== pages ||
        integer(m?.per_page, 1, "per page") !== perPage ||
        integer(m?.current_page, 1, "current page") !== page
      ) {
        throw new Error(
          "Report pagination changed during export. Please refresh and retry.",
        );
      }
      addPage(response, Math.min(perPage, total - (page - 1) * perPage), page);
      onProgress(page, pages);
    }
  }
  if (seenOrders.size !== total)
    throw new Error("Incomplete finance export. CSV was not downloaded.");
  return allRows;
};

/* ================================================================
   EXPORT MAPPING
================================================================ */

const SALES_HEADERS = [
  "Order Reference",
  "Item Reference ID",
  "Invoice Number",
  "Invoice Date",
  "Order Date",
  "Product Name",
  "Product Head",
  "SKU",
  "Quantity",
  "Price",
  "Total Discount",
  "CV",
  "Total Tax",
  "CGST",
  "SGST",
  "IGST",
  "Tax Percentage",
  "HSN Code",
  "Customer Name",
  "Customer GSTIN",
  "Customer State",
  "Place Of Supply (POS)",
  "Shipping Charges",
  "Unit Price Without GST",
  "Product Subtotal Without GST",
  "Product GST",
  "Shipping Charges Without GST",
  "Sub Total",
  "Shipping GST",
  "Service Charge Per Unit",
  "Total Service Charge",
  "Total",
  "Order Status",
  "Item Delivery Status",
  "Confirmed At",
  "Dispatched At",
  "Delivered At",
  "Account Type",
  "User Name",
  "Customer Mobile",
  "Customer Email",
  "Billing State",
  "Payment Gateway",
  "Gateway Transaction ID",
  "Courier Company",
  "Courier Tracking Number",
];

const parseExcelDate = (
  value: unknown,
  dateOnly = false,
): Date | string | null => {
  const raw = trimmedValue(value);
  if (!raw) return null;
  const dmy = raw.match(
    /^(\d{2})-(\d{2})-(\d{4})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/,
  );
  if (dmy)
    return new Date(
      Date.UTC(
        Number(dmy[3]),
        Number(dmy[2]) - 1,
        Number(dmy[1]),
        dateOnly ? 0 : Number(dmy[4] || 0),
        dateOnly ? 0 : Number(dmy[5] || 0),
        dateOnly ? 0 : Number(dmy[6] || 0),
      ),
    );
  const iso = raw.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/,
  );
  if (iso)
    return new Date(
      Date.UTC(
        Number(iso[1]),
        Number(iso[2]) - 1,
        Number(iso[3]),
        dateOnly ? 0 : Number(iso[4] || 0),
        dateOnly ? 0 : Number(iso[5] || 0),
        dateOnly ? 0 : Number(iso[6] || 0),
      ),
    );
  return raw;
};

const buildSalesRows = (items: FinanceReportItem[]) =>
  items.map((item) => {
    const row = asRow(item);
    const tax = getSalesLineTax(item);
    const shippingBase = getLineShipping(item);
    const shippingTax = getLineShippingGst(item);
    const shippingTotal = roundMoney(shippingBase + shippingTax);
    const subtotal = roundMoney(getLineSubtotal(item) + shippingBase);
    const total = getLineGross(item);
    const couriers = getCouriers(item);
    return [
      row.order_reference || "",
      row.item_reference_id || "",
      row.invoice_number || "",
      parseExcelDate(row.invoice_date, true),
      parseExcelDate(row.order_date),
      getProductName(item),
      getProductCategory(item),
      getProductCode(item),
      getQuantity(item),
      total,
      optionalNumber(row.line_discount_amount ?? row.discount_amount),
      optionalNumber(row.line_cv ?? row.cv),
      tax.total,
      tax.cgst,
      tax.sgst,
      tax.igst,
      optionalNumber(row.line_tax_rate),
      getHsnCode(item),
      row.customer_name || "",
      row.customer_gstin || "",
      getPlaceOfSupply(item) || row.billing_state || "",
      getPlaceOfSupply(item),
      shippingTotal,
      optionalNumber(row.unit_price_without_gst),
      getLineSubtotal(item),
      getLineGst(item),
      shippingBase,
      subtotal,
      shippingTax,
      optionalNumber(row.service_charge_per_unit),
      getLineServiceCharge(item),
      total,
      row.order_status || "",
      row.item_delivery_status ?? row.line_delivery_status ?? "",
      parseExcelDate(row.confirmed_at),
      parseExcelDate(row.dispatched_at),
      parseExcelDate(row.delivered_at),
      row.account_type || "",
      row.user_name || "",
      trimmedValue(row.customer_mobile),
      row.customer_email || "",
      row.billing_state || "",
      row.payment_gateway || "",
      row.gateway_transaction_id || "",
      couriers.map((c) => c.courier_company || "").join(" | "),
      couriers.map((c) => c.courier_tracking_number || "").join(" | "),
    ];
  });

const escapeCsv = (value: unknown) => {
  const text =
    value instanceof Date
      ? value.toISOString().replace("T", " ").slice(0, 16)
      : String(value ?? "");
  const safe =
    typeof value === "string" &&
    (/^[\s]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text))
      ? `'${text}`
      : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

/* ================================================================
   SMALL UI COMPONENTS
================================================================ */

function StatusBadge({ status }: { status: string | null | undefined }) {
  const value = (status || "").toLowerCase();
  const style = value.startsWith("partial")
    ? { bg: THEME.orangeSoft, color: THEME.orange }
    : ["delivered", "completed", "paid"].includes(value)
      ? { bg: THEME.greenSoft, color: THEME.green }
      : value.includes("ship")
        ? { bg: THEME.purpleSoft, color: THEME.purple }
        : value.includes("refund") || value.includes("cancel")
          ? { bg: THEME.redSoft, color: THEME.red }
          : { bg: THEME.primarySoft, color: THEME.primaryDark };
  return (
    <span
      className="inline-flex max-w-full items-center rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize"
      style={{ background: style.bg, color: style.color }}
    >
      {formatReportValue("Order Status", status) || "—"}
    </span>
  );
}

function SummaryCard({
  title,
  value,
  subtitle,
  icon: Icon,
  color,
  bg,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ElementType;
  color: string;
  bg: string;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-semibold text-slate-600">{title}</p>
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
          style={{ background: bg, color }}
        >
          <Icon size={18} />
        </div>
      </div>
      <h3 className="mt-2 break-words text-xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-2xl">
        {value}
      </h3>
      <p className="mt-1 text-[12px] leading-relaxed text-slate-500">
        {subtitle}
      </p>
    </div>
  );
}

function AccountDetails({ item }: { item: FinanceReportItem }) {
  return (
    <div className="min-w-0 space-y-1">
      <p className="break-words text-[13px] font-medium leading-5 text-slate-900">
        {valueOrDash(asRow(item).customer_name)}
      </p>
      <p className="break-all text-[12px] leading-4 text-slate-500">
        {getGstinNumber(item)}
      </p>
      <p className="break-all text-[11px] leading-4 text-slate-400">
        {valueOrDash(asRow(item).customer_mobile)}
      </p>
    </div>
  );
}

function ProductDetails({ item }: { item: FinanceReportItem }) {
  return (
    <div className="min-w-0 w-full max-w-full">
      <p className="line-clamp-2 break-words text-[13px] font-medium leading-5 text-gray-800">
        {valueOrDash(getProductName(item))}
      </p>
      <p className="mt-1 text-[11px] text-gray-500">
        SKU: {valueOrDash(getProductCode(item))} · HSN:{" "}
        {valueOrDash(getHsnCode(item))}
      </p>
      <span className="mt-1 inline-flex rounded-md bg-blue-50 px-2 py-0.5 text-[12px] font-medium text-blue-700">
        {getGstPercentage(item) || "—"}
      </span>
    </div>
  );
}

function CourierDetails({ item }: { item: FinanceReportItem }) {
  const couriers = getCouriers(item);
  if (!couriers.length)
    return <span className="text-[12px] text-gray-400">—</span>;
  const first = couriers[0];
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1 text-[12px] font-medium leading-4 text-gray-600">
        <Truck size={12} className="shrink-0 text-[#2D6FE8]" />
        <span className="truncate">{valueOrDash(first.courier_company)}</span>
        {couriers.length > 1 && (
          <span className="shrink-0 text-[11px] text-gray-400">
            +{couriers.length - 1}
          </span>
        )}
      </p>
      {first.courier_tracking_number && (
        <p className="mt-1 break-all pl-4 text-[10px] text-gray-400">
          {first.courier_tracking_number}
        </p>
      )}
    </div>
  );
}

function TaxBreakdownDetails({ item }: { item: FinanceReportItem }) {
  const tax = getSalesLineTax(item);
  const regime = getTaxRegime(item);
  if (tax.total === 0)
    return <p className="text-[12px] font-medium text-gray-600">₹0.00</p>;
  if (regime === "inter" || (tax.igst !== null && tax.igst > 0)) {
    return (
      <p className="break-words text-[12px] font-medium leading-5 text-gray-700">
        IGST {tax.igst === null ? "—" : money(tax.igst)}
      </p>
    );
  }
  if (
    regime === "intra" ||
    (tax.cgst !== null && tax.sgst !== null && (tax.cgst > 0 || tax.sgst > 0))
  ) {
    return (
      <p className="break-words text-[12px] font-medium leading-5 text-gray-700">
        CGST {tax.cgst === null ? "—" : money(tax.cgst)}{" "}
        <span className="text-gray-400">·</span> SGST{" "}
        {tax.sgst === null ? "—" : money(tax.sgst)}
      </p>
    );
  }
  return (
    <p className="text-[12px] font-medium text-gray-600">{money(tax.total)}</p>
  );
}

/* ================================================================
   MAIN REPORT COMPONENT
================================================================ */

const FinanceReport = () => {
  const {
    hasPermission,
    hasModuleAccess,
    isSuperAdmin,
    loading: permissionsLoading,
  } = usePermissions();
  const canViewReport = useMemo(
    () =>
      isSuperAdmin ||
      hasModuleAccess("finance_sales_report") ||
      hasPermission("finance_sales_report.view"),
    [isSuperAdmin, hasModuleAccess, hasPermission],
  );
  const canExport = useMemo(
    () => isSuperAdmin || hasPermission("finance_sales_report.download"),
    [isSuperAdmin, hasPermission],
  );

  const [logoUrl, setLogoUrl] = useState<string | null>(DEFAULT_LOGO_URL);
  const [logoLoading, setLogoLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    const loadLogo = async () => {
      try {
        const response: any = await logoApi.getLogo();
        const candidates = [
          response?.data?.data?.logo,
          response?.data?.logo,
          response?.data?.data?.data?.logo,
          response?.data?.data?.logo_url,
          response?.data?.logo_url,
          response?.logo,
        ];
        const found = candidates.find(
          (value) =>
            typeof value === "string" && /^https?:\/\//i.test(value.trim()),
        );
        if (!cancelled && found) setLogoUrl(found.trim());
      } catch (error) {
        console.error("Logo API error:", error);
      } finally {
        if (!cancelled) setLogoLoading(false);
      }
    };
    void loadLogo();
    return () => {
      cancelled = true;
    };
  }, []);

  const [exporting, setExporting] = useState(false);
  const [csvProgress, setCsvProgress] = useState("");
  const exportLock = useRef(false);
  const [gstFilter, setGstFilter] = useState<GstRegistrationFilter>("");
  const [draftRange, setDraftRange] =
    useState<ReportDateRange>(EMPTY_DATE_RANGE);
  const [appliedRange, setAppliedRange] =
    useState<ReportDateRange>(EMPTY_DATE_RANGE);
  const hasPendingDateChanges =
    draftRange.from !== appliedRange.from || draftRange.to !== appliedRange.to;

  const [currentPage, setCurrentPage] = useState(1);
  const [pageRows, setPageRows] = useState<FinanceReportItem[]>([]);
  const [apiSummary, setApiSummary] = useState<ApiSummary | null>(null);
  const [totalRecords, setTotalRecords] = useState(0);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);
  const requestId = useRef(0);
  const pageCache = useRef<Map<string, CachedPage>>(new Map());

  /* One request per page. No loop over API pages. Cached pages are reused. */
  const loadPage = useCallback(
    async (page: number, force = false) => {
      if (!canViewReport || permissionsLoading) return;
      const id = ++requestId.current;
      const cacheKey = JSON.stringify([
        appliedRange.from,
        appliedRange.to,
        page,
      ]);
      const cached = !force ? pageCache.current.get(cacheKey) : undefined;
      if (cached) {
        setPageRows(cached.rows);
        setApiSummary(cached.summary);
        setTotalRecords(cached.total);
        setLastPage(cached.lastPage);
        setPageError("");
        setLoading(false);
        return;
      }

      setLoading(true);
      setPageError("");
      try {
        const response = await financeReportApi.getAll({
          ...appliedRange,
          page,
          per_page: PER_PAGE,
        });
        if (id !== requestId.current) return;
        const result = parseFinancePageResponse(response, page);
        const normalized: PageResponse = { ...result, currentPage: page };
        pageCache.current.set(cacheKey, normalized);
        setPageRows(result.rows);
        setApiSummary(result.summary);
        setTotalRecords(result.total);
        setLastPage(result.lastPage);
      } catch (error: any) {
        if (id !== requestId.current) return;
        const message =
          error?.response?.data?.message ||
          error?.message ||
          "Unable to load finance report";
        setPageError(message);
        setPageRows([]);
        setApiSummary(null);
        setTotalRecords(0);
        setLastPage(1);
        toast.error(message);
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [canViewReport, permissionsLoading, appliedRange],
  );

  useEffect(() => {
    if (permissionsLoading) return;
    if (!canViewReport) {
      setPageRows([]);
      setApiSummary(null);
      setLoading(false);
      return;
    }
    void loadPage(currentPage);
    return () => {
      requestId.current += 1;
    };
  }, [
    permissionsLoading,
    canViewReport,
    currentPage,
    refreshVersion,
    loadPage,
  ]);

  const invalidateReport = () => {
    requestId.current += 1;
    pageCache.current.clear();
    setPageRows([]);
    setApiSummary(null);
    setTotalRecords(0);
    setLastPage(1);
    setPageError("");
    setCurrentPage(1);
    setLoading(true);
    setRefreshVersion((value) => value + 1);
  };

  const refreshReport = () => invalidateReport();

  // Date filtering is performed by the API. GST remains a local filter.
  const matchedReports = useMemo(
    () => filterByGstRegistration(pageRows, gstFilter),
    [pageRows, gstFilter],
  );
  const filteredReports = matchedReports;
  const startRecord = totalRecords === 0 ? 0 : (currentPage - 1) * PER_PAGE + 1;
  const endRecord = Math.min(currentPage * PER_PAGE, totalRecords);
  const exportDateSuffix =
    appliedRange.from && appliedRange.to
      ? `${appliedRange.from}_to_${appliedRange.to}`
      : formatDateInput(new Date());
  const datePeriod =
    appliedRange.from && appliedRange.to
      ? `${appliedRange.from} to ${appliedRange.to}`
      : "All available dates";

  const applyDateRange = () => {
    if (!draftRange.from || !draftRange.to)
      return toast.error("Select both From Date and To Date.");
    if (
      !normalizeReportDate(draftRange.from) ||
      !normalizeReportDate(draftRange.to)
    )
      return toast.error("Select valid dates.");
    if (draftRange.from > draftRange.to)
      return toast.error("From date cannot be greater than To date");
    setAppliedRange({ ...draftRange });
    invalidateReport();
  };

  const resetDateRange = () => {
    setDraftRange(EMPTY_DATE_RANGE);
    setAppliedRange(EMPTY_DATE_RANGE);
    invalidateReport();
  };

  const clearFilters = () => {
    setGstFilter("");
    resetDateRange();
  };

  const canDownload =
    canViewReport &&
    canExport &&
    !permissionsLoading &&
    !exporting &&
    !loading &&
    !pageError &&
    !hasPendingDateChanges &&
    filteredReports.length > 0;
  // CSV availability is independent of matches on the visible page.
  const canDownloadCSV =
    canViewReport &&
    canExport &&
    !permissionsLoading &&
    !exporting &&
    !loading &&
    !pageError &&
    !hasPendingDateChanges &&
    totalRecords > 0;

  const exportCSV = async () => {
    if (!canViewReport || !canExport)
      return toast.error("You don't have permission to export this report.");
    if (!canDownloadCSV || exportLock.current) return;
    exportLock.current = true;
    setExporting(true);
    setCsvProgress("Fetching records...");
    // Capture the applied filters once for the entire export.
    const selectedGst = gstFilter;
    const selectedRange = { ...appliedRange };
    try {
      const allRecords = await fetchAllFinanceRows(
        totalRecords,
        selectedRange,
        (page, pages) => {
          setCsvProgress(`Fetching ${page}/${pages} pages`);
        },
      );
      const exportRecords = filterByGstRegistration(allRecords, selectedGst);
      if (exportRecords.length === 0) {
        toast.error("No records match the selected filters across all pages.");
        return;
      }
      setCsvProgress("Preparing CSV...");
      const headers = selectedGst
        ? SALES_HEADERS
        : ["GST Type", ...SALES_HEADERS];
      const rows = buildSalesRows(exportRecords).map((row, index) =>
        selectedGst
          ? row
          : [
              salesGstRegistration(exportRecords[index]) || "Missing GSTIN",
              ...row,
            ],
      );
      const csv =
        "\uFEFF" +
        [headers, ...rows]
          .map((line) => line.map(escapeCsv).join(","))
          .join("\r\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `finance-sales-all-pages-${selectedGst || "all-gst"}-${exportDateSuffix}.csv`;
      try {
        document.body.appendChild(link);
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      toast.success(
        `${exportRecords.length} product lines exported from all pages`,
      );
    } catch (error: any) {
      console.error("Finance CSV export error:", error);
      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to export Sales Data. Please retry.",
      );
    } finally {
      exportLock.current = false;
      setCsvProgress("");
      setExporting(false);
    }
  };

  const exportExcel = async () => {
    if (!canExport)
      return toast.error("You don't have permission to export this report.");
    if (!canDownload || exportLock.current) return;
    exportLock.current = true;
    setExporting(true);
    try {
      const workbook = new ExcelJS.Workbook();
      workbook.creator = "IndieKonnect";
      workbook.calcProperties.fullCalcOnLoad = true;

      const summarySheet = workbook.addWorksheet("API Summary", {
        views: [{ state: "frozen", ySplit: 1, showGridLines: false }],
      });
      summarySheet.columns = [{ width: 28 }, { width: 24 }];
      summarySheet.addRow(["Finance Sales Summary", "API Value"]);
      summarySheet.addRow([
        "Total Sales",
        optionalNumber(apiSummary?.total_sales),
      ]);
      summarySheet.addRow(["Sub Total", optionalNumber(apiSummary?.sub_total)]);
      summarySheet.addRow(["Total GST", optionalNumber(apiSummary?.total_gst)]);
      summarySheet.addRow([
        "Shipping Charges",
        optionalNumber(apiSummary?.shipping_charges),
      ]);
      summarySheet.addRow(["API records total", totalRecords]);
      summarySheet.addRow(["Current page", currentPage]);
      summarySheet.addRow(["Rows per page", PER_PAGE]);
      summarySheet.addRow(["Date filter", datePeriod]);
      summarySheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
      summarySheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF173B63" },
      };
      summarySheet.getColumn(2).numFmt = "#,##0.00";

      const sheet = workbook.addWorksheet("Sales Data", {
        views: [{ state: "frozen", ySplit: 1, showGridLines: false }],
      });
      sheet.columns = SALES_HEADERS.map((heading) => ({
        width: Math.min(34, Math.max(15, heading.length + 3)),
      }));
      const header = sheet.addRow(SALES_HEADERS);
      header.height = 38;
      header.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF173B63" },
        };
        cell.alignment = {
          horizontal: "center",
          vertical: "middle",
          wrapText: true,
        };
      });
      buildSalesRows(filteredReports).forEach((values, rowIndex) => {
        const line = sheet.addRow(values);
        line.height = 28;
        line.eachCell((cell, col) => {
          const heading = SALES_HEADERS[col - 1];
          cell.alignment = {
            vertical: "middle",
            horizontal: [
              "Quantity",
              "Price",
              "Total Discount",
              "CV",
              "Total Tax",
              "CGST",
              "SGST",
              "IGST",
              "Tax Percentage",
              "Shipping Charges",
              "Unit Price Without GST",
              "Product Subtotal Without GST",
              "Product GST",
              "Shipping Charges Without GST",
              "Sub Total",
              "Shipping GST",
              "Service Charge Per Unit",
              "Total Service Charge",
              "Total",
            ].includes(heading)
              ? "right"
              : "left",
            wrapText: true,
          };
          if (rowIndex % 2)
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFF3F7FC" },
            };
          if (cell.value instanceof Date) cell.numFmt = "dd-mm-yyyy hh:mm";
          else if (typeof cell.value === "number")
            cell.numFmt =
              heading === "Quantity" || heading === "CV"
                ? "#,##0.##"
                : "#,##0.00";
        });
      });
      sheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: filteredReports.length + 1, column: SALES_HEADERS.length },
      };

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([new Uint8Array(buffer)], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `finance-sales-page-${currentPage}-${exportDateSuffix}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(
        `${filteredReports.length} product lines from page ${currentPage} exported`,
      );
    } catch (error) {
      console.error("Finance Excel export error:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to export Sales Data",
      );
    } finally {
      exportLock.current = false;
      setExporting(false);
    }
  };

  const pageLoading = permissionsLoading || logoLoading;
  if (pageLoading) return <PermissionLoadingState logoUrl={logoUrl} />;

  if (!canViewReport) {
    return (
      <div className="flex min-h-[60vh] w-full items-center justify-center bg-[#F4F8FD] p-4">
        <div className="max-w-md rounded-2xl border border-[#DCE6F2] bg-white p-8 text-center shadow-lg">
          <ShieldAlert size={28} className="mx-auto mb-4 text-[#C23B32]" />
          <h2 className="text-lg font-bold text-gray-900">Access Denied</h2>
          <p className="mt-2 text-sm text-gray-500">
            You don't have permission to view the Finance Sales Report.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen space-y-5 p-3 sm:p-5 lg:p-6"
      lang="en"
      style={{ background: THEME.background }}
    >
      {/* HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2D6FE8]">
            <span>Reports</span>
            <ChevronRight size={13} />
            <span>Finance Sales Report</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-gray-900">
            Finance Sales Report
          </h1>
          <p className="mt-1 text-[13px] text-gray-500">
            Product-wise sales and GST details from finance report records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={refreshReport}
            disabled={loading || exporting}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#DCE6F2] bg-white px-4 text-[13px] font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-60"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />{" "}
            Refresh
          </button>
          {canExport && (
            <button
              type="button"
              onClick={() => void exportExcel()}
              disabled={!canDownload}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#2D6FE8] px-4 text-[13px] font-semibold text-white shadow-sm transition hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {exporting && !csvProgress ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Download size={16} />
              )}{" "}
              {exporting && !csvProgress
                ? "Exporting..."
                : `Export Excel (Page ${currentPage})`}
            </button>
          )}
          {canExport && (
            <button
              type="button"
              onClick={() => void exportCSV()}
              disabled={!canDownloadCSV}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#DCE6F2] bg-white px-4 text-[13px] font-semibold text-[#173B63] hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {csvProgress ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Download size={15} />
              )}{" "}
              {csvProgress || "Export CSV (All Pages)"}
            </button>
          )}
        </div>
      </div>

      {/* API SUMMARY: values are read directly from the summary object returned by the API. */}
      <section className="space-y-3" aria-label="Financial summary">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="min-w-0 rounded-xl border border-[#BBDCFB] bg-[#EAF3FF] p-4 text-[#173B63] shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] font-semibold text-[#315B86]">
                Total Sales
              </p>
              <div className="rounded-lg bg-[#D5E9FF] p-2">
                <Wallet size={18} />
              </div>
            </div>
            <p className="mt-2 break-words text-2xl font-bold tracking-tight tabular-nums">
              {loading
                ? "…"
                : apiSummary?.total_sales == null
                  ? "—"
                  : money(apiSummary.total_sales)}
            </p>
            <p className="mt-1 text-[12px] text-[#315B86]">
              API summary · Total sales
            </p>
          </div>
          <SummaryCard
            title="Sub Total"
            value={
              loading
                ? "…"
                : apiSummary?.sub_total == null
                  ? "—"
                  : money(apiSummary.sub_total)
            }
            subtitle="API summary · Sub total"
            icon={Receipt}
            color="#2D6FE8"
            bg="#EAF3FF"
          />
          <SummaryCard
            title="Total GST"
            value={
              loading
                ? "…"
                : apiSummary?.total_gst == null
                  ? "—"
                  : money(apiSummary.total_gst)
            }
            subtitle="API summary · Total GST"
            icon={CreditCard}
            color="#6D28D9"
            bg="#EDE9FE"
          />
          <SummaryCard
            title="Shipping Charges"
            value={
              loading
                ? "…"
                : apiSummary?.shipping_charges == null
                  ? "—"
                  : money(apiSummary.shipping_charges)
            }
            subtitle="API summary · Shipping charges"
            icon={Truck}
            color="#15803D"
            bg="#DCFCE7"
          />
        </div>
      </section>

      {/* FILTERS */}
      <section
        className="rounded-xl border border-[#DCE6F2] bg-white p-4 shadow-sm"
        aria-label="GST Registration and Custom Date Range"
      >
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex h-10 items-center gap-2 text-[13px] font-semibold text-slate-800">
            <Filter size={17} className="text-[#2D6FE8]" /> GST Registration
          </div>
          <select
            aria-label="GST Registration"
            value={gstFilter}
            disabled={loading || exporting}
            onChange={(event) =>
              setGstFilter(event.target.value as GstRegistrationFilter)
            }
            className="h-10 min-w-[180px] rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-800 outline-none focus:border-[#2D6FE8] focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
          >
            <option value="">All</option>
            <option value="URP">URP</option>
            <option value="Registered">Registered</option>
          </select>
          {(gstFilter ||
            appliedRange.from ||
            draftRange.from ||
            draftRange.to) && (
            <button
              type="button"
              onClick={clearFilters}
              disabled={exporting}
              className="h-10 text-[12px] font-semibold text-[#2D6FE8] hover:underline disabled:opacity-50"
            >
              Clear Filters
            </button>
          )}
          <div className="hidden h-10 w-px bg-[#DCE6F2] sm:block" />
          <div className="flex h-10 items-center gap-2 text-[13px] font-semibold text-slate-800">
            <CalendarDays size={17} className="text-[#2D6FE8]" /> Custom Date
            Range · Order Date
          </div>
          <label className="flex min-w-[150px] flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-slate-600">
              From Date
            </span>
            <input
              type="date"
              value={draftRange.from}
              max={draftRange.to || undefined}
              disabled={loading || exporting}
              onChange={(event) =>
                setDraftRange((range) => ({
                  ...range,
                  from: event.target.value,
                }))
              }
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-800 outline-none focus:border-[#2D6FE8] focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
            />
          </label>
          <label className="flex min-w-[150px] flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-slate-600">
              To Date
            </span>
            <input
              type="date"
              value={draftRange.to}
              min={draftRange.from || undefined}
              disabled={loading || exporting}
              onChange={(event) =>
                setDraftRange((range) => ({ ...range, to: event.target.value }))
              }
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-800 outline-none focus:border-[#2D6FE8] focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
            />
          </label>
          <button
            type="button"
            onClick={applyDateRange}
            disabled={
              loading ||
              exporting ||
              !hasPendingDateChanges ||
              !draftRange.from ||
              !draftRange.to
            }
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#2D6FE8] px-4 text-[13px] font-semibold text-white hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Filter size={15} /> Apply Filter
          </button>
          <button
            type="button"
            onClick={resetDateRange}
            disabled={
              loading ||
              exporting ||
              (!draftRange.from && !draftRange.to && !appliedRange.from)
            }
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#DCE6F2] bg-white px-4 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw size={15} /> Reset
          </button>
        </div>
        <p className="mt-3 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
          Date range is applied by the API for all pages and the report summary.
          GST registration filters the visible product lines; CSV export applies
          the same GST selection across all pages in the selected date range.
        </p>
      </section>

      {/* RECORDS */}
      <div className="overflow-hidden rounded-xl border border-[#DCE6F2] bg-white shadow-sm">
        {loading ? (
          <div className="flex min-h-[280px] flex-col items-center justify-center">
            <Loader2 size={32} className="animate-spin text-[#2D6FE8]" />
            <p className="mt-3 text-[13px] font-medium text-gray-500">
              Loading finance report page {currentPage}...
            </p>
          </div>
        ) : pageError ? (
          <div
            className="p-8 text-center text-[13px] text-red-700"
            role="alert"
          >
            {pageError}{" "}
            <button
              type="button"
              onClick={() => void loadPage(currentPage, true)}
              className="font-semibold underline"
            >
              Retry
            </button>
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="flex min-h-[280px] flex-col items-center justify-center px-4 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#2D6FE8]">
              <FileText size={25} />
            </div>
            <h3 className="mt-4 text-base font-bold text-gray-800">
              No Finance Records Found
            </h3>
            <p className="mt-1 max-w-sm text-[13px] text-gray-500">
              No records on this page match the selected GST and date filters.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              disabled={exporting}
              className="mt-4 rounded-lg bg-[#2D6FE8] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#1E40AF]"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <>
            {/* DESKTOP TABLE */}
            <div className="hidden w-full overflow-x-auto xl:block">
              <table className="w-full min-w-[1480px] table-fixed border-collapse text-left">
                <colgroup>
                  {[
                    "5%",
                    "9%",
                    "13%",
                    "14%",
                    "9%",
                    "11%",
                    "13%",
                    "9%",
                    "8%",
                    "9%",
                  ].map((width, i) => (
                    <col key={i} style={{ width }} />
                  ))}
                </colgroup>
                <thead>
                  <tr className="bg-[#F7FAFE">
                    {[
                      "S.No",
                      "Invoice / Date",
                      "Customer / GSTIN",
                      "Product / GST %",
                      "Qty / Unit Price",
                      "Shipping",
                      "Item Total / GST",
                      "GST Breakdown",
                      "Payment",
                      "Order",
                    ].map((heading) => (
                      <th
                        key={heading}
                        className={`whitespace-normal break-words border-b border-[#DCE6F2] px-2.5 py-2.5 text-[12px] font-semibold uppercase tracking-wide text-gray-600 ${heading === "S.No" ? "text-center" : ""}`}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredReports.map((item, index) => {
                    const row = asRow(item);
                    const shippingTotal = roundMoney(
                      getLineShipping(item) + getLineShippingGst(item),
                    );
                    return (
                      <tr
                        key={`${row.order_reference || item.invoice_number || "invoice"}-${row.order_line_id ?? row.item_reference_id ?? index}-${index}`}
                        className="border-b border-gray-100 transition last:border-0 hover:bg-[#F8FBFF]"
                      >
                        <td className="px-2.5 py-3 text-center align-top">
                          <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-md bg-[#EAF3FF] px-2 text-[12px] font-semibold text-[#2D6FE8]">
                            {startRecord + index}
                          </span>
                        </td>
                        <td className="min-w-0 px-2.5 py-3 align-top">
                          <p className="break-words text-[13px] font-semibold text-gray-900">
                            {valueOrDash(row.invoice_number)}
                          </p>
                          <p className="mt-0.5 text-[11px] text-gray-500">
                            {formatDate(row.invoice_date)}
                          </p>
                          <p className="mt-1 break-all text-[10px] text-gray-400">
                            {valueOrDash(row.order_reference)}
                          </p>
                        </td>
                        <td className="min-w-0 px-2.5 py-3 align-top">
                          <AccountDetails item={item} />
                        </td>
                        <td className="min-w-0 px-2.5 py-3 align-top">
                          <ProductDetails item={item} />
                        </td>
                        <td className="min-w-0 px-2.5 py-3 align-top">
                          <p className="text-[13px] font-medium text-gray-900">
                            {getQuantity(item)} Qty
                          </p>
                          <p className="mt-1 break-words text-[13px] text-gray-700">
                            {money(row.unit_price_without_gst)}
                          </p>
                        </td>
                        <td className="min-w-0 px-2.5 py-3 align-top">
                          <p className="text-[13px] font-medium text-gray-900">
                            {money(shippingTotal)}
                          </p>
                          <div className="mt-1.5">
                            <CourierDetails item={item} />
                          </div>
                        </td>
                        <td className="min-w-0 px-2.5 py-3 align-top">
                          <p className="text-[13px] font-semibold text-gray-900">
                            {money(getLineGross(item))}
                          </p>
                          <p className="mt-1 text-[12px] text-gray-600">
                            GST {money(getSalesLineTax(item).total)}
                          </p>
                        </td>
                        <td className="min-w-0 px-2.5 py-3 align-top">
                          <TaxBreakdownDetails item={item} />
                        </td>
                        <td className="min-w-0 px-2.5 py-3 align-top">
                          <p className="break-words text-[13px] font-medium text-gray-800">
                            {valueOrDash(row.payment_gateway)}
                          </p>
                          <p className="mt-1 break-all text-[11px] leading-4 text-gray-500">
                            {valueOrDash(row.gateway_transaction_id)}
                          </p>
                        </td>
                        <td className="min-w-0 px-2.5 py-3 align-top">
                          <div className="flex flex-col items-start gap-1.5">
                            <StatusBadge status={row.order_status} />
                            <span className="text-[10px] text-gray-400">
                              {formatReportValue(
                                "Item Delivery Status",
                                row.item_delivery_status ??
                                  row.line_delivery_status,
                              )}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* MOBILE / TABLET CARDS */}
            <div className="space-y-2.5 p-2.5 xl:hidden">
              {filteredReports.map((item, index) => {
                const row = asRow(item);
                const shippingTotal = roundMoney(
                  getLineShipping(item) + getLineShippingGst(item),
                );
                return (
                  <div
                    key={`${row.order_reference || item.invoice_number || "invoice"}-${row.order_line_id ?? row.item_reference_id ?? index}-${index}`}
                    className="overflow-hidden rounded-lg border border-[#DCE6F2] bg-white"
                  >
                    <div className="space-y-2.5 p-3">
                      <div className="flex items-start justify-between gap-2 border-b border-[#EDF1F6] pb-2">
                        <div className="flex min-w-0 items-start gap-2">
                          <span className="inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md bg-[#EAF3FF] px-2 text-[12px] font-bold text-[#2D6FE8]">
                            {startRecord + index}
                          </span>
                          <div className="min-w-0">
                            <p className="break-all text-[13px] font-semibold text-gray-900">
                              {valueOrDash(row.invoice_number)}
                            </p>
                            <p className="mt-0.5 text-[11px] text-gray-500">
                              {formatDate(row.invoice_date)}
                            </p>
                            <p className="mt-0.5 break-all text-[10px] text-gray-400">
                              {valueOrDash(row.order_reference)}
                            </p>
                          </div>
                        </div>
                        <StatusBadge status={row.order_status} />
                      </div>
                      <div className="rounded-md bg-[#F7FAFE] px-2.5 py-2">
                        <AccountDetails item={item} />
                      </div>
                      <div className="rounded-md border border-[#E8EEF6] px-2.5 py-2">
                        <ProductDetails item={item} />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="min-w-0 rounded-md bg-[#F7FAFE] px-2.5 py-2">
                          <p className="text-[13px] font-medium text-gray-900">
                            {getQuantity(item)} Qty
                          </p>
                          <p className="mt-0.5 break-words text-[13px] text-gray-700">
                            {money(row.unit_price_without_gst)}
                          </p>
                        </div>
                        <div className="min-w-0 rounded-md bg-[#F7FAFE] px-2.5 py-2">
                          <p className="break-words text-[13px] font-semibold text-gray-900">
                            {money(shippingTotal)}
                          </p>
                          <div className="mt-1">
                            <CourierDetails item={item} />
                          </div>
                        </div>
                        <div className="min-w-0 rounded-md bg-[#F7FAFE] px-2.5 py-2">
                          <p className="break-words text-[13px] font-semibold text-gray-900">
                            {money(getLineGross(item))}
                          </p>
                          <p className="mt-0.5 text-[12px] text-gray-600">
                            GST {money(getSalesLineTax(item).total)}
                          </p>
                        </div>
                        <div className="min-w-0 rounded-md bg-[#F7FAFE] px-2.5 py-2">
                          <TaxBreakdownDetails item={item} />
                        </div>
                      </div>
                      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-[#EDF1F6] pt-2">
                        <p className="break-words text-[13px] font-medium text-gray-800">
                          {valueOrDash(row.payment_gateway)}
                        </p>
                        <p className="min-w-0 break-all text-[11px] text-gray-500">
                          {valueOrDash(row.gateway_transaction_id)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
        {!loading && !pageError && totalRecords > 0 && (
          <div className="flex flex-col justify-between gap-3 border-t border-[#DCE6F2] px-4 py-3 sm:flex-row sm:items-center">
            <p className="text-[12px] text-gray-500">
              Showing API orders{" "}
              <span className="font-semibold text-gray-800">
                {startRecord}–{endRecord}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-gray-800">
                {totalRecords}
              </span>
              <span className="ml-1 text-gray-400">
                ({filteredReports.length} product lines visible · {PER_PAGE}{" "}
                orders per page)
              </span>
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1 || loading || exporting}
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE6F2] text-gray-600 hover:bg-[#EAF3FF] disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Previous page"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="min-w-[100px] text-center text-[12px] font-semibold text-gray-700">
                Page {currentPage} of {lastPage}
              </span>
              <button
                type="button"
                disabled={currentPage >= lastPage || loading || exporting}
                onClick={() =>
                  setCurrentPage((page) => Math.min(lastPage, page + 1))
                }
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE6F2] text-gray-600 hover:bg-[#EAF3FF] disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Next page"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FinanceReport;
