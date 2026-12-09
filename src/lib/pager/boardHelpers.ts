/**
 * Doork (دورك) — pure helpers of the cashier board (`/dashboard/pager`).
 * No React, no i18n: labels are resolved by the views; tested in `__tests__/lib/pager/boardHelpers.test.ts`.
 */
import {
  isClosedStatus,
  type PagerStatus,
  type PagerTicket,
  type PagerTicketCounts,
} from "@/types/pager";

export const BRANCH_STORAGE_KEY = "doork:branch";
export const SOUND_STORAGE_KEY = "doork:sound";
/** "تراجع" (ready → preparing) is offered only while `since_ready_sec` ≤ this (backend §5: within 2 min). */
export const UNDO_WINDOW_SEC = 120;
/** How long the ticket QR stays on screen after a create (round 2: 30 s, was 8 s — the cashier can also close it). */
export const QR_SHOW_MS = 30_000;

export type BoardColumnId = "received" | "preparing" | "ready" | "served";
export const BOARD_COLUMNS: readonly BoardColumnId[] = [
  "received",
  "preparing",
  "ready",
  "served",
] as const;

/**
 * Column that shows a ticket. Round 2: every closed ticket (`served`, `no_show`, `cancelled`) lives in the
 * "تم" column — `no_show` / `cancelled` carry a muted badge there; the header counters stay separate.
 */
export function columnOf(status: PagerStatus | string): BoardColumnId | null {
  switch (status) {
    case "received":
    case "preparing":
    case "ready":
    case "served":
      return status;
    case "no_show":
    case "cancelled":
      return "served";
    default:
      return null;
  }
}

export type TicketAction = "start" | "ready" | "served" | "undo" | "cancel";
/** Target status of every action except `cancel` (which is `DELETE /tickets/{id}`). */
export const ACTION_TARGET: Record<Exclude<TicketAction, "cancel">, PagerStatus> = {
  start: "preparing",
  ready: "ready",
  served: "served",
  undo: "preparing",
};

export interface ActionContext {
  /** `pager.manage` — needed for cancel. */
  manage: boolean;
  /** Override of `ticket.since_ready_sec` (the card ticks locally between polls). */
  sinceReadySec?: number;
  undoWindowSec?: number;
}

/** Actions offered on a card — backend §5 transitions, in display order (primary first). */
export function allowedActions(
  ticket: Pick<PagerTicket, "status" | "since_ready_sec">,
  ctx: ActionContext,
): TicketAction[] {
  const out: TicketAction[] = [];
  const sinceReady = ctx.sinceReadySec ?? ticket.since_ready_sec ?? 0;
  const undoWindow = ctx.undoWindowSec ?? UNDO_WINDOW_SEC;
  switch (ticket.status) {
    case "received":
      out.push("start", "ready");
      break;
    case "preparing":
      out.push("ready");
      break;
    case "ready":
      out.push("served");
      if (sinceReady <= undoWindow) out.push("undo");
      break;
    default:
      return out; // closed: nothing
  }
  if (ctx.manage) out.push("cancel");
  return out;
}

/** True when a drag from `from` to `to` maps to a transition the backend accepts (§5). */
export function canMove(
  from: PagerStatus,
  to: BoardColumnId,
  opts: { sinceReadySec?: number; undoWindowSec?: number } = {},
): boolean {
  if (from === to) return false;
  switch (from) {
    case "received":
      return to === "preparing" || to === "ready";
    case "preparing":
      return to === "ready";
    case "ready":
      if (to === "served") return true;
      if (to === "preparing")
        return (opts.sinceReadySec ?? 0) <= (opts.undoWindowSec ?? UNDO_WINDOW_SEC);
      return false;
    default:
      return false;
  }
}

/** Groups board-visible tickets by column, oldest first inside each column (FIFO for the kitchen). */
export function groupByColumn(
  tickets: readonly PagerTicket[],
  statusOf: (t: PagerTicket) => PagerStatus = (t) => t.status,
): Record<BoardColumnId, PagerTicket[]> {
  const map: Record<BoardColumnId, PagerTicket[]> = {
    received: [],
    preparing: [],
    ready: [],
    served: [],
  };
  for (const t of tickets) {
    const col = columnOf(statusOf(t));
    if (col) map[col].push(t);
  }
  const byCreated = (a: PagerTicket, b: PagerTicket) => a.created_at.localeCompare(b.created_at);
  map.received.sort(byCreated);
  map.preparing.sort(byCreated);
  map.ready.sort(byCreated);
  // done: newest first — the cashier looks for the one just handed over (no_show / cancelled by their close time)
  const closedAt = (t: PagerTicket) => t.served_at ?? t.closed_at ?? t.created_at;
  map.served.sort((a, b) => closedAt(b).localeCompare(closedAt(a)));
  return map;
}

