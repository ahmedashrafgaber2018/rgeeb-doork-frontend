"use client";

/**
 * Doork (دورك) — TV board `/board/[branchToken]` (frontend brief A5).
 * Dark kiosk, two columns: start side (right in RTL) "قيد التحضير", end side (left in RTL) "جاهز".
 * Polls `GET /api/p/{token}/board?version=<etag>` every 3 s — `version` is a STRING etag compared as a string.
 */
import * as React from "react";
import type { PublicBranch } from "@/types/pager";
import { BranchAvatar, usePublicLang } from "./publicShell";
import { BOARD_POLL_MS, branchName, onThemeColor, safeThemeColor } from "./ticketHelpers";
import { useBoardPolling, useClock, useWakeLock } from "./useBoardPolling";
import { speakCall } from "./speak";

export interface BoardViewProps {
  token: string;
  initialBranch?: PublicBranch | null;
  /** Test hook — poll interval override. */
  pollMs?: number;
}

export const boardCss = `
.dk-board{position:fixed;inset:0;background:radial-gradient(1200px 800px at 20% 0%,#182235 0%,#0b0f17 55%);color:#f8fafc;
  font-family:var(--font-cairo),var(--font-inter),system-ui,sans-serif;font-variant-numeric:tabular-nums;display:flex;flex-direction:column;overflow:hidden}
.dk-board *{box-sizing:border-box;font-variant-numeric:tabular-nums}
.dk-board-top{display:flex;align-items:center;gap:16px;padding:18px 28px;border-bottom:1px solid rgba(255,255,255,.08)}
.dk-board-top .dk-avatar{width:56px;height:56px;font-size:1.3rem}
.dk-board-top .name{font-size:clamp(20px,2.6vw,34px);font-weight:800;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dk-board-top .clock{font-size:clamp(22px,3vw,40px);font-weight:700;letter-spacing:.04em;direction:ltr}
.dk-board-top .dot{width:12px;height:12px;border-radius:999px;flex:none}
.dk-board-cols{flex:1;display:grid;grid-template-columns:1fr 1fr;min-height:0}
.dk-board-col{display:flex;flex-direction:column;min-height:0;padding:20px 24px}
.dk-board-col+.dk-board-col{border-inline-start:1px solid rgba(255,255,255,.1)}
.dk-board-col h2{margin:0 0 14px;font-size:clamp(22px,3vw,40px);font-weight:800;text-align:center;padding:10px;border-radius:14px;background:rgba(255,255,255,.06)}
.dk-board-col.ready h2{background:color-mix(in srgb,var(--dk-theme) 28%,transparent);color:#fff}
.dk-nums{flex:1;display:flex;flex-wrap:wrap;align-content:flex-start;justify-content:center;gap:14px 22px;overflow-y:auto;direction:ltr;scrollbar-width:none}
.dk-nums::-webkit-scrollbar{display:none}
.dk-num{line-height:1;font-weight:900;letter-spacing:-.03em;color:#e5e7eb;padding:6px 18px;border-radius:22px;display:inline-flex;align-items:center;justify-content:center}
.dk-nums.normal .dk-num{font-size:clamp(90px,8.5vw,160px)}
.dk-nums.medium .dk-num{font-size:clamp(60px,5.8vw,100px);padding:4px 14px;border-radius:18px}
.dk-nums.dense .dk-num{font-size:clamp(38px,3.8vw,66px);padding:4px 10px;border-radius:12px}
.dk-board-col.ready .dk-num{color:#fff;background:var(--dk-theme);color:var(--dk-on-theme)}
.dk-num.pulse{animation:dk-pulse 1s ease-in-out infinite}
.dk-empty{flex:1;display:grid;place-items:center;color:#64748b;font-size:clamp(18px,2vw,28px)}
.dk-board-stopped{position:absolute;inset:0;z-index:5;border:0;cursor:pointer;background:rgba(11,15,23,.72);color:#cbd5e1;font:inherit;font-size:clamp(22px,3vw,40px);font-weight:700;display:grid;place-items:center;backdrop-filter:blur(2px)}
.dk-board-foot{display:flex;justify-content:space-between;align-items:center;padding:10px 28px;color:#94a3b8;font-size:.9rem;border-top:1px solid rgba(255,255,255,.08)}
@keyframes dk-pulse{0%,100%{transform:scale(1);box-shadow:0 0 0 0 color-mix(in srgb,var(--dk-theme) 60%,transparent)}50%{transform:scale(1.06);box-shadow:0 0 0 18px transparent}}
@media (orientation: portrait){.dk-board-cols{grid-template-columns:1fr;grid-template-rows:1fr 1fr}.dk-board-col+.dk-board-col{border-inline-start:0;border-top:1px solid rgba(255,255,255,.1)}}
@media (prefers-reduced-motion: reduce){.dk-board *{animation:none!important}}
`;

function getBoardDensity(count: number): string {
  if (count > 12) return "dense";
  if (count > 6) return "medium";
  return "normal";
}

