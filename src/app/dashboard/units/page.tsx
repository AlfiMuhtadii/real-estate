"use client";

import React, { useEffect, useState } from "react";
import { getDashboardUnits, updateDashboardUnit, type DashboardUnit } from "@/components/dashboard/dashboardApi";
import { ApiClientError } from "@/lib/api/client/http";

export default function UnitsListPage() {
  const [units, setUnits] = useState<DashboardUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit Drawer state
  const [selectedUnit, setSelectedUnit] = useState<DashboardUnit | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Form Fields
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("AVAILABLE");
  const [bedrooms, setBedrooms] = useState(0);
  const [bathrooms, setBathrooms] = useState("");
  const [floor, setFloor] = useState(0);
  const [building, setBuilding] = useState("");
  const [areaSqm, setAreaSqm] = useState("");
  const [priceAmount, setPriceAmount] = useState("");
  const [currency, setCurrency] = useState("IDR");
  const [statusReason, setStatusReason] = useState("");
  const [priceReason, setPriceReason] = useState("");

  const loadUnits = (cancelled = false) => {
    getDashboardUnits()
      .then((data) => {
        if (cancelled) return;
        setUnits(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load units inventory.");
        setLoading(false);
      });
  };

  useEffect(() => {
    let cancelled = false;
    loadUnits(cancelled);
    return () => {
      cancelled = true;
    };
  }, []);

  const handleOpenEdit = (unit: DashboardUnit) => {
    setSelectedUnit(unit);
    setCode(unit.code);
    setName(unit.name);
    setDescription(unit.description || "");
    setStatus(unit.status);
    setBedrooms(unit.bedrooms ?? 0);
    setBathrooms(unit.bathrooms ? String(unit.bathrooms) : "");
    setFloor(unit.floor ?? 0);
    setBuilding(unit.building || "");
    setAreaSqm(unit.areaSqm ? String(unit.areaSqm) : "");
    setPriceAmount(unit.priceAmount ? String(unit.priceAmount) : "");
    setCurrency(unit.currency || "IDR");
    setStatusReason("");
    setPriceReason("");
    setEditError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUnit) return;

    setEditLoading(true);
    setEditError(null);

    try {
      const updated = await updateDashboardUnit(selectedUnit.id, {
        code,
        name,
        description: description || null,
        status,
        bedrooms: bedrooms || 0,
        bathrooms: bathrooms || null,
        floor: floor || 0,
        building: building || null,
        areaSqm: areaSqm || null,
        priceAmount: priceAmount || null,
        currency,
        statusReason: statusReason || null,
        priceReason: priceReason || null,
      });

      // Update unit in table list local state
      setUnits(units.map(u => u.id === selectedUnit.id ? updated : u));
      setSuccessMessage(`Unit ${code} updated successfully.`);
      setSelectedUnit(null);
      setEditLoading(false);

      // Auto-clear success banner
      setTimeout(() => {
        setSuccessMessage(null);
      }, 4000);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setEditError(err.message);
      } else {
        setEditError("An unexpected error occurred while saving.");
      }
      setEditLoading(false);
    }
  };

  function formatPrice(amount: string | number | null, currency: string) {
    if (!amount) return "—";
    const num = typeof amount === "string" ? parseFloat(amount) : amount;
    if (isNaN(num)) return amount;
    
    if (currency === "IDR") {
      if (num >= 1000000000) {
        return `Rp ${(num / 1000000000).toFixed(1)} Miliar`;
      }
      return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(num);
    }
    return `${currency} ${num.toLocaleString()}`;
  }

  return (
    <div className="space-y-8 relative">
      {/* Header */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">
          Inventory
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-brand-ivory sm:text-3xl">
          Unit Inventory
        </h1>
        <p className="mt-2 text-sm text-brand-ivory/60">
          Monitor your luxury real estate units, sizes, floor levels, pricing allocations, and real-time status.
        </p>
      </div>

      {successMessage && (
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-xs text-emerald-300">
          <p className="font-semibold flex items-center gap-1.5">
            <span>✓</span> {successMessage}
          </p>
        </div>
      )}

      {loading ? (
        <div className="animate-pulse rounded-xl border border-white/5 bg-white/[0.02] p-8 h-96" />
      ) : error ? (
        <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-6 text-sm text-red-300">
          <p className="font-semibold">Error Loading Units</p>
          <p className="mt-1 opacity-80">{error}</p>
        </div>
      ) : units.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.01] p-12 text-center">
          <span className="text-3xl">🔑</span>
          <h3 className="mt-4 text-sm font-semibold text-brand-ivory">No units found</h3>
          <p className="mt-1 text-xs text-brand-ivory/40">Unit data is missing in the database.</p>
        </div>
      ) : (
        <div className="w-full overflow-x-auto rounded-xl border border-white/5 bg-[#0b0e14]/50 shadow-md">
          <table className="min-w-[800px] border-collapse text-left text-sm text-brand-ivory/80">
            <thead>
              <tr className="border-b border-white/5 bg-white/[0.02] text-xs font-semibold uppercase tracking-wider text-brand-gold whitespace-nowrap">
                <th className="px-6 py-4">Code</th>
                <th className="px-6 py-4">Name</th>
                <th className="px-6 py-4">Floor / Bldg</th>
                <th className="px-6 py-4">Area (Sqm)</th>
                <th className="px-6 py-4">Layout</th>
                <th className="px-6 py-4">Price</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {units.map((unit) => (
                <tr key={unit.id} className="hover:bg-white/[0.01] transition-colors whitespace-nowrap">
                  <td className="whitespace-nowrap px-6 py-4 font-mono font-semibold text-brand-gold">
                    {unit.code}
                  </td>
                  <td className="px-6 py-4 font-medium text-brand-ivory whitespace-nowrap">{unit.name}</td>
                  <td className="px-6 py-4 text-xs text-brand-ivory/60 whitespace-nowrap">
                    Floor {unit.floor} {unit.building ? `(${unit.building})` : ""}
                  </td>
                  <td className="px-6 py-4 text-xs font-mono whitespace-nowrap">{unit.areaSqm ? String(unit.areaSqm) : "—"} m²</td>
                  <td className="px-6 py-4 text-xs text-brand-ivory/60 whitespace-nowrap">
                    {unit.bedrooms} BR / {unit.bathrooms ? String(unit.bathrooms) : "—"} Bath
                  </td>
                  <td className="px-6 py-4 text-xs font-semibold text-brand-ivory whitespace-nowrap">
                    {formatPrice(unit.priceAmount ? String(unit.priceAmount) : null, unit.currency)}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-xs">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                      unit.status === "AVAILABLE"
                        ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                        : unit.status === "RESERVED"
                        ? "bg-amber-500/10 border-amber-500/20 text-amber-400"
                        : unit.status === "SOLD"
                        ? "bg-red-500/10 border-red-500/20 text-red-400"
                        : "bg-white/[0.04] border-white/10 text-brand-ivory/50"
                    }`}>
                      {unit.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right whitespace-nowrap">
                    <button
                      onClick={() => handleOpenEdit(unit)}
                      className="rounded border border-brand-gold/20 bg-brand-gold/10 px-2.5 py-1 text-xs font-semibold text-brand-gold hover:bg-brand-gold/20 hover:border-brand-gold/45 active:scale-95 transition-all cursor-pointer"
                      data-testid={`edit-unit-${unit.code}`}
                    >
                      ✎ Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Edit Drawer Panel Overlay */}
      {selectedUnit && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <div
            onClick={() => setSelectedUnit(null)}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 z-10"
          />

          {/* Drawer Sidebar */}
          <div className="relative z-20 w-full max-w-md border-l border-white/5 bg-[#0b0e14] shadow-2xl flex flex-col justify-between h-full pt-[55px] animate-slide-in">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/5 p-6 pb-4 shrink-0">
              <h2 className="text-base font-semibold text-brand-gold uppercase tracking-wider">
                Edit Unit {selectedUnit.code}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedUnit(null)}
                className="text-brand-ivory/60 hover:text-brand-ivory text-lg"
              >
                ✕
              </button>
            </div>

            {/* Form Content - Scrollable */}
            <div className="flex-1 overflow-y-auto p-6">
              <form id="unit-edit-form" onSubmit={handleSave} className="space-y-5">
                {editError && (
                  <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-4 text-xs text-red-300">
                    <p className="font-semibold">Failed to save unit details</p>
                    <p className="mt-1 opacity-85">{editError}</p>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="unitCode" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                      Unit Code
                    </label>
                    <input
                      id="unitCode"
                      name="code"
                      type="text"
                      required
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none font-mono"
                    />
                  </div>

                  <div>
                    <label htmlFor="unitName" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                      Name
                    </label>
                    <input
                      id="unitName"
                      name="name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="unitStatus" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                      Status
                    </label>
                    <select
                      id="unitStatus"
                      name="status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      className="mt-1.5 block w-full rounded-lg border border-white/10 bg-brand-ink px-3 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                    >
                      <option value="AVAILABLE">AVAILABLE</option>
                      <option value="RESERVED">RESERVED</option>
                      <option value="SOLD">SOLD</option>
                      <option value="HIDDEN">HIDDEN</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="building" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                      Building
                    </label>
                    <input
                      id="building"
                      name="building"
                      type="text"
                      value={building}
                      onChange={(e) => setBuilding(e.target.value)}
                      className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="floor" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                      Floor Level
                    </label>
                    <input
                      id="floor"
                      name="floor"
                      type="number"
                      value={floor}
                      onChange={(e) => setFloor(parseInt(e.target.value) || 0)}
                      className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="areaSqm" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                      Area (Sqm)
                    </label>
                    <input
                      id="areaSqm"
                      name="areaSqm"
                      type="text"
                      value={areaSqm}
                      onChange={(e) => setAreaSqm(e.target.value)}
                      placeholder="e.g. 238.5"
                      className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="bedrooms" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                      Bedrooms
                    </label>
                    <input
                      id="bedrooms"
                      name="bedrooms"
                      type="number"
                      value={bedrooms}
                      onChange={(e) => setBedrooms(parseInt(e.target.value) || 0)}
                      className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="bathrooms" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                      Bathrooms
                    </label>
                    <input
                      id="bathrooms"
                      name="bathrooms"
                      type="text"
                      value={bathrooms}
                      onChange={(e) => setBathrooms(e.target.value)}
                      placeholder="e.g. 3.5"
                      className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                    />
                  </div>
                </div>

                <div className="border-t border-white/5 pt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="priceAmount" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                      Price Amount
                    </label>
                    <input
                      id="priceAmount"
                      name="priceAmount"
                      type="text"
                      value={priceAmount}
                      onChange={(e) => setPriceAmount(e.target.value)}
                      placeholder="e.g. 18500000000"
                      className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none font-mono"
                    />
                  </div>

                  <div>
                    <label htmlFor="currency" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                      Currency
                    </label>
                    <input
                      id="currency"
                      name="currency"
                      type="text"
                      required
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none"
                    />
                  </div>
                </div>

                {status !== selectedUnit.status && (
                  <div className="border-t border-white/5 pt-4">
                    <label htmlFor="statusReason" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-gold">
                      Status Change Reason
                    </label>
                    <textarea
                      id="statusReason"
                      name="statusReason"
                      rows={2}
                      value={statusReason}
                      onChange={(e) => setStatusReason(e.target.value)}
                      placeholder="Describe why status is changing..."
                      className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none resize-y"
                    />
                  </div>
                )}

                {priceAmount !== (selectedUnit.priceAmount ? String(selectedUnit.priceAmount) : "") && (
                  <div className="border-t border-white/5 pt-4">
                    <label htmlFor="priceReason" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-gold">
                      Price Change Reason
                    </label>
                    <textarea
                      id="priceReason"
                      name="priceReason"
                      rows={2}
                      value={priceReason}
                      onChange={(e) => setPriceReason(e.target.value)}
                      placeholder="Describe why pricing allocation is changing..."
                      className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none resize-y"
                    />
                  </div>
                )}

                <div className="border-t border-white/5 pt-4">
                  <label htmlFor="description" className="block text-[10px] font-semibold uppercase tracking-wider text-brand-ivory/50">
                    Description
                  </label>
                  <textarea
                    id="description"
                    name="description"
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-brand-ivory focus:border-brand-gold focus:outline-none resize-y"
                  />
                </div>
              </form>
            </div>

            {/* Footer */}
            <div className="border-t border-white/5 p-6 flex justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedUnit(null)}
                className="rounded-lg border border-white/10 px-4 py-2.5 text-xs font-semibold text-brand-ivory/60 hover:bg-white/[0.02] hover:text-brand-ivory transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="unit-edit-form"
                disabled={editLoading}
                className="rounded-lg bg-brand-gold px-5 py-2.5 text-xs font-semibold text-brand-charcoal hover:bg-brand-gold/90 disabled:opacity-50 transition-all cursor-pointer"
              >
                {editLoading ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
