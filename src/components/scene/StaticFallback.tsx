"use client";

import type { RuntimeHotspot, SceneRuntimeConfig } from "@/lib/scene/types";

type StaticFallbackProps = {
  scene: SceneRuntimeConfig;
  reason: "no-webgl" | "runtime-error";
  onActivate: (hotspot: RuntimeHotspot) => void;
};

const ACTION_HINT: Record<RuntimeHotspot["actionType"], string> = {
  open_gallery: "View gallery",
  open_unit: "Explore residence",
  open_form: "Request private viewing",
  camera_focus: "Focus view",
};

/**
 * Premium static experience shown when WebGL is unavailable or the context is
 * lost at runtime. Never a broken canvas — hotspots remain fully interactive so
 * the gallery bridge and lead flow still work (WEBGL_PERFORMANCE_BUDGET.md).
 */
export function StaticFallback({ scene, reason, onActivate }: StaticFallbackProps) {
  return (
    <div
      className="absolute inset-0 overflow-y-auto"
      style={{
        background:
          "radial-gradient(circle at 30% 20%, rgba(95,227,255,0.10), transparent 55%), linear-gradient(160deg, #0a0e14 0%, #11161f 100%)",
      }}
    >
      <div className="mx-auto flex min-h-full w-full max-w-4xl flex-col justify-center px-6 py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-brand-gold">
          {scene.name}
        </p>
        <h2 className="mt-3 max-w-2xl text-2xl font-semibold leading-snug text-brand-ivory sm:text-3xl">
          A curated walkthrough of the residence
        </h2>
        <p className="mt-3 max-w-xl text-sm leading-6 text-brand-ivory/70">
          {reason === "no-webgl"
            ? "Your device is viewing the gallery experience. Select a space below to explore in detail."
            : "We have switched to the gallery experience for a smooth viewing. Select a space below to continue."}
        </p>

        <ul className="mt-10 grid gap-3 sm:grid-cols-2">
          {scene.hotspots.map((hotspot) => (
            <li key={hotspot.id}>
              <button
                type="button"
                onClick={() => onActivate(hotspot)}
                className="group flex w-full items-center justify-between rounded-lg border border-brand-ivory/15 bg-white/[0.03] px-5 py-4 text-left transition-colors hover:border-brand-gold/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold"
              >
                <span>
                  <span className="block text-sm font-medium text-brand-ivory">
                    {hotspot.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-brand-ivory/55">
                    {ACTION_HINT[hotspot.actionType]}
                  </span>
                </span>
                <span
                  aria-hidden
                  className="h-2.5 w-2.5 rounded-full motion-safe:transition-transform group-hover:scale-125"
                  style={{ backgroundColor: hotspot.glow.color }}
                />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
