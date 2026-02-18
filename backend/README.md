# Backend (Bun-first)

This backend now uses Bun as the default package manager and script runner.

Frontend is intentionally unchanged in this migration phase.

## Prerequisites

- Bun `1.3.6` (or compatible)
- PostgreSQL database reachable via `DATABASE_URL`

## Install

```bash
cd backend
bun install
```

## Development

```bash
# API server (watch mode)
bun run dev

# Notification worker (watch mode)
bun run worker:notification

# WhatsApp worker (watch mode)
bun run worker:whatsapp

# API + both workers
bun run dev:all
```

## Build and Start

```bash
# Build dist/
bun run build

# Start API from dist
bun run start

# Start workers
bun run start:worker:notification
bun run start:worker:whatsapp:tsx

# Start API + workers
bun run start:all
```

## Lint and Format

```bash
bun run lint
bun run lint:fix
bun run prettier
bun run format
```

## Prisma

```bash
bun run prisma:generate
bun run prisma:migrate
bun run prisma:studio
bun run prisma:format
bun run prisma:lint
bun run prisma:seed
```

The seed script is `prisma/seed.ts` and currently runs as a safe no-op scaffold.

## Tests (Transitional)

Jest is still used for tests during this migration phase.

```bash
bun run test
bun run test:watch
bun run test:coverage
```

Node remains temporarily used only through the Jest test command internals.
