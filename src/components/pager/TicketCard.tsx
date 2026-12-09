"use client";

import * as React from "react";
import { useTranslation } from "react-i18next";
import {
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Loader2,
  MessageCircle,
  MessageSquare,
  Play,
  QrCode,
  Undo2,
  X,
  Smartphone,
} from "lucide-react";
import { Button } from "@ahmedashrafgaber2018/ui";
import { Badge } from "@ahmedashrafgaber2018/ui";
import { Checkbox } from "@ahmedashrafgaber2018/ui";
import { cn } from "@ahmedashrafgaber2018/ui";
import { isClosedStatus, type PagerChannel, type PagerTicket } from "@/types/pager";
import {
  allowedActions,
  formatDuration,
  secondsSince,
  type TicketAction,
} from "@/lib/pager/boardHelpers";
import { TicketQrDialog, type QrToDataUrl } from "./TicketQr";

/** Shared 1 Hz clock so 200 cards do not each own a timer. */
function useNowTick(enabled: boolean): number {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!enabled) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [enabled]);
  return now;
}

export function ChannelIcon({ channel, className }: { channel: PagerChannel; className?: string }) {
  const cls = cn("h-3.5 w-3.5", className);
  switch (channel) {
    case "push":
      return <Bell className={cls} aria-label="push" />;
    case "whatsapp":
      return <MessageCircle className={cls} aria-label="whatsapp" />;
    case "sms":
      return <MessageSquare className={cls} aria-label="sms" />;
    default:
      return <BellOff className={cn(cls, "opacity-40")} aria-label="none" />;
  }
}

export interface TicketCardProps {
  ticket: PagerTicket;
  /** `pager.manage` — shows the cancel action. */
  manage: boolean;
  onAction: (ticket: PagerTicket, action: TicketAction) => void;
  /** Multi-select support (board only). */
  selectable?: boolean;
  selected?: boolean;
  onSelectChange?: (ticket: PagerTicket, selected: boolean) => void;
  /** Rendering inside a drag overlay / static preview — no live clock, no buttons wiring. */
  isOverlay?: boolean;
  /** Highlighted after "افتح" from the duplicate dialog or a search hit. */
  highlighted?: boolean;
  pending?: boolean;
  className?: string;
  /** Round 2: hide the per-card QR button (e.g. inside the duplicate preview). Default: shown unless overlay. */
  showQr?: boolean;
  /** Injectable QR renderer for tests. */
  qrToDataUrl?: QrToDataUrl;
}

const STATUS_RING: Record<string, string> = {
  received: "border-slate-300 dark:border-slate-700",
  preparing: "border-orange-400/60",
  ready: "border-emerald-500/70 bg-emerald-500/5",
  served: "border-border opacity-80",
  no_show: "border-dashed border-border opacity-70",
  cancelled: "border-dashed border-border opacity-60",
};

