/**
 * Doork (دورك) — pure helpers for the public ticket / entry / board pages (frontend brief A3–A5).
 * No React, no DOM access at module level — everything here is unit-tested in
 * `__tests__/views/public/pager/ticketStatus.test.ts`.
 */
import {
  isClosedStatus,
  type PagerMode,
  type PagerStatus,
  type PublicBoardRecent,
  type PublicTicket,
} from "@/types/pager";
import type { PublicPagerErrorKey } from "@/services/publicPagerService";

export type PublicLang = "ar" | "en";

/** localStorage keys shared by the three public pages. */
export const LANG_STORAGE_KEY = "doork:lang";
export const LAST_TICKET_STORAGE_KEY = "doork:last";

/** Poll cadence (A3): 3 s while visible, 15 s when hidden; stop 5 min after the ticket is closed. */
export const POLL_VISIBLE_MS = 3_000;
export const POLL_HIDDEN_MS = 15_000;
export const POLL_STOP_AFTER_CLOSE_MS = 5 * 60_000;
/** Client-side hard cap (§4a): never poll a ticket older than 2 hours, whatever the server says. */
export const POLL_MAX_TICKET_AGE_MS = 2 * 60 * 60_000;
/** Consecutive `/now` failures before the amber offline banner. */
export const OFFLINE_AFTER_FAILURES = 3;
/** Board: newly ready numbers pulse for this long (A5). */
export const BOARD_PULSE_MS = 10_000;
export const BOARD_POLL_MS = 3_000;

/** Vibration pattern of the READY state (A3 §5). */
export const READY_VIBRATION: number[] = [300, 100, 300, 100, 600];

// ── status bar ─────────────────────────────────────────────────────────────

/**
 * 3-step bar `استلمنا · بالتحضير · جاهز` (pager) or `بالانتظار · دورك الآن · جاري خدمتك` (queue) → active step index (1-based).
 */
export function stepIndexFor(status: PagerStatus | string, mode: PagerMode = "pager"): 1 | 2 | 3 {
  if (mode === "queue") {
    if (status === "received") return 1;
    if (status === "ready") return 2;
    return 3;
  }
  if (status === "received") return 1;
  if (status === "preparing") return 2;
  return 3;
}

export function stepsFor(mode: PagerMode): PagerStatus[] {
  return mode === "queue" ? ["received", "ready", "serving"] : ["received", "preparing", "ready"];
}

export function stepLabelKey(mode: PagerMode, s: PagerStatus): string {
  if (mode === "queue") {
    return (
      {
        received: "pager.public.q.waiting",
        ready: "pager.public.q.yourTurn",
        serving: "pager.public.q.serving",
      }[s as "received"] ?? ""
    );
  }
  return (
    {
      received: "pager.public.received",
      preparing: "pager.public.preparing",
      ready: "pager.public.ready",
    }[s as "received"] ?? ""
  );
}

export function etaMinutes(etaSec: number | null | undefined): number | null {
  return etaSec == null ? null : Math.max(1, Math.round(etaSec / 60)); // never "0 minutes"
}

export type TicketUi = {
  /** Notify card (push / phone) is shown only while the order is still being made. */
  showNotify: boolean;
  /** Full-screen "طلبك جاهز" panel + "استلمت" button. */
  isReady: boolean;
  /** served / no_show / cancelled. */
  isClosed: boolean;
  /** Closed-state copy key under `pager.public.*` (null while open). */
  closedKey: "servedLine" | "noShow" | "cancelled" | null;
  /** Keep polling? (false only once closed — the hook adds the 5-minute grace). */
  shouldPoll: boolean;
};

/** What the ticket page is allowed to show for a status (A3 §4–§6). */
export function uiForStatus(status: PagerStatus | string): TicketUi {
  const isClosed = isClosedStatus(status);
  const isReady = status === "ready";
  const closedKey: TicketUi["closedKey"] =
    status === "served" ? "servedLine" : status === "no_show" ? "noShow" : status === "cancelled" ? "cancelled" : null;
  return {
    showNotify: !isReady && !isClosed,
    isReady,
    isClosed,
    closedKey,
    shouldPoll: !isClosed,
  };
}

// ── ETA ───────────────────────────────────────────────────────────────────

/** Parse an ISO timestamp from the API; `NaN` when missing / invalid. */
export function parseIso(ts: string | null | undefined): number {
  if (!ts) return NaN;
  const ms = new Date(ts).getTime();
  return Number.isFinite(ms) ? ms : NaN;
}

/**
 * Minutes left until `created_at + eta_min`, rounded UP, never negative.
 * Returns `null` when the ETA is unknown or already passed (→ "جاري التحضير…").
 */
export function etaRemainingMinutes(
  createdAt: string | null | undefined,
  etaMin: number | null | undefined,
  nowMs: number = Date.now(),
): number | null {
  if (etaMin === null || etaMin === undefined || !Number.isFinite(etaMin) || etaMin <= 0) return null;
  const start = parseIso(createdAt);
  if (!Number.isFinite(start)) return null;
  const left = start + etaMin * 60_000 - nowMs;
  if (left <= 0) return null;
  return Math.max(1, Math.ceil(left / 60_000));
}

export type EtaText = { kind: "eta"; minutes: number } | { kind: "preparing" } | { kind: "none" };

/** What to print under the status bar. Only `received` / `preparing` get an ETA line. */
export function etaTextFor(ticket: Pick<PublicTicket, "status" | "created_at" | "eta_min">, nowMs = Date.now()): EtaText {
  if (ticket.status !== "received" && ticket.status !== "preparing") return { kind: "none" };
  const m = etaRemainingMinutes(ticket.created_at, ticket.eta_min, nowMs);
  return m === null ? { kind: "preparing" } : { kind: "eta", minutes: m };
}

// ── polling ───────────────────────────────────────────────────────────────

/** Delay before the next `/now` call. */
export function pollDelayMs(visible: boolean, pollSec?: number | null): number {
  if (!visible) return POLL_HIDDEN_MS;
  const s = pollSec && pollSec > 0 ? pollSec : POLL_VISIBLE_MS / 1000;
  return Math.round(s * 1000);
}

/**
 * Should the page keep polling? Open tickets always; closed tickets for 5 min after `closed_at`
 * (or after the moment we first saw them closed when the API gives no timestamp).
 */
export function shouldKeepPolling(
  status: PagerStatus | string,
  closedAtIso: string | null | undefined,
  firstSeenClosedMs: number | null,
  nowMs = Date.now(),
): boolean {
  if (!isClosedStatus(status)) return true;
  const closedAt = parseIso(closedAtIso);
  const base = Number.isFinite(closedAt) ? closedAt : firstSeenClosedMs ?? nowMs;
  return nowMs - base < POLL_STOP_AFTER_CLOSE_MS;
}

/** Hard cap: `created_at` older than 2 h → stop polling (manual refresh only). Unknown `created_at` → not capped. */
export function isPastTicketAgeCap(createdAtIso: string | null | undefined, nowMs = Date.now()): boolean {
  const created = parseIso(createdAtIso);
  return Number.isFinite(created) && nowMs - created >= POLL_MAX_TICKET_AGE_MS;
}

export type PollStopReason = "server" | "age" | "closed" | null;

/**
 * Why the ticket loop must stop after this payload, or null to keep going.
 * Order: server `stop` → 2 h age cap → 5 min after close.
 */
export function pollStopReason(
  t: Pick<PublicTicket, "status" | "created_at" | "closed_at"> & { stop?: boolean },
  serverStop: boolean,
  firstSeenClosedMs: number | null,
  nowMs = Date.now(),
): PollStopReason {
  if (serverStop || t.stop === true) return "server";
  if (isPastTicketAgeCap(t.created_at, nowMs)) return "age";
  if (!shouldKeepPolling(t.status, t.closed_at, firstSeenClosedMs, nowMs)) return "closed";
  return null;
}

// ── errors ────────────────────────────────────────────────────────────────

