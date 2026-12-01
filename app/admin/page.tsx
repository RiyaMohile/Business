
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Filter, X } from "lucide-react";

import Sidebar from "../components/Sidebar";
import api from "../services/api";
import UserTable from "../components/admin/UserTable";

interface User {
  _id: string;
  name?: string;
  username: string;
  email?: string;
  phoneNumber?: string;
  isAdmin: boolean;
  isVerified: boolean;
  status: string;
  address?: {
    area?: string;
    city?: string;
    state?: string;
  } | null;
}

interface Store {
  _id: string;
  storeId: string;
  storeName: string;
  category: string;
  status: string;
  isVerified: boolean;
  isOnline: boolean;
  address?: {
    area?: string;
    city?: string;
  };
}

interface Rider {
  _id: string;
  riderId: string;
  isOnline: boolean;
  vehicleName: string;
  vehicleNumber: string;

  userId?: {
    name?: string;
    username?: string;
    phoneNumber?: string;
  };

  addressId?: {
    area?: string;
    city?: string;
    state?: string;
  };
}

interface DashboardData {
  totals: {
    users: number;
    stores: number;
    riders: number;
    all: number;
  };

  users: User[];
  stores: Store[];
  riders: Rider[];
}

export default function AdminDashboardPage() {
  const router = useRouter();

const [accessLoading, setAccessLoading] = useState(true);
const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [data, setData] = useState<DashboardData | null>(null);

  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");

  const [riderOnline, setRiderOnline] = useState("all");
  const [hasSearched, setHasSearched] = useState(false);

  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
const [cities, setCities] = useState<string[]>([]);
const [citiesLoading, setCitiesLoading] = useState(false);
  useEffect(() => {
  if (!isSuperAdmin) return;

  const fetchCities = async () => {
    try {
      setCitiesLoading(true);

      const response = await api.get(
        "http://localhost:5000/v1/api/admin-dashboard/cities"
      );

      setCities(response.data?.cities || []);
    } catch (error) {
      console.error("Cities fetch error:", error);
    } finally {
      setCitiesLoading(false);
    }
  };

  fetchCities();
}, [isSuperAdmin]);

  // ==========================================
  // FETCH DASHBOARD DATA
  // ==========================================

  const fetchDashboard = useCallback(async () => {
    try {
      setLoading(true);

      const response = await api.get(
  "http://localhost:5000/v1/api/admin-dashboard/overview",
  {
    params: {
      search: search.trim(),
      city: city.trim(),
      riderOnline,
    },
  }
);

console.log("SEARCH RESPONSE:", response.data);
console.log("USERS:", response.data.users);

setData(response.data);

    } catch (error) {
      console.error("Dashboard error:", error);
      alert("Unable to fetch dashboard data");
    } finally {
      setLoading(false);
    }
  }, [search, city, riderOnline]);

  const handleApplyFilters = () => {
  const hasFilters =
    search.trim() !== "" ||
    city.trim() !== "" ||
    riderOnline !== "all";

  setHasSearched(hasFilters);
  setMobileFilterOpen(false);

  if (hasFilters) {
    fetchDashboard();
  } else {
    setData(null);
  }
};

  // CHECK SUPER ADMIN ACCESS
useEffect(() => {
  const checkAdminAccess = async () => {
    try {
      const response = await api.get(
        "http://localhost:5000/v1/api/thover-admin/my-access"
      );

      const admin = response.data?.admin;

      if (!admin || admin.status !== "active") {
        router.replace("/");
        return;
      }

      // Only Super Admin can access /admin
      if (admin.isSuperAdmin === true) {
        setIsSuperAdmin(true);
        return;
      }

      // Non-Super Admin: redirect to their first permitted sidebar page
      const permissions = admin.permissions || {};

      if (permissions.store) {
        router.replace("/adminAccess/stores");
      } else if (permissions.wallet) {
        router.replace("/wallets");
      } else if (permissions.verification) {
        router.replace("/verifications");
      } else if (permissions.report) {
        router.replace("/reports");
      } else if (permissions.management) {
        router.replace("/adminAccess/management");
      } else if (permissions.postManagement) {
        router.replace("/adminAccess/management/posts");
      } else {
        router.replace("/");
      }
    } catch (error) {
      console.error("Admin access check failed:", error);
      router.replace("/");
    } finally {
      setAccessLoading(false);
    }
  };

  checkAdminAccess();
}, [router]);

// FETCH DASHBOARD ONLY AFTER SUPER ADMIN VERIFICATION
useEffect(() => {
  if (isSuperAdmin) {
    fetchDashboard();
  }
}, [isSuperAdmin, fetchDashboard]);

  // ==========================================
  // STATUS BADGE
  // ==========================================

  const StatusBadge = ({
    active,
    label,
  }: {
    active: boolean;
    label: string;
  }) => (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold ${
        active
          ? "bg-green-100 text-green-700"
          : "bg-red-100 text-red-700"
      }`}
    >
      {label}
    </span>
  );
if (accessLoading || !isSuperAdmin) {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <p className="text-gray-500">Checking admin access...</p>
    </div>
  );
}
  // ==========================================
  // DASHBOARD
  // ==========================================

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />

      <main className="ml-0 md:ml-72 flex-1 min-w-0 px-4 pt-20 pb-8 md:p-8">

        {/* HEADER */}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
              Thover Dashboard
            </h1>

            <p className="mt-1 text-sm text-gray-500">
              Manage users, stores and riders.
            </p>
          </div>

          {/* DESKTOP REFRESH - unchanged on desktop */}
{/* FILTER ICON - MOBILE + DESKTOP */}
<button
  type="button"
  onClick={() => setMobileFilterOpen(true)}
  className="flex items-center justify-center gap-2 rounded-lg border bg-white p-3 text-gray-700 shadow-sm hover:bg-gray-50"
>
  <Filter size={21} />
  <span className="hidden sm:inline">Filters</span>
</button>
        </div>

        {mobileFilterOpen && (
  <div className="fixed inset-0 z-[60] bg-black/40">
    <div className="absolute right-0 top-0 h-full w-[85%] max-w-sm overflow-y-auto bg-white p-5 shadow-xl">

      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Search & Filters</h2>

        <button
          type="button"
          onClick={() => setMobileFilterOpen(false)}
          className="rounded-lg p-2 hover:bg-gray-100"
        >
          <X size={21} />
        </button>
      </div>

      <div className="space-y-4">

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search user, store, Store ID, rider..."
          className="w-full rounded-lg border px-4 py-3 outline-none focus:border-blue-500"
        />

        <select
  value={city}
  onChange={(e) => setCity(e.target.value)}
  className="w-full rounded-lg border px-4 py-3 outline-none focus:border-blue-500"
>
  <option value="">
    {citiesLoading ? "Loading cities..." : "All Cities"}
  </option>

  {cities.map((cityName) => (
    <option key={cityName} value={cityName}>
      {cityName}
    </option>
  ))}
</select>

        <select
          value={riderOnline}
          onChange={(e) => setRiderOnline(e.target.value)}
          className="w-full rounded-lg border px-4 py-3 outline-none focus:border-blue-500"
        >
          <option value="all">All Riders</option>
          <option value="online">Online Riders</option>
          <option value="offline">Offline Riders</option>
        </select>

        <button
          type="button"
          onClick={handleApplyFilters}
          disabled={loading}
          className="w-full rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          Apply Filters
        </button>

      </div>
    </div>
  </div>
)}

        {/* TOTAL CARDS */}

        <div className="mt-7 grid grid-cols-3 gap-2 md:gap-4">

          <div className="rounded-xl border bg-white p-2 sm:p-3 md:p-5 shadow-sm">
            <p className="text-[11px] sm:text-xs md:text-sm text-gray-500">
              Total Users
            </p>

            <h2 className="mt-2 text-lg sm:text-2xl md:text-3xl font-bold text-blue-600">
              {data?.totals.users ?? 0}
            </h2>
          </div>

          <div className="rounded-xl border bg-white p-2 sm:p-3 md:p-5 shadow-sm">
            <p className="text-[11px] sm:text-xs md:text-sm text-gray-500">
              Total Stores
            </p>

            <h2 className="mt-2 text-lg sm:text-2xl md:text-3xl font-bold text-green-600">
              {data?.totals.stores ?? 0}
            </h2>
          </div>

          <div className="rounded-xl border bg-white p-2 sm:p-3 md:p-5 shadow-sm">
            <p className="text-[11px] sm:text-xs md:text-sm text-gray-500">
              Total Riders
            </p>

            <h2 className="mt-2 text-lg sm:text-2xl md:text-3xl font-bold text-purple-600">
              {data?.totals.riders ?? 0}
            </h2>
          </div>

        </div>

        

        {/* RESULTS */}

        {!hasSearched ? null : loading ? (
          <div className="py-16 text-center text-gray-500">
            Loading dashboard...
          </div>
        ) : (
          <div className="mt-7 space-y-8">

            {/* USERS */}

            {/* USERS TABLE */}

{/* USERS TABLE */}

<UserTable
  users={hasSearched ? data?.users ?? [] : []}
  stores={data?.stores ?? []}
  storesLoading={false}
  loading={loading}
  hasSearched={hasSearched}
  onRefresh={fetchDashboard}
/>

            {/* STORES */}

            <section className="overflow-hidden rounded-xl border bg-white shadow-sm">

              <div className="flex justify-between border-b p-5">
                <h2 className="font-bold text-lg">
                  Stores
                </h2>

                <span className="text-sm text-gray-500">
                  Showing {data?.stores.length ?? 0} results
                </span>
              </div>

              <div className="max-h-[calc(100vh-280px)] overflow-auto">
  <table className="w-full min-w-max">

                  <thead className="bg-gray-50 text-gray-600">
                    <tr>
                      <th className="p-4">Store ID</th>
                      <th className="p-4">Store Name</th>
                      <th className="p-4">Category</th>
                      <th className="p-4">City</th>
                      <th className="p-4">Verified</th>
                      <th className="p-4">Status</th>
                    </tr>
                  </thead>

                  <tbody>
  {loading ? (
    <tr>
      <td colSpan={6} className="p-8 text-center">
        Loading...
      </td>
    </tr>
  ) : !hasSearched ? (
    <tr>
      <td colSpan={6} className="p-8 text-center text-gray-400">
        Search stores to view results
      </td>
    </tr>
  ) : data?.stores.length ? (
    data.stores.map((store) => (
      <tr key={store._id} className="border-t">
        <td className="p-4 font-semibold">{store.storeId}</td>
        <td className="p-4">{store.storeName}</td>
        <td className="p-4">{store.category}</td>
        <td className="p-4">{store.address?.city || "-"}</td>
        <td className="p-4">
          <StatusBadge
            active={store.isVerified}
            label={store.isVerified ? "Verified" : "Pending"}
          />
        </td>
        <td className="p-4">
          <StatusBadge
            active={store.status === "public"}
            label={store.status}
          />
        </td>
      </tr>
    ))
  ) : (
    <tr>
      <td colSpan={6} className="p-8 text-center text-gray-400">
        No Stores Found
      </td>
    </tr>
  )}
</tbody>

                </table>
              </div>
            </section>

            {/* RIDERS */}

            <section className="overflow-hidden rounded-xl border bg-white shadow-sm">

              <div className="flex justify-between border-b p-5">
                <h2 className="font-bold text-lg">
                  Riders
                </h2>

                <span className="text-sm text-gray-500">
                  Showing {data?.riders.length ?? 0} results
                </span>
              </div>

              <div className="max-h-[calc(100vh-280px)] overflow-auto">
  <table className="w-full min-w-max">

                  <thead className="bg-gray-50 text-gray-600">
                    <tr>
                      <th className="p-4">Rider ID</th>
                      <th className="p-4">Name</th>
                      <th className="p-4">Phone</th>
                      <th className="p-4">Vehicle</th>
                      <th className="p-4">Vehicle Number</th>
                      <th className="p-4">City</th>
                      <th className="p-4">Online</th>
                    </tr>
                  </thead>

                  <tbody>
  {loading ? (
    <tr>
      <td colSpan={7} className="p-8 text-center">
        Loading...
      </td>
    </tr>
  ) : !hasSearched ? (
    <tr>
      <td colSpan={7} className="p-8 text-center text-gray-400">
        Search riders to view results
      </td>
    </tr>
  ) : data?.riders.length ? (
    data.riders.map((rider) => (
      <tr key={rider._id} className="border-t">
        <td className="p-4 font-semibold">{rider.riderId}</td>
        <td className="p-4">
          {rider.userId?.name || rider.userId?.username || "-"}
        </td>
        <td className="p-4">
          {rider.userId?.phoneNumber || "-"}
        </td>
        <td className="p-4">{rider.vehicleName}</td>
        <td className="p-4">{rider.vehicleNumber}</td>
        <td className="p-4">{rider.addressId?.city || "-"}</td>
        <td className="p-4">
          <StatusBadge
            active={rider.isOnline}
            label={rider.isOnline ? "Online" : "Offline"}
          />
        </td>
      </tr>
    ))
  ) : (
    <tr>
      <td colSpan={7} className="p-8 text-center text-gray-400">
        No Riders Found
      </td>
    </tr>
  )}
</tbody>

                </table>
              </div>
            </section>

          </div>
        )}

      </main>
    </div>
  );
}