export function BoardView({ token, initialBranch = null, pollMs = BOARD_POLL_MS }: BoardViewProps) {
  const { lang, tr } = usePublicLang("ar");
  // Round 2: polling / pulse / stop / wake-lock / clock live in shared hooks (also used by DisplayView).
  const { branch, board, online, notFound, stopped, resume, pulse } = useBoardPolling(token, {
    initialBranch,
    pollMs,
  });
  const clock = useClock();
  useWakeLock();

  const b = branch?.branch;
  const theme = safeThemeColor(b?.theme_color);
  const name = b ? branchName(b, lang) : "Doork";
  const style = { "--dk-theme": theme, "--dk-on-theme": onThemeColor(theme) } as React.CSSProperties;
  const preparing = board?.preparing ?? [];
  const ready = board?.ready ?? [];
  const isQueueMode =
    (board?.mode ?? branch?.mode ?? b?.mode) === "queue" ||
    Boolean(board?.calls && board.calls.length > 0);
  const calls = board?.calls ?? [];
  const queueWaitings = board?.queues ?? branch?.queues ?? b?.queues ?? [];
  const voiceEnabledInSettings = Boolean(board?.voice_call ?? isQueueMode);

  const [voiceActive, setVoiceActive] = React.useState(false);
  const spokenRef = React.useRef<Set<string>>(new Set());

  React.useEffect(() => {
    if (!voiceActive || !voiceEnabledInSettings || calls.length === 0) return;
    const newest = calls[0];
    if (!newest) return;
    const key = `${newest.order_no}|${newest.at}`;
    if (spokenRef.current.has(key)) return;
    spokenRef.current.add(key);
    speakCall(newest, lang);
  }, [calls, voiceActive, voiceEnabledInSettings, lang]);

  return (
    <div className="dk-board" dir={lang === "ar" ? "rtl" : "ltr"} lang={lang} style={style} data-testid="board-root">
      <style>{boardCss}</style>
      <header className="dk-board-top">
        <BranchAvatar name={name} logoUrl={b?.logo_url ?? null} />
        <div className="name">{name}</div>
        {isQueueMode && voiceEnabledInSettings && !voiceActive ? (
          <button
            type="button"
            onClick={() => setVoiceActive(true)}
            style={{
              border: "1px solid rgba(255,255,255,.2)",
              background: "rgba(255,255,255,.1)",
              color: "#fff",
              borderRadius: 999,
              padding: "8px 16px",
              fontSize: "0.95rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
            data-testid="board-enable-voice"
          >
            {tr("pager.board.enableVoice")}
          </button>
        ) : null}
        <span className="dot" style={{ background: online ? "#22c55e" : "#ef4444" }} aria-label={online ? "online" : "offline"} />
        <div className="clock" data-testid="board-clock">
          {clock}
        </div>
      </header>

      {isQueueMode ? (
        <main className="dk-board-cols" data-testid="board-queue-cols">
          <section className="dk-board-col ready" data-testid="col-calls">
            <h2>{tr("pager.board.now")}</h2>
            {calls.length ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 14, overflowY: "auto" }}>
                {calls.map((c, idx) => (
                  <div
                    key={`${c.order_no}-${c.at}-${idx}`}
                    className={`dk-num${idx === 0 ? " pulse" : ""}`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "14px 24px",
                      fontSize: "clamp(32px,4.5vw,64px)",
                    }}
                    data-testid={`call-row-${c.order_no}`}
                  >
                    <span dir="ltr">{c.order_no}</span>
                    <span style={{ fontSize: "0.55em", opacity: 0.9 }}>
                      → {lang === "ar" ? c.counter_ar || c.counter_en : c.counter_en || c.counter_ar}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="dk-empty">{tr("pager.public.boardEmptyReady")}</div>
            )}
          </section>
          <section className="dk-board-col preparing" data-testid="col-queue-waiting">
            <h2>{tr("pager.board.waitingCount")}</h2>
            {queueWaitings.length ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {queueWaitings.map((q) => (
                  <div
                    key={q.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "14px 20px",
                      borderRadius: 16,
                      background: "rgba(255,255,255,.06)",
                      fontSize: "clamp(20px,2.5vw,34px)",
                      fontWeight: 800,
                    }}
                  >
                    <span>{lang === "ar" ? q.name_ar || q.name_en : q.name_en || q.name_ar}</span>
                    <span dir="ltr">{q.waiting}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="dk-empty">{tr("pager.public.boardEmptyPreparing")}</div>
            )}
          </section>
        </main>
      ) : (
        <main className="dk-board-cols">
          <section className="dk-board-col preparing" data-testid="col-preparing">
            <h2>{tr("pager.public.boardPreparing")}</h2>
            {preparing.length ? (
              <div className={`dk-nums ${getBoardDensity(preparing.length)}`}>
                {preparing.map((n) => (
                  <div key={n} className="dk-num">
                    {n}
                  </div>
                ))}
              </div>
            ) : (
              <div className="dk-empty">{tr("pager.public.boardEmptyPreparing")}</div>
            )}
          </section>
          <section className="dk-board-col ready" data-testid="col-ready">
            <h2>{tr("pager.public.boardReady")}</h2>
            {ready.length ? (
              <div className={`dk-nums ${getBoardDensity(ready.length)}`}>
                {ready.map((n) => (
                  <div key={n} className={`dk-num${pulse[n] ? " pulse" : ""}`} data-pulse={pulse[n] ? "1" : undefined}>
                    {n}
                  </div>
                ))}
              </div>
            ) : (
              <div className="dk-empty">{tr("pager.public.boardEmptyReady")}</div>
            )}
          </section>
        </main>
      )}

      {stopped ? (
        <button type="button" className="dk-board-stopped" onClick={resume} data-testid="board-stopped">
          {tr("pager.public.boardStopped")}
        </button>
      ) : null}

      <footer className="dk-board-foot">
        <span>Doork · Rgeeb</span>
        <span>{notFound ? tr("pager.public.invalidLink") : !online ? tr("pager.public.boardOffline") : ""}</span>
      </footer>
    </div>
  );
}

export default BoardView;
