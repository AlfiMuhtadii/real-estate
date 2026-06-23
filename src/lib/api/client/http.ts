// Thin typed fetch wrapper that unwraps the shared API response envelope
// (see .context/API_CONTRACT.md). All public API calls go through here so
// error handling and request shaping stay consistent.

export type ApiEnvelope<T> =
  | {
      ok: true;
      data: T;
      error: null;
      requestId: string;
    }
  | {
      ok: false;
      data: null;
      error: {
        code: string;
        message: string;
        details?: Record<string, unknown>;
      };
      requestId: string;
    };

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: Record<string, unknown> | null;
  readonly requestId: string | null;

  constructor(
    message: string,
    options: {
      code: string;
      status: number;
      details?: Record<string, unknown> | null;
      requestId?: string | null;
    },
  ) {
    super(message);
    this.name = "ApiClientError";
    this.code = options.code;
    this.status = options.status;
    this.details = options.details ?? null;
    this.requestId = options.requestId ?? null;
  }
}

function isEnvelope<T>(value: unknown): value is ApiEnvelope<T> {
  return Boolean(value) && typeof value === "object" && "ok" in (value as Record<string, unknown>);
}

export async function requestJson<T>(input: string, init?: RequestInit): Promise<T> {
  let response: Response;

  try {
    response = await fetch(input, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
    });
  } catch (cause) {
    throw new ApiClientError("Network request failed.", {
      code: "NETWORK_ERROR",
      status: 0,
      details: { cause: String(cause) },
    });
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!isEnvelope<T>(body)) {
    throw new ApiClientError("Malformed API response.", {
      code: "MALFORMED_RESPONSE",
      status: response.status,
    });
  }

  if (!body.ok) {
    throw new ApiClientError(body.error.message, {
      code: body.error.code,
      status: response.status,
      details: body.error.details ?? null,
      requestId: body.requestId,
    });
  }

  return body.data;
}
