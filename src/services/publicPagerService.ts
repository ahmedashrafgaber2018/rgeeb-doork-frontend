/**
 * Doork (دورك) QR Pager — PUBLIC API (`/api/p/{token}`, `/api/t/{code}`), backend brief §4.
 *
 * Deliberately a plain `fetch` layer: the customer pages (`/p`, `/t`, `/board`) run without a login, so this file
 * must NOT import `@/lib/api` (auth cookie, 401 redirect, token storage). Mirrors the `/display/[token]` kiosk:
 * in the browser we always go through the Next.js `/api` rewrite; on the server we hit the backend directly.
 */
import { endpoints } from "@/lib/endpoints";
import type {
  NowResponse,
  PublicBoard,
  PublicBranch,
  PublicFindResult,
  PublicTicket,
  SubscribeInput,
  SubscribeResult,
} from "@/types/pager";

/** Same resolution rule as `API_BASE_URL`, re-declared so nothing auth-related is imported. */
export function publicApiBase(): string {
  if (typeof window !== "undefined") return "/api";
  const host = (
    process.env.DOORK_API_URL ||
    process.env.NEXT_PUBLIC_DOORK_API_URL ||
    "https://doork.dev.rgeeb.com"
  ).replace(/\/+$/, "");
  return `${host}/api`;
}

/** Backend message keys the public pages branch on (backend brief §8). */
export type PublicPagerErrorKey =
  | "pager_not_found"
  | "pager_order_not_found"
  | "pager_branch_disabled"
  | "pager_ticket_closed"
  | "pager_invalid_transition"
  | "pager_consent_required"
  | "pager_channel_disabled"
  | "rate_limited"
  | "network_error"
  | string;

export class PublicPagerError extends Error {
  status: number;
  /** Backend message key (e.g. `pager_order_not_found`, `doork_queue_full`), or `network_error` / `rate_limited`. */
  messageKey: PublicPagerErrorKey;
  code: PublicPagerErrorKey;
  body: unknown;

  constructor(
    statusOrCode: number | PublicPagerErrorKey,
    keyOrMessage: PublicPagerErrorKey,
    bodyOrStatus?: unknown,
  ) {
    const isFirstNumber = typeof statusOrCode === "number";
    const status = isFirstNumber
      ? statusOrCode
      : typeof bodyOrStatus === "number"
        ? bodyOrStatus
        : 400;
    const messageKey = isFirstNumber ? keyOrMessage : statusOrCode;
    super(isFirstNumber ? messageKey : keyOrMessage || messageKey);
    this.name = "PublicPagerError";
    this.status = status;
    this.messageKey = messageKey;
    this.code = messageKey;
    this.body = isFirstNumber ? bodyOrStatus : undefined;
    Object.setPrototypeOf(this, PublicPagerError.prototype);
  }
}

export function isPublicPagerError(e: unknown): e is PublicPagerError {
  return e instanceof PublicPagerError;
}

type Envelope = {
  status?: unknown;
  message?: unknown;
  data?: unknown;
  code?: unknown;
  error?: unknown;
};

/** A backend message KEY (`pager_order_not_found`), as opposed to its localised text ("ما لقينا الطلب…"). */
const KEY_RE = /^[a-z][a-z0-9_.]*$/;

/**
 * Backend §8: 4xx bodies carry `message` — which the locale middleware may already have TRANSLATED. Only a
 * key-looking value is used; a translated sentence falls back to the status code so the pages still branch
 * correctly (404 → not found, 409 → closed, 422 → validation).
 */
function extractKey(body: unknown, status: number): PublicPagerErrorKey {
  if (status === 429) return "rate_limited";
  if (body && typeof body === "object") {
    const b = body as Envelope & Record<string, unknown>;
    for (const k of ["code", "error_code", "key", "error", "message"]) {
      const v = b[k];
      if (typeof v === "string" && KEY_RE.test(v)) return v;
    }
  }
  if (status === 404) return "pager_not_found";
  if (status === 409) return "pager_ticket_closed";
  if (status === 422) return "validation_error";
  return `http_${status}`;
}

function unwrapData<T>(json: unknown): T {
  if (json && typeof json === "object" && "data" in (json as Envelope)) {
    return (json as Envelope).data as T;
  }
  return json as T;
}

/** Returned by `request()` for an HTTP 304 (only when `init.etag` was sent). */
export const NOT_MODIFIED: unique symbol = Symbol("doork.not_modified");
/** Optional response header the backend may set on a 304 to carry the §4a-3 stop signal (no body on 304). */
const STOP_HEADER = "x-pager-stop";

