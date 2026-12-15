import type { z } from "zod";

/**
 * Identifies us to the community APIs we call (MusicBrainz requires a meaningful User-Agent).
 * Set APP_USER_AGENT to include a contact URL or email in production.
 */
export const USER_AGENT = process.env.APP_USER_AGENT || "musicfind/0.1";

export type SourceName = "deezer" | "musicbrainz" | "listenbrainz";

export class UpstreamError extends Error {
  readonly source: SourceName;
  readonly status: number | undefined;

  constructor(source: SourceName, message: string, status?: number, options?: { cause?: unknown }) {
    super(`${source}: ${message}`, options);
    this.name = "UpstreamError";
    this.source = source;
    this.status = status;
  }
}

export type GetJsonOptions = {
  source: SourceName;
  /** Seconds to keep the response in Next's data cache; `false` caches indefinitely; omit for no caching. */
  revalidate?: number | false;
  retries?: number;
  timeoutMs?: number;
};

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Fetches JSON, retries transient failures with backoff, and validates the body with a zod schema. */
export async function getJson<T>(url: string, schema: z.ZodType<T>, options: GetJsonOptions): Promise<T> {
  const { source, revalidate, retries = 2, timeoutMs = 8000 } = options;
  const init: RequestInit & { next?: { revalidate: number | false } } = {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    ...(revalidate === undefined ? { cache: "no-store" } : { next: { revalidate } }),
  };

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) await wait(500 * 2 ** (attempt - 1));
    let response: Response;
    try {
      response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
    } catch (error) {
      lastError = new UpstreamError(source, "network error or timeout", undefined, { cause: error });
      continue;
    }
    if (!response.ok) {
      lastError = new UpstreamError(source, `HTTP ${response.status}`, response.status);
      if (RETRYABLE_STATUS.has(response.status)) continue;
      throw lastError;
    }
    let body: unknown;
    try {
      body = await response.json();
    } catch (error) {
      // e.g. an HTML error page served with 200
      throw new UpstreamError(source, "response was not JSON", response.status, { cause: error });
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      throw new UpstreamError(source, "unexpected response shape", response.status, { cause: parsed.error });
    }
    return parsed.data;
  }
  throw lastError;
}

/**
 * Serialises calls so they start at least `intervalMs` apart (per server process).
 * MusicBrainz allows ~1 request/second per client.
 */
export function createThrottle(intervalMs: number) {
  let next = 0;
  return async function throttle<T>(task: () => Promise<T>): Promise<T> {
    const now = Date.now();
    const startAt = Math.max(now, next);
    next = startAt + intervalMs;
    if (startAt > now) await wait(startAt - now);
    return task();
  };
}
