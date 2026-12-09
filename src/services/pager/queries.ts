/**
 * Doork (دورك) QR Pager — TanStack Query hooks (customer dashboard).
 * Keys live in `queryKeys.pager`; the public pages (`/p`, `/t`, `/board`) do NOT use these — they poll with
 * `publicPagerService` directly, like the `/display` kiosk.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { CACHE_TIMES, POLL_INTERVALS, queryKeys } from "@/lib/queryKeys";
import {
  adoptPagerTicket,
  applyPagerTemplate,
  bulkPagerStatus,
  cancelDoorkPlan,
  cancelPagerTicket,
  checkoutDoorkPlan,
  createPagerCounter,
  createPagerQueue,
  createPagerTicket,
  deletePagerCounter,
  deletePagerQueue,
  fetchDoorkAccount,
  fetchDoorkPlans,
  fetchDoorkTemplates,
  fetchPagerBranches,
  fetchPagerCounters,
  fetchPagerQueues,
  fetchPagerReport,
  fetchPagerSettings,
  fetchPagerTickets,
  regeneratePagerToken,
  runCounterAction,
  runTicketAction,
  savePagerSettings,
  setPagerTicketPriority,
  setPagerTicketStatus,
  updatePagerCounter,
  updatePagerQueue,
  type PagerCounterInput,
  type PagerQueueInput,
} from "@/services/pagerService";
import type {
  CreateTicketInput,
  DoorkPlanKey,
  PagerBranchSettingsInput,
  PagerCounter,
  PagerStatus,
  PagerTicket,
  PagerTicketCounts,
  PagerTicketsPage,
  PagerTicketsQuery,
} from "@/types/pager";

/** Today in the browser's local calendar as YYYY-MM-DD (the cashier device sits in the branch's time zone). */
export function todayIso(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const isTabVisible = () =>
  typeof document === "undefined" || document.visibilityState === "visible";

export function usePagerBranches(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.pager.branches(),
    queryFn: fetchPagerBranches,
    staleTime: CACHE_TIMES.STANDARD,
    enabled: options?.enabled ?? true,
  });
}

export function usePagerSettings(
  branchId: number | string | null | undefined,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: queryKeys.pager.settings(branchId ?? "none"),
    queryFn: () => fetchPagerSettings(branchId as number | string),
    staleTime: CACHE_TIMES.STANDARD,
    enabled: branchId != null && branchId !== "" && (options?.enabled ?? true),
  });
}

/**
 * Today's (or `day`'s) tickets + counts. Polls every `POLL_INTERVALS.pagerBoard` (5 s) ONLY while the tab is
 * visible — the function form of `refetchInterval` re-evaluates on every tick, and
 * `refetchIntervalInBackground: false` stops the timer when the window is hidden.
 */
/**
 * Cache-key marker for "the branch's CURRENT business day". The backend decides which day that is
 * (a 04:00 local cut, so a 01:30 order still belongs to yesterday's business day) — the board must
 * therefore NOT send the device's calendar date, or tickets created after midnight disappear from
 * the board until 04:00. Pass an explicit `day` only for history views.
 */
export const CURRENT_BUSINESS_DAY = "current";

export function usePagerTickets(
  branchId: number | string | null | undefined,
  day: string = CURRENT_BUSINESS_DAY,
  options?: { enabled?: boolean; filters?: Omit<PagerTicketsQuery, "day"> },
) {
  const dayParam = day === CURRENT_BUSINESS_DAY ? undefined : day;
  return useQuery({
    queryKey: queryKeys.pager.tickets(branchId ?? "none", day),
    queryFn: () =>
      fetchPagerTickets(branchId as number | string, {
        ...options?.filters,
        ...(dayParam ? { day: dayParam } : {}),
      }),
    staleTime: 0,
    refetchInterval: () => (isTabVisible() ? POLL_INTERVALS.pagerBoard : false),
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    placeholderData: (prev) => prev,
    enabled: branchId != null && branchId !== "" && (options?.enabled ?? true),
  });
}

export function usePagerReport(
  branchId: number | string | null | undefined,
  from: string,
  to: string,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: queryKeys.pager.report(branchId ?? "none", from, to),
    queryFn: () => fetchPagerReport(branchId as number | string, from, to),
    staleTime: CACHE_TIMES.STANDARD,
    placeholderData: keepPreviousData,
    enabled: branchId != null && branchId !== "" && !!from && !!to && (options?.enabled ?? true),
  });
}

// ── optimistic helpers (exported for tests) ───────────────────────────────

const COUNTED: ReadonlyArray<keyof PagerTicketCounts> = [
  "received",
  "preparing",
  "ready",
  "served",
  "no_show",
  "cancelled",
];

/** Returns a new page with ticket `id` moved to `status` (and counts adjusted); untouched page if `id` is absent. */
export function applyStatusToPage(
  page: PagerTicketsPage | undefined,
  id: number | string,
  status: PagerStatus,
): PagerTicketsPage | undefined {
  if (!page) return page;
  const idx = page.tickets.findIndex((t) => String(t.id) === String(id));
  if (idx === -1) return page;
  const prev = page.tickets[idx];
  if (prev.status === status) return page;
  const nowIso = new Date().toISOString();
  const next: PagerTicket = {
    ...prev,
    status,
    version: prev.version + 1,
    preparing_at: status === "preparing" ? (prev.preparing_at ?? nowIso) : prev.preparing_at,
    ready_at: status === "ready" ? nowIso : prev.ready_at,
    since_ready_sec: status === "ready" ? 0 : prev.since_ready_sec,
    served_at: status === "served" ? nowIso : prev.served_at,
    closed_at:
      status === "served" || status === "no_show" || status === "cancelled"
        ? nowIso
        : prev.closed_at,
  };
  const counts: PagerTicketCounts = { ...page.counts };
  if ((COUNTED as readonly string[]).includes(prev.status)) {
    const k = prev.status as keyof PagerTicketCounts;
    counts[k] = Math.max(0, (counts[k] ?? 0) - 1);
  }
  if ((COUNTED as readonly string[]).includes(status)) {
    const k = status as keyof PagerTicketCounts;
    counts[k] = (counts[k] ?? 0) + 1;
  }
  const tickets = page.tickets.slice();
  tickets[idx] = next;
  return { tickets, counts };
}

type Snapshot = Array<[QueryKey, PagerTicketsPage | undefined]>;

/**
 * Mutations for one branch. `setStatus` is optimistic: the card moves in every cached tickets list of the branch
 * immediately, rolls back on error, and the lists are invalidated on settle (success or failure) so the next 5 s
 * poll / immediate refetch brings the server truth (409 `pager_ticket_closed` included).
 */
