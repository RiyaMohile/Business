"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, MessageCircle, Plus, Printer } from "lucide-react";

import BillSearch from "../../../components/bill/BillSearch";
import ProductSearchResult from "../../../components/bill/ProductSearchResult";
import BillCart, { CartItem } from "../../../components/bill/BillCart";
import CustomerDetails, {
  CustomerInfo,
  emptyCustomer,
  validateCustomer,
} from "../../../components/bill/CustomerDetails";
import BillSummary, { PaymentInfo, emptyPayment } from "../../../components/bill/BillSummary";
import {
  GST_RATES,
  calculatePreview,
  formatMoney,
  isValidGstin,
  isValidHsn,
  newRequestId,
  normalizePhone,
  isProductDiscountActive,
  productDiscountPerUnit,
} from "../../../components/bill/billing";

import DashboardSidebar from "@/app/components/DashboardSidebar";
import Navbar from "@/app/components/Navbar";
import MobileDashboardNav from "@/app/components/dashboard/MobileDashboardNav";

import { updateStoreOnlineStatus, getMyStores } from "../../../services/storeApi";
import {
  searchProductByNumber,
  createOfflineBill,
  BillApiError,
  BillProduct,
  type Bill,
} from "../../../services/billApi";

const sameLine = (item: CartItem, productId: string, size?: string | null) =>
  item._id === productId && (item.size ?? null) === (size ?? null);