/** Map a `PublicPagerError.messageKey` to a `pager.public.*` copy key (shared by entry + ticket). */
export function errorCopyKey(messageKey: PublicPagerErrorKey | string | undefined, ctx: "entry" | "ticket" = "entry"): string {
  switch (messageKey) {
    case "pager_order_not_found":
      return "notFound";
    case "pager_branch_disabled":
      return "disabled";
    case "pager_not_found":
      return ctx === "ticket" ? "ticketNotFound" : "invalidLink";
    case "rate_limited":
      return "rateLimited";
    case "network_error":
      return "networkError";
    default:
      return "genericError";
  }
}

// ── last ticket memory (entry page) ───────────────────────────────────────

export interface LastTicket {
  code: string;
  order_no: string;
  /** epoch ms when the customer opened it */
  at: number;
}

export function isSameLocalDay(aMs: number, bMs: number): boolean {
  const a = new Date(aMs);
  const b = new Date(bMs);
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function parseLastTicket(raw: string | null | undefined): LastTicket | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<LastTicket>;
    if (v && typeof v.code === "string" && v.code && typeof v.at === "number") {
      return { code: v.code, order_no: String(v.order_no ?? ""), at: v.at };
    }
  } catch {
    /* ignore */
  }
  return null;
}

/** The "طلبك السابق" link only shows for a ticket opened today. */
export function lastTicketIfToday(raw: string | null | undefined, nowMs = Date.now()): LastTicket | null {
  const v = parseLastTicket(raw);
  return v && isSameLocalDay(v.at, nowMs) ? v : null;
}

// ── order number input ────────────────────────────────────────────────────

export const ORDER_NO_MAX = 12;
/** Arabic-Indic (٠-٩) and Extended Arabic-Indic (۰-۹) digits → Western digits (A9: Western only on screen). */
export function toWesternDigits(raw: string): string {
  return raw.replace(/[٠-٩۰-۹]/g, (d) => {
    const c = d.charCodeAt(0);
    return String(c >= 0x06f0 ? c - 0x06f0 : c - 0x0660);
  });
}
/** Backend §8: `^[A-Za-z0-9-]{1,12}$`, normalised (strip, upper). Arabic keyboards type ٢٧ → "27". */
export function sanitizeOrderNo(raw: string): string {
  return toWesternDigits(raw).replace(/[^0-9A-Za-z-]/g, "").toUpperCase().slice(0, ORDER_NO_MAX);
}

// ── phone (phase-2 whatsapp / sms) ────────────────────────────────────────

/**
 * Normalise a KSA-first phone into E.164. "05xxxxxxxx" / "5xxxxxxxx" → "+9665xxxxxxxx";
 * "00…" → "+…"; "+…" kept. Returns null when the result is not plausible E.164.
 */
export function normalizePhoneE164(raw: string, defaultCountry = "966"): string | null {
  let s = raw.replace(/[\s\-().]/g, "");
  if (!s) return null;
  if (s.startsWith("00")) s = `+${s.slice(2)}`;
  if (!s.startsWith("+")) {
    if (s.startsWith("0")) s = `+${defaultCountry}${s.slice(1)}`;
    else if (s.startsWith(defaultCountry) && s.length >= 11) s = `+${s}`;
    else s = `+${defaultCountry}${s}`;
  }
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
}

// ── web push ──────────────────────────────────────────────────────────────

/** VAPID public key (URL-safe base64) → `Uint8Array` for `pushManager.subscribe`. */
export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = typeof atob === "function" ? atob(base64) : Buffer.from(base64, "base64").toString("binary");
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** iOS Safari that is NOT installed to the home screen cannot receive Web Push (A3 §4). */
export function isIosNotStandalone(ua: string, standalone: boolean | undefined): boolean {
  return /iPhone|iPad|iPod/i.test(ua) && standalone !== true;
}

/** Push is only offered when the browser can do it and the user has not already refused. */
export function canOfferPush(
  canSubscribePush: boolean,
  hasPushManager: boolean,
  permission: NotificationPermission | undefined,
  pushPublicKey: string | null,
): boolean {
  return canSubscribePush && hasPushManager && !!pushPublicKey && permission !== "denied";
}

// ── display ───────────────────────────────────────────────────────────────

