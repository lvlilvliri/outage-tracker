FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app


FROM base AS build
# манифесты
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/worker/package.json ./apps/worker/
COPY packages/shared/package.json ./packages/shared/
COPY packages/db/package.json ./packages/db/
RUN pnpm install --frozen-lockfile --filter "worker..." 

# исходники
COPY packages/shared ./packages/shared
COPY packages/db ./packages/db
COPY apps/worker ./apps/worker

# клиент Prisma, потом сборка
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build
RUN pnpm --filter @outage/db exec prisma generate
RUN pnpm --filter @outage/shared --filter @outage/db --filter worker build
RUN pnpm --filter worker --legacy deploy --prod /prod/worker

# убрать CLI Prisma и его окружение: приезжают как необязательные peer-зависимости клиента
COPY docker/prune-deps.mjs ./docker/
RUN node docker/prune-deps.mjs /prod/worker



FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --chown=node:node --from=build /prod/worker ./
USER node
EXPOSE 4001
CMD ["node", "dist/main.js"]

