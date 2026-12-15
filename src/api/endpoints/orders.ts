import apiClient from "../client";

// =====================================================
// ORDER TYPES
// =====================================================

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "dispatched"
  | "partial_dispatched"
  | "shipped"
  | "partial_shipped"
  | "delivered"
  | "partial_delivered"
  | "undelivered"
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
  | "dispatched"
  | "shipped"
  | "delivered"
  | "undelivered"
  | "cancelled"
  | "returned"
  | "return_approved"
  | "return_initiated"
  | "return_pending";

export type ReturnStatus =
  | "none"
  | "returned"
  | "approved"
  | "rejected"
  | "pending"
  | "initiated"
  | "cancelled";

export type OrderType = "retail" | "distributor" | "wholesale";

// =====================================================
// FILTER TYPES
// =====================================================

/**
 * Server-side filters. They are serialised into a single query param:
 *   ?filter=status:confirmed,account_type:customer,category:Mobile,brand:Apple,from:2026-05-01,to:2026-05-30
 */
export interface OrderFilters {
  status?: string;
  account_type?: string; // "customer" | "distributor"
  category?: string; // category title
  brand?: string; // brand title
  from?: string; // YYYY-MM-DD
  to?: string; // YYYY-MM-DD
}

export interface GetOrdersParams {
  filters?: OrderFilters;
  search?: string;
  page?: number;
  perPage?: number;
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
  courier_tracking_id?: string | null;
  shipping_details?: {
    courier_tracking_id?: string;
    courier_company?: string;
    delivery_notes?: string | null;
    courier_delivery_date?: string | null;
    status?: string;
  } | null;
  invoice?: {
    invoice_number?: string;
  } | null;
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
// SHIPPING / ADDRESS
// =====================================================

export interface ShippingMethod {
  id: number;
  name: string;
  code: string;
  description: string;
  estimated_days: number;
}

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
// ORDER (as returned by /admin/all-orders — one entry per ORDER, items nested)
// =====================================================

export interface ApiOrder {
  id: number;
  order_reference: string;
  order_status: OrderStatus | string;
  order_type: OrderType | string;
  order_date: string;
  confirmed_date: string | null;
  is_cancel_return_allowed?: boolean;
  payment_gateway: string;
  gateway_transaction_id: string | null;
  amount_paid: number;
  payment_status: PaymentStatus | string;
  subtotal: number;
  total_gst: number;
  shipping_charge: number;
  coin_redeemed: number;
  coin_redeemed_amount: number;
  total_payable: number;
  timeline?: Record<string, string | null>;
  user: OrderUser;
  shipping_address?: OrderAddress | null;
  invoice?: { invoice_number?: string } | null;
  items: OrderItem[];
  returns: OrderReturn[];
  indiapost?: any;
}

// =====================================================
// ORDER DETAILS RESPONSE
// =====================================================

export interface OrderDetailsResponse {
  success: boolean;
  message: string;
  data: ApiOrder & {
    payment?: OrderPayment;
    summary?: OrderSummary;
    tax_breakdown?: OrderTaxBreakdown;
    shipping_method?: ShippingMethod;
    billing_address?: OrderAddress;
    delivery_address?: OrderAddress;
  };
}

// =====================================================
// ORDERS LIST RESPONSE
// =====================================================

export interface OrdersListResponse {
  success?: boolean;
  message?: string;
  data: ApiOrder[];
  stats?: OrderStats;
  pagination?: OrderPagination;

