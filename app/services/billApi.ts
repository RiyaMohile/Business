import axios from "axios";

const BASE_URL = "http://localhost:5000/v1/api";

const authHeaders = () => {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Authentication token not found");
  }

  return { Authorization: `Bearer ${token}` };
};

const errorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || error?.message || fallback;

// ==========================================
// TYPES
// ==========================================

export interface BillProduct {
  _id: string;
  postId: string;
  topic: string;
  description?: string;

  price?: {
    currency?: string;
    amount?: number;
    priceType?: string;
  };

  inventory?: {
    size: string;
    stock: number;
    lastUpdated?: string;
  }[];

  totalStock?: number;

  discount?: {
    title?: string;
    expiry?: string;
    type?: "percentage" | "flat";
    value?: number;
  };

  media?: {
    mediaName?: string;
    mediaUrl?: string;
    mediaPath?: string;
    isDeleted?: boolean;
  }[];

  store?: string;
  hsnCode?: string | null;
  gstRate?: number | null;
}

export interface BillLine {
  topic: string;
  postId: string;
  productNumber?: string | null;
  quantity: number;
  size?: string | null;
  hsnCode?: string | null;
  gstRate?: number;
  unitPrice?: number;
  grossAmount?: number;
  discountAmount?: number;
  taxableValue?: number;
  cgst?: number;
  sgst?: number;
  igst?: number;
  taxAmount?: number;
  lineTotal?: number;
  originalLineIndex?: number | null;
}

export interface Bill {
  _id: string;
  billNo: string;
  documentType?: "invoice" | "credit_note";
  series?: string | null;
  status?: "active" | "cancelled";
  isTest?: boolean;
  billType?: "online" | "offline";

  storeName?: string;
  storeGstin?: string | null;
  storeAddress?: string | null;
  storeStateCode?: string | null;

  originalBillId?: string | null;
  originalBillNo?: string | null;
  returnReason?: string | null;
  returnStatus?: "none" | "partial" | "full";
  returnedAmount?: number;

  customerUserId?: { _id?: string; name?: string; phoneNumber?: string } | string | null;
  customerPhone?: string | null;
  customerName?: string | null;
  customerAddress?: string | null;
  customerGstin?: string | null;
  customerStateCode?: string | null;
  placeOfSupplyCode?: string | null;
  supplyType?: "intra" | "inter" | null;

  products: BillLine[];

  subtotal?: number;
  discountType?: "percentage" | "flat" | null;
  discountValue?: number;
  discountAmount?: number;
  taxableValue?: number;
  cgst?: number;
  sgst?: number;
  igst?: number;
  totalTax?: number;
  roundOff?: number;
  grandTotal: number;
  totalAmount?: number;

  paymentMode?: "cash" | "upi" | "card" | "credit" | null;
  amountReceived?: number;
  changeDue?: number;
  amountPaid?: number;
  amountDue?: number;
  paymentStatus?: "paid" | "partial" | "unpaid" | null;
  payments?: { amount: number; mode: string; receivedAt: string; note?: string | null }[];

  cancellation?: {
    reason: string;
    cancelledAt: string;
    cancelledBy?: { name?: string } | string | null;
  } | null;

  shareLog?: {
    channel: string;
    phone?: string | null;
    sharedAt: string;
    sharedBy?: { name?: string } | string | null;
  }[];

  createdBy?: { name?: string } | string | null;
  createdAt: string;
}

export interface BillSummary {
  billCount: number;
  grossSales: number;
  returnCount: number;
  returns: number;
  netSales: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  tax: number;
  discount: number;
  amountDue: number;
  cancelledCount: number;
}

export interface BillFilters {
  startDate?: string;
  endDate?: string;
  billType?: string;
  documentType?: string;
  status?: string;
  paymentStatus?: string;
  customer?: string;
  search?: string;
  mode?: string;
}

const cleanParams = (filters: BillFilters & Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(filters).filter(
      ([, value]) => value !== undefined && value !== null && value !== ""
    )
  );

// ==========================================
// SEARCH PRODUCT
// ==========================================

export const searchProductByNumber = async (
  productNumber: string,
  storeId: string
) => {
  try {
    const response = await axios.get(
      `http://localhost:5000/v2/api/post/search-product-by-number`,
      {
        params: {
          productNumber: productNumber.trim().toUpperCase(),
          storeId,
        },
        headers: authHeaders(),
      }
    );

    return response.data;
  } catch (error: any) {
    throw new Error(errorMessage(error, "Unable to search product"));
  }
};

// ==========================================
// CREATE OFFLINE BILL
// ==========================================

export interface CreateOfflineBillProduct {
  postId: string;
  quantity: number;
  size?: string | null;
  gstRate?: number | null;
  hsnCode?: string | null;
}

