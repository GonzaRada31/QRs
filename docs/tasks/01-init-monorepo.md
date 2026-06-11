# Contrato de Ejecución #01 — Inicializar Monorepo
> **Para Claude Code:** Lee este archivo completo antes de ejecutar cualquier comando. Ejecuta cada paso en orden y marca `[x]` al completarlo. Si un paso falla, detente y reporta el error antes de continuar.

**Objetivo:** Dejar el monorepo Turborepo completamente operativo con `apps/web` (Vite+React), `apps/api` (NestJS) y `apps/worker` (Cloudflare Worker), con Prisma configurado y el primer `pnpm dev` funcional.

**Prerequisitos:**
- Node.js 20+ instalado
- pnpm instalado (`npm install -g pnpm`)
- Wrangler instalado (`npm install -g wrangler`)
- Azure CLI instalado (`az` disponible en terminal) y logueado (`az login`)
- Cuenta Azure activa con suscripción activa
- Cuenta de Cloudflare activa

---

## FASE 0 — Crear recursos en Azure (antes de cualquier código)

- [ ] **0A.** Crear Resource Group en Brazil South:
```bash
az group create --name rg-escanear --location brazilsouth
```

- [ ] **0B.** Crear Azure PostgreSQL Flexible Server (B1ms, sin HA para MVP):
```bash
az postgres flexible-server create \
  --resource-group rg-escanear \
  --name escanear-db \
  --location brazilsouth \
  --admin-user escanearadmin \
  --admin-password "TU_PASSWORD_SEGURO" \
  --sku-name Standard_B1ms \
  --tier Burstable \
  --version 16 \
  --storage-size 32 \
  --public-access 0.0.0.0
```

- [ ] **0C.** Crear base de datos `escanear` dentro del servidor:
```bash
az postgres flexible-server db create \
  --resource-group rg-escanear \
  --server-name escanear-db \
  --database-name escanear
```

- [ ] **0D.** Crear Azure App Service Plan (B1, Linux):
```bash
az appservice plan create \
  --name plan-escanear \
  --resource-group rg-escanear \
  --location brazilsouth \
  --sku B1 \
  --is-linux
```

- [ ] **0E.** Crear la Web App para NestJS:
```bash
az webapp create \
  --name escanear-api \
  --resource-group rg-escanear \
  --plan plan-escanear \
  --runtime "NODE:20-lts"
```

- [ ] **0F.** Crear cuenta Upstash Redis en https://console.upstash.com → guardar `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN`.

- [ ] **0G.** Anotar el `DATABASE_URL` de Azure PostgreSQL:
```
postgresql://escanearadmin:TU_PASSWORD@escanear-db.postgres.database.azure.com:5432/escanear?sslmode=require
```

---

## FASE A — Scaffold del Monorepo

- [ ] **A1.** Crear la carpeta raíz e inicializar el monorepo:
```bash
mkdir escanear && cd escanear
pnpm init
```

- [ ] **A2.** Crear `pnpm-workspace.yaml`:
```yaml
packages:
  - 'apps/*'
  - 'packages/*'
```

- [ ] **A3.** Instalar Turborepo como dev dependency:
```bash
pnpm add -D turbo -w
```

- [ ] **A4.** Crear `turbo.json` en la raíz:
```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": { "dependsOn": ["^build"], "outputs": ["dist/**"] },
    "dev":   { "persistent": true, "cache": false },
    "lint":  { "dependsOn": ["^lint"] },
    "db:migrate": { "cache": false },
    "db:push":    { "cache": false }
  }
}
```

- [ ] **A5.** Agregar scripts al `package.json` raíz:
```json
{
  "scripts": {
    "dev":        "turbo dev",
    "dev:api":    "turbo dev --filter=api",
    "dev:web":    "turbo dev --filter=web",
    "dev:worker": "turbo dev --filter=worker",
    "build":      "turbo build",
    "lint":       "turbo lint",
    "db:push":    "turbo db:push --filter=db",
    "db:migrate": "turbo db:migrate --filter=db",
    "db:studio":  "turbo db:studio --filter=db"
  }
}
```

---

## FASE B — Package: DB (Prisma)

- [ ] **B1.** Crear la estructura del package:
```bash
mkdir -p packages/db
cd packages/db
pnpm init
```

- [ ] **B2.** Instalar dependencias:
```bash
pnpm add prisma @prisma/client
pnpm add -D typescript
npx prisma init
```

- [ ] **B3.** Copiar el schema completo del `BOOTSTRAP.md` (sección 6) al archivo `packages/db/prisma/schema.prisma`. El schema incluye: Workspace, User, Folder, QrCode, Menu, MenuCategory, MenuItem, ScanLog, Subscription, Payment y todos los Enums.

- [ ] **B4.** Crear `packages/db/index.ts`:
```typescript
import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma

export * from '@prisma/client'
```

