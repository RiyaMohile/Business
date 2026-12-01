"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Ban,
  IndianRupee,
  MessageCircle,
  Printer,
  RotateCcw,
} from "lucide-react";

import Navbar from "@/app/components/Navbar";
import DashboardSidebar from "@/app/components/DashboardSidebar";
import MobileDashboardNav from "@/app/components/dashboard/MobileDashboardNav";
import InvoiceDocument from "@/app/components/bill/InvoiceDocument";
import { shareInvoiceOnWhatsApp } from "@/app/components/bill/shareInvoice";
import {
  formatDateTime,
  formatMoney,
  formatPhone,
  normalizePhone,
} from "@/app/components/bill/billing";
import {
  cancelBill,
  getBill,
  logBillShare,
  recordBillPayment,
  returnBillItems,
  type BillDetail,
} from "@/app/services/billApi";
import { getMyStores, updateStoreOnlineStatus } from "@/app/services/storeApi";

type Modal = "cancel" | "return" | "payment" | "whatsapp" | null;

const nameOf = (value: unknown) =>
  typeof value === "object" && value && "name" in value
    ? String((value as { name?: string }).name ?? "")
    : "";

function BillViewContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const billId = searchParams.get("id") ?? "";
  const initialAction = searchParams.get("action");

  const [detail, setDetail] = useState<BillDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [modal, setModal] = useState<Modal>(null);
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState("");

  const [isOnline, setIsOnline] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // modal fields
  const [cancelReason, setCancelReason] = useState("");
  const [returnQty, setReturnQty] = useState<Record<number, number>>({});
  const [returnReason, setReturnReason] = useState("");
  const [refundMode, setRefundMode] = useState("cash");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState("cash");
  const [paymentNote, setPaymentNote] = useState("");
  const [whatsappPhone, setWhatsappPhone] = useState("");

  const actionHandled = useRef(false);

  const load = useCallback(async () => {
    if (!billId) {
      setError("No bill selected.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");
      setDetail(await getBill(billId));
    } catch (err: any) {
      setError(err?.message || "Unable to load bill.");
    } finally {
      setLoading(false);
    }
  }, [billId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    (async () => {
      try {
        const storeId = localStorage.getItem("selectedStoreId");
        const response = await getMyStores();
        const store = response?.stores?.find(
          (item: any) => String(item._id) === String(storeId)
        );
        setIsOnline(store?.isOnline ?? false);
      } catch {
        // header status only
      }
    })();
  }, []);

  const handleOnlineStatusChange = async (nextStatus: boolean) => {
    const storeId = localStorage.getItem("selectedStoreId");
    if (!storeId) return;

    try {
      setUpdatingStatus(true);
      const response = await updateStoreOnlineStatus(storeId, nextStatus);
      if (response?.success) setIsOnline(nextStatus);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const bill = detail?.bill;
  const isInvoice = bill?.documentType !== "credit_note";
  const isActive = bill?.status !== "cancelled";
  const hasActiveReturns =
    detail?.creditNotes.some((note) => note.status === "active") ?? false;
  const canCancel = Boolean(bill && isActive && !(isInvoice && hasActiveReturns));
  const canReturn = Boolean(detail?.canReturn);
  const canPay = Boolean(bill && isInvoice && isActive && (bill.amountDue ?? 0) > 0);

  const openModal = (next: Modal) => {
    setModalError("");
    setModal(next);

    if (next === "return" && bill) {
      setReturnQty({});
      setReturnReason("");
      setRefundMode(bill.paymentMode === "credit" ? "cash" : bill.paymentMode ?? "cash");
    }

    if (next === "payment" && bill) {
      setPaymentAmount(String(bill.amountDue ?? ""));
      setPaymentMode("cash");
      setPaymentNote("");
    }

    if (next === "cancel") setCancelReason("");
    if (next === "whatsapp") setWhatsappPhone(bill?.customerPhone ?? "");
  };

  const handlePrint = useCallback(async () => {
    if (!bill) return;
    logBillShare(bill._id, "print").catch(() => undefined);
    window.print();
  }, [bill]);

  const handleWhatsApp = async (phone?: string | null) => {
    if (!bill) return;

    try {
      setBusy(true);
      setModalError("");
      const result = await shareInvoiceOnWhatsApp(bill, phone);
      setModal(null);
      setNotice(
        result.downloaded
          ? "Invoice image downloaded and WhatsApp opened. Attach the image in the chat."
          : "Invoice shared."
      );
      load();
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      const message = err?.message || "Unable to share on WhatsApp.";
      if (modal === "whatsapp") setModalError(message);
      else setError(message);
    } finally {
      setBusy(false);
    }
  };

  const startWhatsApp = () => {
    if (bill?.customerPhone) handleWhatsApp(bill.customerPhone);
    else openModal("whatsapp");
  };

  // Actions requested from the bills list (?action=print etc.)
  useEffect(() => {
    if (!detail || actionHandled.current) return;
    actionHandled.current = true;

    if (initialAction === "print") setTimeout(() => handlePrint(), 300);
    if (initialAction === "cancel" && canCancel) openModal("cancel");
    if (initialAction === "return" && canReturn) openModal("return");
    if (initialAction === "payment" && canPay) openModal("payment");
    if (initialAction === "whatsapp") {
      setNotice("Press “WhatsApp” to send this invoice.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail]);

  const submitCancel = async () => {
    if (!bill) return;
    if (cancelReason.trim().length < 3) {
      setModalError("Please write why this bill is being cancelled.");
      return;
    }

    try {
      setBusy(true);
      const response = await cancelBill(bill._id, cancelReason.trim());
      setModal(null);
      setNotice(response?.message || "Bill cancelled.");
      load();
    } catch (err: any) {
      setModalError(err?.message || "Unable to cancel bill.");
    } finally {
      setBusy(false);
    }
  };

  const submitReturn = async () => {
    if (!bill) return;

    const items = Object.entries(returnQty)
      .map(([lineIndex, quantity]) => ({ lineIndex: Number(lineIndex), quantity }))
      .filter((item) => item.quantity > 0);

    if (items.length === 0) {
      setModalError("Enter the quantity being returned.");
      return;
    }

    if (returnReason.trim().length < 3) {
      setModalError("Please write the reason for the return.");
      return;
    }

    try {
      setBusy(true);
      const response = await returnBillItems(bill._id, items, returnReason.trim(), refundMode);
      setModal(null);
      setNotice(
        `Return recorded. Credit note ${response?.bill?.billNo ?? ""} created for ${formatMoney(response?.bill?.grandTotal)}.`
      );
      load();
    } catch (err: any) {
      setModalError(err?.message || "Unable to record return.");
    } finally {
      setBusy(false);
    }
  };

  const submitPayment = async () => {
    if (!bill) return;
    const amount = Number(paymentAmount);

    if (!amount || amount <= 0) {
      setModalError("Enter the amount received.");
      return;
    }

    try {
      setBusy(true);
      await recordBillPayment(bill._id, amount, paymentMode, paymentNote.trim() || undefined);
      setModal(null);
      setNotice(`Payment of ${formatMoney(amount)} recorded.`);
      load();
    } catch (err: any) {
      setModalError(err?.message || "Unable to record payment.");
    } finally {
      setBusy(false);
    }
  };

  const submitWhatsAppPhone = () => {
    const normalized = normalizePhone(whatsappPhone);
    if (!normalized) {
      setModalError("Enter a valid mobile number.");
      return;
    }
    handleWhatsApp(normalized);
  };

  const button =
    "inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40";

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

        <div className="mx-auto w-full max-w-6xl">
          <button
            type="button"
            onClick={() => router.push("/business-dashboard/bill")}
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft size={16} /> All bills
          </button>

          {loading && !detail ? (
            <p className="py-16 text-center text-sm text-slate-500">Loading bill...</p>
          ) : error && !detail ? (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          ) : bill && detail ? (
            <>
              {/* ACTIONS */}
              <div className="mb-4 mt-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h1 className="text-xl font-bold text-slate-900">
                    {isInvoice ? "Invoice" : "Credit note"} {bill.billNo}
                  </h1>
                  <p className="mt-0.5 text-sm text-slate-500">
                    {formatDateTime(bill.createdAt)}
                    {nameOf(bill.createdBy) && ` · by ${nameOf(bill.createdBy)}`}
                    {!isActive && " · Cancelled"}
                    {bill.isTest && " · Test bill"}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={handlePrint} className={`${button} border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}>
                    <Printer size={16} /> Print / PDF
                  </button>
                  <button
                    type="button"
                    onClick={startWhatsApp}
                    disabled={busy}
                    className={`${button} border-emerald-500 bg-emerald-500 text-white hover:bg-emerald-600 ${initialAction === "whatsapp" ? "ring-4 ring-emerald-200" : ""}`}
                  >
                    <MessageCircle size={16} /> WhatsApp
                  </button>
                  {canPay && (
                    <button type="button" onClick={() => openModal("payment")} className={`${button} border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}>
                      <IndianRupee size={16} /> Record payment
                    </button>
                  )}
                  {canReturn && (
                    <button type="button" onClick={() => openModal("return")} className={`${button} border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}>
                      <RotateCcw size={16} /> Return items
                    </button>
                  )}
                  {isActive && (
                    <button
                      type="button"
                      onClick={() => openModal("cancel")}
                      disabled={!canCancel}
                      title={canCancel ? "Cancel this bill" : "Cancel the credit notes against this bill first"}
                      className={`${button} border-red-200 bg-white text-red-600 hover:bg-red-50`}
                    >
                      <Ban size={16} /> Cancel bill
                    </button>
                  )}
                </div>
              </div>

              {notice && (
                <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                  {notice}
                </div>
              )}
              {error && (
                <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div className="grid gap-5 xl:grid-cols-[1fr_280px]">
                <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
                  <InvoiceDocument bill={bill} />
                </div>

                {/* SIDE PANEL */}
                <aside className="space-y-4">
                  {bill.originalBillId && (
                    <Panel title="Original invoice">
                      <Link className="font-semibold text-blue-600 hover:underline" href={`/business-dashboard/bill/view?id=${bill.originalBillId}`}>
                        {bill.originalBillNo}
                      </Link>
                    </Panel>
                  )}

                  {detail.creditNotes.length > 0 && (
                    <Panel title="Returns (credit notes)">
                      {detail.creditNotes.map((note) => (
                        <Link key={note._id} href={`/business-dashboard/bill/view?id=${note._id}`} className="flex justify-between gap-2 py-1 hover:underline">
                          <span className={note.status === "cancelled" ? "text-slate-400 line-through" : "font-semibold text-blue-600"}>
                            {note.billNo}
                          </span>
                          <span className="tabular-nums">{formatMoney(note.grandTotal)}</span>
                        </Link>
                      ))}
                    </Panel>
                  )}

                  {isInvoice && (bill.payments?.length ?? 0) > 0 && (
                    <Panel title="Payments">
                      {bill.payments!.map((payment, index) => (
                        <div key={index} className="flex justify-between gap-2 py-1">
                          <span>
                            {payment.mode.toUpperCase()}
                            <span className="block text-xs text-slate-400">{formatDateTime(payment.receivedAt)}</span>
                          </span>
                          <span className="tabular-nums">{formatMoney(payment.amount)}</span>
                        </div>
                      ))}
                    </Panel>
                  )}

                  <Panel title="Sent / printed">
                    {(bill.shareLog?.length ?? 0) === 0 ? (
                      <p className="text-slate-400">Not sent yet.</p>
                    ) : (
                      [...bill.shareLog!].reverse().map((entry, index) => (
                        <div key={index} className="py-1">
                          <span className="font-medium capitalize">{entry.channel}</span>
                          {entry.phone && <span> to {formatPhone(entry.phone)}</span>}
                          <span className="block text-xs text-slate-400">
                            {formatDateTime(entry.sharedAt)}
                            {nameOf(entry.sharedBy) && ` · ${nameOf(entry.sharedBy)}`}
                          </span>
                        </div>
                      ))
                    )}
                  </Panel>
                </aside>
              </div>
            </>
          ) : null}
        </div>
      </main>

      {/* MODALS */}
      {modal && bill && detail && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 px-4" onClick={() => !busy && setModal(null)}>
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            {modal === "cancel" && (
              <>
                <h3 className="text-lg font-bold text-slate-900">Cancel {bill.billNo}?</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Bills can’t be deleted. A cancelled bill keeps its number, is marked cancelled and stops counting in sales.
                </p>
                <label className="mt-4 block text-xs font-semibold text-slate-600">Reason</label>
                <textarea
                  value={cancelReason}
                  onChange={(event) => setCancelReason(event.target.value)}
                  rows={3}
                  maxLength={300}
                  placeholder="e.g. Entered twice by mistake"
                  className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-red-400"
                />
              </>
            )}

            {modal === "return" && (
              <>
                <h3 className="text-lg font-bold text-slate-900">Return items</h3>
                <p className="mt-1 text-sm text-slate-500">A credit note will be created against {bill.billNo}.</p>
                <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {bill.products.map((line, index) => {
                    const left = line.quantity - (detail.returnedQuantities[index] ?? 0);
                    return (
                      <div key={index} className="flex items-center gap-3 p-3">
                        <div className="min-w-0 flex-1 text-sm">
                          <p className="truncate font-medium text-slate-800">{line.topic}</p>
                          <p className="text-xs text-slate-500">
                            {line.size ? `Size ${line.size} · ` : ""}Sold {line.quantity} · Can return {left}
                          </p>
                        </div>
                        <input
                          type="number"
                          min={0}
                          max={left}
                          disabled={left <= 0}
                          value={returnQty[index] ?? 0}
                          onChange={(event) => {
                            const value = Math.max(0, Math.min(left, Math.floor(Number(event.target.value) || 0)));
                            setReturnQty((previous) => ({ ...previous, [index]: value }));
                          }}
                          className="h-10 w-20 rounded-lg border border-slate-200 px-2 text-right text-sm disabled:bg-slate-50"
                        />
                      </div>
                    );
                  })}
                </div>
                <label className="mt-4 block text-xs font-semibold text-slate-600">Reason</label>
                <input
                  value={returnReason}
                  onChange={(event) => setReturnReason(event.target.value)}
                  maxLength={300}
                  placeholder="e.g. Size did not fit"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
                <label className="mt-3 block text-xs font-semibold text-slate-600">Refund by</label>
                <select value={refundMode} onChange={(event) => setRefundMode(event.target.value)} className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="credit">Adjust against dues / store credit</option>
                </select>
              </>
            )}

            {modal === "payment" && (
              <>
                <h3 className="text-lg font-bold text-slate-900">Record payment</h3>
                <p className="mt-1 text-sm text-slate-500">Due on {bill.billNo}: {formatMoney(bill.amountDue)}</p>
                <label className="mt-4 block text-xs font-semibold text-slate-600">Amount</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={paymentAmount}
                  onChange={(event) => setPaymentAmount(event.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
                <label className="mt-3 block text-xs font-semibold text-slate-600">Mode</label>
                <select value={paymentMode} onChange={(event) => setPaymentMode(event.target.value)} className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                </select>
                <label className="mt-3 block text-xs font-semibold text-slate-600">Note (optional)</label>
                <input
                  value={paymentNote}
                  onChange={(event) => setPaymentNote(event.target.value)}
                  maxLength={200}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </>
            )}

            {modal === "whatsapp" && (
              <>
                <h3 className="text-lg font-bold text-slate-900">Send on WhatsApp</h3>
                <p className="mt-1 text-sm text-slate-500">This bill has no phone number. Enter the customer’s WhatsApp number.</p>
                <input
                  type="tel"
                  value={whatsappPhone}
                  onChange={(event) => setWhatsappPhone(event.target.value)}
                  placeholder="10-digit mobile number"
                  className="mt-4 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </>
            )}

            {modalError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{modalError}</div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button type="button" disabled={busy} onClick={() => setModal(null)} className="h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50">
                Close
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={
                  modal === "cancel"
                    ? submitCancel
                    : modal === "return"
                      ? submitReturn
                      : modal === "payment"
                        ? submitPayment
                        : submitWhatsAppPhone
                }
                className={`h-10 rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-50 ${modal === "cancel" ? "bg-red-600 hover:bg-red-700" : modal === "whatsapp" ? "bg-emerald-500 hover:bg-emerald-600" : "bg-blue-600 hover:bg-blue-700"}`}
              >
                {busy
                  ? "Please wait..."
                  : modal === "cancel"
                    ? "Cancel bill"
                    : modal === "return"
                      ? "Create credit note"
                      : modal === "payment"
                        ? "Save payment"
                        : "Send"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 text-sm shadow-sm">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h2>
      {children}
    </section>
  );
}

export default function BillViewPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-slate-500">Loading...</div>}>
      <BillViewContent />
    </Suspense>
  );
}