export function usePagerMutations(branchId: number | string) {
  const qc = useQueryClient();
  const ticketsPrefix = queryKeys.pager.tickets(branchId);
  const invalidateTickets = () => qc.invalidateQueries({ queryKey: ticketsPrefix });
  const invalidateBranches = () => qc.invalidateQueries({ queryKey: queryKeys.pager.branches() });

  const createTicket = useMutation({
    mutationFn: (input: CreateTicketInput) => createPagerTicket(branchId, input),
    onSuccess: (ticket) => {
      // Prepend into today's cached list so the card appears before the next poll.
      qc.setQueriesData<PagerTicketsPage>({ queryKey: ticketsPrefix }, (page) => {
        if (!page) return page;
        if (page.tickets.some((t) => t.id === ticket.id)) return page;
        const counts = { ...page.counts };
        if ((COUNTED as readonly string[]).includes(ticket.status)) {
          const k = ticket.status as keyof PagerTicketCounts;
          counts[k] = (counts[k] ?? 0) + 1;
        }
        return { tickets: [ticket, ...page.tickets], counts };
      });
    },
    onSettled: () => {
      void invalidateTickets();
      void invalidateBranches();
    },
  });

  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: number | string; status: PagerStatus }) =>
      setPagerTicketStatus(id, status),
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: ticketsPrefix });
      const snapshot: Snapshot = qc.getQueriesData<PagerTicketsPage>({ queryKey: ticketsPrefix });
      qc.setQueriesData<PagerTicketsPage>({ queryKey: ticketsPrefix }, (page) =>
        applyStatusToPage(page, id, status),
      );
      return { snapshot };
    },
    onError: (_err, _vars, ctx) => {
      ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data));
    },
    onSuccess: (ticket) => {
      qc.setQueriesData<PagerTicketsPage>({ queryKey: ticketsPrefix }, (page) => {
        if (!page) return page;
        const idx = page.tickets.findIndex((t) => t.id === ticket.id);
        if (idx === -1) return page;
        const tickets = page.tickets.slice();
        tickets[idx] = ticket;
        return { ...page, tickets };
      });
    },
    onSettled: () => {
      void invalidateTickets();
    },
  });

  const bulkStatus = useMutation({
    mutationFn: ({ ids, status }: { ids: Array<number | string>; status: PagerStatus }) =>
      bulkPagerStatus(branchId, ids, status),
    onMutate: async ({ ids, status }) => {
      await qc.cancelQueries({ queryKey: ticketsPrefix });
      const snapshot: Snapshot = qc.getQueriesData<PagerTicketsPage>({ queryKey: ticketsPrefix });
      qc.setQueriesData<PagerTicketsPage>({ queryKey: ticketsPrefix }, (page) =>
        ids.reduce((acc, id) => applyStatusToPage(acc, id, status), page),
      );
      return { snapshot };
    },
    onError: (_err, _vars, ctx) => {
      ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data));
    },
    onSettled: () => {
      void invalidateTickets();
    },
  });

  const cancelTicket = useMutation({
    mutationFn: (id: number | string) => cancelPagerTicket(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ticketsPrefix });
      const snapshot: Snapshot = qc.getQueriesData<PagerTicketsPage>({ queryKey: ticketsPrefix });
      qc.setQueriesData<PagerTicketsPage>({ queryKey: ticketsPrefix }, (page) =>
        applyStatusToPage(page, id, "cancelled"),
      );
      return { snapshot };
    },
    onError: (_err, _vars, ctx) => {
      ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data));
    },
    onSettled: () => {
      void invalidateTickets();
      void invalidateBranches();
    },
  });

  /** Round 2: `POST /tickets/{id}/adopt` — customer-created ticket becomes the cashier's; list refreshed. */
  const adoptTicket = useMutation({
    mutationFn: (id: number | string) => adoptPagerTicket(id),
    onSuccess: (ticket) => {
      qc.setQueriesData<PagerTicketsPage>({ queryKey: ticketsPrefix }, (page) => {
        if (!page) return page;
        const idx = page.tickets.findIndex((t) => t.id === ticket.id);
        if (idx === -1) return page;
        const tickets = page.tickets.slice();
        tickets[idx] = ticket;
        return { ...page, tickets };
      });
    },
    onSettled: () => {
      void invalidateTickets();
    },
  });

  const saveSettings = useMutation({
    mutationFn: (input: PagerBranchSettingsInput) => savePagerSettings(branchId, input),
    onSuccess: (settings) => {
      qc.setQueryData(queryKeys.pager.settings(branchId), settings);
      void invalidateBranches();
    },
  });

  const regenerateToken = useMutation({
    mutationFn: () => regeneratePagerToken(branchId),
    onSuccess: (settings) => {
      qc.setQueryData(queryKeys.pager.settings(branchId), settings);
      void invalidateBranches();
    },
  });

  return {
    createTicket,
    setStatus,
    bulkStatus,
    cancelTicket,
    adoptTicket,
    saveSettings,
    regenerateToken,
  };
}

// ── Doork SaaS Queue Mode & Billing Queries & Mutations (A2) ────────────────

export function usePagerQueues(
  branchId: number | string | null | undefined,
  options?: { enabled?: boolean; pollCounter?: boolean },
) {
  return useQuery({
    queryKey: queryKeys.pager.queues(branchId ?? "none"),
    queryFn: () => fetchPagerQueues(branchId as number | string),
    staleTime: 0,
    refetchInterval: options?.pollCounter
      ? () =>
          isTabVisible() ? POLL_INTERVALS.pagerCounterVisible : POLL_INTERVALS.pagerCounterHidden
      : () => (isTabVisible() ? POLL_INTERVALS.pagerBoard : false),
    refetchIntervalInBackground: Boolean(options?.pollCounter),
    enabled: branchId != null && branchId !== "" && (options?.enabled ?? true),
  });
}