  // Fallbacks if the backend returns stats / pagination at root level
  total_items?: number;
  confirmed?: number;
  delivered?: number;
  net_collections?: number;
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

export interface OrderStatusesResponse {
  success: boolean;
  data: string[];
}

export interface ToggleCancelReturnResponse {
  success: boolean;
  message: string;
  data: {
    order_line_id?: number;
    is_cancel_return_allowed: boolean;
  };
}

/**
 * Delivery action endpoints do not all use the same response envelope.
 * In particular, POST /order-lines/:id/undelivered returns:
 * { message, order_line, order } and may omit `success`.
 */
export interface OrderLineActionResponse {
  success?: boolean;
  message?: string;
  order_line?: {
    id: number;
    item_reference_id?: string;
    delivery_status?: DeliveryStatus | string;
    [key: string]: unknown;
  };
  order?: {
    id: number;
    order_reference?: string;
    status?: string;
    delivery_status?: string;
    [key: string]: unknown;
  };
  // Keep compatibility with endpoints that return a nested data envelope.
  data?: {
    order_line_id?: number;
    delivery_status?: DeliveryStatus | string;
    [key: string]: unknown;
  };
}

/** Body of POST /orders/update-courier-details */
export interface UpdateCourierDetailsPayload {
  order_reference: string;
  order_line_id: number;
  new_tracking_id: string;
  courier_company: string;
  delivery_notes?: string;
}

const validateOrderLineId = (orderLineId: number): number => {
  if (!Number.isSafeInteger(orderLineId) || orderLineId <= 0) {
    throw new Error("A valid order line ID is required.");
  }
  return orderLineId;
};

// =====================================================
// FILTER BUILDER
//   { status:"confirmed", account_type:"customer", from:"2026-05-01" }
//   -> "status:confirmed,account_type:customer,from:2026-05-01"
// =====================================================

const FILTER_ORDER: (keyof OrderFilters)[] = [
  "status",
  "account_type",
  "category",
  "brand",
  "from",
  "to",
];

export const buildOrderFilter = (filters?: OrderFilters): string => {
  if (!filters) return "";

  return FILTER_ORDER.map((key) => {
    const raw = filters[key];
    if (raw === undefined || raw === null) return "";
    // "," is the separator of the filter string, so it must not be in a value
    const value = String(raw).replace(/,/g, " ").trim();
    return value ? `${key}:${value}` : "";
  })
    .filter(Boolean)
    .join(",");
};

/** UI order type ("retail") -> API account_type ("customer") */
export const toApiAccountType = (orderType: string): string =>
  orderType === "retail" ? "customer" : orderType;

// =====================================================
// ORDER API
// =====================================================

export const orderApi = {
  // GET /admin/all-orders
  //   ?filter=status:confirmed,account_type:customer,category:Mobile,brand:Apple,from:2026-05-01,to:2026-05-30
  //   &search=John&page=1&per_page=20
  getOrders: ({
    filters,
    search,
    page = 1,
    perPage = 20,
  }: GetOrdersParams = {}) => {
    const filter = buildOrderFilter(filters);
    const term = search?.trim();

    return apiClient.get<OrdersListResponse>("/admin/all-orders", {
      params: {
        ...(filter ? { filter } : {}),
        ...(term ? { search: term } : {}),
        page,
        per_page: perPage,
      },
    });
  },

  // GET /admin/get-order-details/:id
  getOrderDetails: (orderId: number | string) =>
    apiClient.get<OrderDetailsResponse>(`/admin/get-order-details/${orderId}`),

  // GET /admin/orders/statuses
  getOrderStatuses: () =>
    apiClient.get<OrderStatusesResponse>("/admin/orders/statuses"),

  // POST /orders/dispatch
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
      data,
    ),

  // POST /orders/update-courier-details (re-dispatch of an undelivered item)
  updateCourierDetails: (data: UpdateCourierDetailsPayload) => {
    validateOrderLineId(data.order_line_id);
    return apiClient.post<OrderLineActionResponse>(
      "/orders/update-courier-details",
      data,
    );
  },

  // POST /orders/ship
  shipOrder: (data: {
    order_reference: string;
    items?: { order_line_id: number }[];
  }) =>
    apiClient.post<{ success: boolean; message: string; data?: any }>(
      "/orders/ship",
      data,
    ),

  // POST /orders/deliver
  deliverOrder: (data: {
    order_reference: string;
    items?: { order_line_id: number }[];
  }) =>
    apiClient.post<OrderLineActionResponse>(
      "/orders/deliver",
      data,
    ),

  // GET /csv-data
  downloadCsv: () =>
    apiClient.get<Blob>("/csv-data", {
      responseType: "blob",
    }),

  // POST /order-lines/:id/undelivered (the item must currently be shipped)
  markUndelivered: (orderLineId: number) => {
    const validOrderLineId = validateOrderLineId(orderLineId);
    return apiClient.post<OrderLineActionResponse>(
      `/order-lines/${validOrderLineId}/undelivered`,
    );
  },

  // POST /order-lines/:orderReference/cancel-return
  toggleCancelReturnByReference: (
    orderReference: string,
    isCancelReturnAllowed: boolean,
  ) =>
    apiClient.post<ToggleCancelReturnResponse>(
      `/order-lines/${encodeURIComponent(orderReference)}/cancel-return`,
      {
        is_cancel_return_allowed: isCancelReturnAllowed,
      },
    ),
};

export default orderApi;