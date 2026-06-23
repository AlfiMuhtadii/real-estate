"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

type OverlayShellProps = {
  title: string;
  eyebrow: string;
  onClose: () => void;
  children: ReactNode;
};

const FOCUSABLE =
  'a[href], button:not([disabled]):not([tabindex="-1"]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Quiet-luxury side panel that floats above the canvas.
 * Slides in from the right on open; backdrop fades in simultaneously.
 *
 * Accessibility:
 * - role="dialog" aria-modal="true" aria-labelledby tied to the h2 heading
 * - Focus moves to the panel on mount; returns to caller on close is a caller responsibility
 * - Tab cycles within the dialog (focus trap); Shift+Tab cycles backwards
 * - Escape closes the dialog (window-level listener so it fires even if focus somehow escapes)
 * - Backdrop scrim is click-to-close only (tabIndex={-1}); not in the keyboard tab order
 */
export function OverlayShell({ title, eyebrow, onClose, children }: OverlayShellProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const headingId = useId();

  const [reduceMotion] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [entered, setEntered] = useState(reduceMotion);

  // Entrance animation trigger (skipped when OS prefers reduced motion).
  useEffect(() => {
    if (reduceMotion) return;
    const raf = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(raf);
  }, [reduceMotion]);

  // Focus management + keyboard handling.
  useEffect(() => {
    panelRef.current?.focus();

    // Escape: on window so it fires even if focus somehow slips out of the trap.
    const onWindowKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onWindowKey);

    // Tab focus trap: cycle within the overlay container.
    const outer = outerRef.current;
    const onContainerKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const focusable = Array.from(outer?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    outer?.addEventListener("keydown", onContainerKey);

    return () => {
      window.removeEventListener("keydown", onWindowKey);
      outer?.removeEventListener("keydown", onContainerKey);
    };
  }, [onClose]);

  return (
    <div ref={outerRef} className="absolute inset-0 z-20 flex justify-end">
      {/* Backdrop — click to close; aria-hidden + tabIndex={-1} keeps it out of
           keyboard/AT flows; aria-label kept for E2E selector compatibility */}
      <button
        type="button"
        aria-label="Close panel"
        aria-hidden="true"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/40 backdrop-blur-[2px]"
        style={{
          opacity: entered ? 1 : 0,
          transition: reduceMotion ? undefined : "opacity 250ms ease",
        }}
      />

      {/* Panel — slides in from right; aria-labelledby ties to the visible h2 heading */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        tabIndex={-1}
        className="relative flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-brand-ivory/10 bg-[#0c1018]/95 px-7 py-8 shadow-2xl outline-none"
        style={{
          transform: entered ? "translateX(0)" : "translateX(100%)",
          transition: reduceMotion ? undefined : "transform 380ms cubic-bezier(0.16, 1, 0.3, 1)",
          willChange: reduceMotion ? undefined : "transform",
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-brand-gold">
              {eyebrow}
            </p>
            <h2
              id={headingId}
              className="mt-2 text-xl font-semibold text-brand-ivory"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full border border-brand-ivory/20 px-3 py-1 text-sm text-brand-ivory/80 transition-colors hover:border-brand-ivory/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold"
          >
            Close
          </button>
        </div>
        <div className="mt-7 flex-1">{children}</div>
      </div>
    </div>
  );
}
