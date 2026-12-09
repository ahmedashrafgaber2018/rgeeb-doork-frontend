"use client";

import * as React from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Loader2, MessageCircle, MessageSquare, QrCode } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@ahmedashrafgaber2018/ui";
import { Button } from "@ahmedashrafgaber2018/ui";
import { Input } from "@ahmedashrafgaber2018/ui";
import { Label } from "@ahmedashrafgaber2018/ui";
import { Textarea } from "@ahmedashrafgaber2018/ui";
import { Checkbox } from "@ahmedashrafgaber2018/ui";
import { ApiError, existingTicketFrom409, pagerErrorKey } from "@/services/pagerService";
import {
  isClosedStatus,
  type CreateTicketInput,
  type PagerBranchSettings,
  type PagerTicket,
} from "@/types/pager";
import { QR_SHOW_MS } from "@/lib/pager/boardHelpers";
import { ticketLink } from "@/lib/pager/links";
import { toWesternDigits } from "@/views/public/pager/ticketHelpers";
import { TicketCard } from "./TicketCard";
import { TicketQrPanel, ticketQrDataUrl, type QrToDataUrl } from "./TicketQr";

export interface NewTicketForm {
  order_no: string;
  note: string;
  eta_min: string;
  phone: string;
  channel: "" | "whatsapp" | "sms";
  consent: boolean;
}

export const EMPTY_FORM: NewTicketForm = {
  order_no: "",
  note: "",
  eta_min: "",
  phone: "",
  channel: "",
  consent: false,
};

export type NewTicketErrors = Partial<Record<keyof NewTicketForm, string>>;

/** Backend §8: `^[A-Za-z0-9-]{1,12}$` (hyphen allowed, e.g. "A-12"). */
const ORDER_NO_RE = /^[A-Za-z0-9-]{1,12}$/;
/** Backend §8: `note` ≤ 120 chars. */
const NOTE_MAX = 120;
const E164_RE = /^\+[1-9]\d{7,14}$/;

/** Manual validation (repo rule: `useState` + manual validation, first error per field). Returns i18n keys. */
export function validateNewTicket(
  form: NewTicketForm,
  settings: Pick<PagerBranchSettings, "order_no_mode"> | null | undefined,
): NewTicketErrors {
  const errors: NewTicketErrors = {};
  const orderNo = form.order_no.trim();
  const manual = (settings?.order_no_mode ?? "manual") === "manual";
  if (manual && !orderNo) errors.order_no = "pager.ticket.orderRequired";
  else if (orderNo && !ORDER_NO_RE.test(orderNo)) errors.order_no = "pager.ticket.orderInvalid";
  if (form.note.trim().length > NOTE_MAX) errors.note = "pager.ticket.noteTooLong";
  if (form.eta_min.trim()) {
    const n = Number(form.eta_min);
    if (!Number.isInteger(n) || n < 1 || n > 120) errors.eta_min = "pager.ticket.etaInvalid";
  }
  const phone = form.phone.replace(/[\s-]/g, "");
  if (phone) {
    if (!E164_RE.test(phone)) errors.phone = "pager.ticket.phoneInvalid";
    if (!form.channel) errors.channel = "pager.ticket.channelRequired";
    if (!form.consent) errors.consent = "pager.ticket.consentRequired";
  }
  return errors;
}

export function toCreateInput(form: NewTicketForm): CreateTicketInput {
  const input: CreateTicketInput = {};
  const orderNo = form.order_no.trim();
  if (orderNo) input.order_no = orderNo;
  if (form.note.trim()) input.note = form.note.trim();
  if (form.eta_min.trim()) input.eta_min = Number(form.eta_min);
  const phone = form.phone.replace(/[\s-]/g, "");
  if (phone) {
    input.phone = phone;
    if (form.channel) input.channel = form.channel;
    input.consent = true;
  }
  return input;
}

