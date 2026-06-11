# MASTER INDEX — EscaneAR Docs
> Última actualización: 2026-06-11 · Sesión PC1 — Monorepo scaffold completo

## 📌 Archivos Raíz (Leer siempre primero)
| Archivo | Propósito |
|---|---|
| `BOOTSTRAP.md` | Única Fuente de Verdad: stack, schema, reglas, live status |
| `CLAUDE.md` | Contexto para Claude Code (auto-leído en cada sesión) |
| `.env.example` | Todas las variables de entorno necesarias |

## 🏗️ Arquitectura (`/docs/architecture/`)
| Documento | Estado | Descripción |
|---|---|---|
| `01-system-overview.md` | 🔲 Pendiente | Dual Plane, flujo de requests, diagrama |
| `02-database-schema.md` | 🔲 Pendiente | Prisma schema detallado, índices, RLS |
| `03-backend-api.md` | 🔲 Pendiente | NestJS módulos, endpoints, middlewares |
| `04-frontend-ui.md` | 🔲 Pendiente | Estructura React, routing, estado global |
| `05-cloudflare-worker.md` | 🔲 Pendiente | Worker spec, Redis KV, analytics async |

## 📋 Contratos de Ejecución (`/docs/tasks/`)
| Contrato | Estado | Descripción |
|---|---|---|
| `01-init-monorepo.md` | ✅ **COMPLETO** | Scaffold Turborepo, NestJS, Vite, Worker, Prisma |
| `02-prisma-schema.md` | 🔜 **PRÓXIMO** | db push a Azure PostgreSQL, verificar tablas |
| `03-auth-module.md` | 🔲 Pendiente | JWT + Google OAuth en NestJS |
| `04-qr-core.md` | 🔲 Pendiente | CRUD QrCode + Worker de redirección |
| `05-menu-digital.md` | 🔲 Pendiente | Módulo menú gastronómico completo |
| `06-billing.md` | 🔲 Pendiente | MercadoPago + suscripciones + feature gates |
| `07-analytics.md` | 🔲 Pendiente | Dashboard analytics + BullMQ workers |
| `08-qr-designer.md` | 🔲 Pendiente | Editor visual QR (colores, logo, estilos) |

## 📦 Features Completadas (`/docs/features/`)
*Vacío — se popula al completar cada feature.*

---
*EscaneAR · RedexIT · Jujuy, Argentina*
