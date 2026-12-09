# rgeeb-doork-frontend — agent rules

- Product: Rgeeb Doork (دورك — queue & pager). Dev backend: `https://doork.dev.rgeeb.com` (never hardcode prod/dev host).
- Stack: Next.js 15 App Router, React 19, TypeScript strict, Tailwind CSS v4, `@ahmedashrafgaber2018/ui` (moves to `@rgeeb/ui` if moved to `rgeeb` org), TanStack Query v5, i18next, Recharts.
- Source of truth for migrated UI code: `../rgeeb-saas-frontend` (read-only, never edit it).
- Backend contract: `docs/DOORK_BACKEND_CONTRACT.md` (written against `develop` `5751d154`).
- UI primitives, `AppShell`, auth screens, `ThemeProvider`, and `createI18n` come ONLY from the UI kit.
- Brand: `data-product="doork"` on `<html>` (violet accent). Never hardcode hex/oklch colors.
- Critical Doork backend rules (never violate):
  1. **No `/login` or `/me` on Doork:** login & session checks hit `NEXT_PUBLIC_AUTH_API_URL` (main backend).
  2. **Never auto-logout on a single Doork `401`:** an identity-provider outage also returns `401 Unauthenticated.`. Confirm with the auth backend first.
  3. **Switch errors on `code`, not `message` or HTTP status alone** (e.g. `doork_feature_not_in_plan` is `402` on console, `403` on public join; `no_active_subscription` arrives as a raw key).
  4. **Always send `lang=ar|en`** (dev defaults to Arabic).
  5. **Public paths `/api/p/*` and `/api/t/*`** are proxied via `next.config.mjs` rewrites. Doork has NO `/api/display` and NO `/api/board` (board uses `/api/p/{token}/board`).
  6. **Business day rolls at 04:00 branch-local time** (not midnight). Always pass `day` explicitly when showing a specific date.
  7. **Polling:** send `?version=` on `/board` and `/t/{code}/now` (every 5s), stop when `stop === true`.
  8. **Push icon:** keep `public/icons/icon-192x192.png` served on this origin.
  9. **No checkout/billing UI** (`DOORK_BILLING_ENABLED` is off) and **no upload endpoints** (`logo_url` is an HTTPS URL).
  10. **`counter.user?.name` can be `null`** and **`X-Doork-Device` must stay ≤ 128 chars**.
- RTL: logical classes only (`ms/me/ps/pe/start/end`). Every user-facing string in both `en.json` and `ar.json`.
- Before finishing any task: `pnpm typecheck && pnpm lint && pnpm i18n:check && pnpm rtl:check && pnpm test && pnpm build`.
