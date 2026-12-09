/**
 * Doork (دورك) — public links built from the app's OWN origin.
 *
 * The backend also returns `ticket_url` / `qr_url` / `board_url`, but those are built from the API host
 * configuration and may point at the wrong domain (staging, bare IP, old domain). Every QR, copy button and
 * "open" action in the dashboard therefore goes through these helpers; the backend fields stay in the types
 * but are not used for navigation. Pure functions — unit-tested in `__tests__/lib/pager/links.test.ts`.
 */

/** Browser: the page's own origin. SSR: `NEXT_PUBLIC_APP_URL` (no trailing slash) or "" (relative link). */
export function publicOrigin(): string {
  if (
    typeof window !== "undefined" &&
    window.location?.origin &&
    window.location.origin !== "null"
  ) {
    return window.location.origin;
  }
  const env = process.env.NEXT_PUBLIC_APP_URL ?? "";
  return env.replace(/\/+$/, "");
}

/** Customer ticket page `/t/{code}`. */
export function ticketLink(code: string): string {
  return `${publicOrigin()}/t/${encodeURIComponent(code)}`;
}

/** Branch entry page (the printed QR sticker) `/p/{token}`. */
export function branchLink(token: string): string {
  return `${publicOrigin()}/p/${encodeURIComponent(token)}`;
}

/** TV board `/board/{token}`. */
export function boardLink(token: string): string {
  return `${publicOrigin()}/board/${encodeURIComponent(token)}`;
}

/** Customer-facing counter display (tablet) `/display-pager/{token}`. */
export function displayLink(token: string): string {
  return `${publicOrigin()}/display-pager/${encodeURIComponent(token)}`;
}

/** Short, human-readable form for printing under a QR ("rgeeb.com/t/K7M2P9QA" — no scheme). */
export function shortLink(url: string): string {
  return url.replace(/^https?:\/\//, "");
}
