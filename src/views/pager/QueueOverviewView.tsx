"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { BarChart3, Layers, Monitor, Plus, RefreshCw, Settings, Star } from "lucide-react";
import { Button, Skeleton } from "@ahmedashrafgaber2018/ui";
import { Badge } from "@ahmedashrafgaber2018/ui";
import { Card, CardContent, CardHeader, CardTitle } from "@ahmedashrafgaber2018/ui";
import { Input } from "@ahmedashrafgaber2018/ui";
import { Label } from "@ahmedashrafgaber2018/ui";
import { Switch } from "@ahmedashrafgaber2018/ui";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@ahmedashrafgaber2018/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ahmedashrafgaber2018/ui";
import { TicketQrPanel, useTicketQr } from "@/components/pager/TicketQr";
import {
  usePagerCounters,
  usePagerMutations,
  usePagerQueues,
  usePagerTickets,
} from "@/services/pager/queries";
import { useIsAr } from "@ahmedashrafgaber2018/ui";
import { cn } from "@ahmedashrafgaber2018/ui";
import type { PagerBranchRow, PagerStatus, PagerTicket } from "@/types/pager";

export interface QueueOverviewViewProps {
  branchId: number | null;
  branches: PagerBranchRow[];
  onSelectBranch: (id: number) => void;
  manage: boolean;
}

