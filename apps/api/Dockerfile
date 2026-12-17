FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app


FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./ 
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/
RUN pnpm install --frozen-lockfile --filter "api..."

COPY packages/shared ./packages/shared
COPY apps/api ./apps/api
RUN pnpm --filter @outage/shared --filter api build
RUN pnpm --filter api --legacy deploy --prod /prod/api

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --chown=node:node --from=build /prod/api ./
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]

