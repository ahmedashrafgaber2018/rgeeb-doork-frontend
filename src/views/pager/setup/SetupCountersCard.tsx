"use client";

import * as React from "react";
import { useTranslation } from "react-i18next";
import { Copy, Plus, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from "@ahmedashrafgaber2018/ui";
import { emitDoorkPlanError } from "@/services/pagerService";
import type { PagerCounter, PagerQueue } from "@/types/pager";

export interface SetupCountersCardProps {
  isAr: boolean;
  counters: PagerCounter[];
  queues: PagerQueue[];
  maxCounters: number | null;
  atCounterCap: boolean;
  isCreating: boolean;
  onCopyLink: (id: number) => void;
  onRemoveCounter: (id: number) => void;
  onCreateCounter: (input: { name_ar: string; name_en: string; queue_ids: number[] }) => void;
}

export function SetupCountersCard({
  isAr,
  counters,
  queues,
  maxCounters,
  atCounterCap,
  isCreating,
  onCopyLink,
  onRemoveCounter,
  onCreateCounter,
}: SetupCountersCardProps) {
  const { t } = useTranslation();
  const [cNameAr, setCNameAr] = React.useState("");
  const [cNameEn, setCNameEn] = React.useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (atCounterCap) {
      emitDoorkPlanError("counters", "doork_limit_reached");
      return;
    }
    if (!cNameAr.trim() && !cNameEn.trim()) return;
    onCreateCounter({
      name_ar: cNameAr.trim() || cNameEn.trim(),
      name_en: cNameEn.trim() || cNameAr.trim(),
      queue_ids: [],
    });
    setCNameAr("");
    setCNameEn("");
  };

  return (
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
                onClick={() => onCopyLink(c.id)}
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
                onClick={() => onRemoveCounter(c.id)}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          </div>
        ))}

        <form
          onSubmit={handleSubmit}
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
            disabled={atCounterCap || isCreating}
            className="gap-1.5"
            data-testid="add-counter-btn"
          >
            <Plus className="h-4 w-4" />
            <span>{t("pager.setup.addCounter", "إضافة شباك")}</span>
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
