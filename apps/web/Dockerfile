FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app


FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/
RUN pnpm install --frozen-lockfile --filter "web..."

COPY packages/shared ./packages/shared
COPY apps/web ./apps/web
ARG API_INTERNAL_URL=http://api:4000
ENV API_INTERNAL_URL=$API_INTERNAL_URL
RUN pnpm --filter @outage/shared --filter web build

FROM base AS runner
ENV NODE_ENV=production

WORKDIR /app
COPY --chown=node:node --from=build /app/apps/web/.next/standalone ./
COPY --chown=node:node --from=build /app/apps/web/.next/static ./apps/web/.next/static/
COPY --chown=node:node --from=build /app/apps/web/public ./apps/web/public/
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]