"use client";

/**
 * Doork (دورك) — the customer ticket page `/t/[code]` — "the pager".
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
import { PublicFooter, PublicHeader, PublicShell, usePublicLang } from "./publicShell";
import { useTicketPolling } from "./useTicketPolling";
import { ReadyChime, showLocalNotification, startTitleFlash, vibrateReady } from "./readyAlerts";
import {
  LAST_TICKET_STORAGE_KEY,
  branchName,
  canOfferPush,
  errorCopyKey,
  etaMinutes,
  isIosNotStandalone,
  normalizePhoneE164,
  stepIndexFor,
  uiForStatus,
  urlBase64ToUint8Array,
  type PublicLang,
} from "./ticketHelpers";
import {
  EtaLine,
  LoadingCard,
  StatusBar,
  sameApplicationServerKey,
  waitForActive,
} from "./ticket/TicketStatusPieces";
import { IosGuideSheet, TicketNotifyCard, type NotifyState } from "./ticket/TicketNotifyCard";
import { TicketClosedCard, TicketReadyPanel } from "./ticket/TicketClosedAndReady";

/** Static ticket for the settings-page preview and tests. */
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
  initialTicket?: PublicTicket | null;
  preview?: boolean;
  previewTicket?: Partial<PublicTicket>;
  previewLang?: PublicLang;
  now?: () => number;
}

export function TicketView({
  code,
  initialTicket = null,
  preview = false,
  previewTicket,
  previewLang,
  now,
}: TicketViewProps) {
  const { lang, toggle, tr, setLang } = usePublicLang(previewLang ?? "ar", { standalone: !preview });
  React.useEffect(() => {
    if (preview && previewLang) setLang(previewLang);
  }, [preview, previewLang, setLang]);

  const live = useTicketPolling(code, initialTicket, !preview);
  const ticket: PublicTicket | null = preview
    ? { ...PREVIEW_TICKET, ...(previewTicket ?? {}) }
    : live.ticket;
  const ui = ticket ? uiForStatus(ticket.status) : null;

  const nowFn = now ?? Date.now;
  const [nowMs, setNowMs] = React.useState(() => nowFn());
  React.useEffect(() => {
    const id = setInterval(() => setNowMs(nowFn()), 20_000);
    return () => clearInterval(id);
  }, [nowFn]);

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

  // sound unlock on first tap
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

  // READY effects: vibrate + chime + title flash + local notification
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
        `pager-${ticket.code}`,
      );
    }
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preview, ticket?.status]);

  // notify card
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
    const hasPush =
      "PushManager" in window && "serviceWorker" in navigator && "Notification" in window;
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
      await subscribePublicTicket(ticket.code, {
        kind: "push",
        subscription: sub.toJSON(),
        consent: true,
      });
      setNotify("on");
    } catch {
      setNotify("failed");
    }
  }, [ticket, preview]);

  // phone (whatsapp / sms)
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
        setPhoneErr(
          isPublicPagerError(err) ? errorCopyKey(err.messageKey, "ticket") : "genericError",
        );
      } finally {
        setPhoneBusy(false);
      }
    },
    [ticket, preview, consent, phone],
  );

  // picked up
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
      if (!(isPublicPagerError(err) && err.messageKey === "pager_ticket_closed")) {
        setPickErr(
          isPublicPagerError(err) ? errorCopyKey(err.messageKey, "ticket") : "genericError",
        );
      }
    } finally {
      setPickBusy(false);
    }
  }, [ticket, preview, live]);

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
        <div
          className="dk-banner dk-stopped"
          role="status"
          data-testid="stopped-bar"
          data-reason={live.stopReason ?? undefined}
        >
          <span>{tr("pager.public.autoRefreshStopped")}</span>
          <button
            type="button"
            className="dk-chip"
            onClick={() => void live.refresh()}
            disabled={live.refreshing}
            data-testid="refresh-btn"
          >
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
          <section
            className="dk-card"
            aria-live="polite"
            data-testid="ticket-card"
            data-status={ticket.status}
          >
            <div className="dk-label">{queueLabel || tr("pager.public.yourOrder")}</div>
            <div className="dk-order" data-testid="order-no">
              {ticket.order_no}
            </div>
            <StatusBar
              step={stepIndexFor(ticket.status, mode)}
              mode={mode}
              tr={tr}
              closed={ui.isClosed}
            />
            {isQueue && ticket.status === "received" ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 8,
                  marginTop: 14,
                }}
                data-testid="queue-waiting-box"
              >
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
                    style={{
                      background: "none",
                      border: 0,
                      cursor: "pointer",
                      fontSize: "0.85rem",
                      marginTop: 4,
                    }}
                    onClick={() => setLeaveConfirm(true)}
                    data-testid="queue-leave-btn"
                  >
                    {tr("pager.public.q.leave")}
                  </button>
                ) : (
                  <div
                    style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 4 }}
                    data-testid="queue-leave-confirm"
                  >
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
              <div
                className="dk-eta"
                style={{ fontWeight: 800, fontSize: "1.2rem", marginTop: 12 }}
                data-testid="serving-panel"
              >
                {tr("pager.public.q.serving")}
              </div>
            ) : (
              <EtaLine ticket={ticket} nowMs={nowMs} tr={tr} />
            )}
            {welcome && ui.showNotify ? <p className="dk-note">{welcome}</p> : null}
          </section>

          {ui.showNotify ? (
            <TicketNotifyCard
              ticket={ticket}
              notify={notify}
              preview={preview}
              isQueue={isQueue}
              nearCount={nearCount}
              soundOn={soundOn}
              phone={phone}
              consent={consent}
              phoneErr={phoneErr}
              phoneBusy={phoneBusy}
              tr={tr}
              onNotify={() => void onNotify()}
              onPhoneChange={setPhone}
              onConsentChange={setConsent}
              onPhoneSubmit={(kind) => void onPhone(kind)}
              onUnlockSound={() => void unlockSound()}
            />
          ) : null}

          {ui.isClosed && ui.closedKey ? (
            <TicketClosedCard
              ticket={ticket}
              closedKey={ui.closedKey}
              ratedStars={ratedStars}
              rateBusy={rateBusy}
              tr={tr}
              onRate={(stars) => void onRate(stars)}
            />
          ) : null}

          {ui.isReady ? (
            <TicketReadyPanel
              ticket={ticket}
              isQueue={isQueue}
              counterLabel={counterLabel}
              readyText={readyText}
              pickBusy={pickBusy}
              pickErr={pickErr}
              preview={preview}
              soundOn={soundOn}
              tr={tr}
              onPickedUp={() => void onPickedUp()}
              onUnlockSound={() => void unlockSound()}
            />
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
      <IosGuideSheet open={iosGuide} tr={tr} onClose={() => setIosGuide(false)} />
    </PublicShell>
  );
}

export default TicketView;
