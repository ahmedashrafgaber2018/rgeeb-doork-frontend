/**
 * Doork (دورك) — QR Pager types.
 * Copied verbatim from QR_PAGER_FRONTEND_AND_OTHERS.md §A1 / QR_PAGER_BACKEND.md §0, §3, §4. Do not widen.
 */

// ── §0 fixed vocabulary ───────────────────────────────────────────────────
export const PAGER_ADDON_KEY = "qr_pager" as const;

export type PagerMode = "pager" | "queue";
export type PagerStatus =
  "received" | "preparing" | "ready" | "serving" | "served" | "no_show" | "cancelled";
export const PAGER_STATUSES: readonly PagerStatus[] = [
  "received",
  "preparing",
  "ready",
  "serving",
  "served",
  "no_show",
  "cancelled",
] as const;
export type CounterState = "open" | "paused" | "closed";
export type DoorkPlanKey = "free" | "pro" | "business" | "enterprise";
export type QueueFieldKey = "name" | "phone" | "plate" | "reason" | "id_last4";
export interface QueueField {
  key: QueueFieldKey;
  required?: boolean;
}
export interface PagerQueue {
  id: number;
  name_ar: string;
  name_en: string;
  prefix: string;
  enabled: boolean;
  sort_order: number;
  avg_service_min: number;
  max_waiting: number | null;
  fields: QueueField[];
  waiting: number;
  eta_sec: number;
  served_today: number;
  avg_wait_sec_today: number;
}
export interface PagerCounter {
  id: number;
  name_ar: string;
  name_en: string;
  state: CounterState;
  state_source: "manual" | "vision";
  queue_ids: number[];
  user: { id: number; name: string } | null;
  current: PagerTicket | null;
}
export interface PublicQueue {
  id: number;
  name_ar: string;
  name_en: string;
  waiting: number;
  eta_sec: number;
  open: boolean;
  fields: QueueField[];
}
export interface PublicCall {
  order_no: string;
  counter_ar: string;
  counter_en: string;
  at: string;
  name?: string;
}
export interface DoorkLimits {
  plan: DoorkPlanKey;
  max_branches: number | null;
  max_queues: number | null;
  max_counters: number | null;
  tickets_month: number | null;
  report_days: number;
  branding: boolean;
  voice_call: boolean;
  remote_join: boolean;
  rating: boolean;
  transfer: boolean;
  api: boolean;
}
export interface DoorkUsage {
  month: string;
  tickets: number;
  messages: number;
}
export interface DoorkAccount {
  plan: DoorkPlanKey;
  status: string;
  template: string | null;
  period_end: string | null;
  limits: DoorkLimits;
  usage: DoorkUsage;
  branches: number;
}
export interface DoorkPlanItem {
  plan: DoorkPlanKey;
  name_ar?: string;
  name_en?: string;
  price_monthly_sar: number | null;
  price_yearly_sar?: number | null;
  limits: DoorkLimits;
  popular?: boolean;
}
export interface DoorkTemplate {
  key: string;
  name_ar: string;
  name_en: string;
  description_ar?: string;
  description_en?: string;
  queues_count?: number;
  queues?: Array<{ name_ar: string; name_en: string; prefix: string; avg_service_min?: number }>;
  requires_feature?: "transfer" | "remote_join" | "voice_call" | "rating" | string | null;
}
/** Terminal states — the backend answers 409 `pager_ticket_closed` for any further transition. */
export const PAGER_CLOSED_STATUSES: readonly PagerStatus[] = [
  "served",
  "no_show",
  "cancelled",
] as const;
export function isClosedStatus(s: PagerStatus | string | null | undefined): boolean {
  return s === "served" || s === "no_show" || s === "cancelled";
}

export type PagerChannel = "none" | "push" | "whatsapp" | "sms";
export type PagerSource = "cashier" | "customer";
export type PagerOrderNoMode = "manual" | "auto";
export type PagerTexts = Partial<
  Record<"welcome_ar" | "welcome_en" | "ready_ar" | "ready_en", string>
