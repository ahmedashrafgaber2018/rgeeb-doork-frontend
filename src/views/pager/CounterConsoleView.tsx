"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  ArrowRightLeft,
  Bell,
  CheckCircle2,
  FastForward,
  Lock,
  RotateCcw,
  UserX,
} from "lucide-react";
import { Badge, Button, Card, CardContent, Skeleton, useIsAr } from "@ahmedashrafgaber2018/ui";
import {
  useCounterActions,
  useDoorkAccount,
  usePagerBranches,
  usePagerCounters,
  usePagerMutations,
  usePagerQueues,
  usePagerTickets,
  useTicketActions,
} from "@/services/pager/queries";
import { emitDoorkPlanError, pagerErrorKey } from "@/services/pagerService";
import { counterStep, primaryAction } from "@/lib/pager/counterHelpers";
import { BRANCH_STORAGE_KEY, pickBranch } from "@/lib/pager/boardHelpers";
import type { CounterState, PagerCounter, PagerQueue, PagerTicket } from "@/types/pager";
import { CounterHeader } from "./counter/CounterHeader";
import { CounterWaitingList, formatElapsed } from "./counter/CounterWaitingList";
import { CounterTransferDialog } from "./counter/CounterTransferDialog";

const readStorage = (k: string): string | null => {
  try {
    return typeof window === "undefined" ? null : window.localStorage.getItem(k);
  } catch {
    return null;
  }
};

