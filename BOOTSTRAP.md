# BOOTSTRAP & SYSTEM PROTOCOL — EscaneAR QR SaaS Platform
> **Protocolo de Lectura:** Este archivo es la **Única Fuente de Verdad** del proyecto. Antigravity Y Claude Code DEBEN leer este archivo obligatoriamente al inicio de cada sesión.

---

## 1. 🎯 Contexto del Producto

**EscaneAR** es una plataforma SaaS multitenant de QR dinámicos y presencia digital para pymes hispanohablantes, con foco inicial en gastronomía argentina.

| Dato | Valor |
|---|---|
| **Empresa** | RedexIT · Jujuy, Argentina |
| **Dominio app** | `app.escanear.com.ar` |
| **Dominio QR redirect** | `go.escanear.com.ar` (Cloudflare Worker) |
| **Dominio landing** | `escanear.com.ar` |
| **Dominio assets** | `assets.escanear.com.ar` (Cloudflare R2 CDN) |
| **Moneda** | ARS (MercadoPago) + USD (Stripe, fase 3+) |

---

## 2. 🤖 Orquestación de IAs

| Agente | Rol | Responsabilidad | Lo que NO hace |
|---|---|---|---|
| **Antigravity** | **Lead Architect** | Analiza código, diseña arquitectura, redacta contratos en `/docs/tasks/` y audita el trabajo. | No escribe código masivo en producción directamente. |
| **Claude Code** | **Constructor** | Ejecuta scripts desde la terminal obedeciendo el contrato técnico generado por Antigravity. Lee `CLAUDE.md` al inicio de cada sesión. | No toma decisiones arquitectónicas ni asume reglas de negocio. |
| **Gemini** | **Visual QA** | Analiza capturas de pantalla de la UI para sugerir ajustes CSS/Tailwind. | No toca archivos directamente. |

---

## 3. 📝 Flujo de Trabajo

Todo feature, refactor o fix de complejidad media/alta **DEBE** seguir este ciclo:

1. **Requerimiento:** El usuario describe la funcionalidad.
2. **Análisis (Antigravity):** Investiga el código existente y propone solución.
3. **Contrato de Ejecución:** Antigravity redacta `/docs/tasks/[nombre-feature].md` con checkboxes atómicos para Frontend, Backend y Base de Datos.
4. **Handoff:** El usuario le indica a Claude Code: _"Lee el archivo /docs/tasks/[nombre].md y ejecuta el contrato paso a paso."_
5. **Ejecución (Claude Code):** Lee el archivo, escribe el código, marca `[x]` a medida que avanza.
6. **Auditoría:** Antigravity revisa (Code Review) y da el Greenflag para cerrar el ticket.

---

## 4. 🛡️ Reglas de Oro Arquitectónicas (Inviolables)

1. **Zero-Any:** Prohibido `any` en TypeScript. Tipado estricto siempre.
2. **KISS & YAGNI:** No sobre-ingeniar. Sin abstracciones complejas hasta que un caso real lo amerite.
3. **Workspace-First (Multitenant):** Todo query a DB **siempre** filtra por `workspaceId`. Es la defensa fundamental de seguridad. Sin excepción.
4. **Respuestas Inmediatas (Async):** Acciones que demoran (webhooks, procesamiento masivo de QRs, métricas de escaneo) → cola Redis/BullMQ → respuesta `HTTP 202 Accepted`.
5. **Enum-First:** Usar Enums de Prisma (`QrStatus.ACTIVE`, `PlanTier.PRO`) y prohibir magic strings.
6. **Data Plane en Edge:** El endpoint de redirección QR **nunca** vive en NestJS. Siempre es un Cloudflare Worker leyendo de Redis KV. Latencia objetivo: <80ms p99.
7. **Feature Gates por Plan:** Toda funcionalidad Premium valida el plan del Workspace antes de ejecutarse. Usar `PlanGuard` en NestJS.

---

## 5. 📐 Stack Tecnológico