export interface NewTicketDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: PagerBranchSettings | null | undefined;
  manage: boolean;
  /** Usually `createTicket.mutateAsync`. */
  onCreate: (input: CreateTicketInput) => Promise<PagerTicket>;
  /** "افتح" on the duplicate card — the board highlights that ticket. */
  onOpenExisting?: (ticket: PagerTicket) => void;
  /**
   * Round 2 "اعتماد": `POST /tickets/{id}/adopt` (usually `adoptTicket.mutateAsync`). Offered on the duplicate
   * card when the existing OPEN ticket was created by the customer (`source=customer`).
   */
  onAdopt?: (ticket: PagerTicket) => Promise<PagerTicket>;
  /** Injectable for tests. */
  qrToDataUrl?: QrToDataUrl;
  /** Test hook — how long the QR stays open (default `QR_SHOW_MS`, 30 s). */
  qrShowMs?: number;
}

type Stage =
  | { kind: "form" }
  | { kind: "duplicate"; ticket: PagerTicket }
  | { kind: "qr"; ticket: PagerTicket; dataUrl: string | null };

export function NewTicketDialog({
  open,
  onOpenChange,
  settings,
  manage,
  onCreate,
  onOpenExisting,
  onAdopt,
  qrToDataUrl = ticketQrDataUrl,
  qrShowMs = QR_SHOW_MS,
}: NewTicketDialogProps) {
  const { t } = useTranslation();
  const [form, setForm] = React.useState<NewTicketForm>(EMPTY_FORM);
  const [errors, setErrors] = React.useState<NewTicketErrors>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [adopting, setAdopting] = React.useState(false);
  const [stage, setStage] = React.useState<Stage>({ kind: "form" });
  /** Seconds left before the QR stage closes itself (round 2: 30 s, shown on the close button). */
  const [qrLeft, setQrLeft] = React.useState<number>(0);
  const orderRef = React.useRef<HTMLInputElement>(null);
  const qrTimer = React.useRef<number | null>(null);
  const qrTick = React.useRef<number | null>(null);

  const auto = settings?.order_no_mode === "auto";
  const channels = settings?.channels;
  const phoneChannels = (["whatsapp", "sms"] as const).filter((c) => channels?.[c]);
  const showPhone = phoneChannels.length > 0;

  const clearQrTimers = React.useCallback(() => {
    if (qrTimer.current) window.clearTimeout(qrTimer.current);
    if (qrTick.current) window.clearInterval(qrTick.current);
    qrTimer.current = null;
    qrTick.current = null;
  }, []);

  const reset = React.useCallback(() => {
    setForm(EMPTY_FORM);
    setErrors({});
    setStage({ kind: "form" });
    setSubmitting(false);
    setAdopting(false);
    setQrLeft(0);
    clearQrTimers();
  }, [clearQrTimers]);

  React.useEffect(() => {
    if (open) {
      reset();
      const id = window.setTimeout(() => orderRef.current?.focus(), 50);
      return () => window.clearTimeout(id);
    }
  }, [open, reset]);

  React.useEffect(() => () => clearQrTimers(), [clearQrTimers]);

  const set = <K extends keyof NewTicketForm>(k: K, v: NewTicketForm[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => (e[k] ? { ...e, [k]: undefined } : e));
  };

  const close = () => onOpenChange(false);

  /** After a successful create: show the QR (app-origin link) for `qrShowMs`, with a visible countdown. */
  const showQr = (ticket: PagerTicket) => {
    setStage({ kind: "qr", ticket, dataUrl: null });
    qrToDataUrl(ticketLink(ticket.code))
      .then((url) =>
        setStage((s) =>
          s.kind === "qr" && s.ticket.id === ticket.id ? { ...s, dataUrl: url } : s,
        ),
      )
      .catch(() => undefined);
    clearQrTimers();
    setQrLeft(Math.ceil(qrShowMs / 1000));
    qrTick.current = window.setInterval(() => setQrLeft((n) => Math.max(0, n - 1)), 1000);
    qrTimer.current = window.setTimeout(() => close(), qrShowMs);
  };

  const submit = async () => {
    if (submitting) return;
    const errs = validateNewTicket(form, settings);
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return;
    setSubmitting(true);
    try {
      const ticket = await onCreate(toCreateInput(form));
      toast.success(t("pager.ticket.created", { no: ticket.order_no }));
      showQr(ticket);
    } catch (err) {
      const existing = existingTicketFrom409(err);
      if (existing) {
        setStage({ kind: "duplicate", ticket: existing });
      } else if (err instanceof ApiError && err.status === 422) {
        setErrors({ order_no: err.message || t("pager.ticket.failed") });
      } else {
        toast.error(
          pagerErrorKey(err) === "pager_branch_disabled"
            ? t("pager.board.disabledBanner")
            : t("pager.ticket.failed"),
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  /** Duplicate card of a CLOSED ticket (race with the backend's reuse rule): try the same number again. */
  const retrySameNumber = () => {
    setStage({ kind: "form" });
    void submit();
  };

  /** Duplicate card of a customer-created OPEN ticket: make it the cashier's and show its QR. */
  const adoptExisting = async (ticket: PagerTicket) => {
    if (!onAdopt || adopting) return;
    setAdopting(true);
    try {
      const adopted = await onAdopt(ticket);
      toast.success(t("pager.ticket.adopted", { no: adopted.order_no }));
      onOpenExisting?.(adopted);
      showQr(adopted);
    } catch {
      toast.error(t("pager.ticket.adoptFailed"));
    } finally {
      setAdopting(false);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && (e.target as HTMLElement).tagName !== "TEXTAREA") {
      e.preventDefault();
      void submit();
    }
  };

  const err = (k: keyof NewTicketForm) =>
    errors[k] ? <p className="text-xs text-destructive">{t(errors[k] as string)}</p> : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" onKeyDown={onKeyDown}>
        {stage.kind === "form" && (
          <>
            <DialogHeader>
              <DialogTitle>{t("pager.ticket.title")}</DialogTitle>
              <DialogDescription>{t("pager.ticket.subtitle")}</DialogDescription>
            </DialogHeader>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="pager-order-no">{t("pager.ticket.orderNo")}</Label>
                <Input
                  id="pager-order-no"
                  ref={orderRef}
                  autoFocus
                  dir="ltr"
                  inputMode="text"
                  autoComplete="off"
                  maxLength={12}
                  placeholder={
                    auto ? t("pager.ticket.autoPlaceholder") : t("pager.ticket.orderPlaceholder")
                  }
                  value={form.order_no}
                  onChange={(e) => set("order_no", toWesternDigits(e.target.value).toUpperCase())}
                  className="h-14 text-center text-3xl font-black tabular-nums placeholder:text-base placeholder:font-normal placeholder:text-muted-foreground/70"
                  aria-invalid={!!errors.order_no}
                />
                {auto && !errors.order_no && (
                  <p className="text-xs text-muted-foreground">{t("pager.ticket.autoHint")}</p>
                )}
                {err("order_no")}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_120px]">
                <div className="space-y-1.5">
                  <Label htmlFor="pager-note">{t("pager.ticket.note")}</Label>
                  <Textarea
                    id="pager-note"
                    rows={2}
                    maxLength={NOTE_MAX}
                    placeholder={t("pager.ticket.notePlaceholder")}
                    value={form.note}
                    onChange={(e) => set("note", e.target.value)}
                    aria-invalid={!!errors.note}
                  />
                  {err("note")}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pager-eta">{t("pager.ticket.eta")}</Label>
                  <Input
                    id="pager-eta"
                    dir="ltr"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={120}
                    placeholder={t("pager.ticket.etaPlaceholder")}
                    value={form.eta_min}
                    onChange={(e) => set("eta_min", e.target.value)}
                    className="tabular-nums placeholder:text-muted-foreground/70"
                    aria-invalid={!!errors.eta_min}
                  />
                  {!errors.eta_min && settings?.eta_min != null && (
                    <p className="text-xs text-muted-foreground" data-testid="eta-default-hint">
                      {t("pager.ticket.etaDefault", { n: settings.eta_min })}
                    </p>
                  )}
                  {err("eta_min")}
                </div>
              </div>

              {showPhone ? (
                <div className="space-y-3 rounded-lg border p-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="pager-phone">{t("pager.ticket.phone")}</Label>
                    <Input
                      id="pager-phone"
                      dir="ltr"
                      type="tel"
                      inputMode="tel"
                      placeholder="+9665xxxxxxxx"
                      value={form.phone}
                      onChange={(e) => set("phone", e.target.value)}
                      aria-invalid={!!errors.phone}
                    />
                    {err("phone")}
                  </div>
                  <div className="space-y-1.5">
                    <Label>{t("pager.ticket.channel")}</Label>
                    <div
                      className="flex gap-2"
                      role="radiogroup"
                      aria-label={t("pager.ticket.channel")}
                    >
                      {phoneChannels.map((c) => (
                        <Button
                          key={c}
                          type="button"
                          role="radio"
                          aria-checked={form.channel === c}
                          variant={form.channel === c ? "default" : "outline"}
                          size="sm"
                          className="gap-1"
                          onClick={() => set("channel", c)}
                        >
                          {c === "whatsapp" ? (
                            <MessageCircle className="h-4 w-4" />
                          ) : (
                            <MessageSquare className="h-4 w-4" />
                          )}
                          {t(`pager.settings.${c}`)}
                        </Button>
                      ))}
                    </div>
                    {err("channel")}
                  </div>
                  <label className="flex items-start gap-2 text-sm">
                    <Checkbox
                      checked={form.consent}
                      onCheckedChange={(v) => set("consent", v === true)}
                      aria-label={t("pager.ticket.consent")}
                      className="mt-0.5"
                    />
                    <span>{t("pager.ticket.consent")}</span>
                  </label>
                  {err("consent")}
                  <p className="text-xs text-muted-foreground">{t("pager.privacy")}</p>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">{t("pager.ticket.channelHint")}</p>
              )}

              <DialogFooter className="gap-2 sm:gap-3">
                <Button type="button" variant="outline" onClick={close} disabled={submitting}>
                  {t("common.cancel")}
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="gap-2"
                  data-testid="create-ticket"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {submitting ? t("pager.ticket.creating") : t("pager.ticket.create")}
                </Button>
              </DialogFooter>
            </form>
          </>
        )}

        {stage.kind === "duplicate" &&
          (() => {
            const existing = stage.ticket;
            const existingClosed = isClosedStatus(existing.status);
            const canAdopt = !existingClosed && existing.source === "customer" && !!onAdopt;
            return (
              <>
                <DialogHeader>
                  <DialogTitle>
                    {existingClosed
                      ? t("pager.ticket.duplicateClosed")
                      : t("pager.ticket.duplicate")}
                  </DialogTitle>
                  <DialogDescription>
                    {t("pager.ticket.orderNo")}: {existing.order_no}
                    {existingClosed && ` — ${t("pager.ticket.duplicateClosedHint")}`}
                    {canAdopt && ` — ${t("pager.ticket.adoptHint")}`}
                  </DialogDescription>
                </DialogHeader>
                <TicketCard
                  ticket={existing}
                  manage={manage}
                  onAction={() => undefined}
                  isOverlay
                  showQr={false}
                />
                <DialogFooter className="gap-2 sm:gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStage({ kind: "form" })}
                  >
                    {t("common.back", "Back")}
                  </Button>
                  {existingClosed ? (
                    <Button
                      type="button"
                      onClick={retrySameNumber}
                      disabled={submitting}
                      className="gap-2"
                      data-testid="retry-same-number"
                    >
                      {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                      {t("pager.ticket.createAgain")}
                    </Button>
                  ) : (
                    <>
                      {canAdopt && (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => void adoptExisting(existing)}
                          disabled={adopting}
                          className="gap-2"
                          data-testid="adopt-existing"
                        >
                          {adopting && <Loader2 className="h-4 w-4 animate-spin" />}
                          {t("pager.ticket.adopt")}
                        </Button>
                      )}
                      <Button
                        type="button"
                        onClick={() => {
                          onOpenExisting?.(existing);
                          close();
                        }}
                        data-testid="open-existing"
                      >
                        {t("pager.ticket.open")}
                      </Button>
                    </>
                  )}
                </DialogFooter>
              </>
            );
          })()}

        {stage.kind === "qr" && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <QrCode className="h-5 w-5" />
                {t("pager.ticket.showQr")}
              </DialogTitle>
              <DialogDescription>{t("pager.ticket.scanHint")}</DialogDescription>
            </DialogHeader>
            <TicketQrPanel ticket={stage.ticket} dataUrl={stage.dataUrl} />
            <DialogFooter>
              <Button type="button" onClick={close} className="w-full gap-2" data-testid="close-qr">
                {t("pager.ticket.closeQr")}
                {qrLeft > 0 && (
                  <span className="text-xs font-normal opacity-70 tabular-nums" dir="ltr">
                    ({qrLeft})
                  </span>
                )}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