export default function BillPage() {
  const router = useRouter();

  const [selectedProduct, setSelectedProduct] = useState<BillProduct | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customer, setCustomer] = useState<CustomerInfo>(emptyCustomer);
  const [payment, setPayment] = useState<PaymentInfo>(emptyPayment);

  const [generated, setGenerated] = useState<{ bill: Bill; warnings: string[] } | null>(null);
  const [formError, setFormError] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  // One id per bill being built: a double click or network retry
  // returns the same bill instead of creating a second one.
  const requestId = useRef(newRequestId());

  const [isOnline, setIsOnline] = useState(false);
  const [storeGstin, setStoreGstin] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const showTax = isValidGstin(storeGstin);

  // ==========================================
  // STORE
  // ==========================================

  const fetchSelectedStoreStatus = async () => {
    try {
      const selectedStoreId = localStorage.getItem("selectedStoreId");

      if (!selectedStoreId) {
        setIsOnline(false);
        setStoreGstin("");
        return;
      }

      const data = await getMyStores();
      const selectedStore = Array.isArray(data?.stores)
        ? data.stores.find((store: any) => String(store._id) === String(selectedStoreId))
        : null;

      setIsOnline(selectedStore?.isOnline ?? false);
      setStoreGstin(selectedStore?.gstNumber || "");
    } catch (error: any) {
      console.error("FETCH STORE STATUS ERROR:", error?.response?.data || error?.message);
      setIsOnline(false);
    }
  };

  const handleOnlineStatusChange = async (nextStatus: boolean) => {
    const selectedStoreId = localStorage.getItem("selectedStoreId");

    if (!selectedStoreId) {
      alert("Store not found");
      return;
    }

    try {
      setUpdatingStatus(true);
      const response = await updateStoreOnlineStatus(selectedStoreId, nextStatus);

      if (response?.success) setIsOnline(nextStatus);
      else alert(response?.message || "Unable to update store status");
    } catch (error: any) {
      alert(error?.response?.data?.message || "Unable to update store status");
    } finally {
      setUpdatingStatus(false);
    }
  };

  useEffect(() => {
    fetchSelectedStoreStatus();
  }, []);

  useEffect(() => {
    const handleStoreChange = () => {
      fetchSelectedStoreStatus();
      setSelectedProduct(null);
      setSearchError("");
      setCart([]);
      requestId.current = newRequestId();
    };

    window.addEventListener("selectedStoreChanged", handleStoreChange);
    return () => window.removeEventListener("selectedStoreChanged", handleStoreChange);
  }, []);

  // ==========================================
  // PRODUCTS
  // ==========================================

  const handleProductSearch = async (value: string) => {
    const productNumber = value.trim().toUpperCase();
    if (!productNumber) return;

    try {
      setIsSearching(true);
      setSearchError("");
      setSelectedProduct(null);

      const storeId = localStorage.getItem("selectedStoreId");

      if (!storeId) {
        setSearchError("Please select a store first.");
        return;
      }

      const response = await searchProductByNumber(productNumber, storeId);

      if (response?.success && response?.data) setSelectedProduct(response.data);
      else setSearchError(response?.message || "Product not found.");
    } catch (error: any) {
      setSearchError(error?.message || "Unable to search product.");
    } finally {
      setIsSearching(false);
    }
  };

  const handleAddToCart = (product: BillProduct, selectedSize: string) => {
    const selectedInventory = product.inventory?.find((item) => item.size === selectedSize);
    const stock = selectedInventory?.stock ?? 0;

    if (product.inventory && product.inventory.length > 1 && !selectedSize) {
      alert("Please select a size.");
      return;
    }

    if (stock <= 0) {
      alert("Selected size is out of stock.");
      return;
    }

    const size = selectedSize || null;

    setCart((previousCart) => {
      const existingItem = previousCart.find((item) => sameLine(item, product._id, size));

      if (existingItem) {
        if (existingItem.quantity >= stock) {
          alert("You cannot add more than available inventory.");
          return previousCart;
        }

        return previousCart.map((item) =>
          sameLine(item, product._id, size) ? { ...item, quantity: item.quantity + 1 } : item
        );
      }

      const productRate = product.gstRate;

      return [
        ...previousCart,
        {
          ...product,
          quantity: 1,
          size,
          gstRate:
            typeof productRate === "number" && (GST_RATES as readonly number[]).includes(productRate)
              ? productRate
              : 0,
          hsnCode: product.hsnCode || "",
        },
      ];
    });

    setSelectedProduct(null);
  };

  const handleUpdateQuantity = (productId: string, quantity: number, size?: string | null) => {
    if (quantity <= 0) {
      setCart((previousCart) => previousCart.filter((item) => !sameLine(item, productId, size)));
      return;
    }

    setCart((previousCart) =>
      previousCart.map((item) => {
        if (!sameLine(item, productId, size)) return item;

        const maxStock = item.size
          ? item.inventory?.find((entry) => entry.size === item.size)?.stock ?? 0
          : item.totalStock ?? 0;

        if (quantity > maxStock) {
          alert(`Only ${maxStock} units available.`);
          return item;
        }

        return { ...item, quantity };
      })
    );
  };

  const handleUpdateTax = (
    productId: string,
    size: string | null | undefined,
    changes: Partial<Pick<CartItem, "gstRate" | "hsnCode">>
  ) => {
    setCart((previousCart) =>
      previousCart.map((item) => (sameLine(item, productId, size) ? { ...item, ...changes } : item))
    );
  };

  const handleRemoveProduct = (productId: string, size?: string | null) => {
    setCart((previousCart) => previousCart.filter((item) => !sameLine(item, productId, size)));
  };

  // ==========================================
  // TOTALS (preview; the server recalculates)
  // ==========================================

  const totalItems = useMemo(() => cart.reduce((total, item) => total + item.quantity, 0), [cart]);

  // If every product in the cart has the same active % discount, the bill
  // discount is that percentage (auto-selected). Otherwise it is null and
  // product discounts are applied per line.
  const autoPercent = useMemo(() => {
    if (cart.length === 0) return null;
    let value: number | null = null;
    for (const item of cart) {
      const discount = item.discount;
      if (!isProductDiscountActive(discount) || discount!.type !== "percentage") return null;
      if (value === null) value = discount!.value!;
      else if (value !== discount!.value) return null;
    }
    return value;
  }, [cart]);

  const lineDiscountApplies = autoPercent === null;

  const autoApplied = useRef(false);
  useEffect(() => {
    if (autoPercent !== null) {
      autoApplied.current = true;
      setPayment((previous) => ({
        ...previous,
        discountType: "percentage",
        discountValue: String(autoPercent),
      }));
    } else if (autoApplied.current) {
      autoApplied.current = false;
      setPayment((previous) => ({ ...previous, discountValue: "" }));
    }
  }, [autoPercent]);

  const preview = useMemo(
    () =>
      calculatePreview(
        cart.map((item) => {
          const price = item.price?.amount ?? 0;
          return {
          // Product-level discount is applied before the bill-level discount.
          unitPrice: price - (lineDiscountApplies ? productDiscountPerUnit(price, item.discount) : 0),
          quantity: item.quantity,
          gstRate: showTax ? item.gstRate : 0,
          };
        }),
        payment.discountType,
        Number(payment.discountValue) || 0
      ),
    [cart, payment.discountType, payment.discountValue, showTax, lineDiscountApplies]
  );

  const productDiscount = useMemo(
    () =>
      lineDiscountApplies
        ? cart.reduce(
            (total, item) =>
              total + productDiscountPerUnit(item.price?.amount ?? 0, item.discount) * item.quantity,
            0
          )
        : 0,
    [cart, lineDiscountApplies]
  );

  // ==========================================
  // GENERATE
  // ==========================================

  const handleGenerateBill = async (confirmDuplicate = false) => {
    setFormError("");

    if (cart.length === 0) {
      setFormError("Please add at least one product.");
      return;
    }

    const selectedStoreId = localStorage.getItem("selectedStoreId");

    if (!selectedStoreId) {
      setFormError("Store not found.");
      return;
    }

    const customerProblem = validateCustomer(customer);
    if (customerProblem) {
      setFormError(customerProblem);
      return;
    }

    const badHsn = cart.find((item) => item.hsnCode && !isValidHsn(item.hsnCode));
    if (showTax && badHsn) {
      setFormError(`HSN code for ${badHsn.topic} must be 4, 6 or 8 digits.`);
      return;
    }

    const discountValue = Number(payment.discountValue) || 0;

    if (payment.discountType === "percentage" && discountValue > 100) {
      setFormError("Discount can not be more than 100%.");
      return;
    }

    const received = payment.amountReceived === "" ? null : Number(payment.amountReceived);

    if (received !== null && (Number.isNaN(received) || received < 0)) {
      setFormError("Enter a valid amount received.");
      return;
    }

    if (payment.paymentMode === "cash" && received !== null && received < preview.grandTotal && !customer.phone && !customer.name.trim()) {
      setFormError("Cash received is less than the total. Add the customer's name or phone to keep the rest as due.");
      return;
    }

    if (payment.paymentMode === "credit" && !customer.phone && !customer.name.trim()) {
      setFormError("Add the customer's name or phone number for a credit bill.");
      return;
    }

    const phone = normalizePhone(customer.phone);

    try {
      setIsGenerating(true);

      const response = await createOfflineBill({
        storeId: selectedStoreId,
        customerPhone: phone || null,
        customerName: customer.name.trim() || null,
        customerAddress: customer.isB2B ? customer.address.trim() || null : null,
        customerGstin: customer.isB2B ? customer.gstin.trim() : null,
        customerStateCode: customer.isB2B ? customer.stateCode || null : null,
        placeOfSupplyCode: customer.placeOfSupplyCode || null,
        products: cart.map((item) => ({
          postId: item._id,
          quantity: item.quantity,
          size: item.size || null,
          gstRate: showTax ? item.gstRate : null,
          hsnCode: showTax ? item.hsnCode || null : null,
        })),
        discountType: discountValue > 0 ? payment.discountType : null,
        discountValue: discountValue > 0 ? discountValue : 0,
        paymentMode: payment.paymentMode,
        amountReceived: received,
        isTest: payment.isTest,
        clientRequestId: requestId.current,
        confirmDuplicate,
      });

      if (response?.success && response.bill) {
        setGenerated({ bill: response.bill, warnings: response.warnings ?? [] });
        setCart([]);
        setCustomer(emptyCustomer);
        setPayment({ ...emptyPayment, isTest: payment.isTest });
        requestId.current = newRequestId();
      } else {
        setFormError(response?.message || "Unable to generate bill.");
      }
    } catch (error: any) {
      if (error instanceof BillApiError && error.code === "POSSIBLE_DUPLICATE") {
        setIsGenerating(false);
        if (window.confirm(error.message)) {
          await handleGenerateBill(true);
        }
        return;
      }

      setFormError(error?.message || "Unable to generate bill.");
    } finally {
      setIsGenerating(false);
    }
  };

  const openBill = (action?: string) => {
    if (!generated) return;
    router.push(
      `/business-dashboard/bill/view?id=${generated.bill._id}${action ? `&action=${action}` : ""}`
    );
  };

  // ==========================================
  // UI
  // ==========================================

  return (
    <div className="min-h-[100dvh] bg-slate-50">
      <Navbar
        onAccountModalChange={() => {}}
        isOnline={isOnline}
        onOnlineStatusChange={handleOnlineStatusChange}
        updatingStatus={updatingStatus}
      />

      <div className="hidden md:block">
        <DashboardSidebar />
      </div>

      <main className="min-h-[100dvh] bg-slate-50 px-3 pb-24 pt-20 md:ml-[248px] md:min-h-[calc(100dvh-80px)] md:w-[calc(100%-248px)] md:px-10 md:pb-10 md:pt-28">
        <div className="md:hidden">
          <MobileDashboardNav />
        </div>

        <div className="mx-auto w-full max-w-7xl">
          <div className="mb-5 mt-4">
            <h1 className="text-2xl font-bold text-slate-900">Create Bill</h1>
            <p className="mt-1 text-sm text-slate-500">
              Search products, add them to the cart, and generate a bill for your customer.
            </p>
            {!showTax && storeGstin !== "" && (
              <p className="mt-2 text-xs text-amber-700">The store GSTIN looks invalid, so bills will not show GST.</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.4fr_1fr]">
            {/* LEFT */}
            <section className="min-w-0">
              <BillSearch onSearch={handleProductSearch} loading={isSearching} />

              {searchError && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                  {searchError}
                </div>
              )}

              {selectedProduct && (
                <div className="mt-4">
                  <ProductSearchResult product={selectedProduct} onAddToCart={handleAddToCart} />
                </div>
              )}

              {!selectedProduct && !searchError && cart.length === 0 && (
                <div className="mt-4 flex min-h-[180px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
                  <h3 className="text-sm font-semibold text-slate-700">Search for a product</h3>
                  <p className="mt-1 max-w-md text-xs text-slate-400">
                    Enter the product number above to find the product and add it to the bill.
                  </p>
                </div>
              )}

              <div className="mt-4">
                <BillCart
                  cart={cart}
                  showTax={showTax}
                  onUpdateQuantity={handleUpdateQuantity}
                  onUpdateTax={handleUpdateTax}
                  onRemove={handleRemoveProduct}
                  onClear={() => setCart([])}
                />
              </div>
            </section>

            {/* RIGHT */}
            <section className="min-w-0">
              <CustomerDetails customer={customer} onChange={setCustomer} />

              {formError && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {formError}
                </div>
              )}

              <div className="mt-4">
                <BillSummary
                  totalItems={totalItems}
                  preview={preview}
                  productDiscount={productDiscount}
                  discountFromProducts={autoPercent !== null}
                  showTax={showTax}
                  payment={payment}
                  onPaymentChange={setPayment}
                  onGenerateBill={() => handleGenerateBill(false)}
                  isGenerating={isGenerating}
                  disabled={cart.length === 0}
                />
              </div>
            </section>
          </div>
        </div>
      </main>

      {/* GENERATED */}
      {generated && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <div className="text-center">
              <CheckCircle2 size={36} className="mx-auto text-emerald-500" />
              <h3 className="mt-2 text-lg font-bold text-slate-900">
                {generated.bill.isTest ? "Test bill generated" : "Bill generated"}
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {generated.bill.billNo} · {formatMoney(generated.bill.grandTotal)}
              </p>
              {(generated.bill.changeDue ?? 0) > 0 && (
                <p className="mt-2 text-base font-bold text-emerald-700">
                  Return change: {formatMoney(generated.bill.changeDue)}
                </p>
              )}
              {(generated.bill.amountDue ?? 0) > 0 && (
                <p className="mt-2 text-sm font-semibold text-amber-700">
                  Due: {formatMoney(generated.bill.amountDue)}
                </p>
              )}
            </div>

            {generated.warnings.length > 0 && (
              <ul className="mt-4 space-y-1 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                {generated.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            )}

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => openBill("print")}
                className="flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Printer size={18} /> Print / PDF
              </button>
              <button
                type="button"
                onClick={() => openBill("whatsapp")}
                className="flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-500 text-sm font-semibold text-white hover:bg-emerald-600"
              >
                <MessageCircle size={18} /> WhatsApp
              </button>
              <button
                type="button"
                onClick={() => openBill()}
                className="flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                <Eye size={17} /> View
              </button>
              <button
                type="button"
                onClick={() => setGenerated(null)}
                className="flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                <Plus size={17} /> New bill
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
