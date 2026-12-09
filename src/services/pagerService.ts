/**
 * Doork (دورك) QR Pager — authenticated customer API (`/api/customer/pager/*`).
 * Backend brief §3. Every response is a `{status, message, data}` envelope; helpers below unwrap `data`.
 */
import { api, API_BASE_URL, ApiError } from "@/lib/api";
import { endpoints } from "@/lib/endpoints";
import { pickObject, pickArray, type RawObject } from "@/lib/raw-response";
import type {
  CreateTicketInput,
  DoorkAccount,
  DoorkPlanItem,
  DoorkPlanKey,
  DoorkTemplate,
  PagerBranchRow,
  PagerBranchSettings,
  PagerBranchSettingsInput,
  PagerCounter,
  PagerQueue,
  PagerReport,
  PagerStatus,
  PagerTicket,
  PagerTicketCounts,
  PagerTicketsPage,
  PagerTicketsQuery,
  QueueField,
} from "@/types/pager";

export { ApiError };

export type DoorkPlanErrorCode = "doork_limit_reached" | "doork_feature_not_in_plan";

export class DoorkPlanError extends Error {
  readonly code: DoorkPlanErrorCode;
  readonly limit?: string;
  readonly status: number;
  readonly body: unknown;

  constructor(code: DoorkPlanErrorCode, limit?: string, body?: unknown, status = 402) {
    super(code);
    this.name = "DoorkPlanError";
    this.code = code;
    this.limit = limit;
    this.status = status;
    this.body = body;
    Object.setPrototypeOf(this, DoorkPlanError.prototype);
  }
}

export function isDoorkPlanError(err: unknown): err is DoorkPlanError {
  return err instanceof DoorkPlanError;
}

export const DOORK_PLAN_ERROR_EVENT = "doork:plan-error";

export function emitDoorkPlanError(
  limit?: string,
  code: DoorkPlanErrorCode = "doork_feature_not_in_plan",
  body?: unknown,
): DoorkPlanError {
  const planErr = new DoorkPlanError(code, limit, body);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(DOORK_PLAN_ERROR_EVENT, { detail: planErr }));
  }
  return planErr;
}

function maybeThrowDoorkPlanError(err: unknown): never {
  if (err instanceof ApiError) {
    const key = pagerErrorKey(err);
    const isPlanCode = key === "doork_limit_reached" || key === "doork_feature_not_in_plan";
    if (err.status === 402 || isPlanCode) {
      const code: DoorkPlanErrorCode =
        key === "doork_feature_not_in_plan" ? "doork_feature_not_in_plan" : "doork_limit_reached";
      const b = (err.body ?? {}) as RawObject;
      const d = (b.data ?? {}) as RawObject;
      const limit =
        (typeof d.limit === "string" && d.limit) ||
        (typeof d.feature === "string" && d.feature) ||
        (typeof b.limit === "string" && b.limit) ||
        (typeof b.feature === "string" && b.feature) ||
        undefined;
      const planErr = new DoorkPlanError(code, limit, err.body, err.status || 402);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(DOORK_PLAN_ERROR_EVENT, { detail: planErr }));
      }
      throw planErr;
    }
  }
  throw err;
}

async function withPlanCheck<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    return maybeThrowDoorkPlanError(err);
  }
}

// ── unwrap helpers (exported for tests) ───────────────────────────────────

const EMPTY_COUNTS: PagerTicketCounts = {
  received: 0,
  preparing: 0,
  ready: 0,
  served: 0,
  no_show: 0,
  cancelled: 0,
};

export function unwrapTicket(raw: unknown): PagerTicket {
  return pickObject(raw) as unknown as PagerTicket;
}

export function unwrapSettings(raw: unknown): PagerBranchSettings {
  const s = pickObject(raw) as unknown as PagerBranchSettings;
  return {
    ...s,
    channels: s.channels ?? { push: true, whatsapp: false, sms: false },
    texts: s.texts ?? {},
  };
}

export function unwrapBranches(raw: unknown): PagerBranchRow[] {
  return pickArray(raw) as unknown as PagerBranchRow[];
}

export function unwrapTicketsPage(raw: unknown): PagerTicketsPage {
  const d = pickObject(raw);
  const tickets = Array.isArray(d.tickets) ? (d.tickets as unknown as PagerTicket[]) : [];
  const counts = {
    ...EMPTY_COUNTS,
    ...((d.counts as Partial<PagerTicketCounts> | undefined) ?? {}),
  };
  return { tickets, counts };
}