### Monorepo (Turborepo) — Estructura fija, no cambia con el hosting
```
escanear/
├── apps/
│   ├── web/          # Vite + React + TypeScript + Tailwind + shadcn/ui
│   ├── api/          # NestJS + TypeScript (Control Plane)
│   └── worker/       # Cloudflare Worker (Data Plane — QR redirect)
├── packages/
│   ├── db/           # Prisma schema + migrations (fuente de verdad del modelo)
│   └── types/        # TypeScript types compartidos entre apps
├── BOOTSTRAP.md      ← Este archivo
├── CLAUDE.md         ← Contexto para Claude Code (auto-leído en cada sesión)
├── turbo.json
└── .env.example
```

---

### ✅ Infraestructura Elegida: Opción B — Híbrida Azure + Cloudflare

> **Decisión cerrada. No reabrir sin consenso del equipo.**
> Análisis realizado el inicio del proyecto. Opción A (Railway) descartada. Ver historial en `/docs/architecture/01-system-overview.md`.

#### ⭐ Opción B — Híbrida Azure + Cloudflare · ACTIVA
> Azure para lo que el equipo ya domina (App Service + PostgreSQL). Cloudflare + Upstash donde Azure es 3–5x más caro sin ventaja técnica real.

| Capa | Tecnología | Hosting | Costo estimado | Por qué esta elección |
|---|---|---|---|---|
| Frontend | Vite + React + TS + Tailwind + shadcn/ui | Azure Static Web Apps | $0 → $9/mes | Familiar, integrado con Azure DevOps |
| Backend (API) | NestJS + TypeScript + Prisma | **Azure App Service** (B1 → B2) | $13 → $25/mes | Familiaridad del equipo, región Brasil Sur |
| Base de datos | PostgreSQL 16 | **Azure Database for PostgreSQL** Flexible (B1ms → B2ms) | $12 → $25/mes | Managed, backups automáticos, región BR |
| Cache / Colas | Redis + BullMQ | **Upstash** ← NO Azure Redis | $0 → $20/mes | Azure Redis Basic C0 = $16/mes fijo. Upstash cobra por uso → 5x más barato en etapa early |
| QR Redirect | Cloudflare Worker | **Cloudflare Workers** ← NO Azure Functions | $0 → $5/mes | Azure Functions no es edge-global. CF Workers tiene 300+ PoPs, incluyendo Buenos Aires |
| Storage / CDN | Cloudflare R2 | Cloudflare | $0 → $5/mes | Egress gratuito. Azure Blob + CDN cobra por salida |
| Email | Resend | Resend | $0 → $20/mes | |
| Monitoreo | Azure Application Insights + Sentry | Azure / Sentry | $0 → $15/mes | App Insights incluido en App Service |

**Costo total estimado por fase (Opción B):**
| Fase | Clientes | MRR aprox. | Infra/mes | % del MRR |
|---|---|---|---|---|
| MVP / Dev* | 0 | $0 | ~$0–25 | — |
| Beta | 50 | ~$250 | ~$37–52 | ~15–21% |
| Tracción | 300 | ~$1.500 | ~$87–100 | ~6% |
| Escala | 1.000+ | ~$6.000 | ~$190–230 | ~3% |

> *Con Azure Free Account (cuenta nueva): PostgreSQL B1ms + App Service gratis los primeros 12 meses → costo MVP ~$0.

---

### 🚨 Reglas de infraestructura que NO cambian entre opciones

Estas decisiones son **inviolables** independientemente del hosting elegido:

1. **Cloudflare Workers para el QR redirect** — siempre. Azure Functions tiene latencia de 150-300ms desde Argentina. Cloudflare tiene PoP en Buenos Aires → <80ms. No negociable.
2. **Upstash para Redis** — siempre. Azure Cache for Redis Basic C0 cuesta $16/mes fijos desde el día 1, sin SLA. Upstash cobra $0 hasta 10k requests/día. Para un MVP con 50 clientes, la diferencia es $16 vs $1.
3. **Cloudflare R2 para storage** — siempre. Egress de Azure Blob Storage cobra por GB transferido. R2 no cobra egress.

---

### ⚠️ Nota sobre el Menú Público
El menú digital (lo que escanea el cliente final) es una ruta pública del API de NestJS que renderiza HTML con meta tags correctos, **no** una SPA de React. Esto garantiza que sea crawleable por Google y compatible con WhatsApp preview cards. Ruta: `GET /menu/:slug` en `apps/api`. Aplica igual en Opción A y B.

---

## 6. 🗄️ Schema de Base de Datos (Prisma — Fuente de Verdad)

