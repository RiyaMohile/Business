"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import type { BillProduct } from "./ProductSearchResult";
import { GST_RATES, formatMoney, isValidHsn, productDiscountPerUnit } from "./billing";

export interface CartItem extends BillProduct {
  quantity: number;
  size?: string | null;
  // GST for this line (defaults from the product, editable here)
  gstRate: number;
  hsnCode: string;
}

interface BillCartProps {
  cart: CartItem[];
  showTax: boolean;

  onUpdateQuantity: (productId: string, quantity: number, size?: string | null) => void;
  onUpdateTax: (
    productId: string,
    size: string | null | undefined,
    changes: Partial<Pick<CartItem, "gstRate" | "hsnCode">>
  ) => void;
  onRemove: (productId: string, size?: string | null) => void;
  onClear: () => void;
}

export default function BillCart({
  cart,
  showTax,
  onUpdateQuantity,
  onUpdateTax,
  onRemove,
  onClear,
}: BillCartProps) {
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* HEADER */}
      <div className="flex items-center justify-between border-b border-slate-100 p-4">
        <div>
          <h2 className="font-semibold text-slate-900">Billing Cart</h2>
          <p className="text-xs text-slate-500">
            {totalItems} item{totalItems !== 1 ? "s" : ""}
          </p>
        </div>

        {cart.length > 0 && (
          <button type="button" onClick={onClear} className="text-sm font-medium text-red-500 hover:text-red-600">
            Clear All
          </button>
        )}
      </div>

      {cart.length === 0 ? (
        <div className="p-10 text-center">
          <p className="text-sm font-medium text-slate-600">No products added</p>
          <p className="mt-1 text-xs text-slate-400">Search a product number to add products</p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {cart.map((item) => {
            const price = item.price?.amount ?? 0;
            const productDiscount = productDiscountPerUnit(price, item.discount);
            const unitPrice = price - productDiscount;

            const selectedInventory = item.inventory?.find(
              (inventoryItem) => inventoryItem.size === item.size
            );

            const stock = item.size ? selectedInventory?.stock ?? 0 : item.totalStock ?? 0;
            const hsnInvalid = item.hsnCode !== "" && !isValidHsn(item.hsnCode);

            return (
              <div key={`${item._id}-${item.size ?? "no-size"}`} className="p-4">
                <div className="flex items-center gap-3">
                  {/* PRODUCT INFO */}
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-semibold text-slate-900">{item.topic}</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Product No: {item.postId}
                      {item.size && <span className="font-medium text-slate-600"> · Size {item.size}</span>}
                    </p>
                    <p className="mt-1 text-sm text-slate-700">
                      {productDiscount > 0 ? (
                        <>
                          <span className="font-semibold text-emerald-700">{formatMoney(unitPrice)}</span>
                          <span className="ml-1.5 text-xs text-slate-400 line-through">{formatMoney(price)}</span>
                        </>
                      ) : (
                        formatMoney(price)
                      )}
                    </p>
                    {productDiscount > 0 && (
                      <p className="mt-0.5 text-[11px] font-medium text-emerald-600">
                        Product discount {formatMoney(productDiscount)} / unit
                        {item.discount?.title ? ` · ${item.discount.title}` : ""}
                      </p>
                    )}
                  </div>

                  {/* QUANTITY */}
                  <div className="flex items-center rounded-lg border border-slate-200">
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(item._id, item.quantity - 1, item.size)}
                      disabled={item.quantity <= 1}
                      className="p-2 disabled:opacity-30"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="min-w-8 text-center text-sm font-medium">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(item._id, item.quantity + 1, item.size)}
                      disabled={stock <= 0 || item.quantity >= stock}
                      className="p-2 disabled:opacity-30"
                    >
                      <Plus size={14} />
                    </button>
                  </div>

                  {/* TOTAL + DELETE */}
                  <div className="w-24 text-right">
                    <p className="text-sm font-semibold tabular-nums">{formatMoney(unitPrice * item.quantity)}</p>
                    <button
                      type="button"
                      onClick={() => onRemove(item._id, item.size)}
                      title="Remove"
                      className="mt-1 text-red-500 hover:text-red-600"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {/* GST */}
                {showTax && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    <label className="flex items-center gap-1.5 text-slate-500">
                      HSN
                      <input
                        value={item.hsnCode}
                        onChange={(event) =>
                          onUpdateTax(item._id, item.size, {
                            hsnCode: event.target.value.replace(/\D/g, "").slice(0, 8),
                          })
                        }
                        placeholder="e.g. 6109"
                        className={`h-8 w-24 rounded-md border px-2 text-slate-700 ${hsnInvalid ? "border-red-300" : "border-slate-200"}`}
                      />
                    </label>
                    <label className="flex items-center gap-1.5 text-slate-500">
                      GST
                      <select
                        value={item.gstRate}
                        onChange={(event) => onUpdateTax(item._id, item.size, { gstRate: Number(event.target.value) })}
                        className="h-8 rounded-md border border-slate-200 bg-white px-1.5 text-slate-700"
                      >
                        {GST_RATES.map((rate) => (
                          <option key={rate} value={rate}>
                            {rate}%
                          </option>
                        ))}
                      </select>
                    </label>
                    {hsnInvalid && <span className="text-red-600">HSN must be 4, 6 or 8 digits</span>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
