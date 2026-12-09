"use client";

/**
 * Doork (دورك) — the customer ticket page `/t/[code]` (frontend brief A3) — "the pager".
 * Also rendered by the dashboard settings page in `preview` mode (static data, no polling, no alerts).
 */
import * as React from "react";
import type { PagerMode, PublicTicket } from "@/types/pager";
import {
  isPublicPagerError,
  leavePublicTicket,
  publicPickedUp,
  ratePublicTicket,
  subscribePublicTicket,
} from "@/services/publicPagerService";
import { PublicFooter, PublicHeader, PublicShell, usePublicLang, type Tr } from "./publicShell";
import { useTicketPolling } from "./useTicketPolling";
import { ReadyChime, showLocalNotification, startTitleFlash, vibrateReady } from "./readyAlerts";
import {
  LAST_TICKET_STORAGE_KEY,
  branchName,
  canOfferPush,
  errorCopyKey,
  etaMinutes,
  etaTextFor,
  isIosNotStandalone,
  normalizePhoneE164,
  stepIndexFor,
  stepLabelKey,
  stepsFor,
  uiForStatus,
  urlBase64ToUint8Array,
  type PublicLang,
} from "./ticketHelpers";

/** Static ticket for the settings-page preview (A7) and tests. */
export const PREVIEW_TICKET: PublicTicket = {
  code: "PREVIEW1",
  order_no: "27",
  status: "preparing",
  version: 1,
  eta_min: 7,
  created_at: new Date().toISOString(),
  preparing_at: new Date().toISOString(),
  ready_at: null,
  served_at: null,
  closed_at: null,
  branch: {
    name_ar: "مقهى المساء",
    name_en: "Evening Cafe",
    logo_url: null,
    theme_color: "#FE9920",
    texts: {},
  },
  channel: "none",
  can_subscribe: { push: true, whatsapp: false, sms: false },
  poll_sec: 3,
  push_public_key: null,
};

export interface TicketViewProps {
  code: string;
  /** Ticket already fetched by the server page (skips the first client fetch). */
  initialTicket?: PublicTicket | null;
  /** Settings preview: static data, no polling, no vibration / sound / notifications. */
  preview?: boolean;
  /** Overrides merged over `PREVIEW_TICKET` in preview mode (status, branch texts, theme colour…). */
  previewTicket?: Partial<PublicTicket>;
  /** Preview language (defaults to the stored / Arabic). */
  previewLang?: PublicLang;
  /** Test hook — current time source for the ETA countdown. */
  now?: () => number;
}

type NotifyState = "idle" | "busy" | "on" | "denied" | "unsupported" | "failed";

