"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  Bell,
  Clock,
  FileDown,
  FileSpreadsheet,
  Loader2,
  Ticket,
  Timer,
  UserX,
} from "lucide-react";
import { Button } from "@ahmedashrafgaber2018/ui";
import { Card, CardContent, CardHeader, CardTitle } from "@ahmedashrafgaber2018/ui";
import { Input } from "@ahmedashrafgaber2018/ui";
import { Label } from "@ahmedashrafgaber2018/ui";
import { Skeleton } from "@ahmedashrafgaber2018/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ahmedashrafgaber2018/ui";
const BarChartComponent = dynamic(
  () => import("@/components/charts/Charts").then((m) => m.BarChartComponent),
  { ssr: false, loading: () => <Skeleton className="h-64 w-full rounded-xl" /> },
);
const LineChartComponent = dynamic(
  () => import("@/components/charts/Charts").then((m) => m.LineChartComponent),
  { ssr: false, loading: () => <Skeleton className="h-64 w-full rounded-xl" /> },
);
import { Donut } from "@/components/dashboard/Donut";
import { MetricCard } from "@/components/charts/MetricCard";
import { usePagerBranches, usePagerReport } from "@/services/pager/queries";
import { useIsAr } from "@ahmedashrafgaber2018/ui";
import { cn } from "@ahmedashrafgaber2018/ui";
import type { PagerChannel } from "@/types/pager";
import { BRANCH_STORAGE_KEY, pickBranch } from "@/lib/pager/boardHelpers";
import {
  REPORT_RANGES,
  buildReportCsv,
  channelSeries,
  computeKpis,
  daySeries,
  downloadText,
  downloadUrl,
  hourSeries,
  rangeToDates,
  toIsoDay,
  type CsvLabels,
  type ReportRange,
} from "@/lib/pager/reportHelpers";

const CHANNEL_COLORS: Record<PagerChannel, string> = {
  none: "var(--muted-foreground)",
  push: "oklch(0.78 0.175 60)",
  whatsapp: "oklch(0.7 0.16 145)",
  sms: "oklch(0.65 0.15 200)",
};

const readStorage = (k: string): string | null => {
  try {
    return typeof window === "undefined" ? null : window.localStorage.getItem(k);
  } catch {
    return null;
  }
};

/** `?range=` / `?branch=` from the board's "تقرير اليوم" link (round 2) — invalid values are ignored. */
export function initialReportSelection(
  params: {
    get: (k: string) => string | null;
  } | null,
): { range: ReportRange | null; branch: number | null } {
  const r = params?.get("range");
  const b = params?.get("branch");
  const range = r && (REPORT_RANGES as readonly string[]).includes(r) ? (r as ReportRange) : null;
  const n = b != null && b !== "" ? Number(b) : NaN;
  return { range, branch: Number.isInteger(n) && n > 0 ? n : null };
}