>;
export interface PagerChannels {
  push: boolean;
  whatsapp: boolean;
  sms: boolean;
}

// ── §3 customer API resources ─────────────────────────────────────────────
export interface PagerTicket {
  id: number;
  code: string;
  order_no: string;
  status: PagerStatus;
  source: PagerSource;
  note: string | null;
  eta_min: number | null;
  version: number;
  created_at: string;
  preparing_at: string | null;
  ready_at: string | null;
  served_at: string | null;
  closed_at: string | null;
  channel: PagerChannel;
  notified_at: string | null;
  notify_error: string | null;
  has_phone: boolean;
  ticket_url: string;
  waited_sec: number;
  since_ready_sec: number;
  // Queue mode additions (A2)
  queue_id?: number | null;
  queue_name_ar?: string | null;
  queue_name_en?: string | null;
  counter_id?: number | null;
  counter_name_ar?: string | null;
  counter_name_en?: string | null;
  priority?: 0 | 1;
  customer_name?: string | null;
  serving_at?: string | null;
  recall_count?: number;
  ahead?: number | null;
  eta_sec?: number | null;
  rating?: number | null;
}

/** `GET /branches/{b}/tickets` → `{tickets, counts}`. */
export interface PagerTicketCounts {
  received: number;
  preparing: number;
  ready: number;
  served: number;
  no_show: number;
  /** Round 2: the backend may omit it on older builds — views fall back to counting the list. */
  cancelled: number;
}
export interface PagerTicketsPage {
  tickets: PagerTicket[];
  counts: PagerTicketCounts;
}

export interface PagerBranchSettings {
  branch_id: number;
  token: string;
  qr_url: string;
  board_url: string;
  enabled: boolean;
  display_name_ar: string | null;
  display_name_en: string | null;
  logo_url: string | null;
  theme_color: string;
  eta_min: number;
  auto_no_show_min: number;
  allow_customer_create: boolean;
  channels: PagerChannels;
  texts: PagerTexts;
  order_no_mode: PagerOrderNoMode;
  // Queue mode additions (A2)
  mode?: PagerMode;
  near_alert_at?: number;
  allow_remote_join?: boolean;
  show_names_on_board?: boolean;
  ask_rating?: boolean;
  voice_call?: boolean;
}
/** Body of `PUT /branches/{b}/settings` — every field optional (partial update). */
export type PagerBranchSettingsInput = Partial<
  Omit<PagerBranchSettings, "branch_id" | "token" | "qr_url" | "board_url">
>;

export interface PagerBranchRow {
  branch_id: number;
  name: string;
  enabled: boolean;
  token: string;
  qr_url: string;
  open_tickets: number;
}

/** Body of `POST /branches/{b}/tickets`. `order_no` required in `manual` mode, optional in `auto`. */
export interface CreateTicketInput {
  order_no?: string;
  note?: string;
  eta_min?: number;
  phone?: string;
  channel?: Exclude<PagerChannel, "none" | "push">;
  /** Must be `true` whenever `phone` is given (cashier confirms verbally). */
  consent?: boolean;
  /** Queue mode walk-in ticket creation (A4). */
  queue_id?: number;
  customer_name?: string;
  priority?: 0 | 1;
}

/** Filters of `GET /branches/{b}/tickets`. */
export interface PagerTicketsQuery {
  /** YYYY-MM-DD, defaults to today (business day, Asia/Riyadh). */
  day?: string;
  status?: PagerStatus[] | string;
  q?: string;
}

export interface PagerReportQueueRow {
  queue_id: number;
  name_ar: string;
  name_en: string;
  tickets: number;
  served: number;
  no_show: number;
  avg_wait_sec: number;
  avg_service_sec: number;
}
export interface PagerReportCounterRow {
  counter_id: number;
  name_ar: string;
  name_en: string;
  served: number;
  avg_service_sec: number;
}

export interface PagerReport {
  tickets: number;
  served: number;
  no_show: number;
  cancelled: number;
  avg_received_to_ready_sec: number;
  avg_ready_to_served_sec: number;
  p90_ready_sec: number;
  by_hour: { hour: number; tickets: number; avg_ready_sec: number }[];
  by_channel: Record<PagerChannel, number>;
  by_day: { day: string; tickets: number; avg_ready_sec: number }[];
  by_queue?: PagerReportQueueRow[];
  by_counter?: PagerReportCounterRow[];
}

