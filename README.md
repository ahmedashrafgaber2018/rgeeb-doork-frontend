# rgeeb-doork-frontend

Standalone frontend for **Rgeeb Doork (دورك)** — queue & pager console, diner QR pages (`/p/[token]`, `/t/[code]`), and TV display board (`/board/[token]`).

- **Dev backend:** `https://doork.dev.rgeeb.com` (`/health` → `{"status":"ok"}`)
- **Backend contract:** [docs/DOORK_BACKEND_CONTRACT.md](./docs/DOORK_BACKEND_CONTRACT.md)

## Setup

Requires Node 22 (`nvm use`) and `pnpm`.

```bash
cp .env.example .env.local
pnpm install
pnpm dev # http://localhost:3002
```

## Dokploy Deploy

- Use the included `Dockerfile` (`output: "standalone"`).
- Pass `NPM_TOKEN` (GitHub token with `read:packages`) as a Build Argument once `@ahmedashrafgaber2018/ui` is switched from `file:../rgeeb-ui-kit` to `^0.1.0`.
- Set `NEXT_PUBLIC_DOORK_API_URL`, `DOORK_API_URL`, and `NEXT_PUBLIC_AUTH_API_URL` per environment (never hardcode hosts).
- Health check path: `/api/health`.
