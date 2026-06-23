"use client";

import { useCallback, useEffect, useState } from "react";
import { SceneStage } from "@/components/scene/SceneStage";
import { StaticFallback } from "@/components/scene/StaticFallback";
import { GalleryOverlay } from "@/components/showroom/overlays/GalleryOverlay";
import { LeadFormOverlay } from "@/components/showroom/overlays/LeadFormOverlay";
import { UnitOverlay } from "@/components/showroom/overlays/UnitOverlay";
import { ErrorState } from "@/components/showroom/states/ErrorState";
import { LoadingState } from "@/components/showroom/states/LoadingState";
import { useEventTracking } from "@/components/showroom/useEventTracking";
import { ApiClientError, fetchScenePayload } from "@/lib/api/client";
import { adaptScenePayload } from "@/lib/scene/adapter";
import { detectCapabilities } from "@/lib/scene/capabilities";
import type { RuntimeHotspot } from "@/lib/scene/types";
import { sceneStore, useSceneState } from "@/stores/scene/sceneStore";

type ShowroomProps = {
  slug: string;
};

export function Showroom({ slug }: ShowroomProps) {
  const status = useSceneState((state) => state.status);
  const scene = useSceneState((state) => state.scene);
  const error = useSceneState((state) => state.error);
  const capabilities = useSceneState((state) => state.capabilities);
  const usingFallback = useSceneState((state) => state.usingFallback);
  const overlay = useSceneState((state) => state.overlay);
  const activeHotspotId = useSceneState((state) => state.activeHotspotId);
  const focusHotspotId = useSceneState((state) => state.focusHotspotId);

  const tracker = useEventTracking(slug);
  const [reloadKey, setReloadKey] = useState(0);

  // Capability detection + scene load.
  useEffect(() => {
    let cancelled = false;
    sceneStore.setCapabilities(detectCapabilities());
    sceneStore.startLoading();

    fetchScenePayload(slug)
      .then((payload) => {
        if (cancelled) {
          return;
        }
        const runtime = adaptScenePayload(payload);
        sceneStore.setScene(runtime);
        void tracker.track("scene_loaded", { payload: { sceneConfigId: runtime.id } });
      })
      .catch((cause: unknown) => {
        if (cancelled) {
          return;
        }
        const message =
          cause instanceof ApiClientError
            ? cause.message
            : "Please check your connection and try again.";
        sceneStore.setError(message);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, reloadKey, tracker]);

  // Keep reduced-motion preference live.
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => sceneStore.setCapabilities(detectCapabilities());
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const closeOverlay = useCallback(() => {
    sceneStore.closeOverlay();
    sceneStore.focusHotspot(null);
    sceneStore.setActiveHotspot(null);
  }, []);

  const handleActivate = useCallback(
    (hotspot: RuntimeHotspot) => {
      sceneStore.setActiveHotspot(hotspot.id);
      sceneStore.focusHotspot(hotspot.id);
      void tracker.track("hotspot_clicked", {
        hotspotId: hotspot.id,
        roomId: hotspot.roomId,
        unitId: hotspot.unitId,
        payload: { label: hotspot.label, actionType: hotspot.actionType },
      });

      switch (hotspot.actionType) {
        case "open_gallery":
          sceneStore.openOverlay({ kind: "gallery", hotspot });
          void tracker.track("gallery_opened", { hotspotId: hotspot.id, roomId: hotspot.roomId });
          break;
        case "open_unit":
          sceneStore.openOverlay({ kind: "unit", hotspot });
          void tracker.track("unit_viewed", { hotspotId: hotspot.id, unitId: hotspot.unitId });
          break;
        case "open_form":
          sceneStore.openOverlay({ kind: "form", hotspot });
          break;
        case "camera_focus":
          sceneStore.openOverlay({ kind: "none" });
          break;
      }
    },
    [tracker],
  );

  const handleHover = useCallback((hotspot: RuntimeHotspot | null) => {
    sceneStore.setActiveHotspot(hotspot?.id ?? null);
  }, []);

  const handleRequestViewing = useCallback((hotspot: RuntimeHotspot | null) => {
    sceneStore.openOverlay({ kind: "form", hotspot });
  }, []);

  const handleWebglError = useCallback(() => {
    sceneStore.triggerFallback();
  }, []);

  if (status === "error") {
    return (
      <div className="relative h-screen w-screen">
        <ErrorState
          message={error ?? "Unknown error."}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      </div>
    );
  }

  if (status !== "ready" || !scene || !capabilities) {
    return (
      <div className="relative h-screen w-screen">
        <LoadingState />
      </div>
    );
  }

  const showFallback = usingFallback || !capabilities.webglAvailable;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0a0e14] text-brand-ivory">
      {showFallback ? (
        <StaticFallback
          scene={scene}
          reason={capabilities.webglAvailable ? "runtime-error" : "no-webgl"}
          onActivate={handleActivate}
        />
      ) : (
        <SceneStage
          scene={scene}
          reducedMotion={capabilities.reducedMotion}
          deviceClass={capabilities.deviceClass}
          activeHotspotId={activeHotspotId}
          focusHotspotId={focusHotspotId}
          onActivate={handleActivate}
          onHover={handleHover}
          onWebglError={handleWebglError}
        />
      )}

      {/* Quiet brand header */}
      <header className="pointer-events-none absolute left-0 top-0 p-6 sm:p-8 motion-safe:animate-fade-in">
        <p className="text-[10px] font-semibold uppercase tracking-[0.35em] text-brand-gold">
          Gpa The Luxury
        </p>
        <h1 className="mt-1 text-lg font-semibold text-brand-ivory/95">{scene.name}</h1>
      </header>

      {/* Low-noise persistent CTA */}
      {overlay.kind === "none" ? (
        <div
          className="absolute bottom-0 left-0 right-0 flex justify-center p-6 sm:justify-end sm:p-8 motion-safe:animate-fade-in"
          style={{ animationDelay: "300ms" }}
        >
          <button
            type="button"
            onClick={() => handleRequestViewing(null)}
            className="rounded-full border border-brand-gold/70 bg-black/30 px-6 py-3 text-sm font-medium text-brand-ivory backdrop-blur-sm transition-colors hover:bg-brand-gold/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold"
          >
            Request a private viewing
          </button>
        </div>
      ) : null}

      {overlay.kind === "gallery" ? (
        <GalleryOverlay
          slug={slug}
          hotspot={overlay.hotspot}
          onClose={closeOverlay}
          onRequestViewing={() => handleRequestViewing(overlay.hotspot)}
        />
      ) : null}

      {overlay.kind === "unit" ? (
        <UnitOverlay
          slug={slug}
          hotspot={overlay.hotspot}
          onClose={closeOverlay}
          onRequestViewing={() => handleRequestViewing(overlay.hotspot)}
        />
      ) : null}

      {overlay.kind === "form" ? (
        <LeadFormOverlay
          slug={slug}
          hotspot={overlay.hotspot}
          visitorSessionId={tracker.getVisitorSessionId()}
          onClose={closeOverlay}
          onSubmitted={() =>
            void tracker.track("lead_submitted", {
              ...(overlay.hotspot ? { hotspotId: overlay.hotspot.id } : {}),
            })
          }
        />
      ) : null}
    </div>
  );
}