```prisma
// packages/db/prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ─── ENUMS ────────────────────────────────────────────

enum PlanTier  { FREE PRO BUSINESS }
enum Role      { OWNER ADMIN MEMBER }
enum QrType    { URL MENU VCARD WIFI PDF LINKINBIO SOCIAL }
enum QrStatus  { ACTIVE PAUSED DELETED }
enum SubStatus { ACTIVE PAUSED CANCELLED PAST_DUE }
enum PayStatus { PENDING APPROVED REJECTED REFUNDED }

// ─── MULTITENANT ──────────────────────────────────────

model Workspace {
  id            String    @id @default(uuid())
  name          String
  slug          String    @unique
  logoUrl       String?
  tier          PlanTier  @default(FREE)
  customDomain  String?   @unique
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  users         User[]
  qrCodes       QrCode[]
  menus         Menu[]
  subscription  Subscription?

  @@map("workspaces")
}

model User {
  id          String   @id @default(uuid())
  email       String   @unique
  name        String?
  imageUrl    String?
  workspaceId String
  role        Role     @default(MEMBER)
  createdAt   DateTime @default(now())

  workspace   Workspace @relation(fields: [workspaceId], references: [id])

  @@map("users")
}

// ─── QR CODES ─────────────────────────────────────────

model Folder {
  id          String   @id @default(uuid())
  workspaceId String
  name        String
  createdAt   DateTime @default(now())

  qrCodes     QrCode[]

  @@map("folders")
}

model QrCode {
  id          String    @id @default(uuid())
  workspaceId String
  folderId    String?
  shortId     String    @unique    // 6-8 chars → go.escanear.com.ar/{shortId}
  name        String
  targetUrl   String    @db.Text
  type        QrType    @default(URL)
  status      QrStatus  @default(ACTIVE)
  designData  Json?                // { fgColor, bgColor, logoUrl, dotStyle, frameStyle }
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  workspace   Workspace  @relation(fields: [workspaceId], references: [id])
  folder      Folder?    @relation(fields: [folderId], references: [id])
  menu        Menu?
  scanLogs    ScanLog[]

  @@map("qr_codes")
}

// ─── MENÚ DIGITAL (Killer Feature) ───────────────────

model Menu {
  id           String   @id @default(uuid())
  workspaceId  String
  qrCodeId     String   @unique
  title        String
  description  String?
  businessName String
  address      String?
  phone        String?
  whatsapp     String?
  instagram    String?
  openingHours Json?                // { mon: "9:00-22:00", ... }
  primaryColor String   @default("#1a1a2e")
  accentColor  String   @default("#e85d2f")
  logoUrl      String?
  coverUrl     String?
  isPublished  Boolean  @default(false)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  workspace    Workspace      @relation(fields: [workspaceId], references: [id])
  qrCode       QrCode         @relation(fields: [qrCodeId], references: [id])
  categories   MenuCategory[]

  @@map("menus")
}

model MenuCategory {
  id          String   @id @default(uuid())
  menuId      String
  name        String
  description String?
  sortOrder   Int      @default(0)
  isVisible   Boolean  @default(true)

  menu        Menu       @relation(fields: [menuId], references: [id], onDelete: Cascade)
  items       MenuItem[]

  @@map("menu_categories")
}

model MenuItem {
  id            String   @id @default(uuid())
  categoryId    String
  name          String
  description   String?
  price         Decimal  @db.Decimal(10, 2)
  imageUrl      String?
  isAvailable   Boolean  @default(true)
  isHighlighted Boolean  @default(false)
  tags          String[]
  sortOrder     Int      @default(0)

  category      MenuCategory @relation(fields: [categoryId], references: [id], onDelete: Cascade)

  @@map("menu_items")
}

// ─── ANALYTICS ────────────────────────────────────────

model ScanLog {
  id         String   @id @default(uuid())
  qrCodeId   String
  timestamp  DateTime @default(now())
  ipHash     String?
  userAgent  String?
  deviceType String?
  os         String?
  browser    String?
  country    String?
  province   String?
  city       String?
  referer    String?

  qrCode     QrCode @relation(fields: [qrCodeId], references: [id])

  @@index([qrCodeId, timestamp])
  @@index([timestamp])
  @@map("scan_logs")
}

// ─── BILLING ──────────────────────────────────────────

model Subscription {
  id                 String    @id @default(uuid())
  workspaceId        String    @unique
  mpPreapprovalId    String?   @unique
  tier               PlanTier
  status             SubStatus @default(ACTIVE)
  currentPeriodStart DateTime
  currentPeriodEnd   DateTime
  cancelAtPeriodEnd  Boolean   @default(false)
  createdAt          DateTime  @default(now())
  updatedAt          DateTime  @updatedAt

  workspace          Workspace  @relation(fields: [workspaceId], references: [id])
  payments           Payment[]

  @@map("subscriptions")
}

model Payment {
  id             String    @id @default(uuid())
  subscriptionId String
  mpPaymentId    String?   @unique
  amount         Decimal   @db.Decimal(10, 2)
  currency       String    @default("ARS")
  status         PayStatus
  paidAt         DateTime?

  subscription   Subscription @relation(fields: [subscriptionId], references: [id])

  @@map("payments")
}
```

