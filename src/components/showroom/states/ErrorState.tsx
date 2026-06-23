type ErrorStateProps = {
  message: string;
  onRetry: () => void;
};

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div
      className="flex h-full w-full items-center justify-center px-6"
      style={{ background: "linear-gradient(160deg, #0a0e14 0%, #11161f 100%)" }}
      role="alert"
    >
      <div className="max-w-md text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-brand-gold">
          Showroom unavailable
        </p>
        <h2 className="mt-3 text-xl font-semibold text-brand-ivory">
          We could not load this experience
        </h2>
        <p className="mt-3 text-sm leading-6 text-brand-ivory/65">{message}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-7 rounded-full border border-brand-gold/70 px-6 py-2 text-sm font-medium text-brand-ivory transition-colors hover:bg-brand-gold/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
