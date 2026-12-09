"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { PublicBranch, PublicQueue, QueueField } from "@/types/pager";
import { isPublicPagerError } from "@/services/publicPagerService";
import { PublicFooter, PublicHeader, PublicShell, usePublicLang } from "./publicShell";
import { LAST_TICKET_STORAGE_KEY, etaMinutes, normalizePhoneE164 } from "./ticketHelpers";
import { joinQueue, type JoinBody } from "./joinHelpers";

export interface JoinViewProps {
  token: string;
  branch: PublicBranch;
  remote?: boolean;
}

export function JoinView({ token, branch, remote = false }: JoinViewProps) {
  const router = useRouter();
  const { lang, toggle, tr } = usePublicLang("ar");

  const b = branch.branch;
  const queues: PublicQueue[] = branch.queues ?? b.queues ?? [];
  const allowRemote = Boolean(branch.remote_join ?? b.remote_join);
  const showRemoteBanner = remote && allowRemote;

  const [selectedQueue, setSelectedQueue] = React.useState<PublicQueue | null>(null);
  const [fieldsVal, setFieldsVal] = React.useState<Record<string, string>>({});
  const [consent, setConsent] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const submitJoin = async (q: PublicQueue, extra: Partial<JoinBody> = {}) => {
    setBusy(true);
    setError(null);
    try {
      const res = await joinQueue(token, {
        queue_id: q.id,
        remote: showRemoteBanner || undefined,
        ...extra,
      });
      try {
        localStorage.setItem(
          LAST_TICKET_STORAGE_KEY,
          JSON.stringify({ code: res.code, order_no: res.order_no ?? "", at: Date.now() }),
        );
      } catch {
        /* ignore */
      }
      router.replace(`/t/${encodeURIComponent(res.code)}`);
    } catch (e) {
      if (isPublicPagerError(e)) {
        if (
          e.status === 402 ||
          e.code === "doork_limit_reached" ||
          e.code === "doork_queue_full" ||
          e.messageKey === "doork_queue_full" ||
          e.messageKey === "doork_limit_reached"
        ) {
          setError(tr("pager.public.q.full"));
        } else {
          setError(tr("pager.public.genericError"));
        }
      } else {
        setError(tr("pager.public.networkError"));
      }
      setBusy(false);
    }
  };

  const handleQueueTap = (q: PublicQueue) => {
    if (!q.open || busy) return;
    setError(null);
    if (q.fields && q.fields.length > 0) {
      setSelectedQueue(q);
      setFieldsVal({});
      setConsent(false);
      return;
    }
    void submitJoin(q);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedQueue) return;
    const fields: QueueField[] = selectedQueue.fields ?? [];
    for (const f of fields) {
      const val = (fieldsVal[f.key] ?? "").trim();
      if (f.required && !val) {
        setError(tr("pager.public.genericError"));
        return;
      }
      if (f.key === "phone" && val) {
        if (!consent) {
          setError(tr("pager.public.consentRequired"));
          return;
        }
        const e164 = normalizePhoneE164(val);
        if (!e164) {
          setError(tr("pager.public.phoneInvalid"));
          return;
        }
      }
    }
    const phoneRaw = (fieldsVal.phone ?? "").trim();
    const phoneE164 = phoneRaw ? normalizePhoneE164(phoneRaw) ?? phoneRaw : undefined;
    void submitJoin(selectedQueue, {
      name: fieldsVal.name?.trim() || undefined,
      phone: phoneE164,
      plate: fieldsVal.plate?.trim() || undefined,
      reason: fieldsVal.reason?.trim() || undefined,
      id_last4: fieldsVal.id_last4?.trim() || undefined,
      consent: phoneE164 ? true : undefined,
    });
  };

  return (
    <PublicShell lang={lang} themeColor={b?.theme_color ?? null}>
      <PublicHeader branch={b ?? null} lang={lang} onToggle={toggle} tr={tr} />

      {showRemoteBanner && (
        <div className="dk-banner warn" role="status" data-testid="remote-join-banner">
          {tr("pager.public.q.remoteBanner")}
        </div>
      )}

      {error && (
        <div className="dk-banner err" role="alert" data-testid="join-error">
          {error}
        </div>
      )}

      {!selectedQueue ? (
        <section
          className="dk-card"
          style={{ display: "flex", flexDirection: "column", gap: 12 }}
          data-testid="join-queue-list"
        >
          <div className="dk-label" style={{ fontWeight: 700, color: "var(--dk-fg)" }}>
            {tr("pager.public.q.chooseService")}
          </div>

          {queues.map((q) => {
            const qName = lang === "ar" ? q.name_ar || q.name_en : q.name_en || q.name_ar;
            const mins = etaMinutes(q.eta_sec) ?? 1;
            return (
              <button
                key={q.id}
                type="button"
                disabled={!q.open || busy}
                onClick={() => handleQueueTap(q)}
                className="dk-btn"
                style={{
                  minHeight: 72,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 4,
                  padding: "12px 16px",
                }}
                data-testid={`join-queue-btn-${q.id}`}
              >
                <span style={{ fontSize: "1.15rem", fontWeight: 800 }}>{qName}</span>
                <span style={{ fontSize: "0.85rem", fontWeight: 600, opacity: 0.9 }}>
                  {q.open
                    ? `${q.waiting} ${tr("pager.public.q.waiting")} · ${tr("pager.public.q.aboutMin", { min: mins })}`
                    : tr("pager.public.q.closedNow")}
                </span>
              </button>
            );
          })}
        </section>
      ) : (
        <section className="dk-card" data-testid="join-fields-form">
          <form
            onSubmit={handleFormSubmit}
            style={{ display: "flex", flexDirection: "column", gap: 12 }}
          >
            <div className="dk-label" style={{ fontWeight: 700, color: "var(--dk-fg)" }}>
              {lang === "ar"
                ? selectedQueue.name_ar || selectedQueue.name_en
                : selectedQueue.name_en || selectedQueue.name_ar}
            </div>

            {(selectedQueue.fields ?? []).map((f) => (
              <div key={f.key} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label htmlFor={`dk-field-${f.key}`} className="dk-note" style={{ textAlign: "start" }}>
                  {tr(`pager.queue.field${f.key.charAt(0).toUpperCase()}${f.key.slice(1)}`)}
                  {f.required ? " *" : ""}
                </label>
                <input
                  id={`dk-field-${f.key}`}
                  className="dk-input"
                  type={f.key === "phone" ? "tel" : "text"}
                  required={Boolean(f.required)}
                  value={fieldsVal[f.key] ?? ""}
                  onChange={(e) =>
                    setFieldsVal((prev) => ({ ...prev, [f.key]: e.target.value }))
                  }
                />
                {f.key === "phone" && (
                  <label className="dk-check">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                    />
                    <span>{tr("pager.public.consent")}</span>
                  </label>
                )}
              </div>
            ))}

            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="dk-btn ghost"
                onClick={() => setSelectedQueue(null)}
                disabled={busy}
              >
                {tr("pager.public.iosGuideClose")}
              </button>
              <button type="submit" className="dk-btn" disabled={busy} data-testid="join-submit-btn">
                {tr("pager.public.find")}
              </button>
            </div>
          </form>
        </section>
      )}

      <PublicFooter tr={tr} />
    </PublicShell>
  );
}

export default JoinView;