export const TicketCard = React.memo(function TicketCard({
  ticket,
  manage,
  onAction,
  selectable = false,
  selected = false,
  onSelectChange,
  isOverlay = false,
  highlighted = false,
  pending = false,
  className,
  showQr,
  qrToDataUrl,
}: TicketCardProps) {
  const { t } = useTranslation();
  const closed = isClosedStatus(ticket.status);
  const live = !isOverlay && !closed;
  const now = useNowTick(live);
  const [qrOpen, setQrOpen] = React.useState(false);
  const qrButton = showQr ?? !isOverlay;
  // Local ticking between polls: server values + elapsed since the card's data arrived.
  const waitedSec = live ? secondsSince(ticket.created_at, now) : ticket.waited_sec;
  const sinceReadySec =
    ticket.status === "ready" ? secondsSince(ticket.ready_at ?? ticket.created_at, now) : 0;
  const actions = allowedActions(ticket, { manage, sinceReadySec });
  const primary = actions.find((a) => a === "ready" || a === "served");
  const secondary = actions.filter((a) => a !== primary && a !== "cancel");
  const canCancel = actions.includes("cancel");

  return (
    <div
      data-testid={`ticket-card-${ticket.id}`}
      data-status={ticket.status}
      className={cn(
        "group relative flex flex-col gap-2 rounded-xl border-2 bg-card p-3 shadow-sm transition-shadow",
        STATUS_RING[ticket.status] ?? "border-border",
        highlighted && "ring-2 ring-primary ring-offset-2 ring-offset-background",
        selected && "ring-2 ring-primary/60",
        pending && "opacity-70",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          {selectable && !closed && (
            <Checkbox
              aria-label={t("pager.board.select")}
              checked={selected}
              onCheckedChange={(v) => onSelectChange?.(ticket, v === true)}
              onPointerDown={(e) => e.stopPropagation()}
              className="mt-1"
            />
          )}
          <span
            className="text-4xl font-black leading-none tabular-nums tracking-tight sm:text-5xl"
            dir="ltr"
            data-testid="order-no"
          >
            {ticket.order_no}
          </span>
        </div>
        <div className="flex flex-col items-end gap-1">
          <div className="flex items-center gap-1">
            <span
              className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums"
              dir="ltr"
            >
              <ChannelIcon channel={ticket.channel} />
              {ticket.status === "ready"
                ? formatDuration(sinceReadySec)
                : formatDuration(waitedSec)}
            </span>
            {qrButton && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                aria-label={t("pager.board.showTicketQr")}
                title={t("pager.board.showTicketQr")}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setQrOpen(true);
                }}
                data-testid="ticket-qr-button"
              >
                <QrCode className="h-4 w-4" />
              </Button>
            )}
          </div>
          {ticket.status === "no_show" && (
            <Badge
              variant="outline"
              className="border-border bg-muted text-[10px] text-muted-foreground"
              data-testid="badge-no-show"
            >
              {t("pager.status.no_show")}
            </Badge>
          )}
          {ticket.status === "cancelled" && (
            <Badge
              variant="outline"
              className="border-border bg-muted text-[10px] text-muted-foreground line-through"
              data-testid="badge-cancelled"
            >
              {t("pager.status.cancelled")}
            </Badge>
          )}
          {ticket.source === "customer" && (
            <Badge
              variant="outline"
              className="gap-1 border-sky-500/40 bg-sky-500/10 text-[10px] text-sky-600"
            >
              <Smartphone className="h-3 w-3" />
              {t("pager.board.customerBadge")}
            </Badge>
          )}
        </div>
      </div>

      {ticket.note && <p className="line-clamp-2 text-sm text-muted-foreground">{ticket.note}</p>}

      {ticket.eta_min != null && !closed && ticket.status !== "ready" && (
        <p className="text-xs text-muted-foreground tabular-nums" dir="auto">
          {t("pager.ticket.eta")}: <span dir="ltr">{ticket.eta_min}</span>
        </p>
      )}

      {!isOverlay && actions.length > 0 && (
        <div
          className="mt-1 flex flex-wrap items-center gap-2"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {primary && (
            <Button
              type="button"
              size="lg"
              disabled={pending}
              onClick={() => onAction(ticket, primary)}
              className={cn(
                "h-11 flex-1 gap-2 text-base font-bold",
                primary === "ready" && "bg-emerald-600 text-white hover:bg-emerald-700",
              )}
              data-testid={`action-${primary}`}
            >
              {pending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : primary === "ready" ? (
                <Check className="h-5 w-5" />
              ) : (
                <CheckCheck className="h-5 w-5" />
              )}
              {primary === "ready" ? t("pager.board.markReady") : t("pager.board.markServed")}
            </Button>
          )}
          {secondary.map((a) => (
            <Button
              key={a}
              type="button"
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => onAction(ticket, a)}
              className="h-9 gap-1"
              data-testid={`action-${a}`}
            >
              {a === "start" && <Play className="h-4 w-4" />}
              {a === "undo" && <Undo2 className="h-4 w-4" />}
              {a === "start" ? t("pager.board.startPrep") : t("pager.board.undo")}
            </Button>
          ))}
          {canCancel && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={pending}
              aria-label={t("pager.board.cancel")}
              onClick={() => onAction(ticket, "cancel")}
              className="ms-auto h-9 w-9 text-muted-foreground hover:text-destructive"
              data-testid="action-cancel"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      )}

      {qrButton && (
        <TicketQrDialog
          ticket={qrOpen ? ticket : null}
          open={qrOpen}
          onOpenChange={setQrOpen}
          qrToDataUrl={qrToDataUrl}
        />
      )}
    </div>
  );
});
