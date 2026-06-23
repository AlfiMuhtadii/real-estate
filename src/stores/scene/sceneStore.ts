import { useSyncExternalStore } from "react";
import type { SceneCapabilities } from "@/lib/scene/capabilities";
import type { RuntimeHotspot, SceneRuntimeConfig } from "@/lib/scene/types";

// Minimal dependency-free external store (zustand is not an installed dependency).
// Backed by React's `useSyncExternalStore` for concurrent-safe subscriptions.

export type SceneStatus = "idle" | "loading" | "ready" | "error";

export type ActiveOverlay =
  | { kind: "none" }
  | { kind: "gallery"; hotspot: RuntimeHotspot }
  | { kind: "unit"; hotspot: RuntimeHotspot }
  | { kind: "form"; hotspot: RuntimeHotspot | null };

export type SceneState = {
  status: SceneStatus;
  scene: SceneRuntimeConfig | null;
  error: string | null;
  capabilities: SceneCapabilities | null;
  /** True when the WebGL path is unavailable and the static fallback is shown. */
  usingFallback: boolean;
  activeHotspotId: string | null;
  focusHotspotId: string | null;
  overlay: ActiveOverlay;
};

const initialState: SceneState = {
  status: "idle",
  scene: null,
  error: null,
  capabilities: null,
  usingFallback: false,
  activeHotspotId: null,
  focusHotspotId: null,
  overlay: { kind: "none" },
};

function createSceneStore() {
  let state: SceneState = initialState;
  const listeners = new Set<() => void>();

  function emit() {
    for (const listener of listeners) {
      listener();
    }
  }

  function setState(patch: Partial<SceneState>) {
    state = { ...state, ...patch };
    emit();
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setCapabilities(capabilities: SceneCapabilities) {
      setState({
        capabilities,
        usingFallback: !capabilities.webglAvailable,
      });
    },
    startLoading() {
      setState({ status: "loading", error: null });
    },
    setScene(scene: SceneRuntimeConfig) {
      setState({ status: "ready", scene, error: null });
    },
    setError(message: string) {
      setState({ status: "error", error: message });
    },
    /** Forces the static fallback (e.g. WebGL context lost at runtime). */
    triggerFallback() {
      setState({ usingFallback: true });
    },
    setActiveHotspot(id: string | null) {
      setState({ activeHotspotId: id });
    },
    focusHotspot(id: string | null) {
      setState({ focusHotspotId: id });
    },
    openOverlay(overlay: ActiveOverlay) {
      setState({ overlay });
    },
    closeOverlay() {
      setState({ overlay: { kind: "none" } });
    },
    reset() {
      state = initialState;
      emit();
    },
  };
}

export type SceneStore = ReturnType<typeof createSceneStore>;

export const sceneStore: SceneStore = createSceneStore();

export function useSceneState<T>(selector: (state: SceneState) => T): T {
  return useSyncExternalStore(
    sceneStore.subscribe,
    () => selector(sceneStore.getState()),
    () => selector(initialState),
  );
}
