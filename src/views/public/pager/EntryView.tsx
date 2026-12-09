"use client";

/**
 * Doork (دورك) — entry page `/p/[branchToken]` (frontend brief A4): branch card + numeric pad → `/t/[code]`.
 * `?o=<order>` (phase-2 receipt QR) → `POST find` immediately and redirect, no pad.
 */
import * as React from "react";
import { useRouter } from "next/navigation";
import type { PublicBranch } from "@/types/pager";
import { fetchPublicBranch, findPublicTicket, isPublicPagerError } from "@/services/publicPagerService";
import { PublicFooter, PublicHeader, PublicShell, usePublicLang } from "./publicShell";
import { JoinView } from "./JoinView";
import {
  LAST_TICKET_STORAGE_KEY,
  ORDER_NO_MAX,
  errorCopyKey,
  lastTicketIfToday,
  sanitizeOrderNo,
  type LastTicket,
} from "./ticketHelpers";

export interface EntryViewProps {
  token: string;
  /** Branch card already fetched by the server page. */
  initialBranch?: PublicBranch | null;
  /** `?o=` from the URL — auto-find and redirect. */
  initialOrder?: string | null;
  /** `?remote=1` from the URL — remote queue join. */
  remote?: boolean;
}

export function EntryView({
  token,
  initialBranch = null,
  initialOrder = null,
  remote = false,
}: EntryViewProps) {
  const router = useRouter();
  const { lang, toggle, tr } = usePublicLang("ar");

  const [branch, setBranch] = React.useState<PublicBranch | null>(initialBranch);
  const [branchErr, setBranchErr] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(!initialBranch);

  const auto = !!(initialOrder && sanitizeOrderNo(initialOrder));
  const [value, setValue] = React.useState("");
  const [busy, setBusy] = React.useState(auto);
  const [error, setError] = React.useState<string | null>(null);
  const [last, setLast] = React.useState<LastTicket | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  // Branch card
  React.useEffect(() => {
    if (initialBranch) return;
    let cancelled = false;
    (async () => {
      try {
        const b = await fetchPublicBranch(token);
        if (!cancelled) setBranch(b);
      } catch (e) {
        if (!cancelled) setBranchErr(isPublicPagerError(e) ? e.messageKey : "network_error");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, initialBranch]);

  // Previous ticket from today
  React.useEffect(() => {
    try {
      setLast(lastTicketIfToday(localStorage.getItem(LAST_TICKET_STORAGE_KEY)));
    } catch {
      /* ignore */
    }
  }, []);

  const submit = React.useCallback(
    async (orderNo: string) => {
      const clean = sanitizeOrderNo(orderNo);
      if (!clean) return;
      setBusy(true);
      setError(null);
      try {
        const r = await findPublicTicket(token, clean);
        try {
          localStorage.setItem(LAST_TICKET_STORAGE_KEY, JSON.stringify({ code: r.code, order_no: clean, at: Date.now() }));
        } catch {
          /* ignore */
        }
        router.replace(`/t/${encodeURIComponent(r.code)}`);
      } catch (e) {
        // The branch card already loaded, so a 404 here is the ORDER (not the token) — unless the backend says
        // the branch is paused. Covers a translated `message` with no key as well.
        const key = isPublicPagerError(e)
          ? e.status === 404 && e.messageKey !== "pager_branch_disabled"
            ? "pager_order_not_found"
            : e.messageKey
          : "network_error";
        setError(errorCopyKey(key, "entry"));
        setBusy(false);
      }
    },
    [token, router],
  );

  // `?o=` auto-find
  const autoRan = React.useRef(false);
  React.useEffect(() => {
    if (!auto || autoRan.current) return;
    autoRan.current = true;
    void submit(initialOrder!);
  }, [auto, initialOrder, submit]);

  const press = (d: string) => {
    setError(null);
    setValue((v) => sanitizeOrderNo(v + d));
    inputRef.current?.focus();
  };
  const back = () => {
    setError(null);
    setValue((v) => v.slice(0, -1));
  };

  const disabledBranch = branch ? !branch.enabled : false;
  const b = branch?.branch;
  const mode = branch?.mode ?? b?.mode ?? "pager";
  if (branch && !disabledBranch && mode === "queue") {
    return <JoinView token={token} branch={branch} remote={remote} />;
  }
  const welcome = b ? (lang === "ar" ? b.texts.welcome_ar : b.texts.welcome_en) : undefined;
  const showPad = !auto || !!error;

  return (
    <PublicShell lang={lang} themeColor={b?.theme_color ?? null}>
      <PublicHeader branch={b ?? null} lang={lang} onToggle={toggle} tr={tr} />

      {loading ? (
        <section className="dk-card" aria-busy="true" data-testid="entry-loading">
          <div className="dk-skel" style={{ width: "60%", margin: "0 auto" }} />
        </section>
      ) : null}

      {branchErr ? (
        <section className="dk-card dk-closed" data-testid="entry-branch-error">
          <div className="dk-big">{tr(`pager.public.${errorCopyKey(branchErr, "entry")}`)}</div>
        </section>
      ) : null}

      {branch && disabledBranch ? (
        <section className="dk-card dk-closed" data-testid="entry-disabled">
          <div className="dk-big">{tr("pager.public.disabled")}</div>
          <div className="dk-note">{tr("pager.public.disabledHint")}</div>
        </section>
      ) : null}

      {branch && !disabledBranch ? (
        <>
          <section className="dk-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <p className="dk-note" style={{ margin: 0 }}>
              {welcome || tr("pager.public.welcomeDefault")}
            </p>

            {auto && busy && !error ? (
              <div className="dk-label" data-testid="entry-auto">
                {tr("pager.public.loading")}
              </div>
            ) : null}

            {showPad ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit(value);
                }}
                style={{ display: "flex", flexDirection: "column", gap: 12 }}
              >
                <label htmlFor="dk-order" className="dk-label" style={{ fontWeight: 700, color: "var(--dk-fg)" }}>
                  {tr("pager.public.enterOrder")}
                </label>
                <input
                  id="dk-order"
                  ref={inputRef}
                  className="dk-input"
                  inputMode="numeric"
                  autoComplete="off"
                  autoCapitalize="characters"
                  maxLength={ORDER_NO_MAX}
                  placeholder="27"
                  value={value}
                  onChange={(e) => {
                    setError(null);
                    setValue(sanitizeOrderNo(e.target.value));
                  }}
                  aria-invalid={!!error}
                  aria-describedby={error ? "dk-order-err" : undefined}
                />
                {error ? (
                  <div id="dk-order-err" className="dk-banner err" role="alert" data-testid="entry-error">
                    {tr(`pager.public.${error}`)}
                  </div>
                ) : null}

                <div className="dk-pad" data-testid="numpad">
                  {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                    <button key={d} type="button" className="dk-key" onClick={() => press(d)} disabled={busy}>
                      {d}
                    </button>
                  ))}
                  <button type="button" className="dk-key" onClick={back} disabled={busy || !value} aria-label={tr("pager.public.backspace")}>
                    ⌫
                  </button>
                  <button type="button" className="dk-key" onClick={() => press("0")} disabled={busy}>
                    0
                  </button>
                  <button type="submit" className="dk-key go" disabled={busy || !value} aria-label={tr("pager.public.find")} data-testid="numpad-go">
                    ✓
                  </button>
                </div>
              </form>
            ) : null}
          </section>

          {last ? (
            <a className="dk-card dk-link" href={`/t/${encodeURIComponent(last.code)}`} data-testid="last-ticket" style={{ textAlign: "center" }}>
              {tr("pager.public.lastTicket", { order: last.order_no })}
            </a>
          ) : null}
        </>
      ) : null}

      <PublicFooter tr={tr} />
    </PublicShell>
  );
}

export default EntryView;
