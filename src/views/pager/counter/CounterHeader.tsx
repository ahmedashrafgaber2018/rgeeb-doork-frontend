"use client";

import * as React from "react";
import { useTranslation } from "react-i18next";
import { Camera, Pause, Play, PowerOff } from "lucide-react";
import {
  Badge,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  cn,
} from "@ahmedashrafgaber2018/ui";
import type { CounterState, PagerCounter, PagerQueue } from "@/types/pager";

export interface CounterHeaderProps {
  isAr: boolean;
  branches: Array<{ branch_id: number; name: string }>;
  branchId: number | null;
  onSelectBranch: (id: number) => void;
  counters: PagerCounter[];
  counter: PagerCounter | null;
  counterLabel: string;
  onSelectCounter: (id: number) => void;
  onSetCounterState: (state: CounterState) => void;
  servedQueues: PagerQueue[];
}

export function CounterHeader({
  isAr,
  branches,
  branchId,
  onSelectBranch,
  counters,
  counter,
  counterLabel,
  onSelectCounter,
  onSetCounterState,
  servedQueues,
}: CounterHeaderProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-3">
        {branches.length > 1 && (
          <Select
            value={branchId != null ? String(branchId) : undefined}
            onValueChange={(v) => onSelectBranch(Number(v))}
          >
            <SelectTrigger className="w-40">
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

        {counters.length > 1 ? (
          <Select
            value={counter ? String(counter.id) : undefined}
            onValueChange={(v) => onSelectCounter(Number(v))}
          >
            <SelectTrigger className="w-48 font-bold" data-testid="counter-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {counters.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>
                  {isAr ? c.name_ar || c.name_en : c.name_en || c.name_ar}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <h1 className="text-2xl font-bold tracking-tight" data-testid="counter-name">
            {counterLabel || t("navigation.pagerCounter", "شاشة الشباك")}
          </h1>
        )}

        {counter && (
          <div
            className="inline-flex items-center rounded-xl border bg-muted/40 p-1"
            role="group"
            data-testid="counter-state-switch"
          >
            <button
              type="button"
              onClick={() => onSetCounterState("open")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors",
                counter.state === "open"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
              data-testid="state-open-btn"
            >
              <Play className="h-3.5 w-3.5" />
              {t("pager.counter.open", "مفتوح")}
            </button>
            <button
              type="button"
              onClick={() => onSetCounterState("paused")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors",
                counter.state === "paused"
                  ? "bg-amber-500 text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
              data-testid="state-break-btn"
            >
              <Pause className="h-3.5 w-3.5" />
              {t("pager.counter.break", "استراحة")}
            </button>
            <button
              type="button"
              onClick={() => onSetCounterState("closed")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors",
                counter.state === "closed"
                  ? "bg-slate-700 text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
              data-testid="state-closed-btn"
            >
              <PowerOff className="h-3.5 w-3.5" />
              {t("pager.counter.closed", "مغلق")}
            </button>
          </div>
        )}

        {counter?.state_source === "vision" && (
          <Badge
            variant="outline"
            className="gap-1.5 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
            data-testid="counter-vision-badge"
          >
            <Camera className="h-3.5 w-3.5" />
            <span>{t("pager.counter.byCamera", "أوقفته الكاميرا: لا أحد على الشباك")}</span>
          </Badge>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2" data-testid="counter-queues">
        {servedQueues.map((q) => (
          <Badge
            key={q.id}
            variant="secondary"
            className="gap-1.5 px-3 py-1 text-xs font-semibold tabular-nums"
          >
            <span>{isAr ? q.name_ar || q.name_en : q.name_en || q.name_ar}</span>
            <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[11px] font-bold text-primary">
              {q.waiting}
            </span>
          </Badge>
        ))}
      </div>
    </div>
  );
}
