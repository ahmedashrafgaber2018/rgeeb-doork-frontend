"use client";

import * as React from "react";
import type { PagerMode, PublicTicket } from "@/types/pager";
import type { Tr } from "../publicShell";
import { etaTextFor, stepLabelKey, stepsFor } from "../ticketHelpers";

export function StatusBar({
  step,
  mode = "pager",
  tr,
  closed,
}: {
  step: 1 | 2 | 3;
  mode?: PagerMode;
  tr: Tr;
  closed: boolean;
}) {
  const labels = stepsFor(mode);
  return (
    <div
      className="dk-steps"
      role="list"
      aria-label={tr("pager.public.yourOrder")}
      data-testid="status-bar"
      data-step={step}
    >
      {labels.map((k, i) => {
        const n = (i + 1) as 1 | 2 | 3;
        const isDone = n < step || (n === step && closed);
        const isOn = n === step && !closed;
        const cls = isDone ? "done" : isOn ? "on" : "";
        return (
          <React.Fragment key={k}>
            {i > 0 ? (
              <div
                className={`dk-bar${step === n - 1 && !closed ? " live" : ""}`}
                style={{ ["--dk-fill" as string]: n <= step ? 1 : 0 } as React.CSSProperties}
              >
                <i />
              </div>
            ) : null}
            <div
              className={`dk-step ${cls}`}
              role="listitem"
              aria-current={n === step ? "step" : undefined}
            >
              <span className="dk-dot">{n < step || (n === step && step === 3) ? "✓" : n}</span>
              <span className="dk-txt">{tr(stepLabelKey(mode, k))}</span>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
}

export function EtaLine({ ticket, nowMs, tr }: { ticket: PublicTicket; nowMs: number; tr: Tr }) {
  const eta = etaTextFor(ticket, nowMs);
  if (eta.kind === "none") return null;
  return (
    <div className="dk-eta" data-testid="eta-line">
      {eta.kind === "preparing"
        ? tr("pager.public.preparingNow")
        : eta.minutes === 1
          ? tr("pager.public.etaOne")
          : tr("pager.public.etaIn", { eta: eta.minutes })}
    </div>
  );
}

export function LoadingCard() {
  return (
    <section className="dk-card" aria-busy="true" data-testid="ticket-loading">
      <div className="dk-skel" style={{ width: "40%", margin: "0 auto 14px" }} />
      <div
        className="dk-skel"
        style={{ height: 72, width: "55%", margin: "0 auto 18px", borderRadius: 16 }}
      />
      <div className="dk-skel" style={{ width: "100%" }} />
    </section>
  );
}

export function ShareIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ verticalAlign: "-3px" }}
    >
      <path d="M12 3v12" />
      <path d="m8 7 4-4 4 4" />
      <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}

/** True when `sub` was created for `key` (or the browser does not expose the key — assume it matches). */
export function sameApplicationServerKey(sub: PushSubscription, key: Uint8Array): boolean {
  try {
    const cur = sub.options?.applicationServerKey;
    if (!cur) return true;
    const bytes = new Uint8Array(cur);
    if (bytes.length !== key.length) return false;
    for (let i = 0; i < bytes.length; i++) if (bytes[i] !== key[i]) return false;
    return true;
  } catch {
    return true;
  }
}

/** Resolve once the registration has an active worker (needed before `pushManager.subscribe`). */
export function waitForActive(reg: ServiceWorkerRegistration): Promise<void> {
  if (reg.active) return Promise.resolve();
  const sw = reg.installing ?? reg.waiting;
  if (!sw) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      sw.removeEventListener("statechange", onChange);
      resolve();
    };
    const onChange = () => {
      if (sw.state === "activated" || sw.state === "redundant") done();
    };
    sw.addEventListener("statechange", onChange);
    setTimeout(done, 5_000);
  });
}
