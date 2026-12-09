"use client";

/**
 * Doork (دورك) — shared chrome for the three public pages (`/p`, `/t`, `/board`).
 * Public pages default to Arabic + RTL regardless of the browser language (A9) and remember the
 * toggle in `localStorage["doork:lang"]`. They never touch the dashboard's `app.language`.
 * Numbers are always Western digits with `tabular-nums` so "27" on the receipt matches the screen.
 */
import * as React from "react";
import { useTranslation } from "react-i18next";
import {
  LANG_STORAGE_KEY,
  branchName,
  initialsOf,
  onThemeColor,
  safeThemeColor,
  type PublicLang,
} from "./ticketHelpers";

export type Tr = (key: string, opts?: Record<string, unknown>) => string;

export interface PublicLangState {
  lang: PublicLang;
  dir: "rtl" | "ltr";
  toggle: () => void;
  setLang: (l: PublicLang) => void;
  /** `t()` pinned to the page language (does not change the global i18n language). */
  tr: Tr;
}

export interface PublicLangOptions {
  /**
   * Standalone public page (default): read/remember `doork:lang` and drive `<html dir/lang>`.
   * `false` when the view is embedded in the dashboard (settings preview) — the dashboard owns the document
   * direction and the customer's remembered language must not leak into it.
   */
  standalone?: boolean;
}

export function usePublicLang(initial: PublicLang = "ar", options: PublicLangOptions = {}): PublicLangState {
  const standalone = options.standalone ?? true;
  const { t } = useTranslation();
  const [lang, setLangState] = React.useState<PublicLang>(initial);

  // Read the remembered choice after mount (no SSR mismatch).
  React.useEffect(() => {
    if (!standalone) return;
    try {
      const s = localStorage.getItem(LANG_STORAGE_KEY);
      if (s === "ar" || s === "en") setLangState(s);
    } catch {
      /* private mode */
    }
  }, [standalone]);

  // Apply to <html> after the app-level DirectionSync (parent effect) has run — hence the timeout.
  React.useEffect(() => {
    if (!standalone) return;
    const dir = lang === "ar" ? "rtl" : "ltr";
    const id = setTimeout(() => {
      try {
        document.documentElement.lang = lang;
        document.documentElement.dir = dir;
        document.body.dir = dir;
      } catch {
        /* ignore */
      }
    }, 0);
    return () => clearTimeout(id);
  }, [lang, standalone]);

  const setLang = React.useCallback(
    (l: PublicLang) => {
      setLangState(l);
      if (!standalone) return;
      try {
        localStorage.setItem(LANG_STORAGE_KEY, l);
      } catch {
        /* ignore */
      }
    },
    [standalone],
  );

  const toggle = React.useCallback(() => setLang(lang === "ar" ? "en" : "ar"), [lang, setLang]);

  const tr = React.useCallback<Tr>(
    (key, opts) => {
      const v = t(key, { ...(opts ?? {}), lng: lang }) as unknown;
      return typeof v === "string" ? v : String(v ?? key);
    },
    [t, lang],
  );

  return { lang, dir: lang === "ar" ? "rtl" : "ltr", toggle, setLang, tr };
}

// ── CSS ────────────────────────────────────────────────────────────────────

