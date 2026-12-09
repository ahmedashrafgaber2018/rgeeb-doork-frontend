/**
 * Doork (دورك) — pure helpers of the report page (`/dashboard/report`). Formulas from A8.
 * Tested in `__tests__/lib/pager/reportHelpers.test.ts`.
 */
import type { PagerChannel, PagerReport, PagerTicket } from "@/types/pager";

export type ReportRange = "today" | "7d" | "30d" | "custom";
export const REPORT_RANGES: readonly ReportRange[] = ["today", "7d", "30d", "custom"] as const;

export function toIsoDay(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function shiftDays(d: Date, days: number): Date {
  const n = new Date(d);
  n.setDate(n.getDate() + days);
  return n;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Range → `{from, to}` as YYYY-MM-DD (inclusive). `7d` = today and the 6 days before it; `30d` likewise.
 * `custom` uses the given dates (swapped when reversed, falling back to today when missing/invalid).
 */
export function rangeToDates(
  range: ReportRange,
  now: Date = new Date(),
  custom?: { from?: string; to?: string },
): { from: string; to: string } {
  const today = toIsoDay(now);
  switch (range) {
    case "today":
      return { from: today, to: today };
    case "7d":
      return { from: toIsoDay(shiftDays(now, -6)), to: today };
    case "30d":
      return { from: toIsoDay(shiftDays(now, -29)), to: today };
    case "custom": {
      let from = custom?.from && ISO_DAY.test(custom.from) ? custom.from : today;
      let to = custom?.to && ISO_DAY.test(custom.to) ? custom.to : today;
      if (from > to) [from, to] = [to, from];
      return { from, to };
    }
  }
}

export interface PagerKpis {
  tickets: number;
  served: number;
  /** `avg_received_to_ready_sec / 60`, one decimal. */
  avgPrepMin: number;
  /** `avg_ready_to_served_sec / 60`, one decimal. */
  avgPickupMin: number;
  /** `no_show / tickets` as a percentage (0 when no tickets). */
  noShowPct: number;
  /** `(push + whatsapp + sms) / tickets` as a percentage (0 when no tickets). */
  notifiedPct: number;
  p90ReadyMin: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function computeKpis(r: PagerReport | null | undefined): PagerKpis {
  if (!r)
    return {
      tickets: 0,
      served: 0,
      avgPrepMin: 0,
      avgPickupMin: 0,
      noShowPct: 0,
      notifiedPct: 0,
      p90ReadyMin: 0,
    };
  const tickets = r.tickets || 0;
  const notified =
    (r.by_channel?.push ?? 0) + (r.by_channel?.whatsapp ?? 0) + (r.by_channel?.sms ?? 0);
  return {
    tickets,
    served: r.served || 0,
    avgPrepMin: round1((r.avg_received_to_ready_sec || 0) / 60),
    avgPickupMin: round1((r.avg_ready_to_served_sec || 0) / 60),
    noShowPct: tickets > 0 ? round1(((r.no_show || 0) / tickets) * 100) : 0,
    notifiedPct: tickets > 0 ? round1((notified / tickets) * 100) : 0,
    p90ReadyMin: round1((r.p90_ready_sec || 0) / 60),
  };
}

export interface HourPoint extends Record<string, string | number> {
  name: string;
  tickets: number;
  avgReadyMin: number;
}

/** 24 points `00`…`23` — hours without tickets are zero so the bar chart keeps its shape. */
export function hourSeries(r: PagerReport | null | undefined): HourPoint[] {
  const byHour = new Map<number, { tickets: number; avg_ready_sec: number }>();
  for (const h of r?.by_hour ?? []) byHour.set(Number(h.hour), h);
  return Array.from({ length: 24 }, (_, hour) => {
    const p = byHour.get(hour);
    return {
      name: String(hour).padStart(2, "0"),
      tickets: p?.tickets ?? 0,
      avgReadyMin: round1((p?.avg_ready_sec ?? 0) / 60),
    };
  });
}

export interface DayPoint extends Record<string, string | number> {
  name: string;
  tickets: number;
  avgPrepMin: number;
}

/** One point per returned day (chronological), label `MM-DD`. */
export function daySeries(r: PagerReport | null | undefined): DayPoint[] {
  return (r?.by_day ?? [])
    .slice()
    .sort((a, b) => a.day.localeCompare(b.day))
    .map((d) => ({
      name: d.day.slice(5),
      tickets: d.tickets,
      avgPrepMin: round1((d.avg_ready_sec || 0) / 60),
    }));
}

export const CHANNELS: readonly PagerChannel[] = ["none", "push", "whatsapp", "sms"] as const;

export function channelSeries(
  r: PagerReport | null | undefined,
  label: (c: PagerChannel) => string = (c) => c,
): Array<{ key: PagerChannel; name: string; value: number }> {
  return CHANNELS.map((c) => ({ key: c, name: label(c), value: r?.by_channel?.[c] ?? 0 })).filter(
    (x) => x.value > 0,
  );
}

/** CSV cell escaping (RFC 4180) — quotes wrapped when needed. */
export function csvCell(v: string | number | null | undefined): string {
  const s = v == null ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export interface CsvLabels {
  metric: string;
  value: string;
  hour: string;
  tickets: string;
  avgPrepMin: string;
  day: string;
  channel: string;
  kpi: Record<keyof PagerKpis, string>;
  channels: Record<PagerChannel, string>;
}

/**
 * Builds the CSV text (BOM-prefixed so Excel opens Arabic correctly): a KPI block, a by-hour block and a
 * by-day block, each separated by an empty line.
 */
export function buildReportCsv(
  r: PagerReport,
  range: { from: string; to: string },
  labels: CsvLabels,
): string {
  const k = computeKpis(r);
  const lines: string[] = [];
  lines.push([labels.metric, labels.value].map(csvCell).join(","));
  lines.push(["from", range.from].map(csvCell).join(","));
  lines.push(["to", range.to].map(csvCell).join(","));
  (Object.keys(k) as Array<keyof PagerKpis>).forEach((key) => {
    lines.push([labels.kpi[key], k[key]].map(csvCell).join(","));
  });
  lines.push("");
  lines.push([labels.hour, labels.tickets, labels.avgPrepMin].map(csvCell).join(","));
  for (const h of hourSeries(r))
    lines.push([h.name, h.tickets, h.avgReadyMin].map(csvCell).join(","));
  lines.push("");
  lines.push([labels.day, labels.tickets, labels.avgPrepMin].map(csvCell).join(","));
  for (const d of r.by_day ?? []) {
    lines.push([d.day, d.tickets, round1((d.avg_ready_sec || 0) / 60)].map(csvCell).join(","));
  }
  lines.push("");
  lines.push([labels.channel, labels.tickets].map(csvCell).join(","));
  for (const c of CHANNELS)
    lines.push([labels.channels[c], r.by_channel?.[c] ?? 0].map(csvCell).join(","));
  return "﻿" + lines.join("\r\n");
}

export interface TicketsCsvLabels {
  orderNo: string;
  status: string;
  source: string;
  createdAt: string;
  readyAt: string;
  closedAt: string;
  waitedMin: string;
  channel: string;
  note: string;
  /** Localised status names (`pager.status.*`). */
  statuses: Record<string, string>;
  /** Localised source names (`cashier` / `customer`). */
  sources: Record<string, string>;
}

/** Formula-injection guard for free text (note, order number): a leading `= + - @` gets a `'` prefix. */
export function csvTextGuard(s: string): string {
  return /^[=+\-@]/.test(s) ? `'${s}` : s;
}

/** Local `HH:MM` of an ISO timestamp, "" when missing/invalid — Western digits (A9). */
export function csvTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/**
 * Round 2 "تصدير CSV" on the board: one row per ticket of the day (newest first), BOM-prefixed for Excel.
 * `waited` = created → ready (or → close for tickets never marked ready), one decimal minute.
 */
export function buildTicketsCsv(tickets: readonly PagerTicket[], labels: TicketsCsvLabels): string {
  const lines: string[] = [];
  lines.push(
    [
      labels.orderNo,
      labels.status,
      labels.source,
      labels.createdAt,
      labels.readyAt,
      labels.closedAt,
      labels.waitedMin,
      labels.channel,
      labels.note,
    ]
      .map(csvCell)
      .join(","),
  );
  const sorted = tickets.slice().sort((a, b) => b.created_at.localeCompare(a.created_at));
  for (const t of sorted) {
    const start = new Date(t.created_at).getTime();
    const end = new Date(t.ready_at ?? t.closed_at ?? t.served_at ?? "").getTime();
    const waited =
      Number.isFinite(start) && Number.isFinite(end) && end >= start
        ? round1((end - start) / 60_000)
        : "";
    lines.push(
      [
        csvTextGuard(t.order_no),
        labels.statuses[t.status] ?? t.status,
        labels.sources[t.source] ?? t.source,
        csvTime(t.created_at),
        csvTime(t.ready_at),
        csvTime(t.closed_at ?? t.served_at),
        waited,
        t.channel,
        csvTextGuard(t.note ?? ""),
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return "﻿" + lines.join("\r\n");
}

/** Triggers a browser download of text content (no-op outside the browser). */
export function downloadText(
  filename: string,
  text: string,
  mime = "text/csv;charset=utf-8",
): void {
  if (
    typeof document === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function"
  )
    return;
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Triggers a browser download of a data URL / blob URL (PNG, PDF). */
export function downloadUrl(filename: string, url: string): void {
  if (typeof document === "undefined") return;
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
