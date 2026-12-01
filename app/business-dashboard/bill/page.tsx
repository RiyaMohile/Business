"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Ban,
  Download,
  Eye,
  MessageCircle,
  Plus,
  Printer,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from "lucide-react";

import Navbar from "@/app/components/Navbar";
import DashboardSidebar from "@/app/components/DashboardSidebar";
import MobileDashboardNav from "@/app/components/dashboard/MobileDashboardNav";
import { getMyStores, updateStoreOnlineStatus } from "@/app/services/storeApi";
import {
  downloadBillsCsv,
  getStoreBills,
  type Bill,
  type BillFilters,
  type BillSummary,
} from "@/app/services/billApi";
import { formatDateTime, formatMoney, formatPhone } from "@/app/components/bill/billing";

interface Pagination {
  currentPage: number;
  limit: number;
  totalBills: number;
  totalPages: number;
}

const emptyFilters: Required<BillFilters> = {
  startDate: "",
  endDate: "",
  billType: "",
  documentType: "",
  status: "",
  paymentStatus: "",
  customer: "",
  search: "",
  mode: "",
};

const PAYMENT_BADGE: Record<string, string> = {
  paid: "bg-emerald-50 text-emerald-700",
  partial: "bg-amber-50 text-amber-700",
  unpaid: "bg-red-50 text-red-700",
};

const MODE_LABEL: Record<string, string> = { cash: "Cash", upi: "UPI", card: "Card", credit: "Credit" };

