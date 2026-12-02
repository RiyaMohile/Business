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
  /** Total rupees taken off by product-level discounts (before the bill discount). */
  productDiscount: number;
  /** True when the bill discount was auto-selected from the products' % discount. */
  discountFromProducts?: boolean;
  showTax: boolean;
  payment: PaymentInfo;
  onPaymentChange: (payment: PaymentInfo) => void;
  onGenerateBill: () => void;
  isGenerating?: boolean;
  disabled?: boolean;
}

const DISCOUNT_TYPES: { value: PaymentInfo["discountType"]; label: string }[] = [
  { value: "flat", label: "₹" },
  { value: "percentage", label: "%" },
];

const input =
  "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100";

export default function BillSummary({
  totalItems,
  preview,
  productDiscount,
  discountFromProducts = false,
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
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-500">Discount on bill</span>
          {payment.discountValue !== "" && (
            <button
              type="button"
              onClick={() => set("discountValue", "")}
              className="text-[11px] font-medium text-slate-400 hover:text-red-500"
            >
              Clear
            </button>
          )}
        </div>

        <div className="flex items-stretch gap-2">
          {/* Segmented ₹ / % toggle */}
          <div className="flex shrink-0 rounded-lg bg-slate-100 p-0.5">
            {DISCOUNT_TYPES.map((option) => {
              const active = payment.discountType === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => set("discountType", option.value)}
                  aria-pressed={active}
                  className={`min-w-10 rounded-md px-3 text-sm font-semibold transition ${
                    active ? "bg-white text-violet-700 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {/* Value input with the unit shown inside the field */}
          <div
            className={`relative flex-1 rounded-lg border bg-white focus-within:ring-2 ${
              preview.discountExceeds
                ? "border-red-300 focus-within:border-red-400 focus-within:ring-red-100"
                : "border-slate-200 focus-within:border-violet-500 focus-within:ring-violet-100"
            }`}
          >
            {payment.discountType === "flat" && (
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-400">
                ₹
              </span>
            )}
            <input
              type="number"
              min={0}
              max={payment.discountType === "percentage" ? 100 : undefined}
              step="0.01"
              inputMode="decimal"
              value={payment.discountValue}
              onChange={(event) => set("discountValue", event.target.value)}
              placeholder="0"
              className={`h-10 w-full rounded-lg bg-transparent pr-3 text-sm font-medium tabular-nums text-slate-800 outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${
                payment.discountType === "flat" ? "pl-7" : "pl-3"
              }`}
            />
            {payment.discountType === "percentage" && (
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-slate-400">
                %
              </span>
            )}
          </div>
        </div>

        {discountFromProducts && !preview.discountExceeds ? (
          <p className="mt-1.5 text-[11px] font-medium text-emerald-700">
            Auto-selected from the product discount ({payment.discountValue}%). Clear it to change.
          </p>
        ) : preview.discountExceeds ? (
          <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-red-600">
            Discount is more than the bill amount ({formatMoney(preview.subtotal)}).
          </p>
        ) : (
          payment.discountType === "percentage" &&
          payment.discountValue !== "" && (
            <p className="mt-1.5 text-[11px] text-slate-400">
              {payment.discountValue}% of {formatMoney(preview.subtotal)}
            </p>
          )
        )}
      </div>

      {/* TOTALS */}
      <div className="space-y-2 px-4 py-4 text-sm">
        <Row label="Items" value={String(totalItems)} />
        <Row label="Subtotal (MRP)" value={formatMoney(preview.subtotal + productDiscount)} />
        {productDiscount > 0 && (
          <Row label="Product discount" value={`-${formatMoney(productDiscount)}`} accent="text-emerald-600" />
        )}
        {preview.discount > 0 && (
          <Row
            label={discountFromProducts ? "Discount (product %)" : "Bill discount"}
            value={`-${formatMoney(preview.discount)}`}
            accent="text-emerald-600"
          />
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
