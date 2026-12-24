FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app


FROM base AS build

# манифесты
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/
COPY packages/db/package.json ./packages/db/
RUN pnpm install --frozen-lockfile --filter "api..."

# исходники
COPY packages/shared ./packages/shared
COPY packages/db ./packages/db
COPY apps/api ./apps/api

# сначала клиент Prisma, потом сборка всех трёх
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build
RUN pnpm --filter @outage/db exec prisma generate
RUN pnpm --filter @outage/shared --filter @outage/db --filter api build
RUN pnpm --filter api --legacy deploy --prod /prod/api

# убрать CLI Prisma и его окружение: приезжают как необязательные peer-зависимости клиента
COPY docker/prune-deps.mjs ./docker/
RUN node docker/prune-deps.mjs /prod/api


FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --chown=node:node --from=build /prod/api ./
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]

