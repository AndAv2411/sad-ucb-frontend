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
| Estado de servidor | TanStack Query (`@tanstack/vue-query`) |
| Formularios | `@primevue/forms` (4.5.x) + Zod |
| Tests | Vitest + `@vue/test-utils` + `@vitest/coverage-v8` |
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
| `npm run test:unit` | Tests con Vitest (`-- --run` para una sola pasada, sin watch) |
| `npm run test:coverage` | Tests + reporte de cobertura (texto en consola + HTML en `coverage/`) |
| `npm run type-check` | `vue-tsc` |
| `npm run lint` | oxlint + ESLint con `--fix` |
| `npm run format` | Prettier sobre `src/` |

## Tests

Unit + component con Vitest, **208 tests** (sin E2E por ahora — ver `NEXT_STEPS.md`, decisión F1c).
Cada módulo de lógica (`lib/`, `schemas/`, `stores/`, `composables/`, `api/`) tiene su
`__tests__/*.spec.ts` al lado. Las vistas todavía no se testean sistemáticamente — cambian mucho
sprint a sprint; se testean los componentes y las funciones puras que extraen su lógica.

`src/test/setup.ts` mockea lo que jsdom no trae (`matchMedia`, `URL.createObjectURL`), registra el
plugin de PrimeVue global (sus componentes leen `$primevue` al renderizar) y limpia
`localStorage`/clases del `<html>` antes de cada test. `vitest.config.ts` tiene `clearMocks: true`
— indispensable al usar `vi.mock`, si no las llamadas se acumulan entre tests del mismo archivo.

Los tests de `api/` verifican **cómo se arma cada request** (ruta, query params, body): fijan el
contrato con el backend para que una refactorización no pierda un parámetro por el camino.

## Estructura

```
src/
├── api/            Cliente HTTP y llamadas al backend
│   ├── http.ts       Instancia axios: adjunta el JWT, refresca 1 vez ante 401
│   │                 (el refresh es rotativo), normaliza errores ProblemDetail
│   ├── session.ts    Almacenamiento de tokens (localStorage), sin dependencias
│   ├── descargas.ts  Descarga de archivos con header Authorization (fetch → Blob)
│   ├── auth.ts / dashboard.ts / notificaciones.ts   Sesión, panel, notificaciones
│   ├── proyectos.ts / invitaciones.ts               Proyectos, equipo, invitaciones
│   ├── fases.ts      Índice de fases y máquina de estados (preparar/aprobar/observar)
│   ├── evidencias.ts Subida genérica de archivos por sub-fase
│   └── entornoExterno.ts  Contenido de la sub-fase 1.1
├── assets/
│   ├── theme.ts      Preset de PrimeVue (definePreset sobre Aura): color, superficies, radios
│   └── main.css       Integración Tailwind v4 + PrimeVue (capas), fuente, transiciones
├── components/     Reutilizables: PageHeader, QueryState, EstadoFaseTag, TopProgressBar…
│   ├── fase/         EncabezadoFase (máquina de estados), EntornoExternoForm, SubidaEvidencias
│   └── proyecto/     PanelEquipo, FormInvitacion
├── composables/    Un módulo por recurso: useProyectos, useFases, useInvitaciones,
│   │               useEvidencias, useEntornoExterno, useDashboard, useNotificaciones
│   ├── usePermisos.ts     RBAC dinámico (el rol depende del proyecto)
│   └── useTema.ts         Modo claro/oscuro (clase `.app-dark`, persistido)
├── lib/            Helpers transversales sin dependencia del framework
│   ├── errores.ts    mensajeError / mostrarError (toast) / erroresPorCampo
│   ├── toast.ts      Toast accesible fuera de componentes (interceptores, stores)
│   ├── fecha.ts       Formateo con Intl + America/La_Paz (los LocalDate no se convierten)
│   ├── fases.ts       Reglas puras de la máquina de estados + qué contenido tiene cada sub-fase
│   ├── formato.ts     Tamaños de archivo y montos
│   ├── query.ts       queryClient de TanStack Query
│   └── progreso.ts    Estado de "navegando" para la barra de progreso
├── layouts/        AppLayout (con sesión) y BlankLayout (auth)
├── router/         Rutas + guard (sesión, soloSuperadmin)
├── schemas/        Esquemas Zod de formularios (espejo de los *Request del backend)
├── stores/
│   └── auth.ts      Store Pinia de sesión y perfil
├── test/
│   └── setup.ts      setupFiles de Vitest: mocks de jsdom, limpieza entre tests
├── types/
│   ├── api.ts        ProblemDetail, Page<T>
│   └── domain.ts     Enums del dominio: roles, estados de fase, catálogo de 11 sub-fases
└── views/          Una carpeta por área (auth, dashboard, perfil, notificaciones,
                    proyectos, fases, usuarios, diccionario)
```

Conectados de verdad: auth, panel, perfil, notificaciones, **proyectos** (listar, crear, detalle con
el índice de las 11 sub-fases y el equipo), **fases** (máquina de estados para las 11; contenido
propio en 1.1, subida de archivos en 3.1/3.2/5.1) y **usuarios** (CRUD completo, solo SUPERADMIN;
la UI impide que uno se quite el acceso a sí mismo — ver `lib/usuarios.ts`). La vista de
`diccionario` sigue siendo un **placeholder** (`ViewPendiente`) con una nota de qué endpoints cubre.

Las sub-fases sin pantalla propia todavía muestran el encabezado de aprobación —que sí funciona— y un
aviso; qué contenido corresponde a cada `codigo` se decide en `lib/fases.ts`.

Cada módulo de lógica (`lib/`, `schemas/`, `stores/`, `composables/`, `api/`) tiene sus tests en un
`__tests__/` al lado — ver la sección "Tests" más arriba.

## Convenciones

- **Idioma español** en dominio, UI y nombres de variables que reflejen el negocio
  (el backend está en español). Ver `CLAUDE.md`.
- La forma exacta de request/response de la API es la de `http://localhost:8080/v3/api-docs`
  — los tipos en `src/api/*` y `src/types/domain.ts` son la mejor aproximación a partir
  de `HANDOFF.md`; confirmarlos contra el OpenAPI real al implementar cada pantalla.
- Endpoints de IA (`sugerencias-ia`, `candidatos-ia`) **todavía no existen** en el backend:
  las pantallas 4.2 y 4.3 deben funcionar sin ellos.
