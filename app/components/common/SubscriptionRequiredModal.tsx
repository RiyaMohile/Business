"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Crown, X } from "lucide-react";
import { getMyStores } from "../../services/storeApi";

/** True when an API error (axios) is the backend's SUBSCRIPTION_REQUIRED. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const isSubscriptionRequiredError = (error: any): boolean =>
  error?.response?.data?.code === "SUBSCRIPTION_REQUIRED";

/** Server message for a SUBSCRIPTION_REQUIRED error, if any. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const subscriptionErrorMessage = (error: any): string =>
  error?.response?.data?.message ||
  "An active subscription is required to add products. Please activate a plan for this store.";

interface SubscriptionRequiredModalProps {
  open: boolean;
  onClose: () => void;
  message?: string;
}

/**
 * Shown when adding products is refused because the selected store has no
 * active subscription. "View Plans" opens the plans page for that store.
 */
export default function SubscriptionRequiredModal({
  open,
  onClose,
  message,
}: SubscriptionRequiredModalProps) {
  const router = useRouter();
  const [storeCode, setStoreCode] = useState("");

  // The plans page takes the public storeId; localStorage holds the _id.
  useEffect(() => {
    if (!open) return;

    let cancelled = false;

    (async () => {
      try {
        const selectedStoreId = localStorage.getItem("selectedStoreId");
        if (!selectedStoreId) return;

        const response = await getMyStores();
        const stores = response?.stores || response?.data?.stores || [];
        const store = stores.find(
          (s: { _id: string; storeId?: string }) =>
            String(s._id) === String(selectedStoreId)
        );

        if (!cancelled && store?.storeId) setStoreCode(store.storeId);
      } catch {
        // Plans page still opens without a store preselected.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  const openPlans = () => {
    onClose();
    router.push(
      storeCode
        ? `/business-dashboard/plans?storeId=${encodeURIComponent(storeCode)}`
        : "/business-dashboard/plans"
    );
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 rounded-full p-1.5 text-gray-500 hover:bg-gray-100"
        >
          <X size={18} />
        </button>

        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-purple-100">
          <Crown size={32} className="text-purple-600" />
        </div>

        <h2 className="mt-4 text-lg font-bold text-gray-900">
          Subscription required
        </h2>

        <p className="mt-2 text-sm leading-6 text-gray-500">
          {message ||
            "An active subscription is required to add products. Please activate a plan for this store."}
        </p>

        <p className="mt-1 text-xs text-gray-400">
          Only the store owner can activate a plan.
        </p>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Not now
          </button>

          <button
            type="button"
            onClick={openPlans}
            className="h-11 flex-1 rounded-xl bg-purple-600 text-sm font-semibold text-white hover:bg-purple-700"
          >
            View Plans
          </button>
        </div>
      </div>
    </div>
  );
}