export function unwrapReport(raw: unknown): PagerReport {
  const r = pickObject(raw) as unknown as Partial<PagerReport>;
  return {
    tickets: r.tickets ?? 0,
    served: r.served ?? 0,
    no_show: r.no_show ?? 0,
    cancelled: r.cancelled ?? 0,
    avg_received_to_ready_sec: r.avg_received_to_ready_sec ?? 0,
    avg_ready_to_served_sec: r.avg_ready_to_served_sec ?? 0,
    p90_ready_sec: r.p90_ready_sec ?? 0,
    by_hour: r.by_hour ?? [],
    by_channel: { none: 0, push: 0, whatsapp: 0, sms: 0, ...(r.by_channel ?? {}) },
    by_day: r.by_day ?? [],
    ...(r.by_queue ? { by_queue: r.by_queue } : {}),
    ...(r.by_counter ? { by_counter: r.by_counter } : {}),
  };
}

/**
 * Reads the message key the backend put in a 4xx body (`{status:false, message:"pager_order_exists", data}`).
 * The locale middleware may already have translated `message`; `code` / `error` hold the raw key when present.
 */
const KEY_RE = /^[a-z][a-z0-9_.]*$/;
export function pagerErrorKey(err: unknown): string | undefined {
  if (!(err instanceof ApiError)) return undefined;
  const b = err.body as RawObject | undefined;
  if (b && typeof b === "object") {
    for (const k of ["code", "error_code", "key", "error", "message"]) {
      const v = b[k];
      // only a message KEY — the locale middleware may have translated `message` into a sentence
      if (typeof v === "string" && KEY_RE.test(v)) return v;
    }
  }
  // No key in the body → derive from the status (backend §3/§5: 409 = duplicate order on create, closed ticket
  // on a status change). 422 is left to the caller (validation on create, invalid transition on PATCH).
  if (err.status === 409)
    return existingTicketFrom409(err) ? "pager_order_exists" : "pager_ticket_closed";
  return undefined;
}

/** The existing ticket carried in a 409 `pager_order_exists` body, if any. */
export function existingTicketFrom409(err: unknown): PagerTicket | null {
  if (!(err instanceof ApiError) || err.status !== 409) return null;
  const b = err.body as RawObject | undefined;
  const d = b?.data;
  if (d && typeof d === "object" && "code" in (d as RawObject)) return d as unknown as PagerTicket;
  return null;
}

// ── branches / settings ───────────────────────────────────────────────────

/** `GET /branches` — every branch of the client (settings row lazily created → token always present). */
export async function fetchPagerBranches(): Promise<PagerBranchRow[]> {
  const raw = await api.get<unknown>(endpoints.pager.branches);
  return unwrapBranches(raw);
}

export async function fetchPagerSettings(branchId: number | string): Promise<PagerBranchSettings> {
  const raw = await api.get<unknown>(endpoints.pager.settings(branchId));
  return unwrapSettings(raw);
}

/** `PUT /branches/{b}/settings` (pager.manage). Validation errors come back as 422 `ApiError`. */
export async function savePagerSettings(
  branchId: number | string,
  input: PagerBranchSettingsInput,
): Promise<PagerBranchSettings> {
  const raw = await api.put<unknown>(endpoints.pager.settings(branchId), input);
  return unwrapSettings(raw);
}

/** `POST …/regenerate-token` (pager.manage) — old printed QR stickers stop working. */
export async function regeneratePagerToken(
  branchId: number | string,
): Promise<PagerBranchSettings> {
  const raw = await api.post<unknown>(endpoints.pager.regenerate(branchId));
  return unwrapSettings(raw);
}

// ── tickets ───────────────────────────────────────────────────────────────

/** `GET /branches/{b}/tickets?day=YYYY-MM-DD&status=a,b&q=` → `{tickets, counts}` (today by default, max 500). */
export async function fetchPagerTickets(
  branchId: number | string,
  query: PagerTicketsQuery = {},
): Promise<PagerTicketsPage> {
  const status = Array.isArray(query.status) ? query.status.join(",") : query.status;
  const raw = await api.get<unknown>(endpoints.pager.tickets(branchId), {
    query: { day: query.day, status, q: query.q },
  });
  return unwrapTicketsPage(raw);
}

/**
 * `POST /branches/{b}/tickets` → 201 ticket_resource.
 *
 * Duplicate `order_no` on the same business day → the backend answers **409 `pager_order_exists`** with the
 * existing ticket in `data`. This function rethrows the `ApiError` untouched so callers can inspect it:
 * ```ts
 * try { await createPagerTicket(b, { order_no }) }
 * catch (err) {
 *   if (err instanceof ApiError && err.status === 409) {
 *     const existing = existingTicketFrom409(err); // PagerTicket | null  (== err.body?.data)
 *   }
 * }
 * ```
 * Other failures: 422 (validation, first error only), 403 (add-on / permission), 404 `branch_not_found`.
 */
