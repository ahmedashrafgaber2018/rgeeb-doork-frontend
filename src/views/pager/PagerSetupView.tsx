"use client";

import * as React from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Copy,
  Lock,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@ahmedashrafgaber2018/ui";
import { Badge } from "@ahmedashrafgaber2018/ui";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@ahmedashrafgaber2018/ui";
import { Input } from "@ahmedashrafgaber2018/ui";
import { Switch } from "@ahmedashrafgaber2018/ui";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@ahmedashrafgaber2018/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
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
import { emitDoorkPlanError } from "@/services/pagerService";
import { getTemplateIcon } from "@/lib/pager/templateIcons";
import { BRANCH_STORAGE_KEY, pickBranch } from "@/lib/pager/boardHelpers";
import { publicOrigin } from "@/lib/pager/links";
import { useIsAr } from "@ahmedashrafgaber2018/ui";
import type { DoorkTemplate, QueueField, QueueFieldKey } from "@/types/pager";

const DEFAULT_TEMPLATES: DoorkTemplate[] = [
  { key: "restaurant", name_ar: "مطعم ومقهى", name_en: "Restaurant & Cafe", queues_count: 2 },
  { key: "clinic", name_ar: "عيادة طبية", name_en: "Medical Clinic", queues_count: 3 },
  {
    key: "hospital",
    name_ar: "مستشفى ومراكز صحية",
    name_en: "Hospital & Health Center",
    queues_count: 4,
    requires_feature: "transfer",
  },
  {
    key: "telecom",
    name_ar: "خدمة عملاء واتصالات",
    name_en: "Customer Service & Telecom",
    queues_count: 3,
  },
  { key: "bank", name_ar: "بنك وخدمات مالية", name_en: "Bank & Finance", queues_count: 3 },
  {
    key: "government",
    name_ar: "جهة حكومية",
    name_en: "Government Office",
    queues_count: 4,
    requires_feature: "remote_join",
  },
  { key: "salon", name_ar: "صالون وسبا", name_en: "Salon & Spa", queues_count: 2 },
  { key: "auto", name_ar: "صيانة وغسيل سيارات", name_en: "Auto Service & Wash", queues_count: 2 },
  {
    key: "university",
    name_ar: "جامعة وشؤون طلاب",
    name_en: "University & Student Affairs",
    queues_count: 3,
  },
  { key: "event", name_ar: "معرض وفعالية", name_en: "Event & Exhibition", queues_count: 2 },
  { key: "generic", name_ar: "نشاط آخر", name_en: "Other Business", queues_count: 1 },
];

