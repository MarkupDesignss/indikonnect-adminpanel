/* =====================================================
   MONEY / REFUND HELPERS
   ===================================================== */

// Financial values are calculated in paise to avoid floating-point drift.
export const moneyPaise = (value: unknown): number | null => {
  if (
    value == null ||
    (typeof value !== "number" && typeof value !== "string") ||
    String(value).trim() === ""
  )
    return null;
  const number = Number(value);
  const paise = Math.round(number * 100);
  return Number.isSafeInteger(paise) && paise >= 0 ? paise : null;
};
export const formatMoney = (value: number) =>
  Number(value || 0).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
export const normalizeName = (value: unknown) =>
  String(value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
export const refundStatus = (value: unknown) => /refund/.test(normalizeName(value));
export const toNum = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

// Do not guess missing legacy refunds or apply a blanket deduction.
// Each completed return is counted once at ORDER level, not once per item.
export const getRefundSummary = (order: any) => {
  const paid = moneyPaise(order?.amount_paid);
  const records: any[] = Array.isArray(order?.returns) ? order.returns : [];
  const seen = new Set<string>();
  const refundedLines = new Set<string>();
  let refunded = 0;
  let completed = 0;
  let missing = false;
  for (const record of records) {
    if (normalizeName(record?.refund_status) !== "completed") continue;
    const key = record.id == null ? null : String(record.id);
    if (key !== null && seen.has(key)) continue;
    if (key !== null) seen.add(key);
    completed++;
    const amount = moneyPaise(record.total_refund_amount);
    if (amount === null) missing = true;
    else refunded += amount;
    for (const item of Array.isArray(record.items) ? record.items : []) {
      if (item.order_line_id != null)
        refundedLines.add(String(item.order_line_id));
    }
  }
  const affectedItems = (Array.isArray(order?.items) ? order.items : []).filter(
    (item: any) => refundStatus(item.delivery_status),
  );
  const hasRefund =
    completed > 0 ||
    refundStatus(order?.order_status) ||
    refundStatus(order?.payment_status) ||
    affectedItems.length > 0;
  if (hasRefund && completed === 0) missing = true;
  if (
    affectedItems.some(
      (item: any) => !refundedLines.has(String(item.line_id ?? item.id)),
    )
  )
    missing = true;
  if (hasRefund && (paid === null || refunded > paid)) missing = true;
  const refundAmount = missing ? null : refunded / 100;
  const netAmount = missing || paid === null ? null : (paid - refunded) / 100;
  return { hasRefund, refundAmount, netAmount, missing };
};

// Legacy invoice numbers are references only; never use them as evidence that
// the current item invoice PDF endpoint has an invoice.
export const getLegacyInvoiceNumber = (item: any): string | undefined => {
  try {
    const notes = item?.shipping_details?.delivery_notes;
    const parsed = typeof notes === "string" ? JSON.parse(notes) : notes;
    const delivery = parsed?.legacy_delivery;
    if (normalizeName(delivery?.invoice_status) !== "generated")
      return undefined;
    const line = parsed?.legacy_delivery_item;
    if (
      line?.product_code_sku &&
      item?.product_code &&
      String(line.product_code_sku) !== String(item.product_code)
    )
      return undefined;
    return String(delivery?.invoice_number ?? "").trim() || undefined;
  } catch {
    return undefined;
  }
};

