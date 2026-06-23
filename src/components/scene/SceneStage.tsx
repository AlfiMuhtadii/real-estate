"use client";

import { Component, type ReactNode } from "react";
import dynamic from "next/dynamic";
import type { ShowroomCanvasProps } from "@/components/scene/webgl/ShowroomCanvas";

export type SceneStageProps = ShowroomCanvasProps;

// Client-only: keeps three.js / R3F out of the SSR bundle entirely.
const ShowroomCanvas = dynamic(() => import("@/components/scene/webgl/ShowroomCanvas"), {
  ssr: false,
  loading: () => null,
});

type BoundaryProps = {
  onError: () => void;
  children: ReactNode;
};

/**
 * Catches any renderer/context failure and routes to the static fallback rather
 * than showing a broken canvas (WEBGL_PERFORMANCE_BUDGET.md fail-safe rule).
 */
class CanvasErrorBoundary extends Component<BoundaryProps, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch() {
    this.props.onError();
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * WebGL stage. Mounts the real R3F canvas behind an error boundary while
 * preserving the props contract the showroom relies on. R3F disposes scene
 * resources automatically on unmount; manual listeners are cleaned up by R3F.
 */
export function SceneStage(props: SceneStageProps) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <CanvasErrorBoundary onError={props.onWebglError}>
        <ShowroomCanvas {...props} />
      </CanvasErrorBoundary>
    </div>
  );
}
