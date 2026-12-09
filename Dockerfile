# Dokploy / production container for rgeeb-doork-frontend (Next.js 15 standalone)
FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

FROM base AS deps
WORKDIR /app
# Pass NPM_TOKEN as a build arg in Dokploy so pnpm can pull private @ahmedashrafgaber2018/ui (@rgeeb/ui) from GitHub Packages.
ARG NPM_TOKEN
COPY package.json pnpm-lock.yaml .npmrc ./
RUN if [ -n "$NPM_TOKEN" ]; then echo "//npm.pkg.github.com/:_authToken=${NPM_TOKEN}" >> .npmrc; fi \
  && pnpm install --frozen-lockfile \
  && sed -i '/_authToken/d' .npmrc

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG NEXT_PUBLIC_DOORK_API_URL=https://doork.dev.rgeeb.com
ARG DOORK_API_URL=https://doork.dev.rgeeb.com
ARG NEXT_PUBLIC_AUTH_API_URL
ARG NEXT_PUBLIC_APP_URL=https://doork.rgeeb.com
ARG NEXT_PUBLIC_HUB_URL=https://hub.rgeeb.com
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
