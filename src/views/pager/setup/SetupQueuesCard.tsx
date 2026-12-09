"use client";

import * as React from "react";
import { useTranslation } from "react-i18next";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Switch } from "@ahmedashrafgaber2018/ui";
import { emitDoorkPlanError } from "@/services/pagerService";
import type { PagerQueue, QueueField, QueueFieldKey } from "@/types/pager";

const FIELD_KEYS: readonly QueueFieldKey[] = ["name", "phone", "plate"];

export interface SetupQueuesCardProps {
  queues: PagerQueue[];
  maxQueues: number | null;
  atQueueCap: boolean;
  isCreating: boolean;
  onMoveQueue: (idx: number, dir: -1 | 1) => void;
  onToggleQueue: (id: number, enabled: boolean) => void;
  onRemoveQueue: (id: number) => void;
  onCreateQueue: (input: {
    name_ar: string;
    name_en: string;
    prefix: string;
    avg_service_min: number;
    max_waiting: number | null;
    fields: QueueField[];
    enabled: boolean;
  }) => void;
}

export function SetupQueuesCard({
  queues,
  maxQueues,
  atQueueCap,
  isCreating,
  onMoveQueue,
  onToggleQueue,
  onRemoveQueue,
  onCreateQueue,
}: SetupQueuesCardProps) {
  const { t } = useTranslation();
  const [qNameAr, setQNameAr] = React.useState("");
  const [qNameEn, setQNameEn] = React.useState("");
  const [qPrefix, setQPrefix] = React.useState("A");
  const [qAvgMin, setQAvgMin] = React.useState("10");
  const [qFields, setQFields] = React.useState<Record<string, { on: boolean; required: boolean }>>({
    name: { on: true, required: false },
    phone: { on: false, required: false },
    plate: { on: false, required: false },
  });

  const handleSubmit = (e: React.FormEvent) => {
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
    onCreateQueue({
      name_ar: qNameAr.trim() || qNameEn.trim(),
      name_en: qNameEn.trim() || qNameAr.trim(),
      prefix: qPrefix.trim().toUpperCase().slice(0, 3) || "A",
      avg_service_min: Math.max(1, Number(qAvgMin) || 10),
      max_waiting: null,
      fields,
      enabled: true,
    });
    setQNameAr("");
    setQNameEn("");
  };

  return (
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
                  onClick={() => onMoveQueue(idx, -1)}
                  disabled={idx === 0}
                  className="p-0.5 text-muted-foreground disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onMoveQueue(idx, 1)}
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
                onCheckedChange={(enabled) => onToggleQueue(q.id, enabled)}
              />
              <Button type="button" variant="ghost" size="icon" onClick={() => onRemoveQueue(q.id)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          </div>
        ))}

        <form
          onSubmit={handleSubmit}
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
              disabled={atQueueCap || isCreating}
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
  );
}
