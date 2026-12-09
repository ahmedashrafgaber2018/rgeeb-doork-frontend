import { env } from "@/lib/env";

/**
 * Typed error normalizing all 7 Doork error shapes (§4.2):
 * - Envelope errors carry `code` (switch UI on `code`, never on `message` or HTTP status alone).
 * - Framework errors (401/403-perm/429/500) carry bare `{ message }` and `code = null`.
 * - A 401 from Doork does NOT guarantee a bad token — it also fires when the identity provider is down (§1.6).
 */
export class DoorkApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly data: unknown;
  readonly retryAfterSec: number | null;

  constructor(opts: { status: number; code: string | null; message: string; data?: unknown; retryAfterSec?: number | null }) {
    super(opts.message);
    this.name = "DoorkApiError";
    this.status = opts.status;
    this.code = opts.code;
    this.data = opts.data ?? null;
    this.retryAfterSec = opts.retryAfterSec ?? null;
  }

  /** True when the message is an untranslated dotted/snake_case key (§4.1, §4.5). */
  get isRawKey(): boolean {
    return /^[a-z][a-z0-9_.]*$/.test(this.message);
  }
}

export interface DoorkFetchOptions extends Omit<RequestInit, "body"> {
  /** Bearer token for `/api/customer/pager/*`. Omit for public `/api/p/*` & `/api/t/*`. */
  token?: string;
  /** UI language ("ar" | "en"). Always sent so messages & validation match the UI (§4.4). */
  lang?: "ar" | "en";
  /** JSON body (serialized automatically). */
  body?: unknown;
  /** Set true for same-origin public calls (`/api/p/*`, `/api/t/*`). Default false (uses `env.doorkApiUrl`). */
  sameOrigin?: boolean;
}

function appendLang(url: string, lang: "ar" | "en"): string {
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}lang=${lang}`;
}

export async function parseDoorkError(res: Response): Promise<DoorkApiError> {
  const retryHeader = res.headers.get("Retry-After");
  const retryAfterSec = retryHeader && /^\d+$/.test(retryHeader) ? Number(retryHeader) : null;

  let payload: Record<string, unknown> | null = null;
  try {
    payload = (await res.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON error body
  }

  const code = typeof payload?.code === "string" ? payload.code : null;
  const message = typeof payload?.message === "string" ? payload.message : `HTTP ${res.status}`;
  return new DoorkApiError({
    status: res.status,
    code,
    message,
    data: payload?.data ?? null,
    retryAfterSec,
  });
}

/**
 * Fetches a Doork endpoint and unwraps Laravel's `{ status: true, message, data }` envelope (§4.1).
 * Never logs the user out automatically on 401 (§1.6) — callers must confirm session via auth backend.
 */
export async function doorkFetch<T>(path: string, options: DoorkFetchOptions = {}): Promise<T> {
  const { token, lang = "en", body, sameOrigin = false, headers: extraHeaders, ...init } = options;
  const base = sameOrigin ? "" : env.doorkApiUrl;
  const url = appendLang(`${base}${path}`, lang);

  const headers = new Headers(extraHeaders);
  headers.set("Accept", "application/json");
  headers.set("Accept-Language", lang);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (body !== undefined) headers.set("Content-Type", "application/json");

  const res = await fetch(url, {
    ...init,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });

  if (!res.ok) {
    throw await parseDoorkError(res);
  }

  const json = (await res.json()) as { status?: boolean; data?: T; message?: string };
  if (json && typeof json === "object" && "data" in json) {
    return json.data as T;
  }
  return json as unknown as T;
}

const DEVICE_STORAGE_KEY = "doork.device.id";

/**
 * Stable per-browser device id sent in `X-Doork-Device` on `/api/p/{token}/join` (§7.1).
 * Must stay strictly under 128 characters or the server silently ignores it.
 */
export function getOrCreateDeviceId(): string {
  if (typeof window === "undefined") return "";
  try {
    const existing = window.localStorage.getItem(DEVICE_STORAGE_KEY);
    if (existing && existing.length <= 128) return existing;
    const next =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(DEVICE_STORAGE_KEY, next);
    return next;
  } catch {
    return `d-${Date.now().toString(36)}`;
  }
}
