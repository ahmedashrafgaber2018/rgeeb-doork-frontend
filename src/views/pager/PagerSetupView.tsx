"use client";

import * as React from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { CheckCircle2, Circle } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  useIsAr,
} from "@ahmedashrafgaber2018/ui";
import {
  useCounterMutations,
  useDoorkAccount,
  useDoorkTemplates,
  usePagerBranches,
  usePagerCounters,
  usePagerQueues,
  usePagerTickets,
  useQueueMutations,
} from "@/services/pager/queries";
import { BRANCH_STORAGE_KEY, pickBranch } from "@/lib/pager/boardHelpers";
import { publicOrigin } from "@/lib/pager/links";
import type { DoorkTemplate } from "@/types/pager";
import { DEFAULT_TEMPLATES, SetupTemplatesCard } from "./setup/SetupTemplatesCard";
import { SetupQueuesCard } from "./setup/SetupQueuesCard";
import { SetupCountersCard } from "./setup/SetupCountersCard";

export const STICKER_DOWNLOADED_KEY = "doork:sticker_downloaded";

const readStorage = (k: string): string | null => {
  try {
    return typeof window === "undefined" ? null : window.localStorage.getItem(k);
  } catch {
    return null;
  }
};

export default function PagerSetupView() {
  const { t } = useTranslation();
  const isAr = useIsAr();

  const branchesQ = usePagerBranches();
  const branches = React.useMemo(() => branchesQ.data ?? [], [branchesQ.data]);
  const [branchId, setBranchId] = React.useState<number | null>(null);
  React.useEffect(() => {
    if (branches.length === 0) return;
    setBranchId((cur) =>
      cur != null && branches.some((b) => b.branch_id === cur)
        ? cur
        : pickBranch(readStorage(BRANCH_STORAGE_KEY), branches),
    );
  }, [branches]);

  const accountQ = useDoorkAccount();
  const templatesQ = useDoorkTemplates();
  const queuesQ = usePagerQueues(branchId);
  const countersQ = usePagerCounters(branchId);
  const ticketsQ = usePagerTickets(branchId);

  const { createQueue, updateQueue, removeQueue, applyTemplate } = useQueueMutations(
    branchId ?? "none",
  );
  const { createCounter, removeCounter } = useCounterMutations(branchId ?? "none");

  const account = accountQ.data;
  const templates =
    templatesQ.data && templatesQ.data.length > 0 ? templatesQ.data : DEFAULT_TEMPLATES;
  const queues = queuesQ.data ?? [];
  const counters = countersQ.data ?? [];
  const tickets = ticketsQ.data?.tickets ?? [];

  const [templatesOpen, setTemplatesOpen] = React.useState(true);
  React.useEffect(() => {
    if (queues.length > 0) setTemplatesOpen(false);
  }, [queues.length]);

  const [pendingTemplate, setPendingTemplate] = React.useState<DoorkTemplate | null>(null);

  const maxQueues = account?.limits?.max_queues ?? null;
  const maxCounters = account?.limits?.max_counters ?? null;
  const atQueueCap = maxQueues != null && queues.length >= maxQueues;
  const atCounterCap = maxCounters != null && counters.length >= maxCounters;

  const stickerDownloaded = readStorage(STICKER_DOWNLOADED_KEY) === "1";
  const checklist = [
    {
      key: "template",
      done: Boolean(account?.template || queues.length > 0),
      label: t("pager.setup.checklist.template", "اختيار نوع النشاط"),
    },
    {
      key: "queue",
      done: queues.length > 0,
      label: t("pager.setup.checklist.queue", "إضافة خدمة واحدة على الأقل"),
    },
    {
      key: "counter",
      done: counters.length > 0,
      label: t("pager.setup.checklist.counter", "إضافة شباك واحد على الأقل"),
    },
    {
      key: "sticker",
      done: stickerDownloaded,
      label: t("pager.setup.checklist.sticker", "تحميل ملصق QR"),
    },
    {
      key: "ticket",
      done: tickets.length > 0,
      label: t("pager.setup.checklist.ticket", "إصدار أول تذكرة"),
    },
  ];
  const allChecklistDone = checklist.every((c) => c.done);

  const confirmApplyTemplate = () => {
    if (!pendingTemplate) return;
    applyTemplate.mutate(pendingTemplate.key, {
      onSuccess: () => {
        toast.success(t("pager.settings.saved", "تم تطبيق القالب"));
        setPendingTemplate(null);
        setTemplatesOpen(false);
      },
      onError: () => toast.error(t("pager.settings.saveFailed", "تعذر تطبيق القالب")),
    });
  };

  const moveQueue = (idx: number, dir: -1 | 1) => {
    const target = queues[idx];
    const swap = queues[idx + dir];
    if (!target || !swap) return;
    updateQueue.mutate({ id: target.id, input: { sort_order: swap.sort_order } });
    updateQueue.mutate({ id: swap.id, input: { sort_order: target.sort_order } });
  };

  const copyCounterLink = async (id: number) => {
    const url = `${publicOrigin()}/dashboard/pager/counter?c=${id}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("pager.settings.copied"));
    } catch {
      /* ignore */
    }
  };

  const isLoading =
    branchesQ.isLoading || (branchId != null && (queuesQ.isLoading || countersQ.isLoading));

  if (isLoading) {
    return (
      <div className="space-y-6 p-4 sm:p-6 lg:p-8" data-testid="pager-setup-loading">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <Skeleton className="h-7 w-52" />
            <Skeleton className="h-4 w-64" />
          </div>
          <Skeleton className="h-9 w-44 rounded-lg" />
        </div>
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8" data-testid="pager-setup">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {t("navigation.pagerSetup", "إعداد الخدمات والشبابيك")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("pager.setup.subtitle", "اختر نشاطك واضبط الطوابير والشبابيك")}
          </p>
        </div>
        {branches.length > 1 && (
          <Select
            value={branchId != null ? String(branchId) : undefined}
            onValueChange={(v) => setBranchId(Number(v))}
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
      </div>

      {!allChecklistDone && (
        <Card data-testid="setup-checklist">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold">
              {t("pager.setup.checklist.title", "خطوات البدء السريع")}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {checklist.map((item) => (
              <div
                key={item.key}
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs"
              >
                {item.done ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Circle className="h-4 w-4 text-muted-foreground" />
                )}
                <span className={item.done ? "line-through text-muted-foreground" : "font-medium"}>
                  {item.label}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <SetupTemplatesCard
        isAr={isAr}
        templates={templates}
        account={account}
        open={templatesOpen}
        onToggleOpen={() => setTemplatesOpen((o) => !o)}
        pendingTemplate={pendingTemplate}
        onSelectTemplate={setPendingTemplate}
        onConfirmApply={confirmApplyTemplate}
      />

      <SetupQueuesCard
        queues={queues}
        maxQueues={maxQueues}
        atQueueCap={atQueueCap}
        isCreating={createQueue.isPending}
        onMoveQueue={moveQueue}
        onToggleQueue={(id, enabled) => updateQueue.mutate({ id, input: { enabled } })}
        onRemoveQueue={(id) => removeQueue.mutate(id)}
        onCreateQueue={(input) =>
          createQueue.mutate(input, {
            onSuccess: () => toast.success(t("pager.settings.saved")),
          })
        }
      />

      <SetupCountersCard
        isAr={isAr}
        counters={counters}
        queues={queues}
        maxCounters={maxCounters}
        atCounterCap={atCounterCap}
        isCreating={createCounter.isPending}
        onCopyLink={(id) => void copyCounterLink(id)}
        onRemoveCounter={(id) => removeCounter.mutate(id)}
        onCreateCounter={(input) =>
          createCounter.mutate(input, {
            onSuccess: () => toast.success(t("pager.settings.saved")),
          })
        }
      />
    </div>
  );
}
