"use client";

import { Component, type ReactNode } from "react";

type ModelErrorBoundaryProps = {
  /** Rendered when the FBX fails to load/parse (procedural wireframe). */
  fallback: ReactNode;
  onError?: (error: unknown) => void;
  children: ReactNode;
};

type ModelErrorBoundaryState = {
  failed: boolean;
};

/**
 * Isolates FBX load/parse failures inside the Canvas. On error it renders the
 * procedural wireframe fallback so the showroom never breaks (camera + hotspots
 * keep working). Lives in the WebGL tree, so it must render R3F children only.
 */
export class ModelErrorBoundary extends Component<ModelErrorBoundaryProps, ModelErrorBoundaryState> {
  override state: ModelErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ModelErrorBoundaryState {
    return { failed: true };
  }

  override componentDidCatch(error: unknown) {
    this.props.onError?.(error);
    if (process.env.NODE_ENV !== "production") {
      // eslint-disable-next-line no-console
      console.warn("[showroom] FBX house failed to load; using procedural fallback.", error);
    }
  }

  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
