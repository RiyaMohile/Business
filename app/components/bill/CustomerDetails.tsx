"use client";

import { Building2, Phone, User, X } from "lucide-react";
import { GST_STATES, isValidGstin, normalizePhone } from "./billing";

export interface CustomerInfo {
  phone: string;
  name: string;
  isB2B: boolean;
  gstin: string;
  address: string;
  stateCode: string;
  placeOfSupplyCode: string; // "" = store's own state (counter sale)
}

export const emptyCustomer: CustomerInfo = {
  phone: "",
  name: "",
  isB2B: false,
  gstin: "",
  address: "",
  stateCode: "",
  placeOfSupplyCode: "",
};

/** Returns a message for the first problem, or "" when the customer can be billed. */
export const validateCustomer = (customer: CustomerInfo) => {
  if (customer.phone && normalizePhone(customer.phone) === false) {
    return "Enter a valid 10-digit mobile number (or an international number starting with +).";
  }

  if (customer.name.trim() && !/\p{L}/u.test(customer.name)) {
    return "Customer name must contain letters. Put the phone number in the phone field.";
  }

  if (customer.isB2B) {
    if (!isValidGstin(customer.gstin)) return "Enter a valid GSTIN for a B2B invoice.";
    if (!customer.name.trim()) return "Customer / business name is required for a B2B invoice.";
    if (!customer.address.trim()) return "Customer address is required for a B2B invoice.";
  }

  return "";
};

interface CustomerDetailsProps {
  customer: CustomerInfo;
  onChange: (customer: CustomerInfo) => void;
}

const input =
  "h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-2 focus:ring-violet-100";

export default function CustomerDetails({ customer, onChange }: CustomerDetailsProps) {
  const set = <K extends keyof CustomerInfo>(key: K, value: CustomerInfo[K]) =>
    onChange({ ...customer, [key]: value });

  const phoneState = customer.phone ? normalizePhone(customer.phone) : null;
  const gstinInvalid = customer.isB2B && customer.gstin.length >= 15 && !isValidGstin(customer.gstin);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="mb-3 text-sm font-bold text-slate-800">Customer Details</h2>

      {/* PHONE */}
      <div className="relative">
        <Phone size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          type="tel"
          inputMode="tel"
          value={customer.phone}
          onChange={(event) => set("phone", event.target.value.replace(/[^\d+\s-]/g, "").slice(0, 18))}
          onBlur={() => {
            const normalized = normalizePhone(customer.phone);
            if (normalized) set("phone", normalized);
          }}
          placeholder="Mobile number"
          className={`${input} pl-10 pr-10`}
        />
        {customer.phone && (
          <button
            type="button"
            onClick={() => set("phone", "")}
            title="Clear phone number"
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-50 hover:text-slate-600"
          >
            <X size={17} />
          </button>
        )}
      </div>
      {phoneState === false && (
        <p className="mt-1 text-[11px] text-red-600">Enter a 10-digit mobile number.</p>
      )}

      {/* NAME */}
      <div className="relative mt-3">
        <User size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          value={customer.name}
          onChange={(event) => set("name", event.target.value.slice(0, 100))}
          placeholder={customer.isB2B ? "Business name" : "Customer name (optional)"}
          className={`${input} pl-10`}
        />
      </div>

      {/* B2B */}
      <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
        <input
          type="checkbox"
          checked={customer.isB2B}
          onChange={(event) => set("isB2B", event.target.checked)}
          className="h-4 w-4 accent-violet-600"
        />
        <Building2 size={16} className="text-slate-500" />
        Business customer (GST invoice with GSTIN)
      </label>

      {customer.isB2B && (
        <div className="mt-3 space-y-3 rounded-lg bg-slate-50 p-3">
          <div>
            <input
              value={customer.gstin}
              onChange={(event) => {
                const gstin = event.target.value.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 15);
                onChange({
                  ...customer,
                  gstin,
                  stateCode: gstin.length >= 2 && GST_STATES.some((s) => s.code === gstin.slice(0, 2))
                    ? gstin.slice(0, 2)
                    : customer.stateCode,
                });
              }}
              placeholder="Customer GSTIN (15 characters)"
              className={`${input} font-mono uppercase`}
            />
            {gstinInvalid && <p className="mt-1 text-[11px] text-red-600">This GSTIN is not valid.</p>}
          </div>
          <textarea
            value={customer.address}
            onChange={(event) => set("address", event.target.value.slice(0, 300))}
            placeholder="Billing address"
            rows={2}
            className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
          />
          <select value={customer.stateCode} onChange={(event) => set("stateCode", event.target.value)} className={input}>
            <option value="">Customer state</option>
            {GST_STATES.map((state) => (
              <option key={state.code} value={state.code}>
                {state.code} - {state.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* PLACE OF SUPPLY */}
      <div className="mt-3">
        <label className="mb-1 block text-[11px] font-semibold text-slate-500">Place of supply</label>
        <select value={customer.placeOfSupplyCode} onChange={(event) => set("placeOfSupplyCode", event.target.value)} className={input}>
          <option value="">Store’s state (sold at the counter)</option>
          {GST_STATES.map((state) => (
            <option key={state.code} value={state.code}>
              {state.code} - {state.name}
            </option>
          ))}
        </select>
        <p className="mt-1 text-[11px] text-slate-400">
          Change only if the goods are delivered to another state (IGST is charged then).
        </p>
      </div>
    </div>
  );
}
