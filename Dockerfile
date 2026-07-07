# DOCPOL API — imagen de producción (NestJS + Prisma).
# Base Debian (glibc) para que @node-rs/argon2 y el motor de Prisma funcionen
# con sus binarios precompilados. NO usar Alpine (musl).

# ── Builder ───────────────────────────────────────────────────────────────────
FROM node:20-bookworm-slim AS builder
WORKDIR /app

# openssl: requerido por el motor de Prisma para generar el cliente.
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

# Instala dependencias (incluye devDeps: se necesita el CLI de Prisma y Nest).
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci

# Cliente de Prisma (usa binaryTargets del schema).
RUN npx prisma generate

# Código y build.
COPY . .
RUN npm run build

# ── Runtime ───────────────────────────────────────────────────────────────────
FROM node:20-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Copiamos node_modules del builder (incluye @prisma/client generado y el CLI de
# Prisma, necesario para `migrate deploy` al arrancar).
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/templates ./templates
COPY --from=builder /app/package.json ./package.json

# Railway inyecta $PORT; la app lo lee vía config (env.schema).
EXPOSE 3000

# Aplica migraciones pendientes y arranca. `migrate deploy` es idempotente y no
# genera migraciones nuevas (solo aplica las versionadas del repo).
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