export function QueueOverviewView({
  branchId,
  branches,
  onSelectBranch,
  manage,
}: QueueOverviewViewProps) {
  const { t } = useTranslation();
  const isAr = useIsAr();

  const queuesQ = usePagerQueues(branchId);
  const countersQ = usePagerCounters(branchId);
  const ticketsQ = usePagerTickets(branchId);
  const { createTicket } = usePagerMutations(branchId ?? "none");

  const queues = queuesQ.data ?? [];
  const counters = countersQ.data ?? [];
  const tickets = ticketsQ.data?.tickets ?? [];

  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [newOpen, setNewOpen] = React.useState(false);
  const [queueId, setQueueId] = React.useState<string>("");
  const [customerName, setCustomerName] = React.useState("");
  const [priority, setPriority] = React.useState(false);
  const [createdTicket, setCreatedTicket] = React.useState<PagerTicket | null>(null);

  React.useEffect(() => {
    if (queues.length > 0 && !queueId) {
      setQueueId(String(queues[0]!.id));
    }
  }, [queues, queueId]);

  // Auto-close walk-in QR dialog after 30 s
  React.useEffect(() => {
    if (!createdTicket) return;
    const id = setTimeout(() => setCreatedTicket(null), 30_000);
    return () => clearTimeout(id);
  }, [createdTicket]);

  const qr = useTicketQr(createdTicket?.code ?? null, !!createdTicket);

  const handleCreateWalkIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!queueId) return;
    createTicket.mutate(
      {
        queue_id: Number(queueId),
        customer_name: customerName.trim() || undefined,
        priority: priority ? 1 : 0,
      },
      {
        onSuccess: (tk) => {
          setNewOpen(false);
          setCustomerName("");
          setPriority(false);
          setCreatedTicket(tk);
        },
        onError: () => toast.error(t("pager.settings.saveFailed", "تعذر إنشاء التذكرة")),
      },
    );
  };

  const filteredTickets = React.useMemo(() => {
    if (statusFilter === "all") return tickets;
    return tickets.filter((tk) => tk.status === statusFilter);
  }, [tickets, statusFilter]);

  if (branchId != null && (queuesQ.isLoading || countersQ.isLoading) && !queuesQ.data) {
    return (
      <div className="space-y-6 p-4 sm:p-6 lg:p-8" data-testid="queue-overview-loading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <Skeleton className="h-7 w-52" />
            <Skeleton className="h-4 w-64" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-9 w-36 rounded-lg" />
            <Skeleton className="h-9 w-32 rounded-lg" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8" data-testid="queue-overview">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {t("pager.queue.title", "نظرة عامة على الطوابير")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("pager.board.subtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {branches.length > 1 && (
            <Select
              value={branchId != null ? String(branchId) : undefined}
              onValueChange={(v) => onSelectBranch(Number(v))}
            >
              <SelectTrigger className="w-44">
                <SelectValue />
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
            onClick={() => {
              void queuesQ.refetch();
              void countersQ.refetch();
              void ticketsQ.refetch();
            }}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>

          <Link href="/dashboard/counter">
            <Button type="button" variant="outline" size="sm" className="gap-1.5">
              <Monitor className="h-4 w-4" />
              <span>{t("navigation.pagerCounter", "شاشة الشباك")}</span>
            </Button>
          </Link>

          {manage && (
            <>
              <Link href="/dashboard/setup">
                <Button type="button" variant="outline" size="sm" className="gap-1.5">
                  <Layers className="h-4 w-4" />
                  <span>{t("navigation.pagerSetup", "الإعداد")}</span>
                </Button>
              </Link>
              <Link href="/dashboard/settings">
                <Button type="button" variant="outline" size="sm" className="gap-1.5">
                  <Settings className="h-4 w-4" />
                  <span>{t("pager.board.settings")}</span>
                </Button>
              </Link>
            </>
          )}

          <Link href="/dashboard/report">
            <Button type="button" variant="outline" size="sm" className="gap-1.5">
              <BarChart3 className="h-4 w-4" />
              <span>{t("pager.board.report")}</span>
            </Button>
          </Link>

          <Button
            type="button"
            size="sm"
            onClick={() => setNewOpen(true)}
            className="gap-1.5"
            data-testid="queue-new-ticket-btn"
          >
            <Plus className="h-4 w-4" />
            <span>{t("pager.queue.newTicket", "تذكرة جديدة")}</span>
          </Button>
        </div>
      </div>

      {/* 1. Row of queue cards */}
      <div
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        data-testid="queue-cards"
      >
        {queues.map((q) => {
          const openCountersCount = counters.filter(
            (c) =>
              c.state === "open" &&
              (!c.queue_ids || c.queue_ids.length === 0 || c.queue_ids.includes(q.id)),
          ).length;
          const longestWaiterSec = tickets
            .filter((tk) => tk.status === "received" && tk.queue_id === q.id)
            .reduce((max, tk) => Math.max(max, tk.waited_sec ?? 0), 0);
          const avgSec = Math.max(60, (q.avg_service_min || 5) * 60);
          const isRed = longestWaiterSec >= avgSec * 3;
          const isAmber = !isRed && longestWaiterSec >= avgSec * 2;
          const etaMin = Math.max(1, Math.round((q.eta_sec || avgSec) / 60));

          return (
            <Card
              key={q.id}
              className={cn(
                "transition-colors",
                isRed && "border-destructive/60 bg-destructive/5",
                isAmber && "border-amber-500/60 bg-amber-500/5",
              )}
              data-testid={`queue-card-${q.id}`}
            >
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-bold flex items-center justify-between">
                  <span>{isAr ? q.name_ar || q.name_en : q.name_en || q.name_ar}</span>
                  <Badge variant="outline" className="font-mono">
                    {q.prefix}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 tabular-nums">
                <div className="flex items-baseline justify-between">
                  <span className="text-4xl font-black">{q.waiting}</span>
                  <span className="text-xs text-muted-foreground">
                    {t("pager.queue.about", "حوالي")} {etaMin} {t("pager.report.minutes", "دقيقة")}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t">
                  <span>
                    {t("pager.queue.openCounters", "شبابيك مفتوحة")}:{" "}
                    <strong className="text-foreground">{openCountersCount}</strong>
                  </span>
                  <span>
                    {t("pager.queue.avgWaitToday", "متوسط اليوم")}:{" "}
                    <strong className="text-foreground">
                      {Math.round((q.avg_wait_sec_today ?? 0) / 60)}m
                    </strong>
                  </span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* 2. Row of counter cards */}
      {counters.length > 0 && (
        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          data-testid="counter-cards"
        >
          {counters.map((c) => {
            const dotTone =
              c.state === "open"
                ? "bg-emerald-500"
                : c.state === "paused"
                  ? "bg-amber-500"
                  : "bg-slate-400";
            return (
              <Card key={c.id} className="p-4 flex items-center justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className={cn("h-2.5 w-2.5 rounded-full", dotTone)} />
                    <span className="font-bold text-sm">
                      {isAr ? c.name_ar || c.name_en : c.name_en || c.name_ar}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {c.user?.name || t(`pager.counter.${c.state === "paused" ? "break" : c.state}`)}
                  </div>
                </div>
                <div className="text-end tabular-nums">
                  {c.current ? (
                    <>
                      <div className="text-xl font-black" dir="ltr">
                        {c.current.order_no}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {Math.round((c.current.waited_sec ?? 0) / 60)}m
                      </div>
                    </>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* 4. Table of today's tickets with status filter */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-base font-bold">
            {t("pager.board.title")} ({filteredTickets.length})
          </CardTitle>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-36 h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("common.all", "الكل")}</SelectItem>
              {(
                ["received", "ready", "serving", "served", "no_show", "cancelled"] as PagerStatus[]
              ).map((s) => (
                <SelectItem key={s} value={s}>
                  {t(`pager.status.${s}`, s)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b text-muted-foreground text-start">
                  <th className="py-2 px-3 text-start">{t("pager.ticket.orderNo")}</th>
                  <th className="py-2 px-3 text-start">{t("pager.queue.title", "الخدمة")}</th>
                  <th className="py-2 px-3 text-start">{t("navigation.pagerCounter", "الشباك")}</th>
                  <th className="py-2 px-3 text-start">{t("pager.board.csvStatus")}</th>
                  <th className="py-2 px-3 text-end">{t("pager.board.csvWaitedMin")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredTickets.map((tk) => (
                  <tr key={tk.id} className="border-b last:border-0">
                    <td className="py-2.5 px-3 font-black tabular-nums" dir="ltr">
                      {tk.order_no}
                      {tk.priority === 1 && (
                        <Star className="inline h-3.5 w-3.5 ms-1 text-amber-500 fill-current" />
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      {(isAr
                        ? tk.queue_name_ar || tk.queue_name_en
                        : tk.queue_name_en || tk.queue_name_ar) || "—"}
                    </td>
                    <td className="py-2.5 px-3">
                      {(isAr
                        ? tk.counter_name_ar || tk.counter_name_en
                        : tk.counter_name_en || tk.counter_name_ar) || "—"}
                    </td>
                    <td className="py-2.5 px-3">
                      <Badge variant="outline" className="text-[11px]">
                        {t(`pager.status.${tk.status}`, tk.status)}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-3 text-end tabular-nums">
                      {Math.round((tk.waited_sec ?? 0) / 60)}m
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* 3. Walk-in New Ticket Dialog */}
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="sm:max-w-md" data-testid="walkin-ticket-dialog">
          <DialogHeader>
            <DialogTitle>{t("pager.queue.newTicket", "تذكرة جديدة")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateWalkIn} className="space-y-4">
            <div className="space-y-1.5">
              <Label>{t("pager.queue.title", "الخدمة")}</Label>
              <Select value={queueId} onValueChange={setQueueId}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {queues.map((q) => (
                    <SelectItem key={q.id} value={String(q.id)}>
                      {isAr ? q.name_ar || q.name_en : q.name_en || q.name_ar}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("pager.queue.fieldName", "الاسم (اختياري)")}</Label>
              <Input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={t("pager.queue.fieldName", "الاسم")}
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <Label htmlFor="walkin-priority">{t("pager.queue.priority", "أولوية")}</Label>
              <Switch id="walkin-priority" checked={priority} onCheckedChange={setPriority} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setNewOpen(false)}>
                {t("common.cancel", "إلغاء")}
              </Button>
              <Button type="submit" disabled={!queueId || createTicket.isPending}>
                {t("pager.queue.newTicket", "إصدار التذكرة")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Created Walk-in Ticket QR shown for 30 s */}
      <Dialog
        open={!!createdTicket}
        onOpenChange={(o) => {
          if (!o) setCreatedTicket(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-center">{t("pager.ticket.createdTitle")}</DialogTitle>
          </DialogHeader>
          {createdTicket && <TicketQrPanel ticket={createdTicket} dataUrl={qr.dataUrl} size="lg" />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
