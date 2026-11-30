
import apiClient from "../client";

// =====================================================
// ORDER TYPES
// =====================================================

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "return_initiated"
  | "return_pending"
  | "return_approved"
  | "return_rejected"
  | "returned";

export type PaymentStatus = "paid" | "unpaid" | "refunded" | "failed";

export type DeliveryStatus =
  | "pending"
  | "confirmed"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "returned"
  | "return_approved"
  | "return_initiated";

export type ReturnStatus =
  | "none"
  | "returned"
  | "approved"
  | "rejected"
  | "pending"
  | "initiated";

export type OrderType = "retail" | "distributor" | "wholesale";

// =====================================================
// FILTER TYPES
// =====================================================

export interface OrderFilters {
  status?: string;
  account_type?: string;
  category?: string;
  brand?: string;
  from?: string;
  to?: string;
}

// =====================================================
// PAGINATION
// =====================================================

export interface OrderPagination {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
  from: number | null;
  to: number | null;
  has_more: boolean;
  next_page_url: string | null;
  prev_page_url: string | null;
}

// =====================================================
// ORDER STATISTICS
// =====================================================

export interface OrderStats {
  total_items: number;
  confirmed: number;
  delivered: number;
  net_collections: number;
}

// =====================================================
// USER
// =====================================================

export interface OrderUser {
  id?: number;
  name: string | null;
  email: string;
  phone: string;
  ba_id?: string;
  account_type?: string;
  is_distributor: boolean;
}

// =====================================================
// IMAGES
// =====================================================

export interface OrderImage {
  id?: number;
  image_url: string;
  is_primary: boolean;
}

// =====================================================
// TIMELINE
// =====================================================

export interface OrderItemTimeline {
  shipped_at?: string | null;
  cancelled_at?: string | null;
  dispatched_at?: string | null;
  delivered_at: string | null;
  return_applicable_till?: string | null;
  return_requested_at: string | null;
  return_approved_at: string | null;
  return_rejected_at: string | null;
  return_completed_at: string | null;
  buyback_requested_at?: string | null;
  buyback_approved_at?: string | null;
  buyback_rejected_at?: string | null;
  buyback_refunded_at?: string | null;
}

// =====================================================
// ORDER ITEM
// =====================================================

export interface OrderItem {
  line_id: number;
  item_reference_id?: string;
  product_id?: number;
  product_name: string;
  product_code: string;
  quantity: number;
  unit_price: number;
  service_charge?: number;
  total_service_charge?: number;
  gst_rate: number;
  gst_amount: number;
  line_total: number;
  delivery_charges?: number;
  commissionable_volume?: number;
  category_name?: string;
  brand_name?: string;
  delivery_status: DeliveryStatus;
  return_status: ReturnStatus;
  returned_quantity: number;
  available_for_return: number;
  is_returnable: boolean | number;
  timeline?: OrderItemTimeline;
  images: OrderImage[];
  primary_image: string | null;
  is_reviewed?: boolean;
  is_cancel_return_allowed?: boolean;
  product_type?: string;
  combo_products?: any[];
  courier_tracking_id?: string;
  shipping_details?: {
    courier_tracking_id?: string;
    courier_company?: string;
    delivery_notes?: string | null;
    courier_delivery_date?: string | null;
    status?: string;
  };
  invoice?: {
    invoice_number?: string;
  };
  indiapost?: any;
}

// =====================================================
// PAYMENT
// =====================================================

export interface OrderPayment {
  payment_gateway: string;
  gateway_transaction_id: string | null;
  amount_paid: number;
  payment_status: PaymentStatus;
}

// =====================================================
// TAX BREAKDOWN
// =====================================================

export interface TaxBreakdownItem {
  product_id: number;
  product_name: string;
  product_code: string;
  quantity: number;
  unit_price: string;
  line_total_before_tax: number;
  tax_category: string;
  tax_rate: string;
  tax_amount: number;
  line_total_after_tax: number;
}

export interface TaxByCategory {
  tax_rate: string;
  total_taxable_amount: number;
  total_tax_amount: number;
  items: string[];
}

// =====================================================
// ORDER SUMMARY
// =====================================================

export interface OrderSummary {
  subtotal: number;
  total_gst: number;
  shipping_charge: number;
  coupon_code: string | null;
  coupon_discount: number;
  coin_redeemed: number;
  coin_redeemed_amount: number;
  total_payable: number;
}