export async function createPagerTicket(
  branchId: number | string,
  input: CreateTicketInput,
): Promise<PagerTicket> {
  const body: CreateTicketInput = { ...input };
  if (body.order_no !== undefined) {
    body.order_no = body.order_no.trim().toUpperCase();
    if (!body.order_no) delete body.order_no; // auto mode: let the backend assign the number
  }
  const raw = await api.post<unknown>(endpoints.pager.tickets(branchId), body);
  return unwrapTicket(raw);
}

/**
 * `PATCH /tickets/{id} {status}` — allowed transitions (backend §5):
 * received→preparing|ready, preparing→ready, ready→served, ready→preparing (undo ≤ 2 min), any open→cancelled.
 * Closed ticket → 409 `pager_ticket_closed`; disallowed move → 422 `pager_invalid_transition`.
 */
export async function setPagerTicketStatus(
  id: number | string,
  status: PagerStatus,
): Promise<PagerTicket> {
  const raw = await api.patch<unknown>(endpoints.pager.ticket(id), { status });
  return unwrapTicket(raw);
}

/** `PATCH /tickets/{id} {note?, eta_min?}` — edit without changing status. */
export async function updatePagerTicket(
  id: number | string,
  patch: { note?: string | null; eta_min?: number | null },
): Promise<PagerTicket> {
  const raw = await api.patch<unknown>(endpoints.pager.ticket(id), patch);
  return unwrapTicket(raw);
}

/** `POST /branches/{b}/tickets/bulk-status {ids[], status}` → `{updated}`. */
export async function bulkPagerStatus(
  branchId: number | string,
  ids: Array<number | string>,
  status: PagerStatus,
): Promise<{ updated: number }> {
  const raw = await api.post<unknown>(endpoints.pager.bulk(branchId), { ids, status });
  const d = pickObject(raw);
  return { updated: typeof d.updated === "number" ? d.updated : Number(d.updated ?? 0) || 0 };
}

/**
 * `POST /tickets/{id}/adopt` — a ticket the CUSTOMER created (`source=customer`) becomes the cashier's
 * (`source=cashier`, `created_by` set). Used from the duplicate dialog when the cashier types a number the
 * customer already registered. Returns the updated ticket.
 */
export async function adoptPagerTicket(id: number | string): Promise<PagerTicket> {
  const raw = await api.post<unknown>(endpoints.pager.adopt(id));
  return unwrapTicket(raw);
}

/** `DELETE /tickets/{id}` (pager.manage) → soft cancel; returns the ticket with status `cancelled`. */
export async function cancelPagerTicket(id: number | string): Promise<PagerTicket> {
  const raw = await api.delete<unknown>(endpoints.pager.ticket(id));
  return unwrapTicket(raw);
}

// ── report / QR ───────────────────────────────────────────────────────────

/** `GET /branches/{b}/report?from=YYYY-MM-DD&to=YYYY-MM-DD`. */
export async function fetchPagerReport(
  branchId: number | string,
  from: string,
  to: string,
): Promise<PagerReport> {
  const raw = await api.get<unknown>(endpoints.pager.report(branchId), { query: { from, to } });
  return unwrapReport(raw);
}

/**
 * URL of the server-rendered QR PNG (`GET /branches/{b}/qr.png?size=`). It is an authenticated endpoint, so this
 * URL only works inside the dashboard session (proxy + cookie); for a downloadable/printable QR prefer rendering
 * `branchLink(settings.token)` (`@/lib/pager/links`) client-side with `qrcode`.
 */
export function pagerQrPngUrl(branchId: number | string, size = 600): string {
  return `${API_BASE_URL}${endpoints.pager.qr(branchId)}?size=${encodeURIComponent(String(size))}`;
}

// ── queues, counters, counter/ticket actions, templates & Doork SaaS billing (A2) ──

export interface PagerQueueInput {
  name_ar: string;
  name_en: string;
  prefix: string;
  enabled?: boolean;
  sort_order?: number;
  avg_service_min?: number;
  max_waiting?: number | null;
  fields?: QueueField[];
}

export interface PagerCounterInput {
  name_ar: string;
  name_en: string;
  queue_ids?: number[];
  state?: "open" | "paused" | "closed";
}

export function unwrapQueues(raw: unknown): PagerQueue[] {
  return pickArray(raw) as unknown as PagerQueue[];
}

export function unwrapCounters(raw: unknown): PagerCounter[] {
  return pickArray(raw) as unknown as PagerCounter[];
}

export async function fetchPagerQueues(branchId: number | string): Promise<PagerQueue[]> {
  const raw = await withPlanCheck(() => api.get<unknown>(endpoints.pager.queues(branchId)));
  return unwrapQueues(raw);
}

export async function createPagerQueue(
  branchId: number | string,
  input: PagerQueueInput,
): Promise<PagerQueue> {
  const raw = await withPlanCheck(() => api.post<unknown>(endpoints.pager.queues(branchId), input));
  return pickObject(raw) as unknown as PagerQueue;
}

