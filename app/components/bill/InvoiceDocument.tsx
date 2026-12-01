"use client";

import type { Bill } from "@/app/services/billApi";
import {
  amountInWords,
  formatDateTime,
  formatMoney,
  formatPhone,
  stateName,
} from "./billing";

const PAYMENT_LABEL: Record<string, string> = {
  cash: "Cash",
  upi: "UPI",
  card: "Card",
  credit: "Credit",
};

interface InvoiceDocumentProps {
  bill: Bill;
}

/**
 * A4 GST invoice / credit note. Used on screen, for print / Save as
 * PDF (only `.invoice-sheet` is printed) and for the WhatsApp image.
 */
export default function InvoiceDocument({ bill }: InvoiceDocumentProps) {
  const isCreditNote = bill.documentType === "credit_note";
  const isCancelled = bill.status === "cancelled";
  const isLegacy = !bill.series;
  const registered = Boolean(bill.storeGstin);
  const interState = bill.supplyType === "inter";
  const showTax = registered && !isLegacy;

  const title = isCreditNote
    ? "CREDIT NOTE"
    : registered
      ? "TAX INVOICE"
      : "INVOICE";

  const customerFromUser =
    typeof bill.customerUserId === "object" && bill.customerUserId
      ? bill.customerUserId
      : null;

  const customerName = bill.customerName || customerFromUser?.name || "";
  const customerPhone = bill.customerPhone || customerFromUser?.phoneNumber || "";

  const cell = "border border-slate-300 px-2 py-1.5";
  const num = `${cell} text-right tabular-nums`;

  return (
    <div
      className="invoice-sheet relative mx-auto w-full max-w-[820px] bg-white p-6 text-[12px] leading-snug text-slate-900 sm:p-8"
      id="invoice-sheet"
    >
      {(isCancelled || bill.isTest) && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
          <span className="-rotate-[24deg] select-none whitespace-nowrap border-4 border-red-500/40 px-6 py-2 text-5xl font-black tracking-widest text-red-500/30">
            {isCancelled ? "CANCELLED" : "TEST BILL"}
          </span>
        </div>
      )}

      {/* HEADER */}
      <div className="flex flex-col gap-4 border-b-2 border-slate-800 pb-4 sm:flex-row sm:justify-between">
        <div className="min-w-0">
          <p className="text-lg font-bold">{bill.storeName || "Store"}</p>
          {bill.storeAddress && (
            <p className="mt-1 max-w-sm text-slate-600">{bill.storeAddress}</p>
          )}
          {registered ? (
            <p className="mt-1 font-semibold">GSTIN: {bill.storeGstin}</p>
          ) : (
            !isLegacy && (
              <p className="mt-1 text-slate-500">Seller not registered under GST</p>
            )
          )}
        </div>

        <div className="sm:text-right">
          <p className="text-base font-bold tracking-wide">{title}</p>
          {bill.isTest && (
            <p className="font-semibold text-red-600">Test bill, not a valid invoice</p>
          )}
          <p className="mt-1">
            <span className="text-slate-500">{isCreditNote ? "Credit note no." : "Invoice no."} </span>
            <span className="font-semibold">{bill.billNo}</span>
          </p>
          <p>
            <span className="text-slate-500">Date </span>
            {formatDateTime(bill.createdAt)}
          </p>
          {isCreditNote && bill.originalBillNo && (
            <p>
              <span className="text-slate-500">Against invoice </span>
              <span className="font-semibold">{bill.originalBillNo}</span>
            </p>
          )}
          {bill.placeOfSupplyCode && (
            <p>
              <span className="text-slate-500">Place of supply </span>
              {bill.placeOfSupplyCode}-{stateName(bill.placeOfSupplyCode)}
            </p>
          )}
        </div>
      </div>

      {/* BILL TO */}
      <div className="grid gap-4 border-b border-slate-200 py-3 sm:grid-cols-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Bill to
          </p>
          {customerName || customerPhone || bill.customerGstin ? (
            <>
              {customerName && <p className="font-semibold">{customerName}</p>}
              {bill.customerAddress && <p className="text-slate-600">{bill.customerAddress}</p>}
              {customerPhone && <p>{formatPhone(customerPhone)}</p>}
              {bill.customerGstin && <p className="font-semibold">GSTIN: {bill.customerGstin}</p>}
              {bill.customerStateCode && (
                <p className="text-slate-600">
                  State: {bill.customerStateCode}-{stateName(bill.customerStateCode)}
                </p>
              )}
            </>
          ) : (
            <p className="text-slate-600">Walk-in customer</p>
          )}
        </div>

        {isCreditNote && bill.returnReason && (
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Reason for return
            </p>
            <p>{bill.returnReason}</p>
          </div>
        )}

        {isCancelled && bill.cancellation && (
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-red-600">
              Cancelled
            </p>
            <p>{bill.cancellation.reason}</p>
            <p className="text-slate-500">{formatDateTime(bill.cancellation.cancelledAt)}</p>
          </div>
        )}
      </div>

      {/* ITEMS */}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-[11px]">
          <thead className="bg-slate-100">
            <tr>
              <th className={`${cell} w-7 text-left`}>#</th>
              <th className={`${cell} text-left`}>Item</th>
              {showTax && <th className={`${cell} text-left`}>HSN</th>}
              <th className={`${cell} text-right`}>Qty</th>
              <th className={`${cell} text-right`}>Rate</th>
              {!isLegacy && <th className={`${cell} text-right`}>Disc.</th>}
              {showTax && <th className={`${cell} text-right`}>Taxable</th>}
              {showTax && <th className={`${cell} text-right`}>GST %</th>}
              {showTax && !interState && <th className={`${cell} text-right`}>CGST</th>}
              {showTax && !interState && <th className={`${cell} text-right`}>SGST</th>}
              {showTax && interState && <th className={`${cell} text-right`}>IGST</th>}
              <th className={`${cell} text-right`}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {bill.products.map((line, index) => (
              <tr key={`${line.postId}-${index}`}>
                <td className={cell}>{index + 1}</td>
                <td className={cell}>
                  <span className="font-medium">{line.topic}</span>
                  {(line.size || line.productNumber) && (
                    <span className="block text-[10px] text-slate-500">
                      {[line.size && `Size ${line.size}`, line.productNumber].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </td>
                {showTax && <td className={cell}>{line.hsnCode || "—"}</td>}
                <td className={num}>{line.quantity}</td>
                <td className={num}>
                  {line.unitPrice !== undefined ? formatMoney(line.unitPrice) : "—"}
                </td>
                {!isLegacy && <td className={num}>{formatMoney(line.discountAmount)}</td>}
                {showTax && <td className={num}>{formatMoney(line.taxableValue)}</td>}
                {showTax && <td className={num}>{line.gstRate ?? 0}%</td>}
                {showTax && !interState && <td className={num}>{formatMoney(line.cgst)}</td>}
                {showTax && !interState && <td className={num}>{formatMoney(line.sgst)}</td>}
                {showTax && interState && <td className={num}>{formatMoney(line.igst)}</td>}
                <td className={num}>
                  {line.lineTotal !== undefined && !isLegacy ? formatMoney(line.lineTotal) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* TOTALS */}
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:justify-between">
        <div className="max-w-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Amount in words
          </p>
          <p className="font-medium">{amountInWords(bill.grandTotal ?? 0)}</p>

          {!isCreditNote && bill.paymentMode && (
            <div className="mt-3 space-y-0.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Payment
              </p>
              <p>Mode: {PAYMENT_LABEL[bill.paymentMode] ?? bill.paymentMode}</p>
              {bill.paymentMode === "cash" && (bill.changeDue ?? 0) > 0 && (
                <p>
                  Received {formatMoney(bill.amountReceived)} · Change {formatMoney(bill.changeDue)}
                </p>
              )}
              {(bill.amountDue ?? 0) > 0 && (
                <p className="font-semibold text-red-600">
                  Paid {formatMoney(bill.amountPaid)} · Due {formatMoney(bill.amountDue)}
                </p>
              )}
            </div>
          )}

          {isCreditNote && bill.paymentMode && (
            <p className="mt-3">Refund mode: {PAYMENT_LABEL[bill.paymentMode] ?? bill.paymentMode}</p>
          )}
        </div>

        <table className="w-full border-collapse sm:w-72">
          <tbody>
            {!isLegacy && (
              <>
                <TotalRow label="Subtotal (MRP)" value={bill.subtotal} />
                {(bill.discountAmount ?? 0) > 0 && (
                  <TotalRow
                    label={`Discount${bill.discountType === "percentage" ? ` (${bill.discountValue}%)` : ""}`}
                    value={-(bill.discountAmount ?? 0)}
                  />
                )}
                {showTax && <TotalRow label="Taxable value" value={bill.taxableValue} />}
                {showTax && !interState && <TotalRow label="CGST" value={bill.cgst} />}
                {showTax && !interState && <TotalRow label="SGST" value={bill.sgst} />}
                {showTax && interState && <TotalRow label="IGST" value={bill.igst} />}
                {(bill.roundOff ?? 0) !== 0 && <TotalRow label="Round off" value={bill.roundOff} />}
              </>
            )}
            <tr className="border-t-2 border-slate-800">
              <td className="py-2 text-sm font-bold">{isCreditNote ? "Credit amount" : "Grand total"}</td>
              <td className="py-2 text-right text-sm font-bold tabular-nums">
                {formatMoney(bill.grandTotal)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* FOOTER */}
      <div className="mt-6 flex items-end justify-between gap-4 border-t border-slate-200 pt-3 text-[10px] text-slate-500">
        <div>
          {showTax && <p>Prices are inclusive of GST.</p>}
          <p>This is a computer generated {isCreditNote ? "credit note" : "invoice"}.</p>
        </div>
        <div className="text-right">
          <p className="mb-6">For {bill.storeName || "the store"}</p>
          <p>Authorised signatory</p>
        </div>
      </div>
    </div>
  );
}

function TotalRow({ label, value }: { label: string; value?: number | null }) {
  return (
    <tr>
      <td className="py-0.5 text-slate-600">{label}</td>
      <td className="py-0.5 text-right tabular-nums">
        {(value ?? 0) < 0 ? `-${formatMoney(Math.abs(value ?? 0))}` : formatMoney(value)}
      </td>
    </tr>
  );
}
