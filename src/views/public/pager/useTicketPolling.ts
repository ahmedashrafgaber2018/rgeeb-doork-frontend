"use client";

/**
 * Doork — `/t/[code]` polling (frontend brief A3 "Data" + backend §4a polling cost control).
 * `GET /api/t/{code}` once, then `GET /api/t/{code}/now?version=` (+ `If-None-Match`, 304 = unchanged) every
 * `poll_sec` (3 s) while the tab is visible, 15 s when hidden. The loop STOPS (state `stopped`, manual refresh only):
 *  - when the server answers `stop:true` (either form),
 *  - 2 hours after `created_at` (client-side hard cap),
 *  - 5 minutes after `served` / `no_show` / `cancelled` (treated as "stopped" too — the page is final).
 * Three consecutive failures → `offline` (amber banner) but polling continues.
 */
import * as React from "react";
import { isUnchanged, wantsStop, type PublicTicket } from "@/types/pager";
import { fetchPublicTicket, fetchPublicTicketNow, isPublicPagerError } from "@/services/publicPagerService";
import { OFFLINE_AFTER_FAILURES, pollDelayMs, pollStopReason, type PollStopReason } from "./ticketHelpers";

export interface TicketPollingState {
  ticket: PublicTicket | null;
  /** Backend message key of a fatal first-load error (e.g. `pager_not_found`); null otherwise. */
  errorKey: string | null;
  loading: boolean;
  offline: boolean;
  /** Automatic polling is off — the page shows "توقف التحديث التلقائي" + a manual refresh button. */
  stopped: boolean;
  /** Why it stopped (`server` | `age` | `closed`), null while live. */
  stopReason: PollStopReason;
  /** Manual `GET /api/t/{code}`; resumes polling only when the fresh payload allows it. */
  refresh: () => Promise<void>;
  refreshing: boolean;
  /** Replace the ticket locally (after `picked-up`). */
  setTicket: (t: PublicTicket) => void;
}

export function useTicketPolling(
  code: string,
  initial: PublicTicket | null = null,
  enabled = true,
): TicketPollingState {
  const [ticket, setTicketState] = React.useState<PublicTicket | null>(initial);
  const [errorKey, setErrorKey] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(!initial && enabled);
  const [offline, setOffline] = React.useState(false);
  const [stopReason, setStopReason] = React.useState<PollStopReason>(null);
  const [refreshing, setRefreshing] = React.useState(false);
  /** Bumped by `refresh()` to restart the loop effect after a stop. */
  const [epoch, setEpoch] = React.useState(0);

  const ticketRef = React.useRef<PublicTicket | null>(initial);
  const failuresRef = React.useRef(0);
  const firstSeenClosedRef = React.useRef<number | null>(null);

  const applyTicket = React.useCallback((t: PublicTicket) => {
    ticketRef.current = t;
    setTicketState(t);
  }, []);

  /** Track "first seen closed" and return the stop reason for the current ticket. */
  const evaluateStop = React.useCallback((t: PublicTicket, serverStop: boolean): PollStopReason => {
    const closed = t.status === "served" || t.status === "no_show" || t.status === "cancelled";
    if (closed && firstSeenClosedRef.current === null) firstSeenClosedRef.current = Date.now();
    if (!closed) firstSeenClosedRef.current = null;
    return pollStopReason(t, serverStop, firstSeenClosedRef.current);
  }, []);

  // First load (skipped when the server page already fetched the ticket).
  React.useEffect(() => {
    if (!enabled || initial) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const t = await fetchPublicTicket(code);
        if (cancelled) return;
        applyTicket(t);
        setErrorKey(null);
        setOffline(false);
      } catch (e) {
        if (cancelled) return;
        const key = isPublicPagerError(e) ? e.messageKey : "network_error";
        // Network trouble on first load keeps the loader + retries via the poll loop below.
        if (key === "network_error" || key === "rate_limited") setOffline(true);
        else setErrorKey(key);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code, enabled, initial, applyTicket]);

  // Poll loop (restarted by `epoch` after a manual refresh that is allowed to resume).
  React.useEffect(() => {
    if (!enabled || errorKey) return;
    // Already stopped by the current ticket itself (e.g. server-rendered `stop:true` or an old ticket)?
    const cur0 = ticketRef.current;
    if (cur0) {
      const r = evaluateStop(cur0, false);
      if (r) {
        setStopReason(r);
        return;
      }
    }
    setStopReason(null);

    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const visible = () => typeof document === "undefined" || document.visibilityState !== "hidden";

    const schedule = (ms: number) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(tick, ms);
    };

    const tick = async () => {
      if (stopped) return;
      const cur = ticketRef.current;
      let serverStop = false;
      try {
        if (!cur) {
          // first load failed on the network → retry the full fetch
          const t = await fetchPublicTicket(code);
          if (stopped) return;
          applyTicket(t);
          setLoading(false);
          setErrorKey(null);
        } else {
          const res = await fetchPublicTicketNow(code, cur.version);
          if (stopped) return;
          serverStop = wantsStop(res);
          if (!isUnchanged(res)) applyTicket(res);
        }
        failuresRef.current = 0;
        setOffline(false);
      } catch (e) {
        if (stopped) return;
        if (!cur && isPublicPagerError(e) && e.messageKey !== "network_error" && e.messageKey !== "rate_limited") {
          setErrorKey(e.messageKey);
          setLoading(false);
          return;
        }
        failuresRef.current += 1;
        if (failuresRef.current >= OFFLINE_AFTER_FAILURES) setOffline(true);
      }

      const now = ticketRef.current;
      if (now) {
        const reason = evaluateStop(now, serverStop);
        if (reason) {
          setStopReason(reason);
          return; // loop ends — manual refresh only
        }
      }
      schedule(pollDelayMs(visible(), now?.poll_sec));
    };

    const onVisibility = () => {
      if (visible()) schedule(0); // catch up immediately when the customer comes back
    };
    document.addEventListener("visibilitychange", onVisibility);

    schedule(pollDelayMs(visible(), ticketRef.current?.poll_sec));
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [code, enabled, errorKey, applyTicket, evaluateStop, epoch]);

  const refresh = React.useCallback(async () => {
    if (!enabled || refreshing) return;
    setRefreshing(true);
    try {
      const t = await fetchPublicTicket(code);
      applyTicket(t);
      setErrorKey(null);
      setOffline(false);
      failuresRef.current = 0;
      const reason = evaluateStop(t, t.stop === true);
      setStopReason(reason);
      if (!reason) setEpoch((n) => n + 1); // allowed again → restart the loop
    } catch (e) {
      if (isPublicPagerError(e) && e.messageKey !== "network_error" && e.messageKey !== "rate_limited") {
        setErrorKey(e.messageKey);
      } else {
        setOffline(true);
      }
    } finally {
      setRefreshing(false);
    }
  }, [code, enabled, refreshing, applyTicket, evaluateStop]);

  return {
    ticket,
    errorKey,
    loading,
    offline,
    stopped: stopReason !== null,
    stopReason,
    refresh,
    refreshing,
    setTicket: applyTicket,
  };
}
