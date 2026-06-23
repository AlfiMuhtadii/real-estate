"use client";

import { useEffect, useState } from "react";
import { OverlayShell } from "@/components/showroom/overlays/OverlayShell";
import { fetchUnitDetail } from "@/lib/api/client/units";
import type { PublicUnitDetailDto } from "@/lib/api/client/types";
import type { RuntimeHotspot } from "@/lib/scene/types";

type UnitOverlayProps = {
  slug: string;
  hotspot: RuntimeHotspot;
  onClose: () => void;
  onRequestViewing: () => void;
};

type FetchState =
  | { status: "loading" }
  | { status: "done"; unit: PublicUnitDetailDto }
  | { status: "error" }
  | { status: "no-id" };

function formatPrice(amount: string | null, currency: string | null): string {
  if (!amount) return "Price upon request";
  const num = parseFloat(amount);
  if (!Number.isFinite(num) || num <= 0) return "Price upon request";
  const cur = currency?.toUpperCase() ?? "IDR";
  if (cur === "IDR") {
    if (num >= 1_000_000_000) {
      const billions = (num / 1_000_000_000).toLocaleString("en", {
        maximumFractionDigits: 1,
        minimumFractionDigits: 0,
      });
      return `Rp ${billions}B`;
    }
    if (num >= 1_000_000) {
      const millions = (num / 1_000_000).toLocaleString("en", {
        maximumFractionDigits: 0,
      });
      return `Rp ${millions}M`;
    }
  }
  return `${cur} ${num.toLocaleString("en")}`;
}

function formatStatus(status: string): string | null {
  switch (status.toUpperCase()) {
    case "AVAILABLE":
      return "Available for viewing";
    case "RESERVED":
      return "Reserved";
    case "SOLD":
      return "No longer available";
    default:
      return null;
  }
}

function SpecRow({ label, value }: { label: string; value: string | number | null | undefined }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="flex items-center justify-between border-b border-brand-ivory/10 pb-3">
      <dt className="text-brand-ivory/55">{label}</dt>
      <dd className="text-brand-ivory">{value}</dd>
    </div>
  );
}

function SkeletonSpecs() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading unit details">
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className="flex items-center justify-between border-b border-brand-ivory/10 pb-3"
        >
          <div className="h-3 w-20 motion-safe:animate-pulse rounded bg-brand-ivory/10" />
          <div className="h-3 w-24 motion-safe:animate-pulse rounded bg-brand-ivory/15" />
        </div>
      ))}
    </div>
  );
}

function PlaceholderSpecs({ hotspot }: { hotspot: RuntimeHotspot }) {
  return (
    <dl className="space-y-3 text-sm">
      <SpecRow label="Availability" value="By private appointment" />
      <SpecRow label="Reference" value={hotspot.unitId ?? "—"} />
    </dl>
  );
}

function UnitSpecs({ unit }: { unit: PublicUnitDetailDto }) {
  const status = formatStatus(unit.status);
  const price = formatPrice(unit.priceAmount, unit.currency);
  const area = unit.areaSqm ? `${unit.areaSqm} m²` : null;
  const baths = unit.bathrooms ? `${unit.bathrooms}` : null;

  return (
    <div className="space-y-5">
      {unit.description ? (
        <p className="text-sm leading-6 text-brand-ivory/70">{unit.description}</p>
      ) : null}

      <dl className="space-y-3 text-sm">
        {status ? <SpecRow label="Status" value={status} /> : null}
        {unit.property ? <SpecRow label="Property" value={unit.property.name} /> : null}
        <SpecRow label="Code" value={unit.code} />
        {unit.bedrooms !== null ? <SpecRow label="Bedrooms" value={unit.bedrooms} /> : null}
        {baths ? <SpecRow label="Bathrooms" value={baths} /> : null}
        {area ? <SpecRow label="Living area" value={area} /> : null}
        {unit.floor !== null ? <SpecRow label="Floor" value={unit.floor} /> : null}
        {unit.building ? <SpecRow label="Building" value={unit.building} /> : null}
        <SpecRow label="Price" value={price} />
      </dl>

      {unit.rooms.length > 0 ? (
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.25em] text-brand-gold">
            Spaces
          </p>
          <ul className="space-y-1.5">
            {unit.rooms.map((room) => (
              <li key={room.id} className="flex items-center justify-between text-sm">
                <span className="text-brand-ivory/80">{room.name}</span>
                {room.areaSqm ? (
                  <span className="text-brand-ivory/45">{room.areaSqm} m²</span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export function UnitOverlay({ slug, hotspot, onClose, onRequestViewing }: UnitOverlayProps) {
  const [state, setState] = useState<FetchState>(
    hotspot.unitId ? { status: "loading" } : { status: "no-id" },
  );

  useEffect(() => {
    if (!hotspot.unitId) {
      setState({ status: "no-id" });
      return;
    }
    let cancelled = false;
    setState({ status: "loading" });
    fetchUnitDetail(slug, hotspot.unitId)
      .then((unit) => {
        if (!cancelled) setState({ status: "done", unit });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [slug, hotspot.unitId]);

  return (
    <OverlayShell eyebrow="Residence" title={hotspot.label} onClose={onClose}>
      {state.status === "loading" && <SkeletonSpecs />}
      {state.status === "error" && <PlaceholderSpecs hotspot={hotspot} />}
      {state.status === "no-id" && (
        <>
          <PlaceholderSpecs hotspot={hotspot} />
          <p className="mt-5 text-sm leading-6 text-brand-ivory/70">
            Full floor plans, finishes, and pricing are shared discreetly with
            qualified guests during a private consultation.
          </p>
        </>
      )}
      {state.status === "done" && <UnitSpecs unit={state.unit} />}

      <button
        type="button"
        onClick={onRequestViewing}
        className="mt-7 w-full rounded-full bg-brand-gold px-6 py-3 text-sm font-semibold text-brand-charcoal transition-opacity hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-ivory"
      >
        Receive personalized details
      </button>
    </OverlayShell>
  );
}