/** Scoped stylesheet; theme colour arrives as `--dk-theme` on the root element. Light/dark via media + `.dark`. */
export const publicCss = `
.dk-root{--dk-bg:#f6f4f0;--dk-card:#ffffff;--dk-fg:#15171c;--dk-muted:#6b7280;--dk-line:#e5e7eb;--dk-soft:#f1efe9;--dk-ok:#16a34a;--dk-warn:#b45309;--dk-warn-bg:#fef3c7;--dk-err:#b91c1c;--dk-err-bg:#fee2e2;
  min-height:100dvh;background:var(--dk-bg);color:var(--dk-fg);font-family:var(--font-cairo),var(--font-inter),system-ui,sans-serif;
  font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased;display:flex;flex-direction:column;align-items:center;
  padding:calc(env(safe-area-inset-top,0px) + 12px) 16px calc(env(safe-area-inset-bottom,0px) + 16px);box-sizing:border-box;position:relative;}
.dk-root *{box-sizing:border-box}
.dk-root.dk-preview{min-height:0;padding:12px;border-radius:16px}
.dk-root.dk-preview .dk-ready{position:relative;inset:auto;border-radius:16px;padding:18px}
.dk-root,.dk-root *{font-variant-numeric:tabular-nums}
@media (prefers-color-scheme: dark){.dk-root:not(.dk-light){--dk-bg:#0f1115;--dk-card:#171a21;--dk-fg:#f3f4f6;--dk-muted:#9ca3af;--dk-line:#262a33;--dk-soft:#1e222b;--dk-warn-bg:#3b2a08;--dk-err-bg:#3f1414}}
.dark .dk-root{--dk-bg:#0f1115;--dk-card:#171a21;--dk-fg:#f3f4f6;--dk-muted:#9ca3af;--dk-line:#262a33;--dk-soft:#1e222b;--dk-warn-bg:#3b2a08;--dk-err-bg:#3f1414}
.dk-col{width:100%;max-width:440px;display:flex;flex-direction:column;gap:14px;flex:1}
.dk-head{display:flex;align-items:center;gap:12px}
.dk-head .dk-name{font-weight:800;font-size:1.05rem;line-height:1.2;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dk-avatar{width:44px;height:44px;border-radius:999px;display:grid;place-items:center;font-weight:800;font-size:1rem;flex:none;overflow:hidden;background:var(--dk-theme);color:var(--dk-on-theme)}
.dk-avatar img{width:100%;height:100%;object-fit:cover}
.dk-lang{border:1px solid var(--dk-line);background:var(--dk-card);color:var(--dk-fg);border-radius:999px;padding:6px 12px;font-size:.85rem;font-weight:600;cursor:pointer;min-height:36px}
.dk-card{background:var(--dk-card);border:1px solid var(--dk-line);border-radius:20px;padding:18px}
.dk-label{color:var(--dk-muted);font-size:.9rem;text-align:center}
.dk-order{font-size:clamp(64px,22vw,96px);font-weight:900;line-height:1;text-align:center;letter-spacing:-.02em;direction:ltr;unicode-bidi:isolate}
.dk-steps{display:flex;align-items:center;gap:0;margin-top:12px}
.dk-step{display:flex;flex-direction:column;align-items:center;gap:6px;flex:1;min-width:0;position:relative}
.dk-dot{width:26px;height:26px;border-radius:999px;border:2px solid var(--dk-line);background:var(--dk-card);display:grid;place-items:center;font-size:.8rem;font-weight:800;color:var(--dk-muted);transition:all .3s}
.dk-step.on .dk-dot,.dk-step.done .dk-dot{background:var(--dk-theme);border-color:var(--dk-theme);color:var(--dk-on-theme)}
.dk-step.on .dk-dot{box-shadow:0 0 0 6px color-mix(in srgb,var(--dk-theme) 25%,transparent);animation:dk-breathe 1.6s ease-in-out infinite}
.dk-step .dk-txt{font-size:.8rem;color:var(--dk-muted);text-align:center;white-space:nowrap}
.dk-step.on .dk-txt{color:var(--dk-fg);font-weight:700}
.dk-bar{height:4px;flex:1;background:var(--dk-line);border-radius:4px;position:relative;overflow:hidden;margin-bottom:24px}
.dk-bar>i{position:absolute;inset:0;background:var(--dk-theme);transform-origin:var(--dk-origin,left);transform:scaleX(var(--dk-fill,0));transition:transform .6s ease}
.dk-bar.live>i{animation:dk-flow 1.4s ease-in-out infinite}
.dk-root[dir="rtl"] .dk-bar.live>i{animation-direction:reverse}
.dk-eta{text-align:center;margin-top:10px;font-size:1rem;color:var(--dk-fg)}
.dk-btn{appearance:none;border:0;border-radius:14px;min-height:52px;padding:0 18px;font-size:1.05rem;font-weight:800;cursor:pointer;width:100%;background:var(--dk-theme);color:var(--dk-on-theme);transition:transform .08s}
.dk-btn:active{transform:scale(.98)}
.dk-btn:disabled{opacity:.6;cursor:default}
.dk-btn.ghost{background:var(--dk-soft);color:var(--dk-fg)}
.dk-chip{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:8px 14px;font-weight:700;font-size:.9rem;border:1px solid var(--dk-line);background:var(--dk-soft);color:var(--dk-fg);cursor:pointer}
.dk-chip.ok{background:#dcfce7;border-color:#86efac;color:#166534;cursor:default}
.dark .dk-chip.ok,.dk-root.dk-dark .dk-chip.ok{background:#14532d;border-color:#166534;color:#bbf7d0}
.dk-note{color:var(--dk-muted);font-size:.9rem;text-align:center;line-height:1.5}
.dk-banner{border-radius:12px;padding:10px 14px;font-size:.9rem;font-weight:600;text-align:center}
.dk-banner.warn{background:var(--dk-warn-bg);color:var(--dk-warn)}
.dk-banner.err{background:var(--dk-err-bg);color:var(--dk-err)}
.dk-banner.dk-stopped{display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--dk-soft);color:var(--dk-muted);text-align:start}
.dk-banner.dk-stopped .dk-chip{padding:6px 12px;font-size:.85rem;background:var(--dk-card)}
.dk-input{width:100%;border:1px solid var(--dk-line);border-radius:14px;background:var(--dk-card);color:var(--dk-fg);font-size:1.1rem;padding:12px 14px;min-height:52px;direction:ltr;text-align:center;font-weight:700;letter-spacing:.08em}
.dk-input:focus{outline:2px solid var(--dk-theme);outline-offset:1px}
.dk-pad{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;direction:ltr}
.dk-key{border:1px solid var(--dk-line);background:var(--dk-card);color:var(--dk-fg);border-radius:16px;min-height:60px;font-size:1.5rem;font-weight:800;cursor:pointer;transition:background .1s}
.dk-key:active{background:var(--dk-soft)}
.dk-key.go{background:var(--dk-theme);color:var(--dk-on-theme);border-color:var(--dk-theme)}
.dk-key:disabled{opacity:.5;cursor:default}
.dk-check{display:flex;gap:10px;align-items:flex-start;font-size:.9rem;line-height:1.4;cursor:pointer}
.dk-check input{margin-top:3px;width:18px;height:18px;flex:none;accent-color:var(--dk-theme)}
.dk-foot{margin-top:auto;padding-top:18px;text-align:center;color:var(--dk-muted);font-size:.75rem;line-height:1.6}
.dk-foot b{color:var(--dk-fg)}
.dk-link{color:var(--dk-theme);font-weight:700;text-decoration:none}
.dk-sheet{position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center;z-index:50}
.dk-sheet>div{background:var(--dk-card);color:var(--dk-fg);width:100%;max-width:440px;border-radius:22px 22px 0 0;padding:22px 20px calc(env(safe-area-inset-bottom,0px) + 22px);display:flex;flex-direction:column;gap:12px}
.dk-sheet ol{margin:0;padding-inline-start:22px;line-height:1.7}
.dk-ready{position:fixed;inset:0;z-index:40;background:var(--dk-theme);color:var(--dk-on-theme);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px;text-align:center;animation:dk-pop .35s ease-out}
.dk-ready h1{font-size:clamp(28px,8vw,40px);font-weight:900;margin:0}
.dk-ready .dk-order{font-size:clamp(96px,32vw,160px);color:inherit}
.dk-ready .dk-btn{background:var(--dk-on-theme);color:var(--dk-theme);max-width:360px}
.dk-ready .dk-sub{font-size:1.15rem;opacity:.9}
.dk-closed{text-align:center;padding:26px 18px;display:flex;flex-direction:column;gap:10px;align-items:center}
.dk-closed .dk-big{font-size:1.5rem;font-weight:900}
.dk-skel{height:14px;border-radius:8px;background:var(--dk-soft);animation:dk-breathe 1.2s ease-in-out infinite}
.dk-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@keyframes dk-breathe{0%,100%{opacity:1}50%{opacity:.55}}
@keyframes dk-flow{0%{transform:translateX(-100%) scaleX(.6)}100%{transform:translateX(200%) scaleX(.6)}}
@keyframes dk-pop{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion: reduce){.dk-root *{animation:none!important}}
`;