---

## 7. 🔄 Flujo Crítico: Escaneo de QR (Data Plane)

```
Usuario escanea QR
    │
    ▼
go.escanear.com.ar/{shortId}   ← Cloudflare Worker (Edge)
    │
    ├─ 1. Busca shortId en Redis KV                  (~1ms)
    ├─ 2. Si no está en KV → GET /api/qr/{shortId}   (~20ms) → guarda en KV (TTL 5min)
    ├─ 3. POST /api/analytics/ingest (async, fire & forget)
    └─ 4. HTTP 302 → targetUrl                       (<80ms total)
         │
         ▼
    Menú digital / URL destino
         │
         ▼ (async, BullMQ worker en NestJS)
    INSERT ScanLog en PostgreSQL
```

**Regla:** El Worker nunca bloquea el redirect esperando que se guarde el ScanLog. El analytics es siempre asíncrono.

---

## 8. 🔑 Variables de Entorno (`.env.example`)

> Infraestructura activa: **Opción B Híbrida Azure + Cloudflare**.

```bash
# ── Base de datos (Azure PostgreSQL Flexible Server) ───────
DATABASE_URL="postgresql://adminuser:pass@escanear.postgres.database.azure.com:5432/escanear?sslmode=require"
# Para migraciones locales con Prisma (conexión directa sin pool):
DIRECT_URL="postgresql://adminuser:pass@escanear.postgres.database.azure.com:5432/escanear?sslmode=require"

# ── Redis (Upstash serverless — NO Azure Cache for Redis) ──
UPSTASH_REDIS_REST_URL=""
UPSTASH_REDIS_REST_TOKEN=""

# ── Auth (JWT + Google OAuth) ─────────────────────────────
JWT_SECRET=""                         # openssl rand -base64 32
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
JWT_EXPIRATION="7d"

# ── Storage / CDN (Cloudflare R2 — aplica a AMBAS opciones) ─
R2_ACCOUNT_ID=""
R2_ACCESS_KEY_ID=""
R2_SECRET_ACCESS_KEY=""
R2_BUCKET_NAME="escanear-assets"
R2_PUBLIC_URL="https://assets.escanear.com.ar"

# ── MercadoPago ────────────────────────────────────────────
MP_ACCESS_TOKEN=""
MP_PUBLIC_KEY=""
MP_WEBHOOK_SECRET=""
MP_PLAN_PRO_ID=""
MP_PLAN_BUSINESS_ID=""

# ── Cloudflare Worker ──────────────────────────────────────
WORKER_SECRET=""                      # Shared secret Worker ↔ API

# ── Email (Resend) ─────────────────────────────────────────
RESEND_API_KEY=""
EMAIL_FROM="hola@escanear.com.ar"

# ── Monitoreo ──────────────────────────────────────────────
SENTRY_DSN=""
# [B] Azure Application Insights (opcional, complementa Sentry):
# APPLICATIONINSIGHTS_CONNECTION_STRING=""

# ── URLs de la app ─────────────────────────────────────────
# Frontend en Azure Static Web Apps:
FRONTEND_URL="https://app.escanear.com.ar"
# API en Azure App Service (nombre del recurso en Azure):
API_URL="https://api.escanear.com.ar"
# Azure App Service internal name (antes de mapear dominio custom):
# AZURE_APP_SERVICE_URL="https://escanear-api.azurewebsites.net"
QR_REDIRECT_URL="https://go.escanear.com.ar"
# Azure region donde se despliega (Brasil Sur = mejor latencia para Argentina):
AZURE_REGION="brazilsouth"
```

