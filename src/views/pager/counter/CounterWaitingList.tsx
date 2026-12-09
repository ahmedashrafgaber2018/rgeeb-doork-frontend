"use client";

import * as React from "react";
import { useTranslation } from "react-i18next";
import { Star } from "lucide-react";
import { Badge, Card, CardContent, CardHeader, CardTitle, cn } from "@ahmedashrafgaber2018/ui";
import type { PagerTicket } from "@/types/pager";

export function formatElapsed(sec: number | null | undefined): string {
  const s = Math.max(0, Math.floor(sec ?? 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export interface CounterWaitingListProps {
  totalWaiting: number;
  waitingTickets: PagerTicket[];
  onTogglePriority: (ticketId: number, priority: 0 | 1) => void;
}

export function CounterWaitingList({
  totalWaiting,
  waitingTickets,
  onTogglePriority,
}: CounterWaitingListProps) {
  const { t } = useTranslation();

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-bold flex items-center justify-between">
          <span>{t("pager.counter.waiting", "المنتظرون")}</span>
          <Badge variant="secondary" className="tabular-nums">
            {totalWaiting}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2" data-testid="counter-waiting-list">
        {waitingTickets.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            {t("pager.counter.nobodyWaiting", "لا يوجد منتظرون")}
          </p>
        ) : (
          waitingTickets.map((tk) => {
            const isPriority = tk.priority === 1;
            return (
              <div
                key={tk.id}
                className="flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm"
                data-testid={`waiting-row-${tk.id}`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-black text-base tabular-nums" dir="ltr">
                    {tk.order_no}
                  </span>
                  {tk.customer_name && (
                    <span className="text-xs text-muted-foreground truncate max-w-[110px]">
                      {tk.customer_name}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {formatElapsed(tk.waited_sec)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onTogglePriority(tk.id, isPriority ? 0 : 1)}
                    aria-label={t("pager.queue.priority", "أولوية")}
                    className={cn(
                      "rounded-md p-1 transition-colors",
                      isPriority
                        ? "text-amber-500"
                        : "text-muted-foreground/40 hover:text-muted-foreground",
                    )}
                    data-testid={`priority-star-${tk.id}`}
                  >
                    <Star className={cn("h-4 w-4", isPriority && "fill-current")} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
