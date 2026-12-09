/**
 * Doork ticket status machine (§5.2).
 * Draw action buttons from this table; anything else answers `409 pager_invalid_transition`.
 */
import { isClosedStatus as isClosedPagerStatus } from "@/types/pager";

export type DoorkMode = "pager" | "queue";
export type TicketStatus = "received" | "preparing" | "ready" | "serving" | "served" | "no_show" | "cancelled";

const PAGER_TRANSITIONS: Record<TicketStatus, readonly TicketStatus[]> = {
  received: ["preparing", "ready", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["served", "preparing", "cancelled"], // no_show is job-only in pager mode
  serving: [],
  served: [],
  no_show: [],
  cancelled: [],
};

const QUEUE_TRANSITIONS: Record<TicketStatus, readonly TicketStatus[]> = {
  received: ["ready", "cancelled"],
  preparing: [],
  ready: ["serving", "served", "received", "no_show", "cancelled"],
  serving: ["served", "cancelled"],
  served: [],
  no_show: [],
  cancelled: [],
};

/** Undo `ready -> preparing` in pager mode is only allowed within 2 minutes of `ready_at` (§5.2). */
export const PAGER_UNDO_WINDOW_MS = 2 * 60 * 1000;

export function getAllowedTransitions(
  mode: DoorkMode,
  from: TicketStatus,
  opts: { readyAt?: string | null; nowMs?: number } = {},
): TicketStatus[] {
  const base = mode === "pager" ? PAGER_TRANSITIONS[from] : QUEUE_TRANSITIONS[from];
  if (mode === "pager" && from === "ready") {
    const readyMs = opts.readyAt ? Date.parse(opts.readyAt) : NaN;
    const nowMs = opts.nowMs ?? Date.now();
    const withinUndo = Number.isFinite(readyMs) && nowMs - readyMs <= PAGER_UNDO_WINDOW_MS;
    if (!withinUndo) return base.filter((s) => s !== "preparing");
  }
  return [...base];
}

export function isClosedStatus(status: TicketStatus): boolean {
  return isClosedPagerStatus(status);
}
