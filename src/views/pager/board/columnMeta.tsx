"use client";

import * as React from "react";
import { useTranslation } from "react-i18next";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { Check, CheckCheck, ChefHat, Inbox } from "lucide-react";
import { cn } from "@ahmedashrafgaber2018/ui";
import { TicketCard } from "@/components/pager/TicketCard";
import { isClosedStatus, type PagerTicket } from "@/types/pager";
import type { BoardColumnId, TicketAction } from "@/lib/pager/boardHelpers";

export const COLUMN_META: Record<
  BoardColumnId,
  { label: string; tone: string; badge: string; icon: React.ReactNode }
> = {
  received: {
    label: "pager.board.new",
    tone: "bg-slate-500/5 border-slate-500/20",
    badge: "bg-slate-600 text-white",
    icon: <Inbox className="h-4 w-4" />,
  },
  preparing: {
    label: "pager.board.preparing",
    tone: "bg-orange-500/5 border-orange-500/20",
    badge: "bg-orange-500 text-white",
    icon: <ChefHat className="h-4 w-4" />,
  },
  ready: {
    label: "pager.board.ready",
    tone: "bg-emerald-500/5 border-emerald-500/30",
    badge: "bg-emerald-600 text-white",
    icon: <Check className="h-4 w-4" />,
  },
  served: {
    label: "pager.board.done",
    tone: "bg-muted/40 border-border",
    badge: "bg-muted-foreground text-white",
    icon: <CheckCheck className="h-4 w-4" />,
  },
};

/** Two-tone chime through the Web Audio API — no mp3 asset needed. */
export function playNewTicketBeep(): void {
  if (typeof window === "undefined") return;
  const Ctx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  try {
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1175, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.34);
    osc.onended = () => void ctx.close();
  } catch {
    /* autoplay policy — ignore */
  }
}

export function DroppableColumn({
  col,
  count,
  children,
}: {
  col: BoardColumnId;
  count: number;
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  const { setNodeRef, isOver } = useDroppable({ id: col, data: { columnId: col } });
  const meta = COLUMN_META[col];
  return (
    <section
      ref={setNodeRef}
      data-testid={`column-${col}`}
      aria-label={t(meta.label)}
      className={cn(
        "flex min-h-[420px] flex-col rounded-xl border-2 transition-colors",
        meta.tone,
        isOver && "border-primary ring-2 ring-primary/40",
      )}
    >
      <header className="flex items-center justify-between gap-2 rounded-t-xl bg-background/60 px-3 py-2.5 backdrop-blur">
        <div className="flex items-center gap-2 text-sm font-semibold">
          {meta.icon}
          <span>{t(meta.label)}</span>
        </div>
        <span className={cn("rounded-md px-2 py-0.5 text-xs font-bold tabular-nums", meta.badge)}>
          {count}
        </span>
      </header>
      <div className="flex flex-1 flex-col gap-2 p-2">{children}</div>
    </section>
  );
}

export function DraggableTicket({
  ticket,
  columnId,
  isActive,
  ...cardProps
}: {
  ticket: PagerTicket;
  columnId: BoardColumnId;
  isActive: boolean;
  manage: boolean;
  selectable: boolean;
  selected: boolean;
  onSelectChange: (t: PagerTicket, on: boolean) => void;
  onAction: (t: PagerTicket, a: TicketAction) => void;
  highlighted: boolean;
  pending: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: ticket.id,
    disabled: isClosedStatus(ticket.status),
    data: { columnId, type: "ticket" },
  });
  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging || isActive ? 0.4 : 1,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="touch-manipulation"
    >
      <TicketCard ticket={ticket} {...cardProps} />
    </div>
  );
}