export default function BillsPage() {
  const router = useRouter();

  const [bills, setBills] = useState<Bill[]>([]);
  const [summary, setSummary] = useState<BillSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [storeName, setStoreName] = useState("");
  const [isOnline, setIsOnline] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [exporting, setExporting] = useState<"" | "bills" | "items">("");

  const [filters, setFilters] = useState(emptyFilters);
  // Typed text is applied after a short pause.
  const [searchInput, setSearchInput] = useState("");
  const [customerInput, setCustomerInput] = useState("");

  const [pagination, setPagination] = useState<Pagination>({
    currentPage: 1,
    limit: 20,
    totalBills: 0,
    totalPages: 0,
  });

  const setFilter = (key: keyof BillFilters, value: string) => {
    setFilters((previous) => ({ ...previous, [key]: value }));
    setPagination((previous) => ({ ...previous, currentPage: 1 }));
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((previous) =>
        previous.search === searchInput.trim() && previous.customer === customerInput.trim()
          ? previous
          : { ...previous, search: searchInput.trim(), customer: customerInput.trim() }
      );
      setPagination((previous) => ({ ...previous, currentPage: 1 }));
    }, 400);

    return () => clearTimeout(timer);
  }, [searchInput, customerInput]);

  const fetchBills = useCallback(async () => {
    const storeId = localStorage.getItem("selectedStoreId");

    if (!storeId) {
      setError("Please select a store first.");
      setBills([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await getStoreBills(storeId, filters, pagination.currentPage, pagination.limit);

      if (response?.success) {
        setBills(response.data ?? []);
        setSummary(response.summary ?? null);
        setPagination((previous) => ({ ...previous, ...(response.pagination ?? {}) }));
      } else {
        setBills([]);
        setError(response?.message || "Unable to fetch bills.");
      }
    } catch (err: any) {
      setBills([]);
      setError(err?.message || "Unable to load bills. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [filters, pagination.currentPage, pagination.limit]);

  const fetchStoreStatus = useCallback(async () => {
    try {
      const storeId = localStorage.getItem("selectedStoreId");
      if (!storeId) return;

      const response = await getMyStores();

      if (response?.success && Array.isArray(response.stores)) {
        const store = response.stores.find((item: any) => String(item._id) === String(storeId));
        setStoreName(store?.storeName || store?.name || "");
        setIsOnline(store?.isOnline ?? false);
      }
    } catch (err) {
      console.error("FETCH STORE STATUS ERROR:", err);
    }
  }, []);

  const handleOnlineStatusChange = async (nextStatus: boolean) => {
    const storeId = localStorage.getItem("selectedStoreId");

    if (!storeId) {
      alert("Please select a store first.");
      return;
    }

    try {
      setUpdatingStatus(true);
      const response = await updateStoreOnlineStatus(storeId, nextStatus);

      if (response?.success) setIsOnline(nextStatus);
      else alert(response?.message || "Unable to update store status.");
    } catch (err: any) {
      alert(err?.response?.data?.message || "Unable to update store status.");
    } finally {
      setUpdatingStatus(false);
    }
  };

  useEffect(() => {
    fetchStoreStatus();
  }, [fetchStoreStatus]);

  useEffect(() => {
    fetchBills();
  }, [fetchBills]);

  useEffect(() => {
    const handleStoreChange = () => {
      setPagination((previous) => ({ ...previous, currentPage: 1 }));
      fetchStoreStatus();
      fetchBills();
    };

    window.addEventListener("selectedStoreChanged", handleStoreChange);
    return () => window.removeEventListener("selectedStoreChanged", handleStoreChange);
  }, [fetchStoreStatus, fetchBills]);

  const handleExport = async (level: "bills" | "items") => {
    const storeId = localStorage.getItem("selectedStoreId");
    if (!storeId) return;

    try {
      setExporting(level);
      await downloadBillsCsv(storeId, filters, level);
    } catch (err: any) {
      setError(err?.message || "Unable to export bills.");
    } finally {
      setExporting("");
    }
  };

  const clearFilters = () => {
    setFilters(emptyFilters);
    setSearchInput("");
    setCustomerInput("");
    setPagination((previous) => ({ ...previous, currentPage: 1 }));
  };

  const hasFilters = Object.values(filters).some(Boolean);

  const openBill = (bill: Bill, action?: string) =>
    router.push(`/business-dashboard/bill/view?id=${bill._id}${action ? `&action=${action}` : ""}`);

  const field = "h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
  const label = "mb-1 block text-xs font-semibold text-slate-600";
  const iconButton =
    "flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar
        onAccountModalChange={() => {}}
        isOnline={isOnline}
        onOnlineStatusChange={handleOnlineStatusChange}
        updatingStatus={updatingStatus}
      />

      <div className="hidden md:block">
        <DashboardSidebar />
      </div>

      <main className="min-h-screen px-3 pb-24 pt-20 md:ml-[248px] md:w-[calc(100%-248px)] md:px-10 md:pb-10 md:pt-28">
        <div className="md:hidden">
          <MobileDashboardNav />
        </div>

        <div className="mx-auto w-full max-w-7xl">
          {/* HEADER */}
          <div className="mb-5 mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Bills</h1>
              <p className="mt-1 text-sm text-slate-500">
                {storeName ? `View and manage bills for ${storeName}.` : "View and manage your store bills."}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleExport("bills")}
                disabled={exporting !== ""}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                title="One row per bill, opens in Excel"
              >
                <Download size={16} />
                {exporting === "bills" ? "Exporting..." : "Export bills"}
              </button>
              <button
                type="button"
                onClick={() => handleExport("items")}
                disabled={exporting !== ""}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                title="One row per item with HSN and GST, for GST returns"
              >
                <Download size={16} />
                {exporting === "items" ? "Exporting..." : "Export items (HSN)"}
              </button>
              <button
                type="button"
                onClick={() => router.push("/business-dashboard/bill/create")}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
              >
                <Plus size={18} /> Create Bill
              </button>
            </div>
          </div>

          {/* TOTALS FOR THE FILTERED RANGE */}
          {summary && (
            <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat
                label={filters.mode === "test" ? "Net sales (test bills)" : "Net sales"}
                value={formatMoney(summary.netSales)}
                detail={`${summary.billCount} bill${summary.billCount === 1 ? "" : "s"}${summary.returns ? ` · returns ${formatMoney(summary.returns)}` : ""}`}
              />
              <Stat
                label="GST"
                value={formatMoney(summary.tax)}
                detail={
                  summary.igst
                    ? `CGST ${formatMoney(summary.cgst)} · SGST ${formatMoney(summary.sgst)} · IGST ${formatMoney(summary.igst)}`
                    : `CGST ${formatMoney(summary.cgst)} · SGST ${formatMoney(summary.sgst)}`
                }
              />
              <Stat label="Discounts given" value={formatMoney(summary.discount)} detail={`Taxable value ${formatMoney(summary.taxableValue)}`} />
              <Stat
                label="Due from customers"
                value={formatMoney(summary.amountDue)}
                detail={summary.cancelledCount ? `${summary.cancelledCount} cancelled (not counted)` : "Unpaid and part-paid bills"}
                tone={summary.amountDue > 0 ? "text-amber-700" : undefined}
              />
            </div>
          )}

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-5">
            {/* FILTERS */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(240px,2fr)_minmax(180px,1.3fr)_1fr_1fr]">
              <div>
                <label className={label}>Search</label>
                <div className="relative">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={searchInput}
                    onChange={(event) => setSearchInput(event.target.value)}
                    placeholder="Bill no., name or phone"
                    className={`${field} pl-9`}
                  />
                </div>
              </div>
              <div>
                <label className={label}>Customer</label>
                <input
                  value={customerInput}
                  onChange={(event) => setCustomerInput(event.target.value)}
                  placeholder="Exact phone or name"
                  className={field}
                />
              </div>
              <div>
                <label className={label}>From</label>
                <input
                  type="date"
                  value={filters.startDate}
                  max={filters.endDate || undefined}
                  onChange={(event) => setFilter("startDate", event.target.value)}
                  className={field}
                />
              </div>
              <div>
                <label className={label}>To</label>
                <input
                  type="date"
                  value={filters.endDate}
                  min={filters.startDate || undefined}
                  onChange={(event) => setFilter("endDate", event.target.value)}
                  className={field}
                />
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto]">
              <div>
                <label className={label}>Document</label>
                <select value={filters.documentType} onChange={(event) => setFilter("documentType", event.target.value)} className={field}>
                  <option value="">All</option>
                  <option value="invoice">Invoices</option>
                  <option value="credit_note">Returns (credit notes)</option>
                </select>
              </div>
              <div>
                <label className={label}>Status</label>
                <select value={filters.status} onChange={(event) => setFilter("status", event.target.value)} className={field}>
                  <option value="">All</option>
                  <option value="active">Active</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div>
                <label className={label}>Payment</label>
                <select value={filters.paymentStatus} onChange={(event) => setFilter("paymentStatus", event.target.value)} className={field}>
                  <option value="">All</option>
                  <option value="paid">Paid</option>
                  <option value="partial">Part paid</option>
                  <option value="unpaid">Unpaid</option>
                </select>
              </div>
              <div>
                <label className={label}>Channel</label>
                <select value={filters.billType} onChange={(event) => setFilter("billType", event.target.value)} className={field}>
                  <option value="">All</option>
                  <option value="offline">Offline</option>
                  <option value="online">Online</option>
                </select>
              </div>
              <div>
                <label className={label}>Bills</label>
                <select value={filters.mode} onChange={(event) => setFilter("mode", event.target.value)} className={field}>
                  <option value="">Real bills</option>
                  <option value="test">Test bills</option>
                  <option value="all">Real + test</option>
                </select>
              </div>
              <div className="flex items-end gap-2">
                {hasFilters && (
                  <button type="button" onClick={clearFilters} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-600 hover:bg-slate-50">
                    <X size={15} /> Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => fetchBills()}
                  disabled={loading}
                  title="Refresh"
                  className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 px-3 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <RefreshCw size={16} />
                </button>
              </div>
            </div>

            <div className="mb-3 mt-5 flex items-center justify-between">
              <p className="text-sm text-slate-500">{pagination.totalBills} bill(s) found</p>
              <span className="text-xs text-slate-400">
                Page {pagination.currentPage} of {Math.max(pagination.totalPages, 1)}
              </span>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
            )}

            {loading ? (
              <div className="py-16 text-center text-sm text-slate-500">Loading bills...</div>
            ) : bills.length === 0 ? (
              <div className="flex flex-col items-center py-16 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                  <ReceiptText size={27} />
                </div>
                <h2 className="mt-4 text-base font-semibold text-slate-800">No bills found</h2>
                <p className="mt-1 text-sm text-slate-500">Try changing the filters or create a bill.</p>
              </div>
            ) : (
              <div className="max-h-[560px] overflow-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[900px] border-collapse text-left">
                  <thead className="sticky top-0 z-20 bg-slate-50">
                    <tr className="text-xs uppercase tracking-wide text-slate-500">
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">Bill No.</th>
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">Customer</th>
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">Date</th>
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">Payment</th>
                      <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Total</th>
                      <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bills.map((bill) => {
                      const user = typeof bill.customerUserId === "object" && bill.customerUserId ? bill.customerUserId : null;
                      const name = bill.customerName || user?.name || "";
                      const phone = bill.customerPhone || user?.phoneNumber || "";
                      const isCreditNote = bill.documentType === "credit_note";
                      const isCancelled = bill.status === "cancelled";
                      const canReturn = !isCreditNote && !isCancelled && Boolean(bill.series) && bill.returnStatus !== "full";
                      const canCancel = !isCancelled && !(bill.returnStatus && bill.returnStatus !== "none");

                      return (
                        <tr key={bill._id} className={`border-b border-slate-100 last:border-0 hover:bg-slate-50 ${isCancelled ? "bg-slate-50/60" : ""}`}>
                          <td className="px-4 py-3 text-sm">
                            <button
                              type="button"
                              onClick={() => openBill(bill)}
                              className={`font-semibold hover:underline ${isCancelled ? "text-slate-400 line-through" : "text-slate-800"}`}
                            >
                              {bill.billNo}
                            </button>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {isCreditNote && <Badge className="bg-violet-50 text-violet-700">Credit note</Badge>}
                              {isCancelled && <Badge className="bg-red-50 text-red-700">Cancelled</Badge>}
                              {bill.isTest && <Badge className="bg-amber-50 text-amber-700">Test</Badge>}
                              {bill.returnStatus === "partial" && <Badge className="bg-slate-100 text-slate-600">Part returned</Badge>}
                              {bill.returnStatus === "full" && <Badge className="bg-slate-100 text-slate-600">Returned</Badge>}
                              {bill.billType === "online" && <Badge className="bg-blue-50 text-blue-700">Online</Badge>}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm">
                            {name || phone ? (
                              <>
                                <p className="font-medium text-slate-800">{name || formatPhone(phone)}</p>
                                {name && phone && <p className="text-xs text-slate-500">{formatPhone(phone)}</p>}
                                {bill.customerGstin && <p className="font-mono text-xs text-slate-500">{bill.customerGstin}</p>}
                              </>
                            ) : (
                              <span className="text-slate-400">Walk-in customer</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600">{formatDateTime(bill.createdAt)}</td>
                          <td className="px-4 py-3 text-sm">
                            {isCreditNote ? (
                              <span className="text-xs text-slate-500">Refund · {MODE_LABEL[bill.paymentMode ?? ""] ?? "—"}</span>
                            ) : bill.paymentStatus ? (
                              <div className="flex flex-col items-start gap-1">
                                <span className="text-xs text-slate-600">{MODE_LABEL[bill.paymentMode ?? ""] ?? "—"}</span>
                                <Badge className={PAYMENT_BADGE[bill.paymentStatus] ?? ""}>
                                  {bill.paymentStatus === "partial"
                                    ? `Due ${formatMoney(bill.amountDue)}`
                                    : bill.paymentStatus === "unpaid"
                                      ? "Unpaid"
                                      : "Paid"}
                                </Badge>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                          <td className={`whitespace-nowrap px-4 py-3 text-right text-sm font-bold tabular-nums ${isCancelled ? "text-slate-400 line-through" : isCreditNote ? "text-violet-700" : "text-slate-900"}`}>
                            {isCreditNote ? "-" : ""}
                            {formatMoney(bill.grandTotal ?? bill.totalAmount)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex justify-end gap-0.5">
                              <button type="button" title="View" onClick={() => openBill(bill)} className={iconButton}>
                                <Eye size={16} />
                              </button>
                              <button type="button" title="Print / PDF" onClick={() => openBill(bill, "print")} className={iconButton}>
                                <Printer size={16} />
                              </button>
                              <button type="button" title="Send on WhatsApp" onClick={() => openBill(bill, "whatsapp")} className={iconButton}>
                                <MessageCircle size={16} />
                              </button>
                              <button
                                type="button"
                                title={canReturn ? "Return items" : "Return not available"}
                                disabled={!canReturn}
                                onClick={() => openBill(bill, "return")}
                                className={iconButton}
                              >
                                <RotateCcw size={16} />
                              </button>
                              <button
                                type="button"
                                title={canCancel ? "Cancel bill" : isCancelled ? "Already cancelled" : "Has returns: cancel the credit notes first"}
                                disabled={!canCancel}
                                onClick={() => openBill(bill, "cancel")}
                                className={`${iconButton} hover:!bg-red-50 hover:!text-red-600`}
                              >
                                <Ban size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={loading || pagination.currentPage <= 1}
                onClick={() => setPagination((previous) => ({ ...previous, currentPage: previous.currentPage - 1 }))}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs text-slate-500">{pagination.totalBills} total</span>
              <button
                type="button"
                disabled={loading || pagination.currentPage >= pagination.totalPages}
                onClick={() => setPagination((previous) => ({ ...previous, currentPage: previous.currentPage + 1 }))}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

function Stat({ label, value, detail, tone }: { label: string; value: string; detail?: string; tone?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold text-slate-500">{label}</p>
      <p className={`mt-1 text-xl font-bold tabular-nums ${tone ?? "text-slate-900"}`}>{value}</p>
      {detail && <p className="mt-1 text-[11px] leading-snug text-slate-400">{detail}</p>}
    </div>
  );
}

function Badge({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${className}`}>{children}</span>;
}
