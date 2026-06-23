"use client";

import { useCallback, useMemo, useRef } from "react";
import { ApiClientError, postInteractionEvent } from "@/lib/api/client";
import type { InteractionEventInput, InteractionEventType } from "@/lib/api/client";
import { getAnonymousId } from "@/lib/scene/anonymousId";

type TrackOptions = {
  payload?: Record<string, unknown>;
  hotspotId?: string | null;
  roomId?: string | null;
  unitId?: string | null;
};

export type EventTracker = {
  anonymousId: string;
  /** Server VisitorSession id from the latest accepted event (used by lead context). */
  getVisitorSessionId: () => string | null;
  track: (eventType: InteractionEventType, options?: TrackOptions) => Promise<void>;
};

/**
 * Fire-and-forget interaction tracking. Failures never block the experience —
 * analytics must never break the showroom. Captures the server VisitorSession
 * id so the lead form can attach `context.visitorSessionId`.
 */
export function useEventTracking(slug: string): EventTracker {
  const anonymousId = useMemo(() => getAnonymousId(), []);
  const visitorSessionIdRef = useRef<string | null>(null);

  const track = useCallback(
    async (eventType: InteractionEventType, options?: TrackOptions) => {
      const input: InteractionEventInput = {
        eventType,
        anonymousId,
        ...(options?.payload ? { payload: options.payload } : {}),
        ...(options?.hotspotId ? { hotspotId: options.hotspotId } : {}),
        ...(options?.roomId ? { roomId: options.roomId } : {}),
        ...(options?.unitId ? { unitId: options.unitId } : {}),
      };

      try {
        const result = await postInteractionEvent(slug, input);
        visitorSessionIdRef.current = result.visitorSessionId;
      } catch (error) {
        // Swallow tracking errors; surface only in dev for debugging.
        if (process.env.NODE_ENV !== "production") {
          const message = error instanceof ApiClientError ? error.message : String(error);
          // eslint-disable-next-line no-console
          console.warn(`[showroom] event "${eventType}" failed: ${message}`);
        }
      }
    },
    [slug, anonymousId],
  );

  return useMemo(
    () => ({
      anonymousId,
      getVisitorSessionId: () => visitorSessionIdRef.current,
      track,
    }),
    [anonymousId, track],
  );
}