/** Header counters: prefer the server counts, fall back to counting the list. `served` = picked up only. */
export function counters(
  tickets: readonly PagerTicket[],
  counts?: Partial<PagerTicketCounts> | null,
): Record<BoardColumnId, number> {
  if (counts && Object.keys(counts).length > 0) {
    return {
      received: counts.received ?? 0,
      preparing: counts.preparing ?? 0,
      ready: counts.ready ?? 0,
      served: counts.served ?? 0,
    };
  }
  const byStatus = countByStatus(tickets);
  return {
    received: byStatus.received,
    preparing: byStatus.preparing,
    ready: byStatus.ready,
    served: byStatus.served,
  };
}

/** Number of tickets per status in the list (all six statuses, zero-filled). */
export function countByStatus(tickets: readonly PagerTicket[]): PagerTicketCounts {
  const out: PagerTicketCounts = {
    received: 0,
    preparing: 0,
    ready: 0,
    served: 0,
    no_show: 0,
    cancelled: 0,
  };
  for (const t of tickets) {
    if (t.status in out) out[t.status as keyof PagerTicketCounts] += 1;
  }
  return out;
}

export interface TodaySummary extends PagerTicketCounts {
  total: number;
  open: number;
}

/**
 * Round 2 "ملخص اليوم": per-status counts for the day. Server `counts` win where present; any status the
 * backend did not send (`no_show` / `cancelled` on older builds) is counted from the ticket list.
 */
export function todaySummary(
  tickets: readonly PagerTicket[],
  counts?: Partial<PagerTicketCounts> | null,
): TodaySummary {
  const local = countByStatus(tickets);
  const pick = (k: keyof PagerTicketCounts): number => {
    const v = counts?.[k];
    return typeof v === "number" && Number.isFinite(v) ? v : (local[k] ?? 0);
  };
  const s: PagerTicketCounts = {
    received: pick("received"),
    preparing: pick("preparing"),
    ready: pick("ready"),
    served: pick("served"),
    no_show: pick("no_show"),
    cancelled: pick("cancelled"),
  };
  return {
    ...s,
    open: s.received + s.preparing + s.ready,
    total: s.received + s.preparing + s.ready + s.served + s.no_show + s.cancelled,
  };
}

/** Closed tickets (`served` / `no_show` / `cancelled`) cannot be dragged, selected or acted on. */
export function isTicketClosed(ticket: Pick<PagerTicket, "status">): boolean {
  return isClosedStatus(ticket.status);
}

/** Normalises an order number for comparison (the backend stores it upper-cased, trimmed). */
export function normalizeOrderNo(v: string): string {
  return v.trim().toUpperCase();
}

/** Search by order number — prefix/contains match, case-insensitive; empty query returns all. */
export function filterTickets(tickets: readonly PagerTicket[], q: string): PagerTicket[] {
  const needle = normalizeOrderNo(q);
  if (!needle) return tickets.slice();
  return tickets.filter(
    (t) =>
      normalizeOrderNo(t.order_no).includes(needle) ||
      (t.note ?? "").toUpperCase().includes(needle),
  );
}

/** Seconds elapsed since an ISO timestamp (never negative). */
export function secondsSince(iso: string | null | undefined, now: number = Date.now()): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return 0;
  return Math.max(0, Math.floor((now - t) / 1000));
}

/** `m:ss` under an hour, `h:mm:ss` after — always Western digits (A9). */
export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}

/** Tickets that appeared since the previous poll and were created by a customer (→ beep). */
export function newCustomerTickets(
  prevIds: ReadonlySet<number>,
  tickets: readonly PagerTicket[],
): PagerTicket[] {
  return tickets.filter(
    (t) => t.source === "customer" && t.status === "received" && !prevIds.has(t.id),
  );
}

/** Ids of tickets that can take the bulk "جاهز" (received or preparing). */
export function bulkReadyCandidates(
  tickets: readonly PagerTicket[],
  selected: ReadonlySet<number>,
): number[] {
  return tickets
    .filter((t) => selected.has(t.id) && (t.status === "received" || t.status === "preparing"))
    .map((t) => t.id);
}

/** Reads a remembered branch id; returns `null` unless it belongs to `available`. */
export function pickBranch(
  stored: string | null | undefined,
  available: readonly { branch_id: number }[],
): number | null {
  if (available.length === 0) return null;
  const n = stored != null && stored !== "" ? Number(stored) : NaN;
  if (!Number.isNaN(n) && available.some((b) => b.branch_id === n)) return n;
  return available[0].branch_id;
}