export interface CreateOfflineBillPayload {
  storeId: string;
  customerPhone?: string | null;
  customerUserId?: string | null;
  customerName?: string | null;
  customerAddress?: string | null;
  customerGstin?: string | null;
  customerStateCode?: string | null;
  placeOfSupplyCode?: string | null;
  products: CreateOfflineBillProduct[];
  discountType?: "percentage" | "flat" | null;
  discountValue?: number;
  paymentMode?: string;
  amountReceived?: number | null;
  isTest?: boolean;
  clientRequestId: string;
  confirmDuplicate?: boolean;
}

export class BillApiError extends Error {
  status?: number;
  code?: string;
  data?: any;

  constructor(message: string, status?: number, data?: any) {
    super(message);
    this.status = status;
    this.code = data?.code;
    this.data = data;
  }
}

export const createOfflineBill = async (
  payload: CreateOfflineBillPayload
) => {
  try {
    const response = await axios.post(`${BASE_URL}/bill/offline`, payload, {
      headers: {
        ...authHeaders(),
        "Content-Type": "application/json",
      },
    });

    return response.data as {
      success: boolean;
      message?: string;
      bill: Bill;
      warnings?: string[];
      duplicateRequest?: boolean;
    };
  } catch (error: any) {
    throw new BillApiError(
      errorMessage(error, "Unable to create bill"),
      error?.response?.status,
      error?.response?.data
    );
  }
};

// ==========================================
// LIST / EXPORT
// ==========================================

export const getStoreBills = async (
  storeId: string,
  filters: BillFilters,
  page: number,
  limit: number
) => {
  try {
    const response = await axios.get(`${BASE_URL}/bill/store/${storeId}`, {
      params: cleanParams({ ...filters, page, limit }),
      headers: authHeaders(),
    });

    return response.data as {
      success: boolean;
      message?: string;
      data: Bill[];
      summary?: BillSummary;
      pagination: {
        currentPage: number;
        limit: number;
        totalBills: number;
        totalPages: number;
      };
    };
  } catch (error: any) {
    throw new Error(errorMessage(error, "Unable to load bills"));
  }
};

export const downloadBillsCsv = async (
  storeId: string,
  filters: BillFilters,
  level: "bills" | "items"
) => {
  try {
    const response = await axios.get(
      `${BASE_URL}/bill/store/${storeId}/export`,
      {
        params: cleanParams({ ...filters, level }),
        headers: authHeaders(),
        responseType: "blob",
      }
    );

    const disposition: string = response.headers["content-disposition"] ?? "";
    const match = disposition.match(/filename="([^"]+)"/);
    const fileName = match?.[1] ?? `bills-${level}.csv`;

    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (error: any) {
    // Error bodies come back as a Blob because of responseType.
    let message = "Unable to export bills";
    const data = error?.response?.data;

    if (data instanceof Blob) {
      try {
        message = JSON.parse(await data.text())?.message || message;
      } catch {
        // keep default
      }
    }

    throw new Error(message);
  }
};

// ==========================================
// SINGLE BILL ACTIONS
// ==========================================

export interface BillDetail {
  bill: Bill;
  canReturn: boolean;
  returnedQuantities: number[];
  creditNotes: {
    _id: string;
    billNo: string;
    status: string;
    grandTotal: number;
    createdAt: string;
    returnReason?: string;
  }[];
}

export const getBill = async (billId: string): Promise<BillDetail> => {
  try {
    const response = await axios.get(`${BASE_URL}/bill/${billId}`, {
      headers: authHeaders(),
    });

    return response.data;
  } catch (error: any) {
    throw new Error(errorMessage(error, "Unable to load bill"));
  }
};

const postAction = async (billId: string, action: string, body: unknown, fallback: string) => {
  try {
    const response = await axios.post(`${BASE_URL}/bill/${billId}/${action}`, body, {
      headers: { ...authHeaders(), "Content-Type": "application/json" },
    });

    return response.data;
  } catch (error: any) {
    throw new Error(errorMessage(error, fallback));
  }
};

export const cancelBill = (billId: string, reason: string) =>
  postAction(billId, "cancel", { reason }, "Unable to cancel bill");

export const returnBillItems = (
  billId: string,
  items: { lineIndex: number; quantity: number }[],
  reason: string,
  refundMode: string
) =>
  postAction(billId, "return", { items, reason, refundMode }, "Unable to record return");

export const recordBillPayment = (
  billId: string,
  amount: number,
  mode: string,
  note?: string
) =>
  postAction(billId, "payment", { amount, mode, note }, "Unable to record payment");

export const logBillShare = (
  billId: string,
  channel: "whatsapp" | "print" | "download",
  phone?: string | null
) =>
  postAction(billId, "share", { channel, phone }, "Unable to share bill") as Promise<{
    success: boolean;
    whatsappNumber: string | null;
  }>;
