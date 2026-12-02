import type { SalesReportItem } from "../../api/endpoints/report/salesReport";

/* ================= HELPERS ================= */

export const money = (value: number | null | undefined) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
};

export const numberFormat = (value: number | null | undefined) => {
  return Number(value || 0).toLocaleString("en-IN");
};

export const safeValue = (value: unknown) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  return String(value);
};

export const readField = (
  item: SalesReportItem,
  key: string,
): unknown => {
  return (item as unknown as Record<string, unknown>)[key];
};

export const normalize = (value: unknown) =>
  String(value ?? "")
    .trim()
    .toLowerCase();

export const numeric = (value: unknown): number | null => {
  if (
    value === null ||
    value === undefined ||
    String(value).trim() === ""
  ) {
    return null;
  }

  const n = Number(value);

  return Number.isFinite(n) ? n : null;
};

/**
 * Returns the first valid numeric value.
 */
export const firstNumber = (...values: unknown[]): number | null => {
  for (const value of values) {
    const parsed = numeric(value);

    if (parsed !== null) {
      return parsed;
    }
  }

  return null;
};

export const formatDate = (value: string | null | undefined) => {
  if (!value) return "—";

  const match = value.match(
    /^(\d{2})-(\d{2})-(\d{4})(?:\s+(\d{2}):(\d{2}))?$/,
  );

  if (match) {
    const [, day, month, year, hour, minute] = match;

    const date = new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour || 0),
      Number(minute || 0),
    );

    return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: hour ? "2-digit" : undefined,
      minute: minute ? "2-digit" : undefined,
    });
  }

  return value;
};

export const formatDateInput = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const escapeCsv = (value: unknown) => {
  const text =
    value === null || value === undefined ? "" : String(value);

  return `"${text.replace(/"/g, '""')}"`;
};

/* ================= ORDER / INVOICE HELPERS ================= */

export const getOrderReference = (item: SalesReportItem) =>
  safeValue(readField(item, "Order Reference")) === "—"
    ? ""
    : String(readField(item, "Order Reference"));

export const getInvoiceNumber = (item: SalesReportItem) => {
  const invoice =
    readField(item, "Invoice Number") ??
    readField(item, "Bill Id");

  return invoice === null || invoice === undefined || invoice === ""
    ? ""
    : String(invoice);
};

export const getInvoiceDate = (item: SalesReportItem) =>
  String(
    readField(item, "Invoice Date") ??
      readField(item, "Order Date") ??
      "",
  );

export const getOrderDate = (item: SalesReportItem) =>
  String(readField(item, "Order Date") ?? "");

/**
 * API returns one row per product line.
 * Order Reference is used to identify unique orders.
 */
export const getOrderKey = (
  item: SalesReportItem,
  index = 0,
) => {
  const orderReference = getOrderReference(item);

  if (orderReference) {
    return `order:${orderReference}`;
  }

  const billId = readField(item, "Bill Id");

  if (billId !== null && billId !== undefined && billId !== "") {
    return `bill:${String(billId)}`;
  }

  const invoiceNumber = getInvoiceNumber(item);

  if (invoiceNumber) {
    return `invoice:${invoiceNumber}`;
  }

  return `row:${index}`;
};

/**
 * Keeps one representative row per order.
 * Used for order-level summaries because order totals repeat on product rows.
 */
export const getUniqueOrderRows = (items: SalesReportItem[]) => {
  const unique = new Map<string, SalesReportItem>();

  items.forEach((item, index) => {
    const key = getOrderKey(item, index);

    if (!unique.has(key)) {
      unique.set(key, item);
    }
  });

  return Array.from(unique.values());
};

/* ================= PRODUCT HELPERS ================= */

export const getProductName = (item: SalesReportItem) =>
  safeValue(
    readField(item, "Product Name") ??
      readField(item, "product_name") ??
      readField(item, "Product Names"),
  );

export const getProductCode = (item: SalesReportItem) =>
  safeValue(
    readField(item, "Product Code") ??
      readField(item, "product_code"),
  );

export const getProductSlug = (item: SalesReportItem) =>
  safeValue(
    readField(item, "Product Slug") ??
      readField(item, "product_slug"),
  );

export const getHsnCode = (item: SalesReportItem) =>
  safeValue(
    readField(item, "HSN Code") ??
      readField(item, "hsn_code"),
  );

export const getItemReference = (item: SalesReportItem) =>
  safeValue(
    readField(item, "item_reference_id") ??
      readField(item, "Item Reference"),
  );

export const getOrderLineId = (item: SalesReportItem) =>
  safeValue(
    readField(item, "order_line_id") ??
      readField(item, "Order Line Id"),
  );

export const getQuantity = (item: SalesReportItem) =>
  numeric(
    readField(item, "Quantity") ??
      readField(item, "quantity"),
  ) ?? 0;

export const getUnitPrice = (item: SalesReportItem) =>
  numeric(
    readField(item, "Unit Price") ??
      readField(item, "unit_price"),
  ) ?? 0;

export const getLineTotal = (item: SalesReportItem) =>
  numeric(
    readField(item, "Line Total") ??
      readField(item, "line_total"),
  ) ?? 0;

export const getTaxRate = (item: SalesReportItem) =>
  numeric(
    readField(item, "Tax Rate") ??
      readField(item, "tax_rate") ??
      readField(item, "GST Rate"),
  );

/* ================= TOTAL TAX HELPER ================= */

/**
 * Only reads the total tax amount from the API.
 * CGST, SGST and IGST breakdown is not used.
 */
export const getTotalTax = (item: SalesReportItem) =>
  firstNumber(
    readField(item, "Total Tax"),
    readField(item, "total_tax"),
    readField(item, "total_gst"),
    readField(item, "Tax Amount"),
    readField(item, "tax_amount"),
  );

/* ================= COURIER HELPERS ================= */

export type CourierEntry = {
  courier_company?: string | null;
  courier_tracking_number?: string | null;
};

export const getCouriers = (item: SalesReportItem): CourierEntry[] => {
  const lineCouriers =
    readField(item, "Line Couriers") ??
    readField(item, "line_couriers");

  if (Array.isArray(lineCouriers) && lineCouriers.length > 0) {
    return lineCouriers as CourierEntry[];
  }

  const courierCompany =
    readField(item, "Courier Company") ??
    readField(item, "courier_company");

  const trackingNumber =
    readField(item, "Courier Tracking Number") ??
    readField(item, "courier_tracking_number");

  if (courierCompany || trackingNumber) {
    return [
      {
        courier_company: String(courierCompany || ""),
        courier_tracking_number: String(trackingNumber || ""),
      },
    ];
  }

  return [];
};

