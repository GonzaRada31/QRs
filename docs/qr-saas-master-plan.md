# 🚀 Master Plan: Plataforma SaaS de Códigos QR Dinámicos

Este documento es un **Master Plan Arquitectónico** diseñado para inicializar una nueva sesión de desarrollo con Antigravity / Gemini. Define la visión, arquitectura, stack tecnológico y requerimientos para un SaaS escalable de generación de QRs.

---

## 1. Visión del Producto
Una plataforma Enterprise/B2B y B2C para la creación, gestión y análisis en tiempo real de Códigos QR Dinámicos. 
**Diferenciador principal:** Alta disponibilidad en la redirección, analítica granular (dispositivo, ubicación, hora) y personalización visual avanzada.

## 2. Stack Tecnológico Sugerido
Para maximizar la productividad y escalabilidad (alineado con tu experiencia previa):
*   **Frontend:** React (Vite) + TypeScript + Tailwind CSS + shadcn/ui.
*   **Backend:** NestJS + TypeScript.
*   **Base de Datos Relacional:** PostgreSQL + Prisma ORM.
*   **Caché y Colas:** Redis (Crítico para rate-limiting y escritura asíncrona de métricas de escaneo).
*   **Generación de QR:** `qrcode.react` (Frontend) / `qrcode` (Backend para exportación masiva/API).

---

## 3. Arquitectura del Sistema (Dual Plane)

Para asegurar que un pico de escaneos no tumbe el panel de control, la aplicación debe dividirse lógicamente en dos planos:

### A. Control Plane (Panel de Gestión)
*   Dashboard donde los usuarios crean, editan y visualizan estadísticas de sus QRs.
*   Gestión de carpetas, equipos y facturación (Stripe/MercadoPago).
*   API REST estándar.

### B. Data Plane (Motor de Redirección)
*   Un endpoint extremadamente rápido y liviano (ej: `GET /r/:shortId`).
*   **Flujo:**
    1. Resuelve el `:shortId` (usando Redis para velocidad).
    2. Si está activo, envía un evento a una cola (BullMQ/Redis) para guardar la métrica (`ScanLog`) de forma asíncrona.
    3. Retorna un HTTP 302 hacia la `targetUrl`.
    4. *Cero latencia percibida por el usuario que escanea.*

---

## 4. Diseño de Base de Datos (Esquema Inicial Prisma)

```prisma
// Core
model Workspace {
  id          String   @id @default(uuid())
  name        String
  tier        PlanTier @default(FREE)
  customDomain String? @unique // ej: qr.miempresa.com
  users       User[]
  qrCodes     QrCode[]
}

model User {
  id          String    @id @default(uuid())
  email       String    @unique
  workspaceId String
  role        Role      @default(MEMBER)
}

// QR System
model Folder {
  id          String   @id @default(uuid())
  workspaceId String
  name        String
  qrCodes     QrCode[]
}

model QrCode {
  id          String    @id @default(uuid())
  workspaceId String
  folderId    String?
  shortId     String    @unique // El código de 6-8 caracteres para la URL
  name        String
  targetUrl   String    @db.Text
  type        QrType    @default(URL) // URL, VCARD, WIFI, PDF, etc.
  status      QrStatus  @default(ACTIVE) // ACTIVE, PAUSED
  
  // Apariencia (Almacenado como JSON para flexibilidad)
  designData  Json?     // { color, logo, pattern, eyeStyle }
  
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
  
  scans       ScanLog[]
}

// Analytics (Manejar grandes volúmenes)
model ScanLog {
  id          String   @id @default(uuid())
  qrCodeId    String
  timestamp   DateTime @default(now())
  
  // Data de Analítica
  ipHash      String?  // Hasheado por privacidad
  userAgent   String?
  deviceType  String?  // Mobile, Desktop, Tablet
  os          String?  // iOS, Android, Windows
  browser     String?
  country     String?
  city        String?
  
  qrCode      QrCode   @relation(fields: [qrCodeId], references: [id])
  
  @@index([qrCodeId, timestamp])
}
```

---

## 5. Fases de Ejecución (MVP a Escala)

### Fase 1: MVP Core (Semanas 1-2)
*   Autenticación básica y creación del `Workspace`.
*   CRUD de `QrCode` (solo tipo URL).
*   Motor de redirección síncrono básico.
*   Panel de métricas simple (Total de escaneos).

### Fase 2: Analítica y Personalización (Semanas 3-4)
*   Extraer `userAgent` y geo-localizar IPs en el escaneo.
*   Gráficos en el Dashboard (Scans por día, dispositivos, mapa).
*   Editor visual del QR (cambio de colores, añadir logo en el centro).
*   Carpetas para organizar.

### Fase 3: Funciones Enterprise / "La Ambición" (Post-MVP)
*   **Dominios Personalizados:** Permitir que los QRs apunten a `qr.marca.com` en lugar del dominio por defecto.
*   **QRs Dinámicos Multitipo:** Generar vCards, menús PDF, conexiones WiFi.
*   **API Pública:** Permitir que otras empresas generen QRs masivamente vía API.
*   **Webhooks:** Notificar al cliente cuando un QR específico es escaneado (ej: para automatizaciones en Zapier).

---

## 6. Instrucciones para la nueva sesión de IA
Copia el contenido de este archivo en el primer prompt de tu nueva sesión de Antigravity / Gemini con el siguiente mensaje:

> *"Actúa como Lead Architect. Vamos a construir un SaaS de Códigos QR Dinámicos desde cero. Lee este Master Plan a continuación que define el stack, la arquitectura y los modelos de datos. Inicializa el proyecto NestJS + React Vite siguiendo estrictamente estas pautas, crea el `schema.prisma` base y propón el primer paso de ejecución."*
