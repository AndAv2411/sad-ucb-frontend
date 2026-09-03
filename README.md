# SAD-UCB Frontend

Frontend del **Sistema de Auditoría Digital UCB**. SPA que consume el backend Spring Boot
(repo separado, ver `CLAUDE.md`).

## Stack

| | |
|---|---|
| Framework | Vue 3 (`<script setup>` + TypeScript) |
| Build | Vite 8 |
| Router | Vue Router |
| Estado | Pinia |
| UI | PrimeVue 4 (tema Aura) + PrimeIcons |
| Utilidades CSS | Tailwind CSS 4 (`@tailwindcss/vite` + `tailwindcss-primeui`) |
| HTTP | axios (instancia con interceptores en `src/api/http.ts`) |
| Tests | Vitest |
| Lint/format | oxlint + ESLint + Prettier |

## Puesta en marcha

```bash
cp .env.example .env          # ajustar VITE_API_BASE_URL si hace falta
npm install
npm run dev                   # http://localhost:5173
```

El backend debe estar corriendo en `http://localhost:8080` (ver `CLAUDE.md` →
"Cómo levantar el backend en local"). El puerto 5173 ya está permitido por el CORS
del backend. Usuario SUPERADMIN de arranque: `admin@ucb.edu.bo` / `admin123`.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo (puerto fijo 5173) |
| `npm run build` | `type-check` + build de producción a `dist/` |
| `npm run preview` | Sirve el build |
| `npm run test:unit` | Tests con Vitest |
| `npm run type-check` | `vue-tsc` |
| `npm run lint` | oxlint + ESLint con `--fix` |
| `npm run format` | Prettier sobre `src/` |

## Estructura

```
src/
├── api/            Cliente HTTP y llamadas al backend
│   ├── http.ts       Instancia axios: adjunta el JWT, refresca 1 vez ante 401
│   │                 (el refresh es rotativo), normaliza errores ProblemDetail
│   ├── session.ts    Almacenamiento de tokens (localStorage), sin dependencias
│   ├── descargas.ts  Descarga de archivos con header Authorization (fetch → Blob)
│   ├── auth.ts        /auth/login|register|refresh|logout|me
│   └── dashboard.ts   /dashboard
├── components/     Componentes reutilizables (PageHeader, ViewPendiente…)
├── composables/
│   └── usePermisos.ts  Helper de RBAC dinámico (el rol depende del proyecto)
├── layouts/        AppLayout (con sesión) y BlankLayout (auth)
├── router/         Rutas + guard (sesión, soloSuperadmin)
├── stores/
│   └── auth.ts      Store Pinia de sesión y perfil
├── types/
│   ├── api.ts        ProblemDetail, Page<T>
│   └── domain.ts     Enums del dominio: roles, estados de fase, catálogo de 11 sub-fases
└── views/          Una carpeta por área (auth, dashboard, proyectos, usuarios, diccionario)
```

Las vistas de `proyectos`, `usuarios` y `diccionario` son **placeholders**
(`ViewPendiente`) con una nota de qué endpoints del backend cubren. Auth y dashboard
sí están conectados.

## Convenciones

- **Idioma español** en dominio, UI y nombres de variables que reflejen el negocio
  (el backend está en español). Ver `CLAUDE.md`.
- La forma exacta de request/response de la API es la de `http://localhost:8080/v3/api-docs`
  — los tipos en `src/api/*` y `src/types/domain.ts` son la mejor aproximación a partir
  de `HANDOFF.md`; confirmarlos contra el OpenAPI real al implementar cada pantalla.
- Endpoints de IA (`sugerencias-ia`, `candidatos-ia`) **todavía no existen** en el backend:
  las pantallas 4.2 y 4.3 deben funcionar sin ellos.
