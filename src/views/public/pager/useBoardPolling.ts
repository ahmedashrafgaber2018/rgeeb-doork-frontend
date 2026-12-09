"use client";

/**
 * Doork (دورك) — hooks shared by the TV board (`/board`) and the customer display (`/display-pager`).
 * Extracted from BoardView in round 2 so both kiosks poll `GET /api/p/{token}/board` the same way:
 * string etag (`?version=` + `If-None-Match`), `unchanged`/304 → nothing, `stop:true` → loop off until tapped.
 */
import * as React from "react";
import type { PublicBoard, PublicBranch } from "@/types/pager";
import { isUnchanged, wantsStop } from "@/types/pager";
import { fetchPublicBoard, fetchPublicBranch } from "@/services/publicPagerService";
import { BOARD_POLL_MS, BOARD_PULSE_MS, OFFLINE_AFTER_FAILURES, formatClock, newlyReady } from "./ticketHelpers";

export interface BoardPollingState {
  branch: PublicBranch | null;
  board: PublicBoard | null;
  online: boolean;
  notFound: boolean;
  /** §4a-3: the server said `stop:true` — the loop is off until `resume()`. */
  stopped: boolean;
  /** Overlay tap: one fresh fetch (no etag → full payload) and resume the loop unless the server still says stop. */
  resume: () => void;
  /** `ready` numbers that arrived in the last `BOARD_PULSE_MS` → `{ [order_no]: arrivedAtMs }`. */
  pulse: Record<string, number>;
}

export function useBoardPolling(
  token: string,
  options: { initialBranch?: PublicBranch | null; pollMs?: number } = {},
): BoardPollingState {
  const { initialBranch = null, pollMs = BOARD_POLL_MS } = options;
  const [branch, setBranch] = React.useState<PublicBranch | null>(initialBranch);
  const [board, setBoard] = React.useState<PublicBoard | null>(null);
  const [online, setOnline] = React.useState(true);
  const [notFound, setNotFound] = React.useState(false);
  const [pulse, setPulse] = React.useState<Record<string, number>>({});
  const [stopped, setStopped] = React.useState(false);
  const [epoch, setEpoch] = React.useState(0);
  const versionRef = React.useRef<string | undefined>(undefined);
  const readyRef = React.useRef<string[]>([]);
  const failuresRef = React.useRef(0);

  // Branch card (logo / name / theme) — once.
  React.useEffect(() => {
    if (initialBranch) return;
    let cancelled = false;
    fetchPublicBranch(token)
      .then((b) => {
        if (!cancelled) setBranch(b);
      })
      .catch(() => {
        if (!cancelled) setNotFound(true);
      });
    return () => {
      cancelled = true;
    };
  }, [token, initialBranch]);

  // Board polling.
  React.useEffect(() => {
    if (stopped) return;
    let halted = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const tick = async () => {
      let stopNow = false;
      try {
        const res = await fetchPublicBoard(token, versionRef.current);
        if (halted) return;
        failuresRef.current = 0;
        setOnline(true);
        stopNow = wantsStop(res);
        if (!isUnchanged(res)) {
          versionRef.current = String(res.version);
          const fresh = newlyReady(readyRef.current, res.ready);
          readyRef.current = res.ready;
          if (fresh.length) {
            const at = Date.now();
            setPulse((p) => {
              const next = { ...p };
              for (const n of fresh) next[n] = at;
              return next;
            });
          }
          setBoard(res);
        }
      } catch {
        if (halted) return;
        failuresRef.current += 1;
        if (failuresRef.current >= OFFLINE_AFTER_FAILURES) setOnline(false);
      } finally {
        if (!halted) {
          if (stopNow) setStopped(true);
          else timer = setTimeout(tick, pollMs);
        }
      }
    };
    void tick();
    return () => {
      halted = true;
      if (timer) clearTimeout(timer);
    };
  }, [token, pollMs, stopped, epoch]);

  const resume = React.useCallback(() => {
    versionRef.current = undefined;
    setStopped(false);
    setEpoch((n) => n + 1);
  }, []);

  // Expire pulses after BOARD_PULSE_MS.
  React.useEffect(() => {
    const keys = Object.keys(pulse);
    if (!keys.length) return;
    const id = setInterval(() => {
      const now = Date.now();
      setPulse((p) => {
        let changed = false;
        const next: Record<string, number> = {};
        for (const [k, at] of Object.entries(p)) {
          if (now - at < BOARD_PULSE_MS) next[k] = at;
          else changed = true;
        }
        return changed ? next : p;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [pulse]);

  return { branch, board, online, notFound, stopped, resume, pulse };
}

/** `HH:MM` wall clock, Western digits, updated every second. */
export function useClock(): string {
  const [clock, setClock] = React.useState("");
  React.useEffect(() => {
    const upd = () => setClock(formatClock(new Date()));
    upd();
    const id = setInterval(upd, 1000);
    return () => clearInterval(id);
  }, []);
  return clock;
}

/** Screen wake lock for kiosks (re-acquired when the tab becomes visible again). No-op when unsupported. */
export function useWakeLock(): void {
  React.useEffect(() => {
    type WakeLockSentinelLike = { release: () => Promise<void> };
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<WakeLockSentinelLike> } };
    if (!nav.wakeLock) return;
    let sentinel: WakeLockSentinelLike | null = null;
    const acquire = async () => {
      try {
        sentinel = await nav.wakeLock!.request("screen");
      } catch {
        /* denied / low battery */
      }
    };
    const onVis = () => {
      if (document.visibilityState === "visible") void acquire();
    };
    void acquire();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      sentinel?.release().catch(() => {});
    };
  }, []);
}
