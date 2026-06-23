export function LoadingState() {
  return (
    <div
      className="flex h-full w-full items-center justify-center"
      style={{ background: "linear-gradient(160deg, #0a0e14 0%, #11161f 100%)" }}
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-5 text-center">
        <p className="text-[10px] font-semibold uppercase tracking-[0.35em] text-brand-gold">
          Gpa The Luxury
        </p>
        <span className="relative flex h-12 w-12 items-center justify-center">
          <span className="absolute inline-flex h-full w-full motion-safe:animate-ping rounded-full bg-brand-teal/30" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-brand-teal" />
        </span>
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-brand-ivory/70">
          Materializing residence…
        </p>
      </div>
    </div>
  );
}