const writeStorage = (k: string, v: string) => {
  try {
    window.localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};

export interface CounterConsoleViewProps {
  initialBranchId?: number;
  initialCounterId?: number;
}

export default function CounterConsoleView({
  initialBranchId,
  initialCounterId,
}: CounterConsoleViewProps = {}) {
  const { t } = useTranslation();
  const isAr = useIsAr();
  const searchParams = useSearchParams();
  const paramCounter = searchParams?.get("c");

  const branchesQ = usePagerBranches();
  const branches = branchesQ.data ?? [];
  const [branchId, setBranchId] = React.useState<number | null>(initialBranchId ?? null);

  React.useEffect(() => {
    if (initialBranchId != null) return;
    if (branches.length === 0) return;
    setBranchId((cur) =>
      cur != null && branches.some((b) => b.branch_id === cur)
        ? cur
        : pickBranch(readStorage(BRANCH_STORAGE_KEY), branches),
    );
  }, [branches, initialBranchId]);

  const countersQ = usePagerCounters(branchId, { pollCounter: true });
  const queuesQ = usePagerQueues(branchId, { pollCounter: true });
  const ticketsQ = usePagerTickets(branchId);
  const accountQ = useDoorkAccount();

  const counters = countersQ.data ?? [];
  const queues = queuesQ.data ?? [];
  const tickets = ticketsQ.data?.tickets ?? [];
  const canTransfer = accountQ.data?.limits?.transfer ?? true;

  const counterStorageKey = branchId != null ? `doork:counter:${branchId}` : "";
  const [counterId, setCounterId] = React.useState<number | null>(initialCounterId ?? null);

  React.useEffect(() => {
    if (counters.length === 0) return;
    setCounterId((cur) => {
      if (cur != null && counters.some((c) => c.id === cur)) return cur;
      const fromParam = paramCounter ? Number(paramCounter) : NaN;
      if (Number.isInteger(fromParam) && counters.some((c) => c.id === fromParam)) {
        return fromParam;
      }
      const fromStore = counterStorageKey ? Number(readStorage(counterStorageKey)) : NaN;
      if (Number.isInteger(fromStore) && counters.some((c) => c.id === fromStore)) {
        return fromStore;
      }
      return counters[0]!.id;
    });
  }, [counters, paramCounter, counterStorageKey]);

  const selectCounter = (id: number) => {
    setCounterId(id);
    if (counterStorageKey) writeStorage(counterStorageKey, String(id));
  };

  const counter: PagerCounter | null =
    counters.find((c) => c.id === counterId) ?? counters[0] ?? null;

  const servedQueues: PagerQueue[] = React.useMemo(() => {
    if (!counter) return queues;
    if (!counter.queue_ids || counter.queue_ids.length === 0) return queues;
    const set = new Set(counter.queue_ids);
    return queues.filter((q) => set.has(q.id));
  }, [counter, queues]);

  const totalWaiting = React.useMemo(
    () => servedQueues.reduce((sum, q) => sum + (q.waiting ?? 0), 0),
    [servedQueues],
  );

  const waitingTickets: PagerTicket[] = React.useMemo(() => {
    const servedIds =
      counter && counter.queue_ids && counter.queue_ids.length > 0
        ? new Set(counter.queue_ids)
        : null;
    return tickets
      .filter(
        (tk) =>
          tk.status === "received" &&
          (!servedIds || tk.queue_id == null || servedIds.has(tk.queue_id)),
      )
      .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0) || a.id - b.id)
      .slice(0, 8);
  }, [tickets, counter]);

  const step = counterStep(counter);
  const primary = primaryAction(step, totalWaiting);

  const { openCounter, pauseCounter, closeCounter, callNext, recall } = useCounterActions(
    counter?.id ?? null,
    branchId,
  );
  const { startTicket, finishTicket, transferTicket, togglePriority } = useTicketActions(
    branchId ?? "none",
  );
  const { setStatus } = usePagerMutations(branchId ?? "none");

  const [transferOpen, setTransferOpen] = React.useState(false);
  const [transferQueueId, setTransferQueueId] = React.useState<string>("");

  const handleCounterError = (err: unknown) => {
    const key = pagerErrorKey(err);
    if (key === "doork_counter_busy" || key === "doork_counter_not_open") {
      toast.error(t(`pager.counter.${key}`, key));
      void countersQ.refetch();
      void queuesQ.refetch();
      void ticketsQ.refetch();
      return;
    }
    toast.error(t("pager.settings.saveFailed", "تعذر تنفيذ العملية"));
  };

  const setCounterState = (target: CounterState) => {
    if (!counter) return;
    const mut = target === "open" ? openCounter : target === "paused" ? pauseCounter : closeCounter;
    mut.mutate(undefined, { onError: handleCounterError });
  };

  const runPrimary = React.useCallback(() => {
    if (!counter) return;
    if (primary.key === "call-next") {
      if (primary.disabled || callNext.isPending) return;
      callNext.mutate(undefined, {
        onSuccess: (res) => {
          if (res && "ticket" in res && res.ticket === null) {
            toast.info(t("pager.counter.nobodyWaiting", "لا يوجد منتظرون"));
          }
        },
        onError: handleCounterError,
      });
    } else if (primary.key === "start" && counter.current) {
      startTicket.mutate(counter.current.id, { onError: handleCounterError });
    } else if (primary.key === "finish" && counter.current) {
      finishTicket.mutate(counter.current.id, { onError: handleCounterError });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counter, primary, callNext, startTicket, finishTicket, t]);

  const handleRecall = React.useCallback(() => {
    if (!counter?.current) return;
    recall.mutate(undefined, { onError: handleCounterError });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counter, recall]);

  const handleNoShow = React.useCallback(() => {
    if (!counter?.current) return;
    setStatus.mutate(
      { id: counter.current.id, status: "no_show" },
      {
        onSettled: () => {
          void countersQ.refetch();
          void queuesQ.refetch();
        },
      },
    );
  }, [counter, setStatus, countersQ, queuesQ]);

  const handleBackToQueue = React.useCallback(() => {
    if (!counter?.current) return;
    setStatus.mutate(
      { id: counter.current.id, status: "received" },
      {
        onSettled: () => {
          void countersQ.refetch();
          void queuesQ.refetch();
        },
      },
    );
  }, [counter, setStatus, countersQ, queuesQ]);

  const handleFinishAndNext = () => {
    if (!counter?.current) return;
    finishTicket.mutate(counter.current.id, {
      onSuccess: () => {
        callNext.mutate(undefined, {
          onSuccess: (res) => {
            if (res && "ticket" in res && res.ticket === null) {
              toast.info(t("pager.counter.nobodyWaiting", "لا يوجد منتظرون"));
            }
          },
          onError: handleCounterError,
        });
      },
      onError: handleCounterError,
    });
  };

  const openTransfer = React.useCallback(() => {
    if (!counter?.current) return;
    if (!canTransfer) {
      emitDoorkPlanError("transfer", "doork_feature_not_in_plan");
      return;
    }
    const firstOther = queues.find((q) => q.id !== counter.current?.queue_id) ?? queues[0];
    setTransferQueueId(firstOther ? String(firstOther.id) : "");
    setTransferOpen(true);
  }, [counter, canTransfer, queues]);

  const confirmTransfer = () => {
    if (!counter?.current || !transferQueueId) return;
    transferTicket.mutate(
      { ticketId: counter.current.id, queue_id: Number(transferQueueId) },
      {
        onSuccess: () => setTransferOpen(false),
        onError: handleCounterError,
      },
    );
  };

  // Keyboard shortcuts: Space/Enter = primary, R = recall, N = no-show, T = transfer
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (transferOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        runPrimary();
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        handleRecall();
      } else if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        handleNoShow();
      } else if (e.key === "t" || e.key === "T") {
        e.preventDefault();
        openTransfer();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [transferOpen, runPrimary, handleRecall, handleNoShow, openTransfer]);

  const cur = counter?.current ?? null;
  const counterLabel = counter
    ? isAr
      ? counter.name_ar || counter.name_en
      : counter.name_en || counter.name_ar
    : "";
  const curQueueName = cur
    ? isAr
      ? cur.queue_name_ar || cur.queue_name_en
      : cur.queue_name_en || cur.queue_name_ar
    : null;

  if (branchesQ.isLoading || (branchId != null && countersQ.isLoading && !countersQ.data)) {
    return (
      <div className="space-y-6 p-4 sm:p-6 lg:p-8" data-testid="counter-console-loading">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-48 rounded-lg" />
            <Skeleton className="h-9 w-56 rounded-xl" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-7 w-24 rounded-full" />
            <Skeleton className="h-7 w-24 rounded-full" />
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="lg:col-span-2 h-[380px] rounded-2xl" />
          <Skeleton className="h-[380px] rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8" data-testid="counter-console">
      <CounterHeader
        isAr={isAr}
        branches={branches}
        branchId={branchId}
        onSelectBranch={(id) => {
          setBranchId(id);
          writeStorage(BRANCH_STORAGE_KEY, String(id));
        }}
        counters={counters}
        counter={counter}
        counterLabel={counterLabel}
        onSelectCounter={selectCounter}
        onSetCounterState={setCounterState}
        servedQueues={servedQueues}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Centre current ticket + primary & secondary buttons */}
        <Card className="lg:col-span-2 flex flex-col justify-between">
          <CardContent className="p-6 sm:p-10 flex flex-col items-center justify-center text-center min-h-[340px] gap-6">
            {cur ? (
              <div className="space-y-3" data-testid="counter-current-ticket">
                {curQueueName && (
                  <Badge variant="outline" className="text-xs font-semibold">
                    {curQueueName}
                  </Badge>
                )}
                <div
                  className="text-[72px] sm:text-[96px] leading-none font-black tracking-tight tabular-nums"
                  dir="ltr"
                  data-testid="counter-ticket-number"
                >
                  {cur.order_no}
                </div>
                {cur.customer_name && (
                  <div
                    className="text-lg font-bold text-foreground"
                    data-testid="counter-customer-name"
                  >
                    {cur.customer_name}
                  </div>
                )}
                <div
                  className="text-sm font-medium text-muted-foreground tabular-nums"
                  data-testid="counter-ticket-timer"
                >
                  {formatElapsed(
                    step === "serving" ? cur.waited_sec : cur.since_ready_sec || cur.waited_sec,
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2" data-testid="counter-empty">
                <div className="text-xl font-bold text-muted-foreground">
                  {t("pager.counter.empty", "لا يوجد أحد على الشباك")}
                </div>
                <div className="text-sm text-muted-foreground tabular-nums">
                  {t("pager.counter.waiting", "المنتظرون")}:{" "}
                  <strong className="text-foreground">{totalWaiting}</strong>
                </div>
              </div>
            )}

            <Button
              type="button"
              size="lg"
              onClick={runPrimary}
              disabled={
                !counter || primary.disabled || (primary.key === "call-next" && callNext.isPending)
              }
              className="h-16 w-full max-w-md text-xl font-black rounded-2xl shadow-md"
              data-testid="counter-primary-btn"
              data-action={primary.key}
            >
              {primary.key === "call-next" && <CheckCircle2 className="h-6 w-6 me-2" />}
              {t(primary.labelKey)}
            </Button>

            {cur && (
              <div
                className="flex flex-wrap items-center justify-center gap-2 pt-2"
                data-testid="counter-secondary-actions"
              >
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleRecall}
                  disabled={recall.isPending}
                  className="gap-1.5 tabular-nums"
                  data-testid="counter-recall-btn"
                >
                  <Bell className="h-4 w-4" />
                  <span>{t("pager.counter.recall", "إعادة نداء")}</span>
                  {(cur.recall_count ?? 0) > 0 && (
                    <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                      {cur.recall_count}
                    </Badge>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleNoShow}
                  className="gap-1.5"
                  data-testid="counter-noshow-btn"
                >
                  <UserX className="h-4 w-4" />
                  <span>{t("pager.counter.noShow", "لم يحضر")}</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleBackToQueue}
                  className="gap-1.5"
                  data-testid="counter-back-btn"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>{t("pager.counter.backToQueue", "إرجاع للطابور")}</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={openTransfer}
                  className="gap-1.5"
                  data-testid="counter-transfer-btn"
                >
                  {canTransfer ? (
                    <ArrowRightLeft className="h-4 w-4" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-amber-500" />
                  )}
                  <span>{t("pager.counter.transfer", "تحويل")}</span>
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleFinishAndNext}
                  disabled={finishTicket.isPending || callNext.isPending}
                  className="gap-1.5 font-bold"
                  data-testid="counter-finish-next-btn"
                >
                  <FastForward className="h-4 w-4" />
                  <span>{t("pager.counter.finishNext", "إنهاء والتالي")}</span>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <CounterWaitingList
          totalWaiting={totalWaiting}
          waitingTickets={waitingTickets}
          onTogglePriority={(ticketId, priority) => togglePriority.mutate({ ticketId, priority })}
        />
      </div>

      <CounterTransferDialog
        open={transferOpen}
        onOpenChange={setTransferOpen}
        isAr={isAr}
        queues={queues}
        transferQueueId={transferQueueId}
        onTransferQueueChange={setTransferQueueId}
        isPending={transferTicket.isPending}
        onConfirm={confirmTransfer}
      />
    </div>
  );
}