/** Branch name in the page language (falls back to the other language). */
export function branchName(b: { name_ar?: string | null; name_en?: string | null }, lang: PublicLang): string {
  const ar = (b.name_ar ?? "").trim();
  const en = (b.name_en ?? "").trim();
  return lang === "ar" ? ar || en : en || ar;
}

/** 1–2 letter initials for the fallback avatar circle. */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "•";
  const first = parts[0]!.slice(0, 1);
  const second = parts.length > 1 ? parts[1]!.slice(0, 1) : "";
  return (first + second).toUpperCase();
}

/** "#RRGGBB" guard — anything else falls back to the Doork orange. */
export const DEFAULT_THEME_COLOR = "#FE9920";
export function safeThemeColor(c: string | null | undefined): string {
  return c && /^#[0-9a-fA-F]{6}$/.test(c.trim()) ? c.trim() : DEFAULT_THEME_COLOR;
}

/** WCAG relative luminance of a `#RRGGBB` colour (0 = black, 1 = white). */
export function relativeLuminance(hex: string): number {
  const c = safeThemeColor(hex).slice(1);
  const r = parseInt(c.slice(0, 2), 16) / 255;
  const g = parseInt(c.slice(2, 4), 16) / 255;
  const b = parseInt(c.slice(4, 6), 16) / 255;
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG contrast ratio between two `#RRGGBB` colours (1..21). */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Black or white text on the theme colour — whichever has the HIGHER WCAG contrast. (A plain `L > 0.5` cut
 * picks white on the default orange `#FE9920`, which is only 2.1:1; black there is 9.8:1.)
 */
export function onThemeColor(hex: string): "#111111" | "#ffffff" {
  const theme = safeThemeColor(hex);
  return contrastRatio(theme, "#111111") >= contrastRatio(theme, "#ffffff") ? "#111111" : "#ffffff";
}

/** Clock for the TV board — Western digits always ("14:07"). */
export function formatClock(d: Date): string {
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * Board diff: which `ready` numbers are new compared to the previous list.
 * Used to start the 10 s pulse for numbers that just arrived.
 */
export function newlyReady(prev: readonly string[], next: readonly string[]): string[] {
  const seen = new Set(prev);
  return next.filter((n) => !seen.has(n));
}

// ── customer display (`/display-pager`) ───────────────────────────────────

/** How long a just-created ticket's QR replaces the static branch QR on the customer display (round 2). */
export const DISPLAY_RECENT_MS = 45_000;

/**
 * Age of a `recent` entry in ms — the LARGER of "since `created_at`" and "since this display first saw it", so a
 * tablet whose clock lags the server cannot show a stale ticket for a fresh 45 s, and a server clock that is
 * ahead (negative age by `created_at`) still falls back to the moment we saw it. Never negative.
 */
export function recentTicketAge(
  r: Pick<PublicBoardRecent, "created_at">,
  seenAtMs: number | undefined,
  nowMs = Date.now(),
): number {
  const created = parseIso(r.created_at);
  const byCreated = Number.isFinite(created) ? nowMs - created : 0;
  const bySeen = seenAtMs !== undefined ? nowMs - seenAtMs : 0;
  return Math.max(0, byCreated, bySeen);
}

export interface ActiveRecent {
  ticket: PublicBoardRecent;
  remainingMs: number;
  /** 0..1 share of the window still left (drives the countdown ring). */
  fraction: number;
}

/**
 * The ticket whose QR the display should show right now: the newest `recent` entry younger than `windowMs`
 * (the backend sends newest first; we still sort defensively). `null` → static branch QR.
 */
export function pickRecentTicket(
  recent: readonly PublicBoardRecent[] | null | undefined,
  seenAt: Readonly<Record<string, number>>,
  nowMs = Date.now(),
  windowMs = DISPLAY_RECENT_MS,
): ActiveRecent | null {
  if (!recent || recent.length === 0) return null;
  const sorted = recent.slice().sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
  for (const r of sorted) {
    if (!r || !r.code) continue;
    const age = recentTicketAge(r, seenAt[r.code], nowMs);
    if (age < windowMs) {
      const remainingMs = windowMs - age;
      return { ticket: r, remainingMs, fraction: Math.max(0, Math.min(1, remainingMs / windowMs)) };
    }
  }
  return null;
}
