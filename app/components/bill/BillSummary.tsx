"use client";

import { FlaskConical, ReceiptText } from "lucide-react";
import { PAYMENT_MODES, PaymentMode, calculatePreview, formatMoney } from "./billing";

export interface PaymentInfo {
  discountType: "percentage" | "flat";
  discountValue: string;
  paymentMode: PaymentMode;
  amountReceived: string; // "" = exact amount
  isTest: boolean;
}

export const emptyPayment: PaymentInfo = {
  discountType: "flat",
  discountValue: "",
  paymentMode: "cash",
  amountReceived: "",
  isTest: false,
};

interface BillSummaryProps {
  totalItems: number;
  preview: ReturnType<typeof calculatePreview>;
  showTax: boolean;
  payment: PaymentInfo;
  onPaymentChange: (payment: PaymentInfo) => void;
  onGenerateBill: () => void;
  isGenerating?: boolean;
  disabled?: boolean;
}

const input =
  "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100";

export default function BillSummary({
  totalItems,
  preview,
  showTax,
  payment,
  onPaymentChange,
  onGenerateBill,
  isGenerating = false,
  disabled = false,
}: BillSummaryProps) {
  const set = <K extends keyof PaymentInfo>(key: K, value: PaymentInfo[K]) =>
    onPaymentChange({ ...payment, [key]: value });

  const received = payment.amountReceived === "" ? null : Number(payment.amountReceived);
  const change =
    payment.paymentMode === "cash" && received !== null ? Math.max(received - preview.grandTotal, 0) : 0;
  const due =
    received === null
      ? payment.paymentMode === "credit"
        ? preview.grandTotal
        : 0
      : Math.max(preview.grandTotal - received, 0);

  const isDisabled = disabled || totalItems === 0 || preview.discountExceeds;

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3.5">
        <ReceiptText size={18} className="text-violet-600" />
        <h2 className="text-sm font-bold text-slate-800">Bill Summary</h2>
      </div>

      {/* DISCOUNT */}
      <div className="border-b border-slate-100 px-4 py-3">
        <label className="mb-1 block text-[11px] font-semibold text-slate-500">Discount on bill</label>
        <div className="flex gap-2">
          <select
            value={payment.discountType}
            onChange={(event) => set("discountType", event.target.value as PaymentInfo["discountType"])}
            className={`${input} w-24 shrink-0 px-2`}
          >
            <option value="flat">₹ flat</option>
            <option value="percentage">% off</option>
          </select>
          <input
            type="number"
            min={0}
            max={payment.discountType === "percentage" ? 100 : undefined}
            step="0.01"
            inputMode="decimal"
            value={payment.discountValue}
            onChange={(event) => set("discountValue", event.target.value)}
            placeholder="0"
            className={input}
          />
        </div>
        {preview.discountExceeds && (
          <p className="mt-1 text-[11px] text-red-600">Discount is more than the bill amount.</p>
        )}
      </div>

      {/* TOTALS */}
      <div className="space-y-2 px-4 py-4 text-sm">
        <Row label="Items" value={String(totalItems)} />
        <Row label="Subtotal (MRP)" value={formatMoney(preview.subtotal)} />
        {preview.discount > 0 && (
          <Row label="Discount" value={`-${formatMoney(preview.discount)}`} accent="text-emerald-600" />
        )}
        {showTax && (
          <>
            <Row label="Taxable value" value={formatMoney(preview.taxable)} muted />
            <Row label="GST included" value={formatMoney(preview.tax)} muted />
          </>
        )}
        {preview.roundOff !== 0 && (
          <Row
            label="Round off"
            value={`${preview.roundOff > 0 ? "+" : "-"}${formatMoney(Math.abs(preview.roundOff))}`}
            muted
          />
        )}
        <div className="!my-3 border-t border-dashed border-slate-200" />
        <div className="flex items-center justify-between">
          <span className="text-base font-bold text-slate-800">Total</span>
          <span className="text-xl font-bold text-violet-600">{formatMoney(preview.grandTotal)}</span>
        </div>
      </div>

      {/* PAYMENT */}
      <div className="border-t border-slate-100 px-4 py-3">
        <label className="mb-1 block text-[11px] font-semibold text-slate-500">Payment</label>
        <div className="grid grid-cols-4 gap-1.5">
          {PAYMENT_MODES.map((mode) => (
            <button
              key={mode.value}
              type="button"
              onClick={() => onPaymentChange({ ...payment, paymentMode: mode.value, amountReceived: "" })}
              className={`h-9 rounded-lg border text-xs font-semibold ${
                payment.paymentMode === mode.value
                  ? "border-violet-600 bg-violet-50 text-violet-700"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {mode.value === "credit" ? "Credit" : mode.label}
            </button>
          ))}
        </div>

        <label className="mb-1 mt-3 block text-[11px] font-semibold text-slate-500">
          {payment.paymentMode === "cash"
            ? "Cash received"
            : payment.paymentMode === "credit"
              ? "Advance paid now (optional)"
              : "Amount paid (leave empty if full)"}
        </label>
        <input
          type="number"
          min={0}
          step="0.01"
          inputMode="decimal"
          value={payment.amountReceived}
          onChange={(event) => set("amountReceived", event.target.value)}
          placeholder={payment.paymentMode === "credit" ? "0" : formatMoney(preview.grandTotal).replace("₹", "")}
          className={input}
        />

        {change > 0 && (
          <p className="mt-2 text-sm font-semibold text-emerald-700">Change to return: {formatMoney(change)}</p>
        )}
        {due > 0 && totalItems > 0 && (
          <p className="mt-2 text-sm font-semibold text-amber-700">
            Due from customer: {formatMoney(due)}
          </p>
        )}
      </div>

      {/* TEST MODE */}
      <label className="flex cursor-pointer items-start gap-2 border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
        <input
          type="checkbox"
          checked={payment.isTest}
          onChange={(event) => set("isTest", event.target.checked)}
          className="mt-0.5 h-4 w-4 accent-amber-500"
        />
        <span>
          <span className="flex items-center gap-1 font-semibold text-slate-700">
            <FlaskConical size={14} className="text-amber-500" /> Test bill
          </span>
          For trying things out. Gets a separate TST number and is left out of sales, totals and exports.
        </span>
      </label>

      <div className="border-t border-slate-100 px-4 py-4">
        <button
          type="button"
          disabled={isDisabled || isGenerating}
          onClick={onGenerateBill}
          className={`flex h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
            payment.isTest ? "bg-amber-500 hover:bg-amber-600" : "bg-violet-600 hover:bg-violet-700"
          }`}
        >
          <ReceiptText size={17} />
          {isGenerating ? "Generating Bill..." : payment.isTest ? "Generate Test Bill" : "Generate Bill"}
        </button>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  muted,
  accent,
}: {
  label: string;
  value: string;
  muted?: boolean;
  accent?: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className={muted ? "text-xs text-slate-400" : "text-slate-500"}>{label}</span>
      <span className={`tabular-nums ${accent ?? (muted ? "text-xs text-slate-500" : "font-semibold text-slate-700")}`}>
        {value}
      </span>
    </div>
  );
}