// =====================================================
// ORDER TAX BREAKDOWN
// =====================================================

export interface OrderTaxBreakdown {
  items: TaxBreakdownItem[];
  summary: {
    subtotal: number;
    total_tax: number;
    shipping_charge: number;
    coupon_discount: number;
    coin_redeemed: number;
    coin_redeemed_amount: number;
    net_subtotal: number;
    grand_total: number;
  };
  tax_by_category: Record<string, TaxByCategory>;
}

// =====================================================
// SHIPPING
// =====================================================

export interface ShippingMethod {
  id: number;
  name: string;
  code: string;
  description: string;
  estimated_days: number;
}

// =====================================================
// ADDRESS
// =====================================================

export interface OrderAddress {
  id?: number;
  full_name?: string | null;
  phone?: string | null;
  address_line_1: string;
  address_line_2?: string | null;
  city: string;
  state: string;
  postal_code: string | null;
  country: string;
  full_address: string;
}

// =====================================================
// RETURNS
// =====================================================

export interface OrderReturnItem {
  order_line_id: number;
  product_id: number;
  product_name: string;
  quantity: number;
  unit_price: number;
  gst_rate: number;
  subtotal: number;
  tax: number;
  line_total: number;
  reason: string | null;
  image_paths: string[];
  image_urls: string[];
  return_status: string;
}

export interface OrderReturn {
  id: number;
  order_id: number;
  user_id?: number;
  type?: string;
  line_id?: number;
  quantity?: number;
  reason?: string;
  items?: OrderReturnItem[];
  status: ReturnStatus | string;
  created_at?: string;
  updated_at?: string;
  refund_subtotal?: number;
  refund_tax?: number;
  refund_line_total?: number;
  refund_shipping?: number;
  total_refund_amount?: number;
  refund_status?: string | null;
  refund_processed_at?: string | null;
  admin_notes?: string | null;
  rejection_reason?: string | null;
}

// =====================================================
// ORDER LIST
// =====================================================

export interface OrderList {
  order_id: number;
  order_reference: string;
  order_status: OrderStatus;
  order_type: OrderType;
  order_date: string;
  confirmed_date: string | null;

  line_id: number;
  product_id: number;
  product_name: string;
  product_code: string;
  quantity: number;
  unit_price: number;
  gst_rate: number;
  gst_amount: number;
  line_total: number;
  commissionable_volume?: number;

  delivery_status: DeliveryStatus;
  return_status: ReturnStatus;
  returned_quantity: number;
  available_for_return: number;
  is_returnable: number | boolean;
  is_reviewed: boolean;

  images: OrderImage[];
  primary_image: string | null;

  payment_gateway: string;
  gateway_transaction_id: string | null;
  amount_paid: number;
  payment_status: PaymentStatus;

  subtotal: number;
  total_gst: number;
  shipping_charge: number;
  coin_redeemed: number;
  coin_redeemed_amount: number;
  total_payable: number;

  user: OrderUser;

  is_cancel_return_allowed?: boolean;
}

// =====================================================
// ORDER DETAILS RESPONSE
// =====================================================

export interface OrderDetailsResponse {
  success: boolean;
  message: string;
  data: {
    id: number;
    order_reference: string;
    order_status: OrderStatus;
    order_type: OrderType;
    order_date: string;
    confirmed_date: string | null;
    user: OrderUser;
    items: OrderItem[];
    payment?: OrderPayment;
    payment_gateway?: string;
    gateway_transaction_id?: string | null;
    amount_paid?: number;
    payment_status?: PaymentStatus;
    summary?: OrderSummary;
    subtotal?: number;
    total_gst?: number;
    shipping_charge?: number;
    total_payable?: number;
    tax_breakdown?: OrderTaxBreakdown;
    shipping_method?: ShippingMethod;
    billing_address?: OrderAddress;
    delivery_address?: OrderAddress;
    shipping_address?: OrderAddress;
    invoice: string | { invoice_number?: string } | null;
    returns: OrderReturn[];
    timeline?: Record<string, string | null>;
    indiapost?: any;
  };
}

// =====================================================
// ORDERS LIST RESPONSE
// =====================================================

export interface OrdersListResponse {
  success?: boolean;
  message?: string;
  data: OrderList[];

  pagination?: OrderPagination;

  // API statistics
  stats?: OrderStats;

  // Supports APIs returning statistics at root level
  total_items?: number;
  confirmed?: number;
  delivered?: number;
  net_collections?: number;

