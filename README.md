# 📊 Panel de Gestión Personal

App web para gestión de gastos, tiempos y rutina diaria — construida con Next.js, Tailwind CSS y Supabase.

## Stack
- **Frontend**: Next.js 15 + TypeScript + Tailwind CSS
- **Backend/DB**: Supabase (PostgreSQL)
- **Deploy**: Vercel

## Módulos
| Módulo | Descripción |
|---|---|
| ☀️ Mi Rutina | Horario diario personalizado (Lun-Jue / Viernes / Fin de semana) |
| 🪙 Gastos Personal | Registro de ingresos y gastos personales |
| 🏪 Gastos Negocio | Registro de movimientos de tu empresa |
| 🕐 Tiempos Personal | Tareas personales con Matriz de Eisenhower |
| 📅 Tiempos Negocio | Tareas de negocio con Matriz de Eisenhower |

## Setup local

```bash
# 1. Instalar dependencias
npm install

# 2. Copiar variables de entorno
cp .env.example .env.local
# Llenar con tus credenciales de Supabase

# 3. Ejecutar en desarrollo
npm run dev
```

## Variables de entorno

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

## Base de datos

Ejecutar `supabase/migrations/001_initial_schema.sql` en el SQL Editor de Supabase.
