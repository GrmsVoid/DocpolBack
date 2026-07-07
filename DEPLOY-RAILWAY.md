# Desplegar DOCPOL en Railway

Guía paso a paso para llevar DOCPOL (backend NestJS + frontend Next.js + Postgres/pgvector
+ Redis + Gotenberg) a producción en [Railway](https://railway.com). Escrita para este repo
tal cual está: los Dockerfiles y `railway.json` ya están incluidos.

> **Tiempo estimado:** 40–60 min la primera vez.
> **Costo:** el plan Hobby de Railway (US$5/mes de crédito) alcanza para una beta pequeña.

---

## 1. Arquitectura del despliegue

Un solo proyecto de Railway con **5 servicios**:

```
                 Internet (HTTPS)
                   │            │
          ┌────────▼───┐   ┌────▼─────────┐
          │  Web       │   │  API         │
          │ (Next.js)  │──▶│ (NestJS)     │
          └────────────┘   └──┬────┬───┬──┘
             público          │    │   │   (red privada .railway.internal)
                   ┌──────────┘    │   └──────────┐
            ┌──────▼─────┐  ┌──────▼─────┐  ┌──────▼──────┐
            │ Postgres   │  │  Redis     │  │ Gotenberg   │
            │ (pgvector) │  │            │  │ (docx→pdf)  │
            └────────────┘  └────────────┘  └─────────────┘
```

- **Web** y **API** son públicos (dominio de Railway o propio).
- **Postgres, Redis, Gotenberg** viven en la **red privada** (no exponer a internet).
- **Dos repos de GitHub** (uno por servicio), cada uno con su `Dockerfile` y `railway.json`
  en la raíz — Railway los despliega directo, sin fijar "Root Directory":
  - API → `https://github.com/GrmsVoid/DocpolBack`
  - Web → `https://github.com/GrmsVoid/DocpolFront`

---

## 2. Antes de empezar

1. Cuenta en Railway + Railway CLI opcional (`npm i -g @railway/cli`).
2. El repo subido a GitHub (Railway despliega desde GitHub).
3. Tu **clave de OpenRouter** (ya la tienes en `backend/.env`).
4. **Genera los secretos de producción** (en Git Bash):

   ```bash
   echo "JWT_SECRET=$(openssl rand -base64 48)"
   echo "JWT_REFRESH_SECRET=$(openssl rand -base64 48)"
   echo "FIELD_ENCRYPTION_KEY=$(openssl rand -base64 32)"
   ```

   > ⚠️ **`FIELD_ENCRYPTION_KEY` es sagrada.** Cifra toda la PII (nombres, DNI, teléfonos).
   > Si la cambias o la pierdes, **los datos cifrados quedan ilegibles para siempre**.
   > Guárdala en un gestor de secretos, no en el repo.

---

## 3. Cambios ya aplicados a este repo (contexto)

Para que el deploy funcione ya dejé listo:

- `backend/Dockerfile`, `frontend/Dockerfile`, `deploy/gotenberg/Dockerfile` (fuentes opcionales).
- `railway.json` en cada carpeta (healthcheck + política de reinicio).
- `next.config.ts` → `output: 'standalone'` (imagen mínima que respeta `$PORT`).
- `schema.prisma` → `binaryTargets` incluye `debian-openssl-3.0.x` (motor Prisma en Docker).
- Cookie de refresh → `SameSite=None; Secure` en producción (la sesión cross-subdominio
  de Railway no funcionaría con `Lax`).

---

## 4. Paso 1 — Crear el proyecto y la base de datos

1. Railway → **New Project** → **Deploy from GitHub repo** → elige el repo DOCPOL.
   (Configuraremos los servicios uno a uno; puedes borrar el servicio que cree por defecto.)

2. **Postgres con pgvector.** DOCPOL requiere las extensiones `vector`, `unaccent` y `pg_trgm`.
   - **Opción A (recomendada, garantizada):** **New → Docker Image** → `pgvector/pgvector:pg16`.
     - Variables del servicio: `POSTGRES_USER=docpol`, `POSTGRES_PASSWORD=<genera una fuerte>`,
       `POSTGRES_DB=docpol`.
     - **Settings → Volumes:** añade un volumen montado en `/var/lib/postgresql/data`.
     - Esta imagen es idéntica a tu `docker-compose.yml` de dev → cero sorpresas.
   - **Opción B (plugin gestionado):** **New → Database → Add PostgreSQL** (trae backups
     automáticos). Verifica que tenga pgvector: si en el Paso 4 la migración falla con
     `could not open extension control file ... vector`, usa la Opción A.

3. **Redis.** **New → Database → Add Redis.** (O Docker Image `redis:7-alpine` con volumen
   en `/data` y comando `redis-server --appendonly yes`.)

4. **Gotenberg.** **New → Docker Image** → `gotenberg/gotenberg:8` (mejor **fija una versión
   concreta**, p. ej. `gotenberg/gotenberg:8.15.3`, para builds reproducibles y evitar que el
   tag móvil traiga un LibreOffice con regresiones).
   - En **Settings → Networking**, deja solo la red privada (no hace falta dominio público).
   - **Custom Start Command** (evita 503 por arranque en frío de LibreOffice):
     `gotenberg --libreoffice-restart-after=10 --libreoffice-start-timeout=60s --api-timeout=120s`
   - *Fidelidad del PDF (opcional):* para que Arial/Impact no se sustituyan, en vez de la
     imagen usa **New → Empty Service → Deploy from repo** con Root Directory `deploy/gotenberg`
     (usa el Dockerfile con fuentes). Para la beta, la imagen estándar sirve.

---

## 5. Paso 2 — Servicio API (backend)

1. **New → GitHub Repo → `DocpolBack`** → en **Settings**:
   - **Root Directory:** *(déjalo vacío — el repo YA es la raíz del backend).*
   - **Build:** Railway detecta `railway.json` → usa el `Dockerfile`. (Si no, fija Builder =
     Dockerfile.)
   - **Healthcheck path:** `/api/v1/health` (ya en `railway.json`).

2. **Variables** (Settings → Variables). Usa *referencias* para las de otros servicios:

   | Variable | Valor |
   |---|---|
   | `NODE_ENV` | `production` |
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` *(o la privada del servicio Postgres)* |
   | `REDIS_URL` | `${{Redis.REDIS_URL}}` |
   | `JWT_SECRET` | *(el generado)* |
   | `JWT_REFRESH_SECRET` | *(el generado)* |
   | `FIELD_ENCRYPTION_KEY` | *(el generado — base64 de 32 bytes)* |
   | `OPENROUTER_API_KEY` | *(tu clave)* |
   | `OPENROUTER_PRIMARY_MODEL` | `anthropic/claude-sonnet-4.5` |
   | `GOTENBERG_URL` | `http://${{Gotenberg.RAILWAY_PRIVATE_DOMAIN}}:3000` |
   | `APP_URL` | `https://<tu-web>.up.railway.app` *(URL pública del frontend; se ajusta en el Paso 4)* |
   | `API_URL` | `https://<tu-api>.up.railway.app` *(URL pública de este servicio)* |

   Opcionales: `OPENROUTER_EMBEDDING_MODEL` (vacío = embeddings offline, recomendado),
   `RESEND_API_KEY` o `SMTP_HOST`/`SMTP_PORT` (email real en prod; Mailhog es solo dev),
   `SENTRY_DSN`, `R2_*` (ver §7). **No** setees `PORT`: Railway lo inyecta y la app lo lee.

3. **Genera el dominio público:** Settings → Networking → **Generate Domain**. Copia la URL
   y ponla en `API_URL` (y en `NEXT_PUBLIC_API_URL` del frontend, Paso 4).

4. **Deploy.** El contenedor corre `prisma migrate deploy` al arrancar (crea el esquema +
   extensiones) y luego `node dist/main.js`. Revisa los logs: debe verse
   `DOCPOL API escuchando ...` y el healthcheck en verde.

---

## 6. Paso 3 — Sembrar datos (una sola vez)

Las migraciones se aplican solas, pero el **seed** (planes, 69 plantillas, versiones MVP y los
22 fragmentos del manual para el chat) se corre una vez desde tu PC contra la BD de producción.

1. En el servicio **Postgres → Connect**, copia la **Public Network** connection string.
2. En tu máquina:

   ```bash
   cd backend
   DATABASE_URL="postgresql://docpol:...@<host-publico>:<puerto>/docpol" npm run prisma:seed
   ```

   Debe imprimir: `✓ 4 planes`, `✓ 69 templates`, `✓ 14 template_versions`, `✓ 22 fragmentos`.
   Es **idempotente**: puedes re-correrlo sin duplicar.

> Alternativa sin exponer la BD: `railway run --service API npm run prisma:seed` (usa la red
> del proyecto). Requiere Railway CLL logueado y `link` al proyecto.

---

## 7. Paso 4 — Servicio Web (frontend)

1. **New → GitHub Repo → `DocpolFront`** → **Settings**:
   - **Root Directory:** *(vacío — el repo YA es la raíz del frontend).*
   - Builder = Dockerfile (vía `railway.json`).

2. **Variable** (¡importante, se hornea en build!):

   | Variable | Valor |
   |---|---|
   | `NEXT_PUBLIC_API_URL` | `https://<tu-api>.up.railway.app` *(la URL pública del backend)* |

   > `NEXT_PUBLIC_*` se incrusta en el bundle **en build-time** (llega como `ARG` al Dockerfile).
   > Si luego cambias la URL de la API, hay que **redeploy** del frontend.

3. **Generate Domain** → copia la URL pública del frontend.

4. **Cierra el círculo (CORS + cookies):** vuelve al servicio **API** y pon en `APP_URL`
   exactamente esa URL del frontend (sin barra final). Redeploy de la API.
   - `APP_URL` gobierna el CORS (`origin`) y el referer de OpenRouter.
   - Si no coincide **exactamente**, el navegador bloquea las llamadas del front a la API.

---

## 8. Almacenamiento de archivos (PDF/DOCX exportados, assets)

El backend guarda archivos en `./storage` (disco local). En Railway el disco es **efímero**
(se borra en cada redeploy). Dos caminos:

- **MVP (simple):** en el servicio **API** añade un **Volume** montado en `/app/storage`.
  Los archivos persisten entre despliegues. Suficiente para la beta (una sola instancia).
- **Producción a escala:** implementar Cloudflare **R2** en `StorageService` (hoy solo hace
  disco local) y setear `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`.
  Necesario si escalas a varias instancias del backend. *(Pendiente de implementar — avísame.)*

---

## 9. Variables de entorno — referencia completa

**Backend (API):**

| Requeridas | | Opcionales | |
|---|---|---|---|
| `NODE_ENV=production` | `FIELD_ENCRYPTION_KEY` | `OPENROUTER_PRIMARY_MODEL` | `SENTRY_DSN` |
| `DATABASE_URL` | `APP_URL` | `OPENROUTER_EMBEDDING_MODEL` | `RESEND_API_KEY` |
| `REDIS_URL` | `API_URL` | `JWT_ACCESS_TTL` (15m) | `SMTP_HOST` / `SMTP_PORT` |
| `JWT_SECRET` | `GOTENBERG_URL` | `JWT_REFRESH_TTL` (30d) | `R2_*` |
| `JWT_REFRESH_SECRET` | `OPENROUTER_API_KEY` | `API_PREFIX` (api) | `CULQI_*` (billing, pendiente) |

**Frontend (Web):** `NEXT_PUBLIC_API_URL` (build-time).

Railway inyecta `PORT` a cada servicio — la app lo respeta automáticamente; no lo definas.

---

## 10. Verificación post-deploy

```bash
# API viva y BD conectada
curl https://<tu-api>.up.railway.app/api/v1/health
# → {"status":"ok","db":"up",...}

# Chat del Manual indexado (tras el seed)
#   crea un usuario en la web, luego en el editor prueba ESCRIBA y el Manual.
```

Checklist:
- [ ] `/api/v1/health` responde `db:"up"`.
- [ ] La web carga (intro + landing) en su dominio.
- [ ] Registro/login funcionan y **sigues logueado tras 15 min** (refresh cookie OK → confirma
      `SameSite=None`).
- [ ] Crear caso → generar documento → **exportar PDF** (valida Gotenberg).
- [ ] ESCRIBA responde (valida OpenRouter) y el Chat del Manual cita páginas.
- [ ] Rate limit: 6 logins fallidos seguidos → el 5.º/6.º devuelve `429`.

---

## 11. Producción — pendientes y recomendaciones

- **Fuentes del PDF:** usa `deploy/gotenberg/Dockerfile` para Arial/Impact (fidelidad al manual).
- **Email real:** Mailhog es solo dev. Configura Resend (`RESEND_API_KEY`) o un SMTP real para
  verificación de correo y notificaciones.
- **Throttler en Redis:** hoy el rate-limit es en memoria (perfecto para 1 instancia). Si escalas
  horizontalmente, migrar a `@nest-lab/throttler-storage-redis`.
- **Almacenamiento R2** si vas a más de una instancia de API (ver §8).
- **Dominio propio:** Railway → Settings → Networking → Custom Domain (apunta el CNAME).
  Actualiza `APP_URL`, `API_URL` y `NEXT_PUBLIC_API_URL` a los dominios definitivos.
- **Backups de Postgres:** si usaste la imagen Docker (Opción A), programa `pg_dump` o cambia al
  plugin gestionado (backups automáticos).
- **Billing (Culqi):** aún no implementado — las vars `CULQI_*` quedan vacías hasta la semana 8.

---

## 12. Troubleshooting

| Síntoma | Causa probable | Solución |
|---|---|---|
| Migración falla: `extension "vector" is not available` | Postgres sin pgvector | Usa la imagen `pgvector/pgvector:pg16` (§4 Opción A) |
| La web carga pero toda acción da error CORS | `APP_URL` ≠ dominio real del front | Corrige `APP_URL` en la API (sin barra final) y redeploy |
| Te desloguea tras 15 min | Cookie de refresh no viaja | Confirma `NODE_ENV=production` (activa `SameSite=None; Secure`) y que ambos usen HTTPS |
| `Prisma ... engine ... not found` | binaryTarget faltante | Ya está `debian-openssl-3.0.x` en el schema; re-`prisma generate` en build |
| Exportar PDF cuelga o 500 | `GOTENBERG_URL` mal | Usa `http://${{Gotenberg.RAILWAY_PRIVATE_DOMAIN}}:3000` |
| Export 503 «exceeded the time limit» | LibreOffice tarda en el arranque en frío | Añade al start de Gotenberg `--libreoffice-start-timeout=60s --api-timeout=120s` |
| Front no “ve” la API | `NEXT_PUBLIC_API_URL` cambió tras build | Redeploy del frontend (la var se hornea en build) |
| Archivos exportados desaparecen | Disco efímero | Monta un Volume en `/app/storage` (§8) |

---

Cuando lo tengas arriba, pásame las URLs y validamos el checklist del §10 juntos. Si quieres,
te implemento el **almacenamiento R2** o el **Gotenberg con fuentes** antes de abrir la beta.
