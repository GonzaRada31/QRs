# EscaneAR — Contexto para Claude Code
> Este archivo es leído automáticamente por Claude Code al inicio de cada sesión. Contiene todo el contexto necesario para generar código correcto sin re-explicar el proyecto.

## Producto
Plataforma SaaS multitenant de QR dinámicos y menús digitales para pymes argentinas.
Empresa: RedexIT (Jujuy, Argentina).

## Stack
- `apps/web` → Vite + React + TypeScript + Tailwind CSS + shadcn/ui → **Azure Static Web Apps**
- `apps/api` → NestJS + TypeScript + Prisma ORM + PostgreSQL → **Azure App Service** (región Brazil South)
- `apps/worker` → Cloudflare Worker (QR redirect engine, <80ms) → **Cloudflare Workers**
- `packages/db` → Prisma schema (fuente de verdad del modelo de datos)
- `packages/types` → TypeScript types compartidos

## Infraestructura (Opción B Híbrida — ACTIVA)
- **Azure App Service** (NestJS): `escanear-api.azurewebsites.net` → dominio custom `api.escanear.com.ar`
- **Azure PostgreSQL Flexible Server** B1ms: `escanear.postgres.database.azure.com` · región Brazil South
- **Upstash Redis** (serverless): NO usar Azure Cache for Redis — es 5x más caro para cargas pequeñas
- **Cloudflare Workers** (QR redirect): NO usar Azure Functions — CF tiene PoP en Buenos Aires, Azure no
- **Cloudflare R2** (storage): NO usar Azure Blob Storage — R2 no cobra egress
- **Azure Static Web Apps** (frontend): `app.escanear.com.ar`
- **Región Azure**: `brazilsouth` en todos los recursos (menor latencia desde Argentina)

## Convenciones estrictas
- TypeScript strict mode. **Prohibido `any`**. Tipado explícito siempre.
- Usar Enums de Prisma (`QrStatus.ACTIVE`, `PlanTier.PRO`). Prohibido magic strings.
- **Workspace-First:** Todo query a DB incluye `where: { workspaceId }`. Sin excepción.
- NestJS: módulos, controladores, servicios y DTOs separados. Un archivo por clase.
- DTOs con `class-validator` para validación de requests.
- Respuestas de error: `{ message: string, statusCode: number }` con HTTP status correcto.
- Imports con alias `@/` para paths internos en cada app.
- Logs con `Logger` de NestJS (no `console.log`).

## Autenticación (NestJS)
- JWT con Passport.js. Guard: `JwtAuthGuard`.
- Google OAuth con Passport.js. Guard: `GoogleAuthGuard`.
- El JWT payload contiene: `{ sub: userId, workspaceId, role, tier }`.
- Para proteger rutas: `@UseGuards(JwtAuthGuard)`.
- Para verificar plan: `@UseGuards(JwtAuthGuard, PlanGuard('PRO'))`.

## Multitenant
- `workspaceId` viene del JWT payload en cada request autenticado.
- Extraerlo con un decorator custom: `@CurrentWorkspace() workspaceId: string`.
- Nunca confiar en un `workspaceId` del body del request — siempre del JWT.

## Feature Gates (planes)
```typescript
// packages/types/src/plans.ts
export const PLAN_LIMITS = {
  FREE:     { qrCodes: 1,   menuItems: 20,  analytics: false, customLogo: false },
  PRO:      { qrCodes: 10,  menuItems: -1,  analytics: true,  customLogo: true  },
  BUSINESS: { qrCodes: -1,  menuItems: -1,  analytics: true,  customLogo: true  },
} as const
```

## QR Redirect (Cloudflare Worker)
- El Worker lee de Redis KV: key = `qr:{shortId}`, value = `targetUrl`.
- La API de NestJS actualiza el KV cuando cambia `targetUrl` de un QrCode.
- TTL del cache: 300 segundos.
- El Worker notifica al API con `POST /api/analytics/ingest` + header `X-Worker-Secret`.
- El analytics es fire & forget — nunca bloquea el redirect.

## Menú Público (SSR en NestJS)
- Ruta: `GET /menu/:slug` en `apps/api`.
- NestJS sirve HTML completo con meta tags para SEO y WhatsApp preview.
- Los datos del menú se cachean en Redis (TTL 60s) y se invalidan al editar.
- **No es una ruta de React SPA** — es server-side rendering con template.

## Async (BullMQ)
- Queue `scan-analytics`: procesa ScanLog inserts de forma asíncrona.
- Queue `qr-export`: genera exports masivos de QR codes.
- Respuesta inmediata con `HTTP 202 Accepted` al encolar una tarea.

## Comandos útiles
```bash
pnpm dev              # Dev todos los servicios (turbo)
pnpm dev:api          # Solo NestJS
pnpm dev:web          # Solo Vite/React
pnpm dev:worker       # Solo Cloudflare Worker (wrangler dev)
pnpm db:push          # Push schema sin migración (dev)
pnpm db:migrate       # Crear y aplicar migración (prod)
pnpm db:studio        # Prisma Studio
pnpm build            # Build completo
pnpm lint             # ESLint en todo el monorepo
```

## Variables de entorno
Ver `.env.example` en la raíz del repo para la lista completa.