async function request<T>(
  path: string,
  init: {
    method?: "GET" | "POST";
    body?: unknown;
    query?: Record<string, string | number | undefined>;
    /** Sent as `If-None-Match: "<etag>"`; a 304 answer resolves to `NOT_MODIFIED` (with `.stop` read from a header). */
    etag?: string | number | null;
  } = {},
): Promise<T | { [NOT_MODIFIED]: true; stop: boolean }> {
  const cleanPath = path.startsWith("/api/") ? path.slice(4) : path;
  let url = `${publicApiBase()}${cleanPath}`;
  if (init.query) {
    const qs = Object.entries(init.query)
      .filter(([, v]) => v !== undefined && v !== null && v !== "")
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
      .join("&");
    if (qs) url += `?${qs}`;
  }

  let res: Response;
  try {
    res = await fetch(url, {
      method: init.method ?? "GET",
      cache: "no-store",
      credentials: "omit",
      headers: {
        Accept: "application/json",
        ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(init.etag !== undefined && init.etag !== null && init.etag !== ""
          ? { "If-None-Match": `"${String(init.etag).replace(/"/g, "")}"` }
          : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch (e) {
    throw new PublicPagerError(0, "network_error", e);
  }

  if (res.status === 304 && init.etag !== undefined) {
    return {
      [NOT_MODIFIED]: true,
      stop: res.headers.get(STOP_HEADER) === "1" || res.headers.get(STOP_HEADER) === "true",
    };
  }

  const text = await res.text();
  let json: unknown = undefined;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
  }

  if (!res.ok) throw new PublicPagerError(res.status, extractKey(json, res.status), json);
  // 2xx but body declares failure (same convention the main api client honours)
  if (json && typeof json === "object" && (json as Envelope).status === false) {
    throw new PublicPagerError(res.status, extractKey(json, res.status), json);
  }
  return unwrapData<T>(json);
}

function asNow<T>(data: unknown, sentVersion: number | string | undefined): NowResponse<T> {
  if (data && typeof data === "object" && NOT_MODIFIED in (data as object)) {
    const r = data as { stop: boolean };
    return { unchanged: true, version: sentVersion ?? "", ...(r.stop ? { stop: true } : {}) };
  }
  if (data && typeof data === "object" && (data as { unchanged?: unknown }).unchanged === true) {
    const d = data as { version: number | string; stop?: unknown };
    return { unchanged: true, version: d.version, ...(d.stop === true ? { stop: true } : {}) };
  }
  return data as T; // full payload — `stop` (if any) rides on the resource itself
}

// ── /api/p/{token} ────────────────────────────────────────────────────────

/** Branch card for the entry page. 404 `pager_not_found`; `enabled:false` when the branch paused the service. */
export function fetchPublicBranch(token: string): Promise<PublicBranch> {
  return request<PublicBranch>(endpoints.publicPager.branch(token)) as Promise<PublicBranch>;
}

/**
 * `POST find {order_no}` → `{code, ticket_url}` for today's ticket (creates a `customer` ticket when the branch
 * allows it). 404 `pager_order_not_found` otherwise; 404 `pager_branch_disabled` when paused.
 */
export function findPublicTicket(token: string, orderNo: string): Promise<PublicFindResult> {
  return request<PublicFindResult>(endpoints.publicPager.find(token), {
    method: "POST",
    body: { order_no: orderNo.trim().toUpperCase() },
  }) as Promise<PublicFindResult>;
}

/**
 * TV board. `version` is a string etag — pass the last one back (both `?version=` and `If-None-Match`);
 * `{unchanged:true}` (or HTTP 304) when nothing moved. `stop:true` (§4a-3) → stop the loop.
 */
export async function fetchPublicBoard(
  token: string,
  version?: string,
): Promise<NowResponse<PublicBoard>> {
  const data = await request<unknown>(endpoints.publicPager.board(token), {
    query: { version },
    etag: version,
  });
  return asNow<PublicBoard>(data, version);
}

// ── /api/t/{code} ─────────────────────────────────────────────────────────

/** Full public ticket (first load). 404 `pager_not_found`. */
export function fetchPublicTicket(code: string): Promise<PublicTicket> {
  return request<PublicTicket>(endpoints.publicPager.ticket(code)) as Promise<PublicTicket>;
}

/**
 * Poll every `poll_sec`: `{version, unchanged:true}` (or HTTP 304 via `If-None-Match`) when equal, else the full
 * ticket. Either form may carry `stop:true` (§4a-3). 429 → `rate_limited`.
 */
export async function fetchPublicTicketNow(
  code: string,
  version: number,
): Promise<NowResponse<PublicTicket>> {
  const data = await request<unknown>(endpoints.publicPager.now(code), {
    query: { version },
    etag: version,
  });
  return asNow<PublicTicket>(data, version);
}

/** `POST subscribe` — push subscription or phone, `consent:true` required (422 `pager_consent_required`). */
export function subscribePublicTicket(
  code: string,
  input: SubscribeInput,
): Promise<SubscribeResult> {
  return request<SubscribeResult>(endpoints.publicPager.subscribe(code), {
    method: "POST",
    body: input,
  }) as Promise<SubscribeResult>;
}

/** `POST picked-up` → ticket with status `served` (only from `ready`; otherwise 409 / 422). */
export function publicPickedUp(code: string): Promise<PublicTicket> {
  return request<PublicTicket>(endpoints.publicPager.pickedUp(code), {
    method: "POST",
  }) as Promise<PublicTicket>;
}

/** `POST /api/t/{code}/leave` → visitor leaves the queue while `received`. */
export function leavePublicTicket(code: string): Promise<PublicTicket> {
  return request<PublicTicket>(endpoints.publicPager.leave(code), {
    method: "POST",
  }) as Promise<PublicTicket>;
}

/** `POST /api/t/{code}/rate {stars}` → visitor rates 1..5 stars after `served`. */
export function ratePublicTicket(code: string, stars: number): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>(endpoints.publicPager.rate(code), {
    method: "POST",
    body: { stars, rating: stars },
  }) as Promise<{ ok: boolean }>;
}