export default function PagerReportView() {
  const { t } = useTranslation();
  const isAr = useIsAr();
  const searchParams = useSearchParams();
  const preselect = React.useMemo(() => initialReportSelection(searchParams), [searchParams]);

  const branchesQ = usePagerBranches();
  const branches = branchesQ.data ?? [];
  const [branchId, setBranchId] = React.useState<number | null>(null);
  React.useEffect(() => {
    if (branches.length === 0) return;
    setBranchId((cur) =>
      cur != null && branches.some((b) => b.branch_id === cur)
        ? cur
        : pickBranch(
            preselect.branch != null ? String(preselect.branch) : readStorage(BRANCH_STORAGE_KEY),
            branches,
          ),
    );
  }, [branches, preselect.branch]);
  const branch = branches.find((b) => b.branch_id === branchId);

  const [range, setRange] = React.useState<ReportRange>(preselect.range ?? "today");
  const [custom, setCustom] = React.useState<{ from: string; to: string }>(() => ({
    from: toIsoDay(new Date()),
    to: toIsoDay(new Date()),
  }));
  const dates = React.useMemo(() => rangeToDates(range, new Date(), custom), [range, custom]);

  const reportQ = usePagerReport(branchId, dates.from, dates.to);
  const report = reportQ.data;
  const kpis = computeKpis(report);
  const channelLabel = React.useCallback(
    (c: PagerChannel) => t(`pager.report.channel${c.charAt(0).toUpperCase()}${c.slice(1)}`),
    [t],
  );
  const hours = React.useMemo(() => hourSeries(report), [report]);
  const days = React.useMemo(() => daySeries(report), [report]);
  const channels = React.useMemo(() => channelSeries(report, channelLabel), [report, channelLabel]);
  const isEmpty = !!report && report.tickets === 0;

  const labels = React.useMemo<CsvLabels>(
    () => ({
      metric: t("pager.report.metric"),
      value: t("pager.report.value"),
      hour: t("pager.report.hour"),
      tickets: t("pager.report.tickets"),
      avgPrepMin: t("pager.report.avgPrepMin"),
      day: t("pager.report.day"),
      channel: t("pager.report.channel"),
      kpi: {
        tickets: t("pager.report.tickets"),
        served: t("pager.report.served"),
        avgPrepMin: t("pager.report.avgPrep"),
        avgPickupMin: t("pager.report.avgPickup"),
        noShowPct: t("pager.report.noShowRate"),
        notifiedPct: t("pager.report.notifiedRate"),
        p90ReadyMin: t("pager.report.p90"),
      },
      channels: {
        none: channelLabel("none"),
        push: channelLabel("push"),
        whatsapp: channelLabel("whatsapp"),
        sms: channelLabel("sms"),
      },
    }),
    [t, channelLabel],
  );

  const fileBase = `doork-report-${branchId ?? "branch"}-${dates.from}_${dates.to}`;

  const exportCsv = () => {
    if (!report) return;
    downloadText(`${fileBase}.csv`, buildReportCsv(report, dates, labels));
    toast.success(t("pager.report.exported"));
  };

  const [pdfBusy, setPdfBusy] = React.useState(false);
  const exportPdf = async () => {
    if (!report) return;
    setPdfBusy(true);
    try {
      const [{ pdf }, { ReportPdf }] = await Promise.all([
        import("@react-pdf/renderer"),
        import("@/components/pager/ReportPdf"),
      ]);
      const blob = await pdf(
        <ReportPdf
          report={report}
          range={dates}
          isAr={isAr}
          labels={{
            ...labels,
            title: t("pager.report.pdfTitle", { branch: branch?.name ?? "" }),
            period: t("pager.report.period", { from: dates.from, to: dates.to }),
            generated: t("pager.report.generated", {
              at: new Date().toLocaleString(isAr ? "ar-SA-u-nu-latn-ca-gregory" : "en-GB"),
            }),
            byHour: t("pager.report.byHour"),
            byDay: t("pager.report.byDay"),
            byChannel: t("pager.report.byChannel"),
          }}
        />,
      ).toBlob();
      const url = URL.createObjectURL(blob);
      downloadUrl(`${fileBase}.pdf`, url);
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast.success(t("pager.report.exported"));
    } catch {
      toast.error(t("pager.report.exportFailed"));
    } finally {
      setPdfBusy(false);
    }
  };

  const rangeLabel: Record<ReportRange, string> = {
    today: t("pager.report.today"),
    "7d": t("pager.report.last7"),
    "30d": t("pager.report.last30"),
    custom: t("pager.report.custom"),
  };

  const min = (n: number) => `${n} ${t("pager.report.minutes")}`;

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8" data-testid="pager-report">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t("pager.report.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("pager.report.subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {branches.length > 1 && (
            <Select
              value={branchId != null ? String(branchId) : undefined}
              onValueChange={(v) => {
                setBranchId(Number(v));
                try {
                  window.localStorage.setItem(BRANCH_STORAGE_KEY, v);
                } catch {
                  /* ignore */
                }
              }}
            >
              <SelectTrigger className="w-44" aria-label={t("pager.board.branch")}>
                <SelectValue placeholder={t("pager.board.branch")} />
              </SelectTrigger>
              <SelectContent>
                {branches.map((b) => (
                  <SelectItem key={b.branch_id} value={String(b.branch_id)}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1"
            onClick={exportCsv}
            disabled={!report}
          >
            <FileSpreadsheet className="h-4 w-4" />
            {t("pager.report.exportCsv")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1"
            onClick={() => void exportPdf()}
            disabled={!report || pdfBusy}
          >
            {pdfBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileDown className="h-4 w-4" />
            )}
            {t("pager.report.exportPdf")}
          </Button>
        </div>
      </div>

      {/* range picker */}
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex rounded-lg border p-1" role="radiogroup">
          {REPORT_RANGES.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={range === r}
              onClick={() => setRange(r)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm transition",
                range === r ? "bg-primary text-primary-foreground" : "hover:bg-muted",
              )}
            >
              {rangeLabel[r]}
            </button>
          ))}
        </div>
        {range === "custom" && (
          <>
            <div className="space-y-1">
              <Label htmlFor="r-from" className="text-xs">
                {t("pager.report.from")}
              </Label>
              <Input
                id="r-from"
                type="date"
                dir="ltr"
                value={custom.from}
                max={toIsoDay(new Date())}
                onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))}
                className="w-40"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="r-to" className="text-xs">
                {t("pager.report.to")}
              </Label>
              <Input
                id="r-to"
                type="date"
                dir="ltr"
                value={custom.to}
                max={toIsoDay(new Date())}
                onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))}
                className="w-40"
              />
            </div>
          </>
        )}
        <span className="text-xs text-muted-foreground tabular-nums" dir="ltr">
          {dates.from} → {dates.to}
        </span>
      </div>

      {reportQ.isLoading || branchesQ.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <MetricCard
              title={t("pager.report.tickets")}
              value={kpis.tickets}
              icon={<Ticket className="h-5 w-5" />}
              accent="primary"
            />
            <MetricCard
              title={t("pager.report.avgPrep")}
              value={min(kpis.avgPrepMin)}
              icon={<Timer className="h-5 w-5" />}
              accent="chart-2"
            />
            <MetricCard
              title={t("pager.report.avgPickup")}
              value={min(kpis.avgPickupMin)}
              icon={<Clock className="h-5 w-5" />}
              accent="chart-3"
            />
            <MetricCard
              title={t("pager.report.noShowRate")}
              value={`${kpis.noShowPct}%`}
              icon={<UserX className="h-5 w-5" />}
              accent="chart-5"
            />
            <MetricCard
              title={t("pager.report.notifiedRate")}
              value={`${kpis.notifiedPct}%`}
              icon={<Bell className="h-5 w-5" />}
              accent="chart-4"
            />
          </div>

          {isEmpty ? (
            <Card className="border-dashed">
              <CardContent className="p-10 text-center text-sm text-muted-foreground">
                {t("pager.report.empty")}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <BarChartComponent
                  title={t("pager.report.byHour")}
                  data={hours}
                  bars={[{ key: "tickets", name: t("pager.report.tickets") }]}
                  height={260}
                />
              </div>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">{t("pager.report.byChannel")}</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center justify-center gap-4">
                  {channels.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t("pager.report.empty")}</p>
                  ) : (
                    channels.map((c) => (
                      <Donut
                        key={c.key}
                        value={kpis.tickets > 0 ? (c.value / kpis.tickets) * 100 : 0}
                        label={`${c.name} (${c.value})`}
                        color={CHANNEL_COLORS[c.key]}
                        size={104}
                      />
                    ))
                  )}
                </CardContent>
              </Card>
              <div className="lg:col-span-3">
                <LineChartComponent
                  title={t("pager.report.byDay")}
                  data={days}
                  lines={[{ key: "avgPrepMin", name: t("pager.report.avgPrepMin") }]}
                  height={240}
                />
              </div>
              {report?.by_queue && report.by_queue.length > 0 && (
                <Card className="lg:col-span-3" data-testid="report-by-queue">
                  <CardHeader>
                    <CardTitle className="text-base">
                      {t("pager.setup.services", "الخدمات")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <table className="w-full text-xs tabular-nums">
                      <thead>
                        <tr className="border-b text-muted-foreground">
                          <th className="py-2 text-start">{t("pager.queue.title", "الخدمة")}</th>
                          <th className="py-2 text-end">{t("pager.report.tickets")}</th>
                          <th className="py-2 text-end">{t("pager.report.served")}</th>
                          <th className="py-2 text-end">
                            {t("pager.queue.avgWaitToday", "متوسط الانتظار")}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.by_queue.map((q) => (
                          <tr key={q.queue_id} className="border-b last:border-0">
                            <td className="py-2 font-medium">
                              {isAr ? q.name_ar || q.name_en : q.name_en || q.name_ar}
                            </td>
                            <td className="py-2 text-end">{q.tickets}</td>
                            <td className="py-2 text-end">{q.served}</td>
                            <td className="py-2 text-end">
                              {Math.round((q.avg_wait_sec ?? 0) / 60)}m
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              )}
              {report?.by_counter && report.by_counter.length > 0 && (
                <Card className="lg:col-span-3" data-testid="report-by-counter">
                  <CardHeader>
                    <CardTitle className="text-base">
                      {t("pager.setup.counters", "الشبابيك")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <table className="w-full text-xs tabular-nums">
                      <thead>
                        <tr className="border-b text-muted-foreground">
                          <th className="py-2 text-start">
                            {t("navigation.pagerCounter", "الشباك")}
                          </th>
                          <th className="py-2 text-end">{t("pager.report.served")}</th>
                          <th className="py-2 text-end">
                            {t("pager.queue.avgMin", "متوسط الخدمة")}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.by_counter.map((c) => (
                          <tr key={c.counter_id} className="border-b last:border-0">
                            <td className="py-2 font-medium">
                              {isAr ? c.name_ar || c.name_en : c.name_en || c.name_ar}
                            </td>
                            <td className="py-2 text-end">{c.served}</td>
                            <td className="py-2 text-end">
                              {Math.round((c.avg_service_sec ?? 0) / 60)}m
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