export function usePagerCounters(
  branchId: number | string | null | undefined,
  options?: { enabled?: boolean; pollCounter?: boolean },
) {
  return useQuery({
    queryKey: queryKeys.pager.counters(branchId ?? "none"),
    queryFn: () => fetchPagerCounters(branchId as number | string),
    staleTime: 0,
    refetchInterval: options?.pollCounter
      ? () =>
          isTabVisible() ? POLL_INTERVALS.pagerCounterVisible : POLL_INTERVALS.pagerCounterHidden
      : () => (isTabVisible() ? POLL_INTERVALS.pagerBoard : false),
    refetchIntervalInBackground: Boolean(options?.pollCounter),
    enabled: branchId != null && branchId !== "" && (options?.enabled ?? true),
  });
}

export function useDoorkAccount(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.pager.account(),
    queryFn: fetchDoorkAccount,
    staleTime: CACHE_TIMES.STANDARD,
    enabled: options?.enabled ?? true,
  });
}

export function useDoorkPlans(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.pager.plans(),
    queryFn: fetchDoorkPlans,
    staleTime: CACHE_TIMES.STATIC_METADATA,
    enabled: options?.enabled ?? true,
  });
}

export function useDoorkTemplates(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.pager.templates(),
    queryFn: fetchDoorkTemplates,
    staleTime: CACHE_TIMES.STATIC_METADATA,
    enabled: options?.enabled ?? true,
  });
}

function invalidateBranchQueueState(
  qc: ReturnType<typeof useQueryClient>,
  branchId: number | string,
) {
  void qc.invalidateQueries({ queryKey: queryKeys.pager.tickets(branchId) });
  void qc.invalidateQueries({ queryKey: queryKeys.pager.queues(branchId) });
  void qc.invalidateQueries({ queryKey: queryKeys.pager.counters(branchId) });
}

export function useCounterActions(
  counterId: number | string | null | undefined,
  branchId?: number | string | null,
) {
  const qc = useQueryClient();
  const b = branchId ?? "none";

  const openCounter = useMutation({
    mutationFn: () => runCounterAction(counterId as number | string, "open"),
    onSettled: () => invalidateBranchQueueState(qc, b),
  });
  const pauseCounter = useMutation({
    mutationFn: () => runCounterAction(counterId as number | string, "pause"),
    onSettled: () => invalidateBranchQueueState(qc, b),
  });
  const closeCounter = useMutation({
    mutationFn: () => runCounterAction(counterId as number | string, "close"),
    onSettled: () => invalidateBranchQueueState(qc, b),
  });
  /** call-next is NOT optimistic — the server picks the ticket; button disabled until it answers. */
  const callNext = useMutation({
    mutationFn: () => runCounterAction(counterId as number | string, "call-next"),
    onSettled: () => invalidateBranchQueueState(qc, b),
  });
  const recall = useMutation({
    mutationFn: () => runCounterAction(counterId as number | string, "recall"),
    onSettled: () => invalidateBranchQueueState(qc, b),
  });

  return { openCounter, pauseCounter, closeCounter, callNext, recall };
}