- [ ] **B5.** Crear `packages/db/package.json` con scripts:
```json
{
  "name": "@escanear/db",
  "scripts": {
    "db:push":    "prisma db push",
    "db:migrate": "prisma migrate dev",
    "db:studio":  "prisma studio",
    "generate":   "prisma generate"
  }
}
```

---

## FASE C — Package: Types (Tipos compartidos)

- [ ] **C1.** Crear el package:
```bash
mkdir -p packages/types/src
cd packages/types
pnpm init
```

- [ ] **C2.** Crear `packages/types/src/plans.ts`:
```typescript
export const PLAN_LIMITS = {
  FREE: {
    qrCodes: 1,
    menuItems: 20,
    dynamicQr: false,
    analytics: false,
    customLogo: false,
    multiUser: false,
    apiAccess: false,
  },
  PRO: {
    qrCodes: 10,
    menuItems: -1,
    dynamicQr: true,
    analytics: true,
    customLogo: true,
    multiUser: false,
    apiAccess: false,
  },
  BUSINESS: {
    qrCodes: -1,
    menuItems: -1,
    dynamicQr: true,
    analytics: true,
    customLogo: true,
    multiUser: true,
    apiAccess: true,
  },
} as const

export type PlanKey = keyof typeof PLAN_LIMITS
```

- [ ] **C3.** Crear `packages/types/src/index.ts` que re-exporte todo.

---

## FASE D — App: API (NestJS)

- [ ] **D1.** Crear el proyecto NestJS:
```bash
cd apps
npx @nestjs/cli new api --package-manager pnpm --skip-git
cd api
```

- [ ] **D2.** Instalar dependencias clave:
```bash
pnpm add @nestjs/config @nestjs/jwt @nestjs/passport
pnpm add passport passport-jwt passport-google-oauth20
pnpm add class-validator class-transformer
pnpm add @upstash/redis bullmq
pnpm add @aws-sdk/client-s3 @aws-sdk/s3-request-presigner
pnpm add qrcode sharp
pnpm add @sentry/nestjs
pnpm add @escanear/db @escanear/types
pnpm add -D @types/passport-jwt @types/passport-google-oauth20 @types/qrcode @types/sharp
```

- [ ] **D3.** Crear `apps/api/web.config` para que Azure App Service sirva Node.js correctamente:
```xml
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>
    <handlers>
      <add name="iisnode" path="dist/main.js" verb="*" modules="iisnode"/>
    </handlers>
    <rewrite>
      <rules>
        <rule name="NodeInspector" patternSyntax="ECMAScript" stopProcessing="true">
          <match url="^dist/main.js\/debug[\/]?" />
        </rule>
        <rule name="StaticContent">
          <action type="Rewrite" url="public{REQUEST_URI}"/>
        </rule>
        <rule name="DynamicContent">
          <conditions>
            <add input="{REQUEST_FILENAME}" matchType="IsFile" negate="True"/>
          </conditions>
          <action type="Rewrite" url="dist/main.js"/>
        </rule>
      </rules>
    </rewrite>
    <security>
      <requestFiltering>
        <hiddenSegments>
          <remove segment="bin"/>
        </hiddenSegments>
      </requestFiltering>
    </security>
    <httpErrors existingResponse="PassThrough" />
  </system.webServer>
</configuration>
```

- [ ] **D4.** Agregar script de start a `apps/api/package.json`:
```json
{
  "scripts": {
    "dev":   "nest start --watch",
    "build": "nest build",
    "start": "node dist/main"
  }
}
```

- [ ] **D5.** Configurar `apps/api/src/app.module.ts` con `ConfigModule.forRoot({ isGlobal: true })`.

- [ ] **D6.** Crear `apps/api/.env` con las variables del BOOTSTRAP.md sección 8. Usar el `DATABASE_URL` de Azure PostgreSQL creado en Fase 0.

- [ ] **D7.** Verificar que `pnpm dev:api` levanta sin errores en `http://localhost:3000`.

---

## FASE E — App: Web (Vite + React)

- [ ] **E1.** Crear el proyecto Vite:
```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

- [ ] **E2.** Instalar dependencias:
```bash
pnpm add react-router-dom @tanstack/react-query axios
pnpm add @radix-ui/react-slot class-variance-authority clsx tailwind-merge lucide-react
pnpm add recharts
pnpm add @escanear/types
pnpm add -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
```

- [ ] **E3.** Inicializar shadcn/ui:
```bash
npx shadcn@latest init
```
Cuando pregunte: TypeScript ✓, Default style: Default, Base color: Neutral, CSS variables: Yes.

- [ ] **E4.** Agregar los primeros componentes shadcn que se usarán en el proyecto:
```bash
npx shadcn@latest add button card input label badge select tabs dialog dropdown-menu toast
```

- [ ] **E5.** Actualizar `apps/web/package.json` con el script `dev`:
```json
{
  "scripts": {
    "dev": "vite --port 5173"
  }
}
```

- [ ] **E6.** Verificar que `pnpm dev:web` levanta sin errores en `http://localhost:5173`.