// ── building blocks ────────────────────────────────────────────────────────

export function PublicShell({
  lang,
  themeColor,
  className,
  children,
}: {
  lang: PublicLang;
  themeColor?: string | null;
  className?: string;
  children: React.ReactNode;
}) {
  const theme = safeThemeColor(themeColor);
  const style = { "--dk-theme": theme, "--dk-on-theme": onThemeColor(theme) } as React.CSSProperties;
  return (
    <div className={`dk-root${className ? ` ${className}` : ""}`} dir={lang === "ar" ? "rtl" : "ltr"} lang={lang} style={style}>
      <style>{publicCss}</style>
      <div className="dk-col">{children}</div>
    </div>
  );
}

export function BranchAvatar({ name, logoUrl }: { name: string; logoUrl: string | null | undefined }) {
  const [broken, setBroken] = React.useState(false);
  return (
    <div className="dk-avatar" aria-hidden="true">
      {logoUrl && !broken ? (
        <img src={logoUrl} alt="" onError={() => setBroken(true)} />
      ) : (
        initialsOf(name)
      )}
    </div>
  );
}

export function PublicHeader({
  branch,
  lang,
  onToggle,
  tr,
}: {
  branch: { name_ar: string; name_en: string; logo_url: string | null } | null | undefined;
  lang: PublicLang;
  onToggle: () => void;
  tr: Tr;
}) {
  const name = branch ? branchName(branch, lang) : "Doork";
  return (
    <header className="dk-head">
      <BranchAvatar name={name} logoUrl={branch?.logo_url ?? null} />
      <div className="dk-name" title={name}>
        {name}
      </div>
      <button type="button" className="dk-lang" onClick={onToggle} aria-label={tr("pager.public.switchLang")}>
        {tr("pager.public.switchLang")}
      </button>
    </header>
  );
}

export function PublicFooter({ tr }: { tr: Tr }) {
  return (
    <footer className="dk-foot">
      <div>
        <b>Doork · Rgeeb</b> — {tr("pager.public.poweredBy")}
      </div>
      <div>{tr("pager.privacy")}</div>
    </footer>
  );
}