// ── §4 public API resources (no auth) ─────────────────────────────────────
export interface PublicBranch {
  enabled: boolean;
  mode?: PagerMode;
  queues?: PublicQueue[];
  branding?: boolean;
  remote_join?: boolean;
  branch: {
    name_ar: string;
    name_en: string;
    logo_url: string | null;
    theme_color: string;
    eta_min: number;
    allow_customer_create: boolean;
    channels: PagerChannels;
    texts: PagerTexts;
    mode?: PagerMode;
    queues?: PublicQueue[];
    branding?: boolean;
    remote_join?: boolean;
  };
}

/** `POST /api/p/{token}/find` → `{code, ticket_url}`. */
export interface PublicFindResult {
  code: string;
  ticket_url: string;
}

export interface PublicTicket {
  code: string;
  order_no: string;
  status: PagerStatus;
  version: number;
  eta_min: number;
  created_at: string;
  preparing_at: string | null;
  ready_at: string | null;
  served_at: string | null;
  closed_at: string | null;
  branch: {
    name_ar: string;
    name_en: string;
    logo_url: string | null;
    theme_color: string;
    texts: PagerTexts;
    branding?: boolean;
    near_alert_at?: number | null;
  };
  channel: PagerChannel;
  can_subscribe: PagerChannels;
  poll_sec: number;
  push_public_key: string | null;
  /** §4a-3: true when the server wants the page to stop polling (closed > 10 min, older than 2 h, branch disabled). */
  stop?: boolean;
  // Queue mode additions (A2 / A5)
  mode?: PagerMode;
  queue?: { id?: number; name_ar?: string; name_en?: string } | string | null;
  ahead?: number | null;
  eta_sec?: number | null;
  counter?: { id?: number; name_ar?: string; name_en?: string } | string | null;
  paused?: boolean;
  can_rate?: boolean;
  rating?: number | null;
  near_alert_at?: number | null;
  branding?: boolean;
}

/** Round 2: an open ticket created in the last 90 s (newest first, max 5) — the customer display shows its QR. */
export interface PublicBoardRecent {
  order_no: string;
  code: string;
  created_at: string;
}

/** `version` is a STRING etag — compare as string, never parse. */
export interface PublicBoard {
  version: string;
  preparing: string[];
  ready: string[];
  /** Round 2 (`version` covers it too); absent on older backends. */
  recent?: PublicBoardRecent[];
  /** §4a-3: server-side stop signal for the board loop. */
  stop?: boolean;
  // Queue mode additions (A2 / A5)
  mode?: PagerMode;
  calls?: PublicCall[];
  queues?: Array<{ id: number; name_ar: string; name_en: string; waiting: number }>;
  voice_call?: boolean;
}

/** `{unchanged:true}` is also what an HTTP 304 (`If-None-Match`) becomes client-side; `stop` may ride on either form. */
export type NowUnchanged = { version: number | string; unchanged: true; stop?: boolean };
export type NowResponse<T> = T | NowUnchanged;
export function isUnchanged<T>(r: NowResponse<T>): r is NowUnchanged {
  return typeof r === "object" && r !== null && (r as { unchanged?: unknown }).unchanged === true;
}
/** Server-side stop flag of either `NowResponse` form. */
export function wantsStop<T>(r: NowResponse<T>): boolean {
  return typeof r === "object" && r !== null && (r as { stop?: unknown }).stop === true;
}

/** Body of `POST /api/t/{code}/subscribe`. */
export type SubscribeInput =
  | {
      kind: "push";
      subscription:
        { endpoint: string; keys: { p256dh: string; auth: string } } | PushSubscriptionJSON;
      consent: true;
    }
  | { kind: "whatsapp" | "sms"; phone: string; consent: true };

export interface SubscribeResult {
  ok: true;
  channel: PagerChannel;
}