---

## 9. 📂 Estructura de Documentación

El directorio `docs/` es sagrado.

| Carpeta | Propósito |
|---|---|
| `/docs/tasks/` | Contratos de ejecución vivos (para Claude Code) |
| `/docs/architecture/` | ADRs y diagramas de diseño a largo plazo |
| `/docs/features/` | Documentación final de features completadas |
| `/docs/MASTER_INDEX.md` | Índice maestro siempre actualizado |

---

## 10. 🔒 Protocolo de Cierre de Sesión

Al final de cada sesión, **Antigravity DEBE**:
1. Mover ítems de "Pendiente" a "Completado" en la sección 11 de este archivo.
2. Actualizar `/docs/MASTER_INDEX.md`.
3. Documentar cualquier decisión arquitectónica nueva en `/docs/architecture/`.
4. Dejar preparada la lista de tareas de la próxima sesión.

---

## 11. 🟢 Estado Vivo del Proyecto (Live Status)
> **Última Actualización:** 2026-06-11 — Sesión PC1: Monorepo scaffold completo

### ✅ Completado
- Master Plan arquitectónico creado y validado.
- Roles de IA definidos (Antigravity / Claude Code / Gemini).
- Stack de aplicación cerrado: NestJS + Vite/React + Cloudflare Worker.
- Decisión de monorepo: Turborepo.
- Análisis de costos completado (Opción A vs B).
- **Infraestructura confirmada: Opción B Híbrida Azure + Cloudflare.**
- Schema Prisma completo (incluye Menú Digital y Billing).
- BOOTSTRAP.md con decisión de infraestructura bloqueada.
- **[PASO 1 — PARCIAL]** Recursos Azure creados:
  - ✅ Resource Group `rg-escanear` · Brazil South
  - ✅ Azure PostgreSQL Flexible Server `escanear-db` · B1ms · PG16
  - ✅ Base de datos `escanear`
  - ⚠️ App Service Plan / Web App: **pendiente** — suscripción nueva tiene cuota VM=0. Resolver con quota increase o upgrade a Pay-As-You-Go.
  - ⚠️ Upstash Redis: **pendiente** — crear en https://console.upstash.com
- **[PASO 2 — COMPLETO]** `docs/tasks/01-init-monorepo.md` ejecutado con Claude Code:
  - Monorepo Turborepo operativo (`apps/api`, `apps/web`, `apps/worker`, `packages/db`, `packages/types`)
  - `pnpm dev` levanta los 3 servicios: api:3000, web:5173, worker:8787
  - Commit inicial: `feat: initialize monorepo scaffold (Azure + Cloudflare hybrid)`

> **Notas técnicas de la sesión:**
> - Prisma **v7.8.0** usa `prisma-client` como generator (no `prisma-client-js`). Import desde `./generated/prisma`.
> - Tailwind **v4** instalado en web. Plugin: `@tailwindcss/vite`. Sin `tailwind.config.js`.
> - Password PostgreSQL: `Escane4R!20262006` (el `$$` del original se expandió al PID bash 2006).

### 🔲 Pendiente — Próxima sesión (PC3)
- **[PRE-REQUISITO]** Crear Upstash Redis en https://console.upstash.com → poner `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` en `apps/api/.env`
- **[PRE-REQUISITO]** Resolver cuota App Service (quota increase o upgrade Pay-As-You-Go)
- **[PASO 3]** Ejecutar `docs/tasks/02-prisma-schema.md` — `pnpm db:push` a Azure PostgreSQL.
- **[PASO 4]** Ejecutar `docs/tasks/03-auth-module.md` — JWT + Google OAuth en NestJS.
- **[PASO 5]** Ejecutar `docs/tasks/04-qr-core.md` — CRUD QrCode + Cloudflare Worker.
- **[PASO 6]** Ejecutar `docs/tasks/05-menu-digital.md` — Módulo menú gastronómico.
- **[PASO 7]** Ejecutar `docs/tasks/06-billing.md` — MercadoPago + planes.