---

## FASE F — App: Worker (Cloudflare)

- [ ] **F1.** Crear el proyecto Worker:
```bash
cd apps
mkdir worker && cd worker
pnpm init
pnpm add -D wrangler typescript @cloudflare/workers-types
npx wrangler init . --no-delegate-c3
```

- [ ] **F2.** Crear `apps/worker/wrangler.toml`:
```toml
name = "escanear-qr-redirect"
main = "src/index.ts"
compatibility_date = "2024-01-01"

[vars]
ENVIRONMENT = "development"

# KV Namespace (crear en Cloudflare dashboard)
# [[kv_namespaces]]
# binding = "QR_KV"
# id = "TU_KV_ID"
```

- [ ] **F3.** Crear `apps/worker/src/index.ts`:
```typescript
interface Env {
  UPSTASH_REDIS_REST_URL: string
  UPSTASH_REDIS_REST_TOKEN: string
  API_URL: string
  WORKER_SECRET: string
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    const shortId = url.pathname.slice(1)

    if (!shortId || shortId === 'favicon.ico') {
      return Response.redirect('https://escanear.com.ar', 301)
    }

    // 1. Buscar en Redis KV
    const kvRes = await fetch(
      `${env.UPSTASH_REDIS_REST_URL}/get/qr:${shortId}`,
      { headers: { Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}` } }
    )
    const kvData = await kvRes.json() as { result: string | null }
    let targetUrl = kvData.result

    // 2. Fallback a API si no está en cache
    if (!targetUrl) {
      const apiRes = await fetch(`${env.API_URL}/qr/redirect/${shortId}`)
      if (!apiRes.ok) return new Response('QR no encontrado', { status: 404 })
      const data = await apiRes.json() as { targetUrl: string; status: string }
      if (data.status !== 'ACTIVE') return new Response('QR inactivo', { status: 410 })
      targetUrl = data.targetUrl
      // Guardar en cache (TTL 300s)
      await fetch(`${env.UPSTASH_REDIS_REST_URL}/setex/qr:${shortId}/300/${encodeURIComponent(targetUrl)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}` }
      })
    }

    // 3. Registrar scan (async, no bloquea)
    void fetch(`${env.API_URL}/analytics/ingest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Worker-Secret': env.WORKER_SECRET
      },
      body: JSON.stringify({
        shortId,
        timestamp: new Date().toISOString(),
        userAgent: request.headers.get('User-Agent'),
        referer: request.headers.get('Referer'),
        country: (request as Request & { cf?: { country?: string; city?: string } }).cf?.country,
        city: (request as Request & { cf?: { country?: string; city?: string } }).cf?.city,
      })
    })

    // 4. Redirigir
    return Response.redirect(targetUrl, 302)
  }
}
```

- [ ] **F4.** Verificar que `pnpm dev:worker` levanta con `wrangler dev` sin errores.

---

## FASE G — Verificación Final

- [ ] **G1.** Desde la raíz, ejecutar `pnpm dev` y verificar que los 3 servicios levantan simultáneamente sin errores:
  - `apps/api` → `http://localhost:3000`
  - `apps/web` → `http://localhost:5173`
  - `apps/worker` → `http://localhost:8787`

- [ ] **G2.** Hacer `pnpm db:push` y verificar que Prisma conecta con la DB y pushea el schema sin errores.

- [ ] **G3.** Abrir Prisma Studio (`pnpm db:studio`) y verificar que todas las tablas se crearon: `workspaces`, `users`, `qr_codes`, `menus`, `menu_categories`, `menu_items`, `scan_logs`, `subscriptions`, `payments`.

- [ ] **G4.** Crear el archivo `.env.example` en la raíz del repo con todas las variables del BOOTSTRAP.md sección 8.

- [ ] **G5.** Hacer un primer commit: `git add . && git commit -m "feat: initialize monorepo scaffold"`.

---

## ✅ Criterio de Aceptación (Greenflag de Antigravity)

El contrato está completo cuando:
- `pnpm dev` levanta los 3 servicios sin errores en una terminal limpia.
- `pnpm db:studio` muestra todas las tablas del schema conectando a **Azure PostgreSQL**.
- El código compila sin errores TypeScript (`pnpm build`).
- No hay ningún `any` en el código generado.
- Los recursos Azure están creados y accesibles: App Service, PostgreSQL Flexible Server.
- Upstash Redis creado y las credenciales en `.env`.
- El commit inicial está hecho: `feat: initialize monorepo scaffold (Azure + Cloudflare hybrid)`

---

*Contrato #01 — EscaneAR · RedexIT · Infraestructura: Azure + Cloudflare Híbrida*
