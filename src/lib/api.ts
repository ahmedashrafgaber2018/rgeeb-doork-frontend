import { env } from "@/lib/env";

/** Base URL for authenticated Doork console routes (`/api/customer/pager/*`). Same-origin `/api` in browser avoids CORS. */
export const API_BASE_URL = typeof window !== "undefined" ? "/api" : `${env.doorkApiUrl}/api`;

const TOKEN_STORAGE_KEY = "doork.auth.token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (token) window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    /* ignore */
  }
  if (token) {
    document.cookie = `doork.auth.token=${encodeURIComponent(token)}; path=/; max-age=2592000; samesite=lax`;
  } else {
    document.cookie = "doork.auth.token=; path=/; max-age=0; samesite=lax";
  }
}

function activeLang(): "ar" | "en" {
  if (typeof document !== "undefined" && document.documentElement.lang?.toLowerCase().startsWith("ar")) {
    return "ar";
  }
  return "en";
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly body: unknown;

  constructor(status: number, message: string, body?: unknown, code?: string | null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.code = code ?? (typeof (body as { code?: unknown })?.code === "string" ? (body as { code: string }).code : null);
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

/** Fired on 401 from Doork so AuthContext can verify session against the main backend (§1.6) instead of logging out blindly. */
export const DOORK_AUTH_CHECK_EVENT = "doork:verify-session";

interface RequestOpts {
  params?: Record<string, string | number | boolean | undefined | null>;
  query?: Record<string, string | number | boolean | undefined | null>;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function buildUrl(path: string, params?: RequestOpts["params"]): string {
  const clean = path.startsWith("/api/") ? path.slice(4) : path;
  const base = typeof window !== "undefined" ? `${window.location.origin}/api` : `${env.doorkApiUrl}/api`;
  const url = new URL(`${base}${clean.startsWith("/") ? clean : `/${clean}`}`);
  const lang = activeLang();
  url.searchParams.set("lang", lang);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
    }
  }
  return typeof window !== "undefined" ? `${url.pathname}${url.search}` : url.toString();
}

async function request<T = unknown>(method: string, path: string, body?: unknown, opts?: RequestOpts): Promise<T> {
  const token = getStoredToken();
  const lang = activeLang();
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Language": lang,
    ...(opts?.headers ?? {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(buildUrl(path, opts?.params ?? opts?.query), {
    method,
    headers,
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    signal: opts?.signal,
    cache: "no-store",
  });

  if (!res.ok) {
    let errBody: Record<string, unknown> | null = null;
    try {
      errBody = (await res.json()) as Record<string, unknown>;
    } catch {
      // non-JSON body
    }
    const code = typeof errBody?.code === "string" ? errBody.code : null;
    const msg = typeof errBody?.message === "string" ? errBody.message : `HTTP ${res.status}`;
    if (res.status === 401 && typeof window !== "undefined") {
      // §1.6: Do NOT log out immediately on a Doork 401 — signal AuthContext to check the auth backend.
      window.dispatchEvent(new CustomEvent(DOORK_AUTH_CHECK_EVENT));
    }
    throw new ApiError(res.status, msg, errBody, code);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  get: <T = unknown>(path: string, opts?: RequestOpts) => request<T>("GET", path, undefined, opts),
  post: <T = unknown>(path: string, body?: unknown, opts?: RequestOpts) => request<T>("POST", path, body, opts),
  put: <T = unknown>(path: string, body?: unknown, opts?: RequestOpts) => request<T>("PUT", path, body, opts),
  patch: <T = unknown>(path: string, body?: unknown, opts?: RequestOpts) => request<T>("PATCH", path, body, opts),
  delete: <T = unknown>(path: string, opts?: RequestOpts) => request<T>("DELETE", path, undefined, opts),
};
