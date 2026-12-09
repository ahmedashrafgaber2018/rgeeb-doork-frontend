"use client";

import * as React from "react";
import type { PublicTicket } from "@/types/pager";
import type { Tr } from "../publicShell";
import { ShareIcon } from "./TicketStatusPieces";

export type NotifyState = "idle" | "busy" | "on" | "denied" | "unsupported" | "failed";

export interface TicketNotifyCardProps {
  ticket: PublicTicket;
  notify: NotifyState;
  preview: boolean;
  isQueue: boolean;
  nearCount: number;
  soundOn: boolean;
  phone: string;
  consent: boolean;
  phoneErr: string | null;
  phoneBusy: boolean;
  tr: Tr;
  onNotify: () => void;
  onPhoneChange: (value: string) => void;
  onConsentChange: (value: boolean) => void;
  onPhoneSubmit: (kind: "whatsapp" | "sms") => void;
  onUnlockSound: () => void;
}

export function TicketNotifyCard({
  ticket,
  notify,
  preview,
  isQueue,
  nearCount,
  soundOn,
  phone,
  consent,
  phoneErr,
  phoneBusy,
  tr,
  onNotify,
  onPhoneChange,
  onConsentChange,
  onPhoneSubmit,
  onUnlockSound,
}: TicketNotifyCardProps) {
  return (
    <section
      className="dk-card"
      data-testid="notify-card"
      style={{ display: "flex", flexDirection: "column", gap: 12 }}
    >
      {notify === "on" ? (
        <span className="dk-chip ok" data-testid="notify-on">
          {tr("pager.public.notifyOn")}
        </span>
      ) : ticket.can_subscribe.push ? (
        <button
          type="button"
          className="dk-btn"
          onClick={onNotify}
          disabled={notify === "busy" || preview}
          data-testid="notify-btn"
        >
          {notify === "busy" ? tr("pager.public.notifyBusy") : tr("pager.public.notifyMe")}
        </button>
      ) : null}
      {notify === "denied" ? <div className="dk-banner warn">{tr("pager.public.notifyDenied")}</div> : null}
      {notify === "unsupported" ? (
        <div className="dk-banner warn">{tr("pager.public.notifyUnsupported")}</div>
      ) : null}
      {notify === "failed" ? <div className="dk-banner err">{tr("pager.public.notifyFailed")}</div> : null}

      {(ticket.can_subscribe.whatsapp || ticket.can_subscribe.sms) && notify !== "on" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }} data-testid="phone-form">
          <label className="dk-sr" htmlFor="dk-phone">
            {tr("pager.public.phone")}
          </label>
          <input
            id="dk-phone"
            className="dk-input"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+966 5x xxx xxxx"
            value={phone}
            onChange={(e) => onPhoneChange(e.target.value)}
          />
          <label className="dk-check">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => onConsentChange(e.target.checked)}
            />
            <span>{tr("pager.public.consent")}</span>
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            {ticket.can_subscribe.whatsapp ? (
              <button
                type="button"
                className="dk-btn ghost"
                disabled={phoneBusy}
                onClick={() => onPhoneSubmit("whatsapp")}
              >
                {tr("pager.public.sendWhatsapp")}
              </button>
            ) : null}
            {ticket.can_subscribe.sms ? (
              <button
                type="button"
                className="dk-btn ghost"
                disabled={phoneBusy}
                onClick={() => onPhoneSubmit("sms")}
              >
                {tr("pager.public.sendSms")}
              </button>
            ) : null}
          </div>
          {phoneErr ? <div className="dk-banner err">{tr(`pager.public.${phoneErr}`)}</div> : null}
        </div>
      ) : null}

      <p className="dk-note">
        {isQueue ? tr("pager.public.q.canWalk", { near: nearCount }) : tr("pager.public.keepOpen")}
      </p>
      {!soundOn && !preview ? (
        <button
          type="button"
          className="dk-chip"
          onClick={onUnlockSound}
          data-testid="sound-chip"
          style={{ alignSelf: "center" }}
        >
          {tr("pager.public.enableSound")}
        </button>
      ) : null}
    </section>
  );
}

export function IosGuideSheet({
  open,
  tr,
  onClose,
}: {
  open: boolean;
  tr: Tr;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="dk-sheet"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      data-testid="ios-guide"
    >
      <div onClick={(e) => e.stopPropagation()}>
        <strong style={{ fontSize: "1.1rem" }}>{tr("pager.public.iosGuideTitle")}</strong>
        <ol>
          <li>
            <ShareIcon /> {tr("pager.public.iosGuideStep1")}
          </li>
          <li>{tr("pager.public.iosGuideStep2")}</li>
        </ol>
        <p className="dk-note">{tr("pager.public.keepOpen")}</p>
        <button type="button" className="dk-btn ghost" onClick={onClose}>
          {tr("pager.public.iosGuideClose")}
        </button>
      </div>
    </div>
  );
}
