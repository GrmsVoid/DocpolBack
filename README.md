# DOCPOL — Backend (NestJS 11)

API REST del SaaS de documentación policial PNP. Monolito modular NestJS + Prisma + PostgreSQL 16 (pgvector) + Redis. Contrato vía OpenAPI (`/api/docs-json`). El asistente IA nunca ve PII real (seudonimización + cifrado por campo).

## 🚀 Despliegue en Railway

Todo listo: **`Dockerfile`** (multi-stage; corre `prisma migrate deploy` al arrancar) y **`railway.json`** (healthcheck `/api/v1/health`). Guía completa en **[DEPLOY-RAILWAY.md](DEPLOY-RAILWAY.md)** (Postgres+pgvector, Redis, Gotenberg, variables y verificación).

**Variables mínimas de prod:** `NODE_ENV=production`, `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `FIELD_ENCRYPTION_KEY`, `OPENROUTER_API_KEY`, `OPENROUTER_PRIMARY_MODEL=anthropic/claude-sonnet-4.5`, `GOTENBERG_URL`, `APP_URL` (URL del frontend), `API_URL` (URL propia). Tras el primer deploy, siembra una vez: `DATABASE_URL="<url-publica>" npm run prisma:seed`.

> ⚠️ `FIELD_ENCRYPTION_KEY` cifra toda la PII: si la pierdes/cambias, los datos quedan ilegibles.

## Requisitos

- Node 20+ (probado con Node 24)
- Docker (infra dev: PostgreSQL, Redis, Gotenberg, Mailhog) — `docker compose up -d` desde la raíz del repo.

## Puesta en marcha (dev)

```bash
cp .env.example .env          # y completar secretos (ver más abajo)
npm install
npx prisma migrate dev        # crea/aplica migraciones
npm run prisma:seed           # planes + 69 templates + 14 versiones MVP
npm run start:dev             # API en http://localhost:3000/api/v1
```

Swagger UI: `http://localhost:3000/api/docs` · Spec: `http://localhost:3000/api/docs-json`.

> La infra dev publica PostgreSQL en el **puerto host 5540** (evita chocar con Postgres locales). Ver `../docker-compose.yml`.

### Secretos obligatorios (`.env`)

- `FIELD_ENCRYPTION_KEY` — base64 de 32 bytes: `openssl rand -base64 32`
- `JWT_SECRET`, `JWT_REFRESH_SECRET` — ≥32 chars: `openssl rand -base64 48`

La config se valida con **zod** al arrancar (`src/config/env.schema.ts`) — fail-fast si falta algo.

## Comandos

| Comando | Descripción |
|---------|-------------|
| `npm run start:dev` | API con watch |
| `npm test` | Tests unitarios (Jest) |
| `npm run typecheck` | `tsc --noEmit` (src + seed) |
| `npm run build` | Compila a `dist/` |
| `npm run prisma:migrate` | Migraciones dev |
| `npm run prisma:seed` | Seeds |
| `npm run prisma:studio` | Prisma Studio |

## Estructura (Fase 0)

```
src/
├── config/            # env tipada (zod) — validate al arrancar
├── prisma/            # PrismaService (global)
├── common/
│   ├── crypto/        # CryptoService (AES-256-GCM + HMAC) — ÚNICO punto de cifrado (regla #2)
│   └── audit/         # AuditService + AuditInterceptor (append-only, sin PII)
├── health/            # GET /health (status + db)
├── app.module.ts
└── main.ts            # Swagger, helmet, ValidationPipe, versioning /api/v1
prisma/
├── schema.prisma      # esquema completo (ver plan/02-base-datos.md)
└── seed.ts + seed-data/
templates/             # plantillas .docx maestras (ADR-005) — se publican a R2
```

Los módulos de dominio (`auth`, `users`, `cases`, `documents`, `generation`, `ai`, `knowledge`, `agenda`, `billing`, `notifications`) se añaden en Fase 1+ según `../plan/09-roadmap.md`.

## Reglas innegociables (recordatorio)

1. **PII nunca sale al LLM** sin pasar por el tokenizer.
2. **PII cifrada por campo** (AES-256-GCM) — solo vía `CryptoService`.
3. **Créditos = ledger transaccional** con advisory lock.
4. **Correlativos** bloqueantes por (unidad, tipo, año), solo en draft→final.
5. **Logs/Sentry sin PII** jamás.