const FIELD_KEYS: readonly QueueFieldKey[] = ["name", "phone", "plate"];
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
  const branches = branchesQ.data ?? [];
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

  // New queue form
  const [qNameAr, setQNameAr] = React.useState("");
  const [qNameEn, setQNameEn] = React.useState("");
  const [qPrefix, setQPrefix] = React.useState("A");
  const [qAvgMin, setQAvgMin] = React.useState("10");
  const [qMaxWaiting] = React.useState("");
  const [qFields, setQFields] = React.useState<Record<string, { on: boolean; required: boolean }>>({
    name: { on: true, required: false },
    phone: { on: false, required: false },
    plate: { on: false, required: false },
  });

  // New counter form
  const [cNameAr, setCNameAr] = React.useState("");
  const [cNameEn, setCNameEn] = React.useState("");
  const [cQueueIds, setCQueueIds] = React.useState<number[]>([]);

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

  const handleAddQueue = (e: React.FormEvent) => {
    e.preventDefault();
    if (atQueueCap) {
      emitDoorkPlanError("queues", "doork_limit_reached");
      return;
    }
    if (!qNameAr.trim() && !qNameEn.trim()) return;
    const fields: QueueField[] = FIELD_KEYS.filter((k) => qFields[k]?.on).map((k) => ({
      key: k,
      required: qFields[k]?.required ?? false,
    }));
    createQueue.mutate(
      {
        name_ar: qNameAr.trim() || qNameEn.trim(),
        name_en: qNameEn.trim() || qNameAr.trim(),
        prefix: qPrefix.trim().toUpperCase().slice(0, 3) || "A",
        avg_service_min: Math.max(1, Number(qAvgMin) || 10),
        max_waiting: qMaxWaiting.trim() ? Number(qMaxWaiting) : null,
        fields,
        enabled: true,
      },
      {
        onSuccess: () => {
          setQNameAr("");
          setQNameEn("");
          toast.success(t("pager.settings.saved"));
        },
      },
    );
  };

  const handleAddCounter = (e: React.FormEvent) => {
    e.preventDefault();
    if (atCounterCap) {
      emitDoorkPlanError("counters", "doork_limit_reached");
      return;
    }
    if (!cNameAr.trim() && !cNameEn.trim()) return;
    createCounter.mutate(
      {
        name_ar: cNameAr.trim() || cNameEn.trim(),
        name_en: cNameEn.trim() || cNameAr.trim(),
        queue_ids: cQueueIds,
      },
      {
        onSuccess: () => {
          setCNameAr("");
          setCNameEn("");
          setCQueueIds([]);
          toast.success(t("pager.settings.saved"));
        },
      },
    );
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

      {/* Onboarding checklist until all are done */}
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

      {/* 1. Business Type Templates */}
      <Card data-testid="setup-templates-card">
        <CardHeader
          className="cursor-pointer flex flex-row items-center justify-between"
          onClick={() => setTemplatesOpen((o) => !o)}
        >
          <div>
            <CardTitle className="text-base font-bold">
              {t("pager.setup.businessType", "نوع النشاط")}
            </CardTitle>
            <CardDescription className="text-xs">
              {t("pager.setup.applyTemplate", "اختر قالباً جاهزاً لإنشاء الخدمات تلقائياً")}
            </CardDescription>
          </div>
          {templatesOpen ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </CardHeader>
        {templatesOpen && (
          <CardContent>
            <div
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
              data-testid="template-grid"
            >
              {templates.map((tpl) => {
                const Icon = getTemplateIcon(tpl.key);
                const reqFeature = tpl.requires_feature;
                const featureLocked =
                  reqFeature &&
                  account?.limits &&
                  account.limits[reqFeature as keyof typeof account.limits] === false;

                return (
                  <button
                    key={tpl.key}
                    type="button"
                    onClick={() => setPendingTemplate(tpl)}
                    className="flex items-start gap-3 rounded-xl border p-3.5 text-start transition-colors hover:border-primary/60 hover:bg-muted/30"
                    data-testid={`template-${tpl.key}`}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold text-sm truncate">
                          {isAr
                            ? tpl.name_ar || t(`pager.templates.${tpl.key}.name`, tpl.key)
                            : tpl.name_en || t(`pager.templates.${tpl.key}.name`, tpl.key)}
                        </span>
                        {featureLocked && (
                          <Badge variant="outline" className="gap-1 text-[10px] text-amber-600">
                            <Lock className="h-3 w-3" />
                            <span>{t("pager.plan.featureLocked", "متاح في خطة أعلى")}</span>
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-1">
                        {isAr
                          ? tpl.description_ar || t(`pager.templates.${tpl.key}.desc`, "")
                          : tpl.description_en || t(`pager.templates.${tpl.key}.desc`, "")}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        )}
      </Card>

      {/* 2. Services (Queues) */}
      <Card data-testid="setup-queues-card">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-bold">
              {t("pager.setup.services", "الخدمات (الطوابير)")}
            </CardTitle>
          </div>
          {maxQueues != null && (
            <Badge
              variant={atQueueCap ? "destructive" : "secondary"}
              className="cursor-pointer tabular-nums"
              onClick={() => atQueueCap && emitDoorkPlanError("queues", "doork_limit_reached")}
              data-testid="queues-cap-badge"
            >
              {queues.length} / {maxQueues}
              {atQueueCap ? ` — ${t("pager.plan.upgrade", "ترقية")}` : ""}
            </Badge>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {queues.map((q, idx) => (
            <div
              key={q.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"
              data-testid={`setup-queue-row-${q.id}`}
            >
              <div className="flex items-center gap-2">
                <div className="flex flex-col">
                  <button
                    type="button"
                    onClick={() => moveQueue(idx, -1)}
                    disabled={idx === 0}
                    className="p-0.5 text-muted-foreground disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveQueue(idx, 1)}
                    disabled={idx === queues.length - 1}
                    className="p-0.5 text-muted-foreground disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
                <Badge variant="outline" className="font-mono">
                  {q.prefix}
                </Badge>
                <div>
                  <div className="font-bold text-sm">
                    {q.name_ar} / {q.name_en}
                  </div>
                  <div className="text-xs text-muted-foreground tabular-nums">
                    {q.avg_service_min} min
                    {q.max_waiting ? ` · max ${q.max_waiting}` : ""}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Switch
                  checked={q.enabled}
                  onCheckedChange={(enabled) =>
                    updateQueue.mutate({ id: q.id, input: { enabled } })
                  }
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeQueue.mutate(q.id)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}

          {/* Add Queue Form */}
          <form
            onSubmit={handleAddQueue}
            className="grid grid-cols-1 sm:grid-cols-6 gap-3 rounded-xl border border-dashed p-3"
          >
            <Input
              placeholder={t("pager.queue.nameAr", "الاسم بالعربية")}
              value={qNameAr}
              onChange={(e) => setQNameAr(e.target.value)}
              className="sm:col-span-2"
            />
            <Input
              placeholder={t("pager.queue.nameEn", "الاسم بالإنجليزية")}
              value={qNameEn}
              onChange={(e) => setQNameEn(e.target.value)}
              className="sm:col-span-2"
            />
            <Input
              placeholder={t("pager.queue.prefix", "الرمز (A)")}
              value={qPrefix}
              onChange={(e) => setQPrefix(e.target.value)}
              maxLength={3}
            />
            <Input
              type="number"
              placeholder={t("pager.queue.avgMin", "دقائق الخدمة")}
              value={qAvgMin}
              onChange={(e) => setQAvgMin(e.target.value)}
            />
            <div className="sm:col-span-4 flex flex-wrap items-center gap-4 text-xs">
              {FIELD_KEYS.map((fk) => (
                <label key={fk} className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={qFields[fk]?.on ?? false}
                    onChange={(e) =>
                      setQFields((prev) => ({
                        ...prev,
                        [fk]: { ...prev[fk]!, on: e.target.checked },
                      }))
                    }
                  />
                  <span>
                    {t(`pager.queue.field${fk.charAt(0).toUpperCase()}${fk.slice(1)}`, fk)}
                  </span>
                </label>
              ))}
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={atQueueCap || createQueue.isPending}
                className="gap-1.5"
                data-testid="add-queue-btn"
              >
                <Plus className="h-4 w-4" />
                <span>{t("pager.queue.add", "إضافة خدمة")}</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* 3. Counters */}
      <Card data-testid="setup-counters-card">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base font-bold">
            {t("pager.setup.counters", "الشبابيك")}
          </CardTitle>
          {maxCounters != null && (
            <Badge variant={atCounterCap ? "destructive" : "secondary"} className="tabular-nums">
              {counters.length} / {maxCounters}
            </Badge>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          {counters.map((c) => (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"
              data-testid={`setup-counter-row-${c.id}`}
            >
              <div>
                <div className="font-bold text-sm">
                  {c.name_ar} / {c.name_en}
                </div>
                <div className="text-xs text-muted-foreground">
                  {c.queue_ids && c.queue_ids.length > 0
                    ? queues
                        .filter((q) => c.queue_ids.includes(q.id))
                        .map((q) => (isAr ? q.name_ar : q.name_en))
                        .join("، ")
                    : t("common.all", "كل الخدمات")}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void copyCounterLink(c.id)}
                  className="gap-1.5 text-xs"
                  data-testid={`copy-counter-link-${c.id}`}
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{t("pager.setup.counterLink", "نسخ رابط الشباك")}</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeCounter.mutate(c.id)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}

          <form
            onSubmit={handleAddCounter}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-dashed p-3"
          >
            <Input
              placeholder={t("pager.queue.nameAr", "اسم الشباك بالعربية (شباك 1)")}
              value={cNameAr}
              onChange={(e) => setCNameAr(e.target.value)}
            />
            <Input
              placeholder={t("pager.queue.nameEn", "اسم الشباك بالإنجليزية (Counter 1)")}
              value={cNameEn}
              onChange={(e) => setCNameEn(e.target.value)}
            />
            <Button
              type="submit"
              size="sm"
              disabled={atCounterCap || createCounter.isPending}
              className="gap-1.5"
              data-testid="add-counter-btn"
            >
              <Plus className="h-4 w-4" />
              <span>{t("pager.setup.addCounter", "إضافة شباك")}</span>
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Confirm apply-template dialog */}
      <AlertDialog
        open={!!pendingTemplate}
        onOpenChange={(o) => {
          if (!o) setPendingTemplate(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("pager.setup.applyTemplate", "تطبيق القالب")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("pager.setup.applyConfirm", {
                count: pendingTemplate?.queues_count ?? 3,
                defaultValue: `سيُنشأ ${pendingTemplate?.queues_count ?? 3} خدمة جاهزة — تقدر تعدلها`,
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel", "إلغاء")}</AlertDialogCancel>
            <AlertDialogAction onClick={confirmApplyTemplate}>
              <Check className="h-4 w-4 me-1" />
              {t("common.confirm", "تأكيد")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
