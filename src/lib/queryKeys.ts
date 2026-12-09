export const CACHE_TIMES = {
  REALTIME: 5_000,
  LIVE: 10_000,
  SHORT: 30_000,
  MEDIUM: 60_000,
  STANDARD: 60_000,
  LONG: 5 * 60_000,
  STATIC_METADATA: 10 * 60_000,
} as const;

export const POLL_INTERVALS = {
  FAST: 5_000,
  PAGER_BOARD: 5_000,
  PAGER_COUNTERS: 5_000,
  pagerBoard: 5_000,
  pagerCounterVisible: 5_000,
  pagerCounterHidden: 30_000,
  NORMAL: 15_000,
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
    settings: (branchId: number | string) => [...queryKeys.pager.all, "settings", String(branchId)] as const,
    report: (branchId: number | string, from: string, to: string) =>
      [...queryKeys.pager.all, "report", String(branchId), from, to] as const,
    queues: (branchId: number | string) => [...queryKeys.pager.all, "queues", String(branchId)] as const,
    counters: (branchId: number | string) => [...queryKeys.pager.all, "counters", String(branchId)] as const,
    account: () => [...queryKeys.pager.all, "account"] as const,
    plans: () => [...queryKeys.pager.all, "plans"] as const,
    templates: () => [...queryKeys.pager.all, "templates"] as const,
  },
} as const;
