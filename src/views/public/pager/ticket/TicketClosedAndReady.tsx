"use client";

import * as React from "react";
import type { PublicTicket } from "@/types/pager";
import type { Tr } from "../publicShell";

export interface TicketClosedCardProps {
  ticket: PublicTicket;
  closedKey: string;
  ratedStars: number | null;
  rateBusy: boolean;
  tr: Tr;
  onRate: (stars: number) => void;
}

export function TicketClosedCard({
  ticket,
  closedKey,
  ratedStars,
  rateBusy,
  tr,
  onRate,
}: TicketClosedCardProps) {
  return (
    <section className="dk-card dk-closed" data-testid="closed-card">
      {ticket.status === "served" ? <div className="dk-big">{tr("pager.public.thanks")}</div> : null}
      <div className={ticket.status === "served" ? "dk-note" : "dk-big"}>
        {tr(`pager.public.${closedKey}`)}
      </div>
      {ticket.status === "served" ? (
        <span className="dk-chip ok">{tr("pager.public.served")}</span>
      ) : null}
      {ticket.status === "served" && ticket.can_rate ? (
        <div
          style={{ marginTop: 10, display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}
          data-testid="rate-box"
        >
          {ratedStars != null ? (
            <div className="dk-note" data-testid="rate-thanks">
              {tr("pager.public.q.thanks")}
            </div>
          ) : (
            <>
              <div className="dk-note">{tr("pager.public.q.rate")}</div>
              <div style={{ display: "flex", gap: 6, direction: "ltr" }} data-testid="rate-stars">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onRate(s)}
                    disabled={rateBusy}
                    aria-label={`Rate ${s}`}
                    data-testid={`rate-star-${s}`}
                    style={{
                      fontSize: "1.75rem",
                      background: "none",
                      border: 0,
                      cursor: "pointer",
                      color: "var(--dk-theme)",
                    }}
                  >
                    ★
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}

export interface TicketReadyPanelProps {
  ticket: PublicTicket;
  isQueue: boolean;
  counterLabel?: string | null;
  readyText?: string;
  pickBusy: boolean;
  pickErr: string | null;
  preview: boolean;
  soundOn: boolean;
  tr: Tr;
  onPickedUp: () => void;
  onUnlockSound: () => void;
}

export function TicketReadyPanel({
  ticket,
  isQueue,
  counterLabel,
  readyText,
  pickBusy,
  pickErr,
  preview,
  soundOn,
  tr,
  onPickedUp,
  onUnlockSound,
}: TicketReadyPanelProps) {
  return (
    <div className="dk-ready" role="alert" data-testid="ready-panel">
      <h1>
        {isQueue
          ? counterLabel
            ? `${tr("pager.public.q.yourTurn")} — ${counterLabel}`
            : tr("pager.public.q.yourTurn")
          : tr("pager.public.readyTitle")}
      </h1>
      <div className="dk-order">{ticket.order_no}</div>
      <div className="dk-sub">{readyText || tr("pager.public.readyHint")}</div>
      {!isQueue ? (
        <button
          type="button"
          className="dk-btn"
          onClick={onPickedUp}
          disabled={pickBusy || preview}
          data-testid="picked-up-btn"
        >
          {pickBusy ? tr("pager.public.pickedUpBusy") : tr("pager.public.pickedUp")}
        </button>
      ) : null}
      {pickErr ? <div className="dk-banner err">{tr(`pager.public.${pickErr}`)}</div> : null}
      {!soundOn && !preview ? (
        <button type="button" className="dk-chip" onClick={onUnlockSound} data-testid="sound-chip">
          {tr("pager.public.enableSound")}
        </button>
      ) : null}
    </div>
  );
}