export function TicketView({ code, initialTicket = null, preview = false, previewTicket, previewLang, now }: TicketViewProps) {
  // Preview (embedded in the dashboard) must not touch <html dir/lang> or `doork:lang`.
  const { lang, toggle, tr, setLang } = usePublicLang(previewLang ?? "ar", { standalone: !preview });
  React.useEffect(() => {
    if (preview && previewLang) setLang(previewLang);
  }, [preview, previewLang, setLang]);

  const live = useTicketPolling(code, initialTicket, !preview);
  const ticket: PublicTicket | null = preview ? { ...PREVIEW_TICKET, ...(previewTicket ?? {}) } : live.ticket;
  const ui = ticket ? uiForStatus(ticket.status) : null;

  // ── ETA countdown tick (every 20 s is enough for whole minutes) ────────
  const nowFn = now ?? Date.now;
  const [nowMs, setNowMs] = React.useState(() => nowFn());
  React.useEffect(() => {
    const id = setInterval(() => setNowMs(nowFn()), 20_000);
    return () => clearInterval(id);
  }, [nowFn]);

  // ── remember this ticket for the entry page ("طلبك السابق") ────────────
  React.useEffect(() => {
    if (preview || !ticket) return;
    try {
      localStorage.setItem(
        LAST_TICKET_STORAGE_KEY,
        JSON.stringify({ code: ticket.code, order_no: ticket.order_no, at: Date.now() }),
      );
    } catch {
      /* ignore */
    }
  }, [preview, ticket]);

  // ── sound unlock on first tap ─────────────────────────────────────────
  const chimeRef = React.useRef<ReadyChime | null>(null);
  if (!chimeRef.current) chimeRef.current = new ReadyChime();
  const [soundOn, setSoundOn] = React.useState(false);
  const unlockSound = React.useCallback(async () => {
    const ok = await chimeRef.current!.unlock();
    if (ok) setSoundOn(true);
  }, []);
  React.useEffect(() => {
    if (preview || soundOn) return;
    const h = () => {
      void unlockSound();
    };
    document.addEventListener("pointerdown", h, { once: true, passive: true });
    return () => document.removeEventListener("pointerdown", h);
  }, [preview, soundOn, unlockSound]);

  // ── READY effects: vibrate + chime + title flash + local notification ──
  const prevStatusRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (preview || !ticket) return;
    const was = prevStatusRef.current;
    prevStatusRef.current = ticket.status;
    if (ticket.status !== "ready" || was === "ready") return;

    vibrateReady();
    chimeRef.current?.play(2);
    const stop = startTitleFlash(tr("pager.public.titleReady"));
    if (typeof document !== "undefined" && document.visibilityState === "visible") {
      showLocalNotification(
        tr("pager.public.readyTitle"),
        `${tr("pager.public.readyNumber", { order: ticket.order_no })} · ${branchName(ticket.branch, lang)}`,
        // same tag as the backend push payload (§6 `pager-{code}`) so a push arriving at the same time replaces
        // this notification instead of showing a second one
        `pager-${ticket.code}`,
      );
    }
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preview, ticket?.status]);

  // ── notify card ────────────────────────────────────────────────────────
  const [notify, setNotify] = React.useState<NotifyState>("idle");
  React.useEffect(() => {
    if (ticket && ticket.channel !== "none") setNotify("on");
  }, [ticket?.channel, ticket]);
  const [iosGuide, setIosGuide] = React.useState(false);

  const onNotify = React.useCallback(async () => {
    if (!ticket || preview) return;
    const nav = navigator as Navigator & { standalone?: boolean };
    if (isIosNotStandalone(nav.userAgent, nav.standalone)) {
      setIosGuide(true);
      return;
    }
    const permission: NotificationPermission | undefined =
      typeof window !== "undefined" && "Notification" in window ? Notification.permission : undefined;
    const hasPush = "PushManager" in window && "serviceWorker" in navigator && "Notification" in window;
    if (!canOfferPush(ticket.can_subscribe.push, hasPush, permission, ticket.push_public_key)) {
      setNotify(permission === "denied" ? "denied" : "unsupported");
      return;
    }
    setNotify("busy");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setNotify("denied");
        return;
      }
      const reg = await navigator.serviceWorker.register("/pager-sw.js", { scope: "/t/" });
      await waitForActive(reg);
      const key = urlBase64ToUint8Array(ticket.push_public_key!);
      let sub = await reg.pushManager.getSubscription();
      // A subscription made with a previous VAPID key (rotated, B1) is useless to the backend — replace it.
      if (sub && !sameApplicationServerKey(sub, key)) {
        await sub.unsubscribe().catch(() => undefined);
        sub = null;
      }
      sub =
        sub ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: key as unknown as BufferSource,
        }));
      await subscribePublicTicket(ticket.code, { kind: "push", subscription: sub.toJSON(), consent: true });
      setNotify("on");
    } catch {
      setNotify("failed");
    }
  }, [ticket, preview]);

  // phone (phase 2 — whatsapp / sms)
  const [phone, setPhone] = React.useState("");
  const [consent, setConsent] = React.useState(false);
  const [phoneErr, setPhoneErr] = React.useState<string | null>(null);
  const [phoneBusy, setPhoneBusy] = React.useState(false);
  const onPhone = React.useCallback(
    async (kind: "whatsapp" | "sms") => {
      if (!ticket || preview) return;
      if (!consent) {
        setPhoneErr("consentRequired");
        return;
      }
      const e164 = normalizePhoneE164(phone);
      if (!e164) {
        setPhoneErr("phoneInvalid");
        return;
      }
      setPhoneErr(null);
      setPhoneBusy(true);
      try {
        await subscribePublicTicket(ticket.code, { kind, phone: e164, consent: true });
        setNotify("on");
      } catch (err) {
        setPhoneErr(isPublicPagerError(err) ? errorCopyKey(err.messageKey, "ticket") : "genericError");
      } finally {
        setPhoneBusy(false);
      }
    },
    [ticket, preview, consent, phone],
  );

  // ── picked up ──────────────────────────────────────────────────────────
  const [pickBusy, setPickBusy] = React.useState(false);
  const [pickErr, setPickErr] = React.useState<string | null>(null);
  const onPickedUp = React.useCallback(async () => {
    if (!ticket || preview) return;
    setPickBusy(true);
    setPickErr(null);
    try {
      const t = await publicPickedUp(ticket.code);
      live.setTicket(t);
    } catch (err) {
      // 409 pager_ticket_closed → the poll will bring the real state; anything else → inline message
      if (!(isPublicPagerError(err) && err.messageKey === "pager_ticket_closed")) {
        setPickErr(isPublicPagerError(err) ? errorCopyKey(err.messageKey, "ticket") : "genericError");
      }
    } finally {
      setPickBusy(false);
    }
  }, [ticket, preview, live]);

  // ── render ─────────────────────────────────────────────────────────────
  const mode: PagerMode = ticket?.mode ?? "pager";
  const isQueue = mode === "queue";
  const [initialAhead, setInitialAhead] = React.useState<number | null>(null);
  React.useEffect(() => {
    if (ticket?.ahead != null && initialAhead === null && ticket.ahead > 0) {
      setInitialAhead(ticket.ahead);
    }
  }, [ticket?.ahead, initialAhead]);

  const [leaveConfirm, setLeaveConfirm] = React.useState(false);
  const [leaveBusy, setLeaveBusy] = React.useState(false);
  const onLeave = async () => {
    if (!ticket || preview) return;
    setLeaveBusy(true);
    try {
      const updated = await leavePublicTicket(ticket.code);
      live.setTicket(updated);
      setLeaveConfirm(false);
    } catch {
      setLeaveConfirm(false);
    } finally {
      setLeaveBusy(false);
    }
  };

  const [ratedStars, setRatedStars] = React.useState<number | null>(null);
  const [rateBusy, setRateBusy] = React.useState(false);
  const onRate = async (stars: number) => {
    if (!ticket || preview || rateBusy || ratedStars != null) return;
    setRateBusy(true);
    try {
      await ratePublicTicket(ticket.code, stars);
      setRatedStars(stars);
    } catch {
      /* ignore */
    } finally {
      setRateBusy(false);
    }
  };

  const themeColor = ticket?.branch.theme_color ?? null;
  const texts = ticket?.branch.texts ?? {};
  const welcome = lang === "ar" ? texts.welcome_ar : texts.welcome_en;
  const readyText = lang === "ar" ? texts.ready_ar : texts.ready_en;
  const showBranding = Boolean(ticket?.branding ?? ticket?.branch?.branding);
  const queueLabel =
    typeof ticket?.queue === "string"
      ? ticket.queue
      : ticket?.queue
        ? lang === "ar"
          ? ticket.queue.name_ar || ticket.queue.name_en
          : ticket.queue.name_en || ticket.queue.name_ar
        : null;
  const counterLabel =
    typeof ticket?.counter === "string"
      ? ticket.counter
      : ticket?.counter
        ? lang === "ar"
          ? ticket.counter.name_ar || ticket.counter.name_en
          : ticket.counter.name_en || ticket.counter.name_ar
        : null;
  const nearCount = ticket?.near_alert_at ?? ticket?.branch?.near_alert_at ?? 3;
  const queueEtaMin = etaMinutes(ticket?.eta_sec);
  const progressFill =
    initialAhead && initialAhead > 0 && ticket?.ahead != null
      ? Math.max(0.08, Math.min(1, (initialAhead - ticket.ahead) / initialAhead))
      : ticket?.ahead === 0
        ? 1
        : 0.25;

  return (
    <PublicShell lang={lang} themeColor={themeColor} className={preview ? "dk-preview" : undefined}>
      {live.offline && !preview ? (
        <div className="dk-banner warn" role="status" data-testid="offline-banner">
          {tr("pager.public.offline")}
        </div>
      ) : null}

      <PublicHeader branch={ticket?.branch ?? null} lang={lang} onToggle={toggle} tr={tr} />

      {!preview && ticket && live.stopped && live.stopReason !== "closed" ? (
        <div className="dk-banner dk-stopped" role="status" data-testid="stopped-bar" data-reason={live.stopReason ?? undefined}>
          <span>{tr("pager.public.autoRefreshStopped")}</span>
          <button type="button" className="dk-chip" onClick={() => void live.refresh()} disabled={live.refreshing} data-testid="refresh-btn">
            {live.refreshing ? tr("pager.public.refreshing") : tr("pager.public.refresh")}
          </button>
        </div>
      ) : null}

      {!ticket && live.loading ? <LoadingCard /> : null}

      {!ticket && live.errorKey ? (
        <section className="dk-card dk-closed" data-testid="ticket-error">
          <div className="dk-big">{tr(`pager.public.${errorCopyKey(live.errorKey, "ticket")}`)}</div>
        </section>
      ) : null}

      {!ticket && !live.loading && !live.errorKey && live.offline ? (
        <section className="dk-card dk-closed">
          <div className="dk-note">{tr("pager.public.networkError")}</div>
        </section>
      ) : null}

      {ticket && ui ? (
        <>
          <section className="dk-card" aria-live="polite" data-testid="ticket-card" data-status={ticket.status}>
            <div className="dk-label">{queueLabel || tr("pager.public.yourOrder")}</div>
            <div className="dk-order" data-testid="order-no">
              {ticket.order_no}
            </div>
            <StatusBar step={stepIndexFor(ticket.status, mode)} mode={mode} tr={tr} closed={ui.isClosed} />
            {isQueue && ticket.status === "received" ? (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, marginTop: 14 }} data-testid="queue-waiting-box">
                <div style={{ fontSize: 48, fontWeight: 900, lineHeight: 1.1 }} data-testid="queue-ahead">
                  {ticket.ahead === 0
                    ? tr("pager.public.q.youAreNext")
                    : tr("pager.public.q.ahead", { ahead: ticket.ahead ?? 0 })}
                </div>
                {ticket.paused ? (
                  <div className="dk-banner warn" data-testid="queue-paused">
                    {tr("pager.public.q.paused")}
                  </div>
                ) : queueEtaMin != null ? (
                  <div className="dk-eta" data-testid="queue-eta">
                    {tr("pager.public.q.aboutMin", { min: queueEtaMin })}
                  </div>
                ) : null}
                <div className="dk-bar" style={{ width: "100%", marginBottom: 4 }}>
                  <i style={{ ["--dk-fill" as string]: progressFill } as React.CSSProperties} />
                </div>
                {!leaveConfirm ? (
                  <button
                    type="button"
                    className="dk-link"
                    style={{ background: "none", border: 0, cursor: "pointer", fontSize: "0.85rem", marginTop: 4 }}
                    onClick={() => setLeaveConfirm(true)}
                    data-testid="queue-leave-btn"
                  >
                    {tr("pager.public.q.leave")}
                  </button>
                ) : (
                  <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 4 }} data-testid="queue-leave-confirm">
                    <span className="dk-note">{tr("pager.public.q.leaveConfirm")}</span>
                    <button
                      type="button"
                      className="dk-chip"
                      onClick={() => void onLeave()}
                      disabled={leaveBusy}
                      data-testid="queue-leave-confirm-btn"
                    >
                      {tr("pager.public.q.leave")}
                    </button>
                  </div>
                )}
              </div>
            ) : isQueue && ticket.status === "serving" ? (
              <div className="dk-eta" style={{ fontWeight: 800, fontSize: "1.2rem", marginTop: 12 }} data-testid="serving-panel">
                {tr("pager.public.q.serving")}
              </div>
            ) : (
              <EtaLine ticket={ticket} nowMs={nowMs} tr={tr} />
            )}
            {welcome && ui.showNotify ? <p className="dk-note">{welcome}</p> : null}
          </section>

          {ui.showNotify ? (
            <section className="dk-card" data-testid="notify-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {notify === "on" ? (
                <span className="dk-chip ok" data-testid="notify-on">
                  {tr("pager.public.notifyOn")}
                </span>
              ) : ticket.can_subscribe.push ? (
                <button type="button" className="dk-btn" onClick={onNotify} disabled={notify === "busy" || preview} data-testid="notify-btn">
                  {notify === "busy" ? tr("pager.public.notifyBusy") : tr("pager.public.notifyMe")}
                </button>
              ) : null}
              {notify === "denied" ? <div className="dk-banner warn">{tr("pager.public.notifyDenied")}</div> : null}
              {notify === "unsupported" ? <div className="dk-banner warn">{tr("pager.public.notifyUnsupported")}</div> : null}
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
                    onChange={(e) => setPhone(e.target.value)}
                  />
                  <label className="dk-check">
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                    <span>{tr("pager.public.consent")}</span>
                  </label>
                  <div style={{ display: "flex", gap: 8 }}>
                    {ticket.can_subscribe.whatsapp ? (
                      <button type="button" className="dk-btn ghost" disabled={phoneBusy} onClick={() => onPhone("whatsapp")}>
                        {tr("pager.public.sendWhatsapp")}
                      </button>
                    ) : null}
                    {ticket.can_subscribe.sms ? (
                      <button type="button" className="dk-btn ghost" disabled={phoneBusy} onClick={() => onPhone("sms")}>
                        {tr("pager.public.sendSms")}
                      </button>
                    ) : null}
                  </div>
                  {phoneErr ? <div className="dk-banner err">{tr(`pager.public.${phoneErr}`)}</div> : null}
                </div>
              ) : null}

              <p className="dk-note">
                {isQueue
                  ? tr("pager.public.q.canWalk", { near: nearCount })
                  : tr("pager.public.keepOpen")}
              </p>
              {!soundOn && !preview ? (
                <button type="button" className="dk-chip" onClick={unlockSound} data-testid="sound-chip" style={{ alignSelf: "center" }}>
                  {tr("pager.public.enableSound")}
                </button>
              ) : null}
            </section>
          ) : null}

          {ui.isClosed && ui.closedKey ? (
            <section className="dk-card dk-closed" data-testid="closed-card">
              {ticket.status === "served" ? <div className="dk-big">{tr("pager.public.thanks")}</div> : null}
              <div className={ticket.status === "served" ? "dk-note" : "dk-big"}>{tr(`pager.public.${ui.closedKey}`)}</div>
              {ticket.status === "served" ? <span className="dk-chip ok">{tr("pager.public.served")}</span> : null}
              {ticket.status === "served" && ticket.can_rate ? (
                <div style={{ marginTop: 10, display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }} data-testid="rate-box">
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
                            onClick={() => void onRate(s)}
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
          ) : null}

          {ui.isReady ? (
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
                <button type="button" className="dk-btn" onClick={onPickedUp} disabled={pickBusy || preview} data-testid="picked-up-btn">
                  {pickBusy ? tr("pager.public.pickedUpBusy") : tr("pager.public.pickedUp")}
                </button>
              ) : null}
              {pickErr ? <div className="dk-banner err">{tr(`pager.public.${pickErr}`)}</div> : null}
              {!soundOn && !preview ? (
                <button type="button" className="dk-chip" onClick={unlockSound} data-testid="sound-chip">
                  {tr("pager.public.enableSound")}
                </button>
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}

      {showBranding ? (
        <div style={{ textAlign: "center", marginTop: 8 }}>
          <a href="/doork?ref=ticket" className="dk-link" data-testid="branding-footer-link">
            {tr("pager.public.q.makeYours")}
          </a>
        </div>
      ) : null}

      <PublicFooter tr={tr} />

      {iosGuide ? (
        <div className="dk-sheet" role="dialog" aria-modal="true" onClick={() => setIosGuide(false)} data-testid="ios-guide">
          <div onClick={(e) => e.stopPropagation()}>
            <strong style={{ fontSize: "1.1rem" }}>{tr("pager.public.iosGuideTitle")}</strong>
            <ol>
              <li>
                <ShareIcon /> {tr("pager.public.iosGuideStep1")}
              </li>
              <li>{tr("pager.public.iosGuideStep2")}</li>
            </ol>
            <p className="dk-note">{tr("pager.public.keepOpen")}</p>
            <button type="button" className="dk-btn ghost" onClick={() => setIosGuide(false)}>
              {tr("pager.public.iosGuideClose")}
            </button>
          </div>
        </div>
      ) : null}
    </PublicShell>
  );
}

// ── pieces ──────────────────────────────────────────────────────────────────

function StatusBar({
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
    <div className="dk-steps" role="list" aria-label={tr("pager.public.yourOrder")} data-testid="status-bar" data-step={step}>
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
            <div className={`dk-step ${cls}`} role="listitem" aria-current={n === step ? "step" : undefined}>
              <span className="dk-dot">{n < step || (n === step && step === 3) ? "✓" : n}</span>
              <span className="dk-txt">{tr(stepLabelKey(mode, k))}</span>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
}

function EtaLine({ ticket, nowMs, tr }: { ticket: PublicTicket; nowMs: number; tr: Tr }) {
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

function LoadingCard() {
  return (
    <section className="dk-card" aria-busy="true" data-testid="ticket-loading">
      <div className="dk-skel" style={{ width: "40%", margin: "0 auto 14px" }} />
      <div className="dk-skel" style={{ height: 72, width: "55%", margin: "0 auto 18px", borderRadius: 16 }} />
      <div className="dk-skel" style={{ width: "100%" }} />
    </section>
  );
}

function ShareIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ verticalAlign: "-3px" }}>
      <path d="M12 3v12" />
      <path d="m8 7 4-4 4 4" />
      <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}

/** True when `sub` was created for `key` (or the browser does not expose the key — assume it matches). */
function sameApplicationServerKey(sub: PushSubscription, key: Uint8Array): boolean {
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
function waitForActive(reg: ServiceWorkerRegistration): Promise<void> {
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
    setTimeout(done, 5_000); // never hang the button
  });
}

export default TicketView;
