FROM node:22-alpine
RUN apk add --no-cache openssl && corepack enable
WORKDIR /app


COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/db/package.json ./packages/db/
RUN pnpm install --frozen-lockfile --filter @outage/db

COPY packages/db ./packages/db 

RUN DATABASE_URL=postgresql://build:build@localhost:5432/build \
    pnpm --filter @outage/db exec prisma generate

WORKDIR /app/packages/db
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && pnpm exec prisma db seed"]




