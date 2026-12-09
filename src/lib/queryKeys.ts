import {
  CACHE_TIMES as SHARED_CACHE_TIMES,
  GC_TIMES,
  POLL_INTERVALS as SHARED_POLL_INTERVALS,
} from "@ahmedashrafgaber2018/ui";

export { GC_TIMES };

export const CACHE_TIMES = {
  ...SHARED_CACHE_TIMES,
  LIVE: SHARED_CACHE_TIMES.REALTIME,
  SHORT: 30_000,
  MEDIUM: SHARED_CACHE_TIMES.LIVE_MONITOR,
  LONG: SHARED_CACHE_TIMES.STANDARD,
} as const;

export const POLL_INTERVALS = {
  ...SHARED_POLL_INTERVALS,
  FAST: SHARED_POLL_INTERVALS.pagerBoard,
  PAGER_BOARD: SHARED_POLL_INTERVALS.pagerBoard,
  PAGER_COUNTERS: SHARED_POLL_INTERVALS.pagerCounterVisible,
  NORMAL: SHARED_POLL_INTERVALS.pagerCounterHidden,
  SLOW: 60_000,
} as const;

export const queryKeys = {
  pager: {
    all: ["pager"] as const,
    branches: () => [...queryKeys.pager.all, "branches"] as const,
    tickets: (branchId: number | string, day?: string) =>
      day === undefined
        ? ([...queryKeys.pager.all, "tickets", String(branchId)] as const)
        : ([...queryKeys.pager.all, "tickets", String(branchId), day] as const),
    settings: (branchId: number | string) =>
      [...queryKeys.pager.all, "settings", String(branchId)] as const,
    report: (branchId: number | string, from: string, to: string) =>
      [...queryKeys.pager.all, "report", String(branchId), from, to] as const,
    queues: (branchId: number | string) =>
      [...queryKeys.pager.all, "queues", String(branchId)] as const,
    counters: (branchId: number | string) =>
      [...queryKeys.pager.all, "counters", String(branchId)] as const,
    account: () => [...queryKeys.pager.all, "account"] as const,
    plans: () => [...queryKeys.pager.all, "plans"] as const,
    templates: () => [...queryKeys.pager.all, "templates"] as const,
  },
} as const;
