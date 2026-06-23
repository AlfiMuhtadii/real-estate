// Stable per-visitor anonymous id used to correlate interaction events into a
// VisitorSession server-side. Privacy-conscious: random UUID only, no PII.

const STORAGE_KEY = "gpa.showroom.anonymousId";

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `anon-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Returns a persistent anonymous id, falling back to an in-memory id when storage is unavailable. */
export function getAnonymousId(): string {
  if (typeof window === "undefined") {
    return createId();
  }

  try {
    const existing = window.localStorage.getItem(STORAGE_KEY);
    if (existing) {
      return existing;
    }
    const created = createId();
    window.localStorage.setItem(STORAGE_KEY, created);
    return created;
  } catch {
    return createId();
  }
}
