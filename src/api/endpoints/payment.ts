import apiClient from "../client";

// =====================================================
// TYPES
// =====================================================

export type PaymentStatus =
  | "pending"
  | "confirmed"
  | "delivered"
  | "returned"
  | "partial_returned"
  | "partial_return_pending"
  | "partial_delivered"
  | string;

export interface PaymentRecord {
  order_reference: string;
  gateway_transaction_id: string;
  amount_paid: string | number;
  status: PaymentStatus;
  payment_gateway: string;
  created_at: string;
  full_name?: string | null;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  account_type?: string | null;
  user?: {
    name?: string | null;
    email?: string | null;
    phone?: string | null;
  } | null;
  [key: string]: unknown;
}

export interface PaymentSummaryMetric {
  label?: string;
  value: string | number;
  sub?: string;
}

export interface PaymentSummary {
  total_payments?: PaymentSummaryMetric;
  confirmed_payments?: PaymentSummaryMetric;
  pending_payments?: PaymentSummaryMetric;
  total_amount?: PaymentSummaryMetric;
}

export interface PaymentPagination {
  current_page?: number;
  per_page?: number;
  total?: number;
  last_page?: number;
  from?: number | null;
  to?: number | null;
}

export interface PaymentListParams {
  search?: string;
  status?: string;
  page?: number;
  per_page?: number;
}

/**
 * Supports the normal API response:
 * {
 *   success: true,
 *   data: PaymentRecord[],
 *   summary: {...},
 *   pagination: {...}
 * }
 *
 * The nested optional fields also allow a Laravel resource wrapper where
 * records, summary and pagination are nested inside `data`.
 */
export interface PaymentManagementResponse {
  success: boolean;
  message?: string;
  data?:
    | PaymentRecord[]
    | {
        data?: PaymentRecord[];
        payments?: PaymentRecord[];
        summary?: PaymentSummary;
        payment_summary?: PaymentSummary;
        pagination?: PaymentPagination;
        meta?: PaymentPagination;
        [key: string]: unknown;
      };
  payments?: PaymentRecord[];
  summary?: PaymentSummary;
  payment_summary?: PaymentSummary;
  pagination?: PaymentPagination;
  meta?: PaymentPagination;
}

export interface PaymentActionResponse {
  success: boolean;
  message?: string;
  data?: unknown;
}

// =====================================================
// API
// =====================================================

const paymentManagementApi = {
  /**
   * GET /payment-management
   * Example: /payment-management?search=abcd&status=all&page=1&per_page=20
   *
   * Search, status filtering and pagination are handled by the backend.
   */
  getAll: (params: PaymentListParams, signal?: AbortSignal) =>
    apiClient.get<PaymentManagementResponse>("/payment-management", {
      params,
      signal,
    }),
};

export { paymentManagementApi };
export default paymentManagementApi;
