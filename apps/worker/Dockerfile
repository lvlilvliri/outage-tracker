FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app


FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./ 
COPY apps/worker/package.json ./apps/worker/
COPY packages/shared/package.json ./packages/shared/
RUN pnpm install --frozen-lockfile --filter "worker..."

COPY packages/shared ./packages/shared
COPY apps/worker ./apps/worker
RUN pnpm --filter @outage/shared --filter worker build
RUN pnpm --filter worker --legacy deploy --prod /prod/worker

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --chown=node:node --from=build /prod/worker ./
USER node
EXPOSE 4001
CMD ["node", "dist/main.js"]