export async function updatePagerQueue(
  id: number | string,
  input: Partial<PagerQueueInput>,
): Promise<PagerQueue> {
  const raw = await withPlanCheck(() => api.put<unknown>(endpoints.pager.queue(id), input));
  return pickObject(raw) as unknown as PagerQueue;
}

export async function deletePagerQueue(id: number | string): Promise<void> {
  await withPlanCheck(() => api.delete<unknown>(endpoints.pager.queue(id)));
}

export async function fetchPagerCounters(branchId: number | string): Promise<PagerCounter[]> {
  const raw = await withPlanCheck(() => api.get<unknown>(endpoints.pager.counters(branchId)));
  return unwrapCounters(raw);
}

export async function createPagerCounter(
  branchId: number | string,
  input: PagerCounterInput,
): Promise<PagerCounter> {
  const raw = await withPlanCheck(() =>
    api.post<unknown>(endpoints.pager.counters(branchId), input),
  );
  return pickObject(raw) as unknown as PagerCounter;
}

export async function updatePagerCounter(
  id: number | string,
  input: Partial<PagerCounterInput>,
): Promise<PagerCounter> {
  const raw = await withPlanCheck(() => api.put<unknown>(endpoints.pager.counter(id), input));
  return pickObject(raw) as unknown as PagerCounter;
}

export async function deletePagerCounter(id: number | string): Promise<void> {
  await withPlanCheck(() => api.delete<unknown>(endpoints.pager.counter(id)));
}

export async function runCounterAction(
  counterId: number | string,
  action: "open" | "pause" | "close" | "call-next" | "recall",
): Promise<{ counter?: PagerCounter; ticket?: PagerTicket | null }> {
  const raw = await withPlanCheck(() =>
    api.post<unknown>(endpoints.pager.counterAction(counterId, action)),
  );
  const d = pickObject(raw);
  if ("ticket" in d || "counter" in d) {
    return {
      counter: (d.counter as PagerCounter | undefined) ?? undefined,
      ticket: (d.ticket as PagerTicket | null | undefined) ?? null,
    };
  }
  return { counter: d as unknown as PagerCounter };
}

export async function runTicketAction(
  ticketId: number | string,
  action: "start" | "finish" | "transfer",
  body?: { queue_id?: number },
): Promise<PagerTicket> {
  const raw = await withPlanCheck(() =>
    api.post<unknown>(endpoints.pager.ticketAction(ticketId, action), body),
  );
  return unwrapTicket(raw);
}

export async function setPagerTicketPriority(
  ticketId: number | string,
  priority: 0 | 1,
): Promise<PagerTicket> {
  const raw = await withPlanCheck(() =>
    api.patch<unknown>(endpoints.pager.ticket(ticketId), { priority }),
  );
  return unwrapTicket(raw);
}

export async function applyPagerTemplate(
  branchId: number | string,
  template: string,
): Promise<{ queues: PagerQueue[] }> {
  const raw = await withPlanCheck(() =>
    api.post<unknown>(endpoints.pager.applyTemplate(branchId), { template }),
  );
  const d = pickObject(raw);
  const queues = Array.isArray(d.queues)
    ? (d.queues as unknown as PagerQueue[])
    : unwrapQueues(raw);
  return { queues };
}

export async function fetchDoorkAccount(): Promise<DoorkAccount> {
  const raw = await api.get<unknown>(endpoints.doork.account);
  return pickObject(raw) as unknown as DoorkAccount;
}

export async function fetchDoorkPlans(): Promise<DoorkPlanItem[]> {
  const raw = await api.get<unknown>(endpoints.doork.plans);
  return pickArray(raw) as unknown as DoorkPlanItem[];
}

export async function fetchDoorkTemplates(): Promise<DoorkTemplate[]> {
  const raw = await api.get<unknown>(endpoints.doork.templates);
  return pickArray(raw) as unknown as DoorkTemplate[];
}

export async function checkoutDoorkPlan(input: {
  plan: DoorkPlanKey;
  cycle?: "monthly" | "yearly";
}): Promise<{ payment_url?: string; account?: DoorkAccount }> {
  const raw = await withPlanCheck(() => api.post<unknown>(endpoints.doork.checkout, input));
  const d = pickObject(raw);
  return {
    payment_url: typeof d.payment_url === "string" ? d.payment_url : undefined,
    account: (d.account as DoorkAccount | undefined) ?? undefined,
  };
}

export async function cancelDoorkPlan(): Promise<DoorkAccount> {
  const raw = await api.post<unknown>(endpoints.doork.cancel);
  return pickObject(raw) as unknown as DoorkAccount;
}
