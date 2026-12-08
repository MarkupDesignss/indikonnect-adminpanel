import apiClient from "../../client";

/* ================= SALES REPORT ITEM ================= */

export interface SalesReportItem {
  "Bill Id": string;
  "Order Date": string | null;
  "Invoice Number"?: string | null;
  "Invoice Date"?: string | null;

  "Customer Name": string;
  "Customer Mobile": string;
  "Customer Email"?: string;
  "Gross Total": number;
  "Order Amount": number;
  "Refunded Amount": number;
  "Net Order Amount": number;
  "Order Status": string;
  "Total Items": number;
  "Total Tax": number;

  CGST: number;
  SGST: number;
  IGST: number;

  "Total List Price": number;
  "Discount Amount": number;
  CV: number;

  "User Name": string;
  "Customer GSTIN": string;
  "Shipping Date": string | null;
  "Customer Shipping State": string;

  "Shipping Charge": number;
  "Delivery Status": string;

  "Is Refunded": string;
  "Refund Status": string;
  "Refunded Items": number;
  "Last Refund Date": string | null;

  [key: string]: any;
}

/* ================= PAGINATION ================= */

export interface SalesReportMeta {
  total: number;
  per_page: number;
  current_page: number;
  last_page: number;
}

/* ================= RESPONSE ================= */

export interface SalesReportResponse {
  success: boolean;
  message?: string;
  data: SalesReportItem[];
  meta?: SalesReportMeta;
  pagination?: SalesReportMeta;
  summary?: Record<string, unknown>;
  [key: string]: any;
}

/* ================= REQUEST PARAMS ================= */

export interface SalesReportParams {
  page?: number;
  per_page?: number;
  search?: string;
  from?: string;
  to?: string;
}

/* ================= API ================= */

const salesReportApi = {
  getAll: async (
    params: SalesReportParams = {}
  ): Promise<SalesReportResponse> => {
    const response = await apiClient.get<SalesReportResponse>(
      "/admin/sales-report",
      {
        params: {
          page: params.page ?? 1,
          per_page: params.per_page ?? 20,

          ...(params.search?.trim()
            ? { search: params.search.trim() }
            : {}),

          ...(params.from
            ? { from: params.from }
            : {}),

          ...(params.to
            ? { to: params.to }
            : {}),
        },
      }
    );

    return response.data;
  },
};

export default salesReportApi;