export function useTicketActions(branchId: number | string = "none") {
  const qc = useQueryClient();
  const countersKey = queryKeys.pager.counters(branchId);

  /** Optimistic `start` -> current ticket moves to `serving` with rollback on error. */
  const startTicket = useMutation({
    mutationFn: (ticketId: number | string) => runTicketAction(ticketId, "start"),
    onMutate: async (ticketId) => {
      await qc.cancelQueries({ queryKey: countersKey });
      const prevCounters = qc.getQueryData<PagerCounter[]>(countersKey);
      if (prevCounters) {
        const nowIso = new Date().toISOString();
        qc.setQueryData<PagerCounter[]>(
          countersKey,
          prevCounters.map((c) =>
            c.current && String(c.current.id) === String(ticketId)
              ? { ...c, current: { ...c.current, status: "serving", serving_at: nowIso } }
              : c,
          ),
        );
      }
      return { prevCounters };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.prevCounters) qc.setQueryData(countersKey, ctx.prevCounters);
    },
    onSettled: () => invalidateBranchQueueState(qc, branchId),
  });

  /** Optimistic `finish` -> clears counter current ticket with rollback on error. */
  const finishTicket = useMutation({
    mutationFn: (ticketId: number | string) => runTicketAction(ticketId, "finish"),
    onMutate: async (ticketId) => {
      await qc.cancelQueries({ queryKey: countersKey });
      const prevCounters = qc.getQueryData<PagerCounter[]>(countersKey);
      if (prevCounters) {
        qc.setQueryData<PagerCounter[]>(
          countersKey,
          prevCounters.map((c) =>
            c.current && String(c.current.id) === String(ticketId) ? { ...c, current: null } : c,
          ),
        );
      }
      return { prevCounters };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.prevCounters) qc.setQueryData(countersKey, ctx.prevCounters);
    },
    onSettled: () => invalidateBranchQueueState(qc, branchId),
  });

  const transferTicket = useMutation({
    mutationFn: ({ ticketId, queue_id }: { ticketId: number | string; queue_id: number }) =>
      runTicketAction(ticketId, "transfer", { queue_id }),
    onSettled: () => invalidateBranchQueueState(qc, branchId),
  });

  const togglePriority = useMutation({
    mutationFn: ({ ticketId, priority }: { ticketId: number | string; priority: 0 | 1 }) =>
      setPagerTicketPriority(ticketId, priority),
    onSettled: () => invalidateBranchQueueState(qc, branchId),
  });

  return { startTicket, finishTicket, transferTicket, togglePriority };
}

export function useQueueMutations(branchId: number | string) {
  const qc = useQueryClient();

  const createQueue = useMutation({
    mutationFn: (input: PagerQueueInput) => createPagerQueue(branchId, input),
    onSettled: () => {
      invalidateBranchQueueState(qc, branchId);
      void qc.invalidateQueries({ queryKey: queryKeys.pager.account() });
    },
  });
  const updateQueue = useMutation({
    mutationFn: ({ id, input }: { id: number | string; input: Partial<PagerQueueInput> }) =>
      updatePagerQueue(id, input),
    onSettled: () => invalidateBranchQueueState(qc, branchId),
  });
  const removeQueue = useMutation({
    mutationFn: (id: number | string) => deletePagerQueue(id),
    onSettled: () => {
      invalidateBranchQueueState(qc, branchId);
      void qc.invalidateQueries({ queryKey: queryKeys.pager.account() });
    },
  });
  const applyTemplate = useMutation({
    mutationFn: (template: string) => applyPagerTemplate(branchId, template),
    onSettled: () => {
      invalidateBranchQueueState(qc, branchId);
      void qc.invalidateQueries({ queryKey: queryKeys.pager.account() });
    },
  });

  return { createQueue, updateQueue, removeQueue, applyTemplate };
}

export function useCounterMutations(branchId: number | string) {
  const qc = useQueryClient();

  const createCounter = useMutation({
    mutationFn: (input: PagerCounterInput) => createPagerCounter(branchId, input),
    onSettled: () => {
      invalidateBranchQueueState(qc, branchId);
      void qc.invalidateQueries({ queryKey: queryKeys.pager.account() });
    },
  });
  const updateCounter = useMutation({
    mutationFn: ({ id, input }: { id: number | string; input: Partial<PagerCounterInput> }) =>
      updatePagerCounter(id, input),
    onSettled: () => invalidateBranchQueueState(qc, branchId),
  });
  const removeCounter = useMutation({
    mutationFn: (id: number | string) => deletePagerCounter(id),
    onSettled: () => {
      invalidateBranchQueueState(qc, branchId);
      void qc.invalidateQueries({ queryKey: queryKeys.pager.account() });
    },
  });

  return { createCounter, updateCounter, removeCounter };
}

export function useDoorkBillingMutations() {
  const qc = useQueryClient();
  const checkout = useMutation({
    mutationFn: (input: { plan: DoorkPlanKey; cycle?: "monthly" | "yearly" }) =>
      checkoutDoorkPlan(input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.pager.account() });
    },
  });
  const cancel = useMutation({
    mutationFn: () => cancelDoorkPlan(),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.pager.account() });
    },
  });
  return { checkout, cancel };
}
