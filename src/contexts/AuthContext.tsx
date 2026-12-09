"use client";

import * as React from "react";
import type { LoginResult, LoginValues, VerifyResult } from "@ahmedashrafgaber2018/ui";
import { DOORK_AUTH_CHECK_EVENT, getStoredToken, setStoredToken } from "@/lib/api";
import { env } from "@/lib/env";

export interface DoorkUser {
  id: number | string;
  name: string;
  email?: string;
  branchId?: number | null;
  permissions: string[];
  isSuperAdmin?: boolean;
  doorkOnly?: boolean;
}

interface AuthContextValue {
  user: DoorkUser | null;
  token: string | null;
  isLoading: boolean;
  login: (values: LoginValues) => Promise<LoginResult>;
  verify2fa: (args: { challenge: string; code: string; remember: boolean }) => Promise<VerifyResult>;
  forgotPassword: (email: string) => Promise<{ status: "ok" } | { status: "error"; message?: string }>;
  resetPassword: (values: { token: string; email?: string; password: string; passwordConfirmation: string }) => Promise<
    { status: "ok" } | { status: "error"; message?: string }
  >;
  logout: () => void;
}

const USER_STORAGE_KEY = "doork.auth.user";
const AuthContext = React.createContext<AuthContextValue | null>(null);

function readStoredUser(): DoorkUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as DoorkUser) : null;
  } catch {
    return null;
  }
}

function writeStoredUser(user: DoorkUser | null) {
  if (typeof window === "undefined") return;
  try {
    if (user) window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    else window.localStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

function authUrl(path: string): string {
  // Browser calls same-origin `/api/*` (proxied by next.config.mjs to AUTH_API_URL) to avoid CORS.
  if (typeof window !== "undefined") return `/api${path}`;
  const base = env.authApiUrl || "https://front.d2.rgeeb.com";
  return `${base}/api${path}`;
}

function extractUser(data: Record<string, unknown>): DoorkUser {
  const u = (data.user as Record<string, unknown> | undefined) ?? data;
  const perms = Array.isArray(u.permissions)
    ? (u.permissions as unknown[]).filter((p): p is string => typeof p === "string")
    : ["pager.read", "pager.operate", "pager.manage"];
  const name =
    (typeof u.name === "string" && u.name) ||
    (typeof u.name_en === "string" && u.name_en) ||
    (typeof u.name_ar === "string" && u.name_ar) ||
    (typeof u.email === "string" ? u.email : "User");
  return {
    id: (u.id as number | string) ?? 0,
    name,
    email: typeof u.email === "string" ? u.email : undefined,
    branchId: typeof u.branch_id === "number" ? u.branch_id : null,
    permissions: perms,
    isSuperAdmin: u.main_admin === true || u.type === "admin",
    doorkOnly: (data.client as { doork_only?: boolean } | undefined)?.doork_only === true,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = React.useState<string | null>(null);
  const [user, setUser] = React.useState<DoorkUser | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const verifyingRef = React.useRef(false);

  React.useEffect(() => {
    setToken(getStoredToken());
    setUser(readStoredUser());
    setIsLoading(false);
  }, []);

  const logout = React.useCallback(() => {
    setStoredToken(null);
    writeStoredUser(null);
    setToken(null);
    setUser(null);
  }, []);

  // §1.6: On a 401 from Doork, confirm against the auth backend before logging out.
  // Only log out if the auth backend explicitly answers 401; ignore 5xx / network outages.
  React.useEffect(() => {
    const onVerify = async () => {
      const current = getStoredToken();
      if (!current || verifyingRef.current) return;
      verifyingRef.current = true;
      try {
        const res = await fetch(authUrl("/customer/profile"), {
          headers: { Authorization: `Bearer ${current}`, Accept: "application/json" },
          cache: "no-store",
        });
        if (res.status === 401) {
          logout();
          window.location.href = "/login";
        }
      } catch {
        // Network error / auth provider outage — keep session intact (§1.6)
      } finally {
        verifyingRef.current = false;
      }
    };
    window.addEventListener(DOORK_AUTH_CHECK_EVENT, onVerify);
    return () => window.removeEventListener(DOORK_AUTH_CHECK_EVENT, onVerify);
  }, [logout]);

  const login = React.useCallback(async ({ email, password, remember }: LoginValues): Promise<LoginResult> => {
    const res = await fetch(authUrl("/login"), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email, password, remember_me: remember }),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      return { status: "error", message: typeof json.message === "string" ? json.message : "Sign in failed" };
    }
    const data = (json.data as Record<string, unknown> | undefined) ?? json;
    if (data.requires_2fa || data.requires2fa) {
      return {
        status: "2fa",
        challenge: String(data.challenge_token ?? data.challengeToken ?? ""),
        sentTo: typeof data.sent_to === "string" ? data.sent_to : undefined,
      };
    }
    const accessToken = String(data.token ?? data.access_token ?? json.token ?? json.access_token ?? "");
    if (!accessToken) return { status: "error", message: "Missing token from auth server" };
    const nextUser = extractUser(data);
    setStoredToken(accessToken);
    writeStoredUser(nextUser);
    setToken(accessToken);
    setUser(nextUser);
    return { status: "ok" };
  }, []);

  const verify2fa = React.useCallback(
    async ({ challenge, code, remember }: { challenge: string; code: string; remember: boolean }): Promise<VerifyResult> => {
      const res = await fetch(authUrl("/login/2fa"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ challenge_token: challenge, code, remember_me: remember }),
      });
      const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        const msg = typeof json.message === "string" ? json.message : "Invalid code";
        if (msg.includes("expired")) return { status: "expired", message: msg };
        return { status: "error", message: msg };
      }
      const data = (json.data as Record<string, unknown> | undefined) ?? json;
      const accessToken = String(data.token ?? data.access_token ?? "");
      if (!accessToken) return { status: "error", message: "Missing token from auth server" };
      const nextUser = extractUser(data);
      setStoredToken(accessToken);
      writeStoredUser(nextUser);
      setToken(accessToken);
      setUser(nextUser);
      return { status: "ok" };
    },
    [],
  );

  const forgotPassword = React.useCallback(async (email: string) => {
    const res = await fetch(authUrl("/password/request-reset"), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email }),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) return { status: "error" as const, message: typeof json.message === "string" ? json.message : undefined };
    return { status: "ok" as const };
  }, []);

  const resetPassword = React.useCallback(
    async (values: { token: string; email?: string; password: string; passwordConfirmation: string }) => {
      const res = await fetch(authUrl("/password/reset"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          token: values.token,
          email: values.email,
          password: values.password,
          password_confirmation: values.passwordConfirmation,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) return { status: "error" as const, message: typeof json.message === "string" ? json.message : undefined };
      return { status: "ok" as const };
    },
    [],
  );

  const value = React.useMemo<AuthContextValue>(
    () => ({ user, token, isLoading, login, verify2fa, forgotPassword, resetPassword, logout }),
    [user, token, isLoading, login, verify2fa, forgotPassword, resetPassword, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
