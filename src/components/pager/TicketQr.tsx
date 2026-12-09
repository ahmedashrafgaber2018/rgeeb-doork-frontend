"use client";

/**
 * Doork (دورك) — the ticket QR the cashier shows the customer. Round 2: shared by the new-ticket dialog
 * (right after a create) and the small QR button on every TicketCard (show it again any time).
 * The QR always encodes `ticketLink(code)` — the app's own origin, never the backend `ticket_url`.
 */
import * as React from "react";
import { useTranslation } from "react-i18next";
import { QrCode } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@ahmedashrafgaber2018/ui";
import { Button } from "@ahmedashrafgaber2018/ui";
import { cn } from "@ahmedashrafgaber2018/ui";
import { shortLink, ticketLink } from "@/lib/pager/links";
import type { PagerTicket } from "@/types/pager";

export type QrToDataUrl = (text: string) => Promise<string>;

/** Default renderer — `qrcode` is loaded lazily so the board bundle does not pay for it up front. */
export async function ticketQrDataUrl(text: string): Promise<string> {
  const QRCode = await import("qrcode");
  return QRCode.toDataURL(text, { width: 320, margin: 1 });
}

/** Renders the QR of `ticketLink(code)` into a data URL; `null` while loading / on failure. */
export function useTicketQr(
  code: string | null | undefined,
  enabled: boolean,
  qrToDataUrl: QrToDataUrl = ticketQrDataUrl,
): { url: string; dataUrl: string | null } {
  const url = code ? ticketLink(code) : "";
  const [dataUrl, setDataUrl] = React.useState<string | null>(null);
  React.useEffect(() => {
    setDataUrl(null);
    if (!enabled || !url) return;
    let alive = true;
    qrToDataUrl(url)
      .then((u) => alive && setDataUrl(u))
      .catch(() => alive && setDataUrl(null));
    return () => {
      alive = false;
    };
  }, [url, enabled, qrToDataUrl]);
  return { url, dataUrl };
}

export interface TicketQrPanelProps {
  ticket: Pick<PagerTicket, "order_no" | "code">;
  dataUrl: string | null;
  /** Big (dialog after create) or compact (per-card popover). */
  size?: "lg" | "md";
}

/** Order number + QR + short link (no chrome — the caller provides the dialog). */
export function TicketQrPanel({ ticket, dataUrl, size = "lg" }: TicketQrPanelProps) {
  const { t } = useTranslation();
  const url = ticketLink(ticket.code);
  return (
    <div className="flex flex-col items-center gap-3 py-2" data-testid="ticket-qr-panel">
      <span
        className={cn("font-black tabular-nums", size === "lg" ? "text-6xl" : "text-5xl")}
        dir="ltr"
        data-testid="ticket-qr-order-no"
      >
        {ticket.order_no}
      </span>
      <div
        className={cn(
          "flex items-center justify-center rounded-xl bg-white p-2",
          size === "lg" ? "h-64 w-64" : "h-52 w-52",
          !dataUrl && "animate-pulse bg-muted",
        )}
      >
        {dataUrl && (
          <img
            src={dataUrl}
            alt={t("pager.ticket.scanHint")}
            className="h-full w-full"
            data-testid="ticket-qr"
          />
        )}
      </div>
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="max-w-full truncate text-xs text-muted-foreground underline"
        dir="ltr"
        data-testid="ticket-qr-link"
      >
        {shortLink(url)}
      </a>
    </div>
  );
}

export interface TicketQrDialogProps {
  ticket: Pick<PagerTicket, "order_no" | "code"> | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Injectable for tests. */
  qrToDataUrl?: QrToDataUrl;
}

/** The "show the QR again" dialog opened from a TicketCard. */
export function TicketQrDialog({ ticket, open, onOpenChange, qrToDataUrl }: TicketQrDialogProps) {
  const { t } = useTranslation();
  const { dataUrl } = useTicketQr(ticket?.code, open, qrToDataUrl);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm" onPointerDown={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5" />
            {t("pager.ticket.showQr")}
          </DialogTitle>
          <DialogDescription>{t("pager.ticket.scanHint")}</DialogDescription>
        </DialogHeader>
        {ticket && <TicketQrPanel ticket={ticket} dataUrl={dataUrl} size="md" />}
        <DialogFooter>
          <Button type="button" onClick={() => onOpenChange(false)} className="w-full">
            {t("pager.ticket.closeQr")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