  // Also supports root pagination response
  current_page?: number;
  per_page?: number;
  total?: number;
  last_page?: number;
  from?: number | null;
  to?: number | null;
  has_more?: boolean;
  next_page_url?: string | null;
  prev_page_url?: string | null;
}

// =====================================================
// ORDER STATUSES RESPONSE
// =====================================================

export interface OrderStatusesResponse {
  success: boolean;
  data: OrderStatus[];
}

// =====================================================
// CANCEL / RETURN RESPONSE
// =====================================================

export interface ToggleCancelReturnResponse {
  success: boolean;
  message: string;
  data: {
    order_line_id: number;
    is_cancel_return_allowed: boolean;
  };
}

// =====================================================
// COMMON FILTER BUILDER
// =====================================================

export const buildOrderFilter = (filters?: OrderFilters): string => {
  if (!filters) return "";

  return Object.entries(filters)
    .filter(
      ([, value]) =>
        value !== undefined &&
        value !== null &&
        String(value).trim() !== ""
    )
    .map(([key, value]) => `${key}:${String(value).trim()}`)
    .join(",");
};

// =====================================================
// ORDER API
// =====================================================

export const orderApi = {
  // =====================================================
  // GET ALL ORDERS
  // GET /admin/all-orders
  //
  // Supports:
  // ?filter=status:confirmed,account_type:customer
  // ?search=John
  // ?page=1
  // ?per_page=20
  // =====================================================

  getOrders: (
    filters?: OrderFilters,
    search?: string,
    page: number = 1,
    perPage: number = 20
  ) => {
    const filter = buildOrderFilter(filters);

    return apiClient.get<OrdersListResponse>("/admin/all-orders", {
      params: {
        ...(filter ? { filter } : {}),
        ...(search?.trim() ? { search: search.trim() } : {}),
        page,
        per_page: perPage,
      },
    });
  },

  // =====================================================
  // GET ORDER DETAILS
  // GET /admin/get-order-details/:id
  // =====================================================

  getOrderDetails: (orderId: number) =>
    apiClient.get<OrderDetailsResponse>(
      `/admin/get-order-details/${orderId}`
    ),

  // =====================================================
  // GET ORDER STATUSES
  // =====================================================

  getOrderStatuses: () =>
    apiClient.get<OrderStatusesResponse>("/admin/orders/statuses"),

  // =====================================================
  // DISPATCH ORDER
  // =====================================================

  dispatchOrder: (data: {
    order_reference: string;
    dispatch_all?: boolean;
    items?: { order_line_id: number }[];
    courier_tracking_id: string;
    courier_company: string;
    delivery_notes?: string;
    courier_delivery_date?: string;
  }) =>
    apiClient.post<{ success: boolean; message: string; data?: any }>(
      "/orders/dispatch",
      data
    ),

  // =====================================================
  // SHIP ORDER
  // =====================================================

  shipOrder: (data: {
    order_reference: string;
    items?: { order_line_id: number }[];
  }) =>
    apiClient.post<{ success: boolean; message: string; data?: any }>(
      "/orders/ship",
      data
    ),

  // =====================================================
  // DELIVER ORDER
  // =====================================================

  deliverOrder: (data: {
    order_reference: string;
    items?: { order_line_id: number }[];
  }) =>
    apiClient.post<{ success: boolean; message: string; data?: any }>(
      "/orders/deliver",
      data
    ),

  // =====================================================
  // DOWNLOAD CSV
  // =====================================================

  downloadCsv: () =>
    apiClient.get<Blob>("/csv-data", {
      responseType: "blob",
    }),

  // =====================================================
  // MARK ORDER LINE AS UNDELIVERED
  // =====================================================

  markUndelivered: (orderLineId: number) =>
    apiClient.post<{ success: boolean; message: string; data?: any }>(
      `/order-lines/${orderLineId}/undelivered`
    ),

  // =====================================================
  // TOGGLE CANCEL / RETURN PERMISSION
  // =====================================================

  toggleCancelReturnByReference: (
    orderReference: string,
    isCancelReturnAllowed: boolean
  ) =>
    apiClient.post<ToggleCancelReturnResponse>(
      `/order-lines/${encodeURIComponent(orderReference)}/cancel-return`,
      {
        is_cancel_return_allowed: isCancelReturnAllowed,
      }
    ),
};

export default orderApi;
