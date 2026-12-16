# SAD-UCB Frontend

Frontend del **Sistema de Auditoría Digital UCB (SAD-UCB)**: una SPA en la que estudiantes de Contaduría Pública
practican la **planificación** de una auditoría financiera en equipo, con las tres firmas de un encargo real
(preparado, revisado, aprobado) y un asistente de IA que sugiere riesgos, asuntos clave y procedimientos citando su
fuente. Consume el backend Spring Boot (`sad-ucb-backend`), que a su vez llama al servicio de IA (`sad-ucb-ia`).

Trabajo dirigido de Ingeniería de Sistemas — Universidad Católica Boliviana (UCB).

## Stack

| | |
|---|---|
| Framework | Vue 3 (`<script setup>` + TypeScript) |
| Build | Vite 8 |
| Router | Vue Router |
| Estado | Pinia (sesión) + TanStack Query (`@tanstack/vue-query`, estado de servidor) |
| UI | PrimeVue 4 con un preset propio sobre Aura (`src/assets/theme.ts`) + PrimeIcons |
| Utilidades CSS | Tailwind CSS 4 (`@tailwindcss/vite` + `tailwindcss-primeui`) |
| HTTP | axios (instancia con interceptores en `src/api/http.ts`) |
| Formularios | `@primevue/forms` (4.5.x) + Zod 4 |
| Tests | Vitest + `@vue/test-utils` + `@vitest/coverage-v8` |
| Lint/format | oxlint + ESLint + Prettier |

## Puesta en marcha

```bash
cp .env.example .env          # ajustar las variables si hace falta (ver abajo)
npm install
npm run dev                   # http://localhost:5173
```

El backend debe estar corriendo en `http://localhost:8080`, **en el perfil `dev`** (cómo levantarlo, en el
`README.md` del backend). `docker compose up -d` en el backend levanta también **draw.io** en `:8090`, el editor de
flujogramas de la 3.2. Para las sugerencias de la IA, el backend necesita además el servicio de IA (`README.md` de
`sad-ucb-ia`); sin él, todo lo demás funciona igual. Usuario ADMINISTRADOR de arranque: `admin@ucb.edu.bo` /
`admin123`.

### Variables (`.env.example`)

| Variable | Para qué |
|---|---|
| `VITE_API_BASE_URL` | Base de la API, con el prefijo `/api/v1` |
| `VITE_BACKEND_ORIGIN` | Origen del backend para el proxy de Vite, si la base es relativa |
| `VITE_GOOGLE_CLIENT_ID` | Client ID público de «Continuar con Google»; vacío, el botón no aparece |
| `VITE_DRAWIO_URL` | Editor de flujogramas de la 3.2; sin la variable, `http://localhost:8090` |
| `VITE_DOMINIOS_REGISTRO` | Dominios con que se crea una cuenta; sin la variable, `ucb.edu.bo` |
| `VITE_IA_HABILITADA` | `false` oculta los botones de sugerencias de la IA |
| `VITE_REGISTRO_CON_PASSWORD` | `true` vuelve a ofrecer el registro con correo y contraseña; sin la variable, las cuentas nuevas se crean con Google |

Son un espejo de lo que decide el backend: el que manda es él.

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

En Windows, desde PowerShell, `npm` a secas puede fallar con «no es una aplicación Win32 válida»: usar `npm.cmd`.

## Despliegue

`firebase.json` publica `dist/` en **Firebase Hosting** (reescritura a `index.html`, caché larga para `assets/`). El
build de un despliegue se hace con su modo de Vite (`vite build --mode <modo>`, que lee `.env.<modo>`; esos
archivos están fuera de git). La prueba piloto se publicó así, con el backend y la IA en un servidor propio.

Cómo desplegar los tres repositorios (en local y en Google Cloud, también desde cero en una cuenta nueva), operar el
servidor y entregarlo: [`MANUAL-DESPLIEGUE.md`](MANUAL-DESPLIEGUE.md). Los scripts están en [`scripts/`](scripts/README.md).

## Integración continua

`.github/workflows/ci.yaml` corre en cada push y PR a `main`, con Node 24: `npm ci`, oxlint y ESLint **sin `--fix`**
(`--max-warnings 0`), `vue-tsc`, los tests de Vitest y el build de producción. Corre en **UTC**: un test que
depende de la zona horaria y pasa en Bolivia puede fallar ahí, por eso conviene correr también
`TZ=UTC npx vitest run` antes de subir. No necesita backend: la API está simulada en los tests.

## Tests

Están **por tipo** en `tests/` (detalle en [`tests/README.md`](tests/README.md)):

| Carpeta | Qué hay |
|---|---|
| `tests/unitarias/` | **1447 tests** en 168 archivos `*.spec.ts` (Vitest, jsdom), con el mismo árbol que `src/`: la lógica pura de `lib/`, los esquemas, los clientes de la API (cómo se arma cada request) y los componentes y vistas montados con la API simulada. Un spec nuevo va ahí. |
| `tests/integracion/` | `ensayo-ciclo.mjs`: el ciclo completo de un proyecto contra el backend real, con varios usuarios y roles (196 comprobaciones). No es E2E de navegador. |
| `tests/regresion/` | Auditorías automáticas sobre las pantallas, en tema claro y oscuro: contraste WCAG AA, desbordes, teclado y movimiento. Tienen que dar cero. |
| `tests/usabilidad/` | Análisis de la prueba piloto con estudiantes (eficacia por tarea y puntaje SUS). |

`tests/unitarias/setup.ts` simula lo que jsdom no trae (`matchMedia`, `URL.createObjectURL`), registra PrimeVue y
limpia `localStorage` entre tests; `vitest.config.ts` tiene `clearMocks: true`. Hay además **guardas de
convenciones** (`invariantesDeFormulario.spec.ts`): todo campo con `id` o `aria-label`, `InputNumber` solo vía
`CampoNumero`, nada clickeable que no se alcance por teclado.

## Estructura

```
src/
├── api/            Un archivo por recurso del backend (proyectos, fases, riesgos, muestreo, asuntosClave,
│   │               programa, flujogramas, fraude, bancoPreguntas, sistema, actividad…)
│   ├── http.ts       Instancia axios: adjunta el JWT, renueva la sesión ante un 401 (el refresh es rotativo y
│   │                 se coordina entre pestañas), normaliza los errores ProblemDetail
│   ├── session.ts    Tokens en localStorage y aviso a las demás pestañas cuando la sesión cambia
│   └── descargas.ts  Descargas con el header Authorization (fetch → Blob)
├── assets/         theme.ts (preset de PrimeVue), estilo-marca.css (estilo propio), main.css (capas de Tailwind)
├── components/     Reutilizables (PageHeader, EstadoVacio, ErrorDeCarga, CampoNumero…) y por área:
│   ├── fase/         El contenido de las 12 sub-fases: fichas, cuestionarios y flujogramas por ciclo,
│   │                 materialidad, muestreo, matriz y mapa de calor de riesgos, factores de fraude, asuntos
│   │                 clave, MPA, programa de auditoría, las sugerencias de la IA y su justificación
│   ├── proyecto/     Equipo e invitaciones, independencia, hallazgos, evaluación con rúbrica, actividad
│   ├── ficha/        Fichas por apartados (1.1, 1.2, 2.1) con «Completo» marcado por una persona
│   ├── auth/, perfil/, usuario/, diccionario/, banco/, dashboard/, graficos/, archivos/, esqueleto/
├── composables/    Consultas y mutaciones de TanStack Query, una por recurso; usePermisos (RBAC por proyecto),
│                   useCambiosSinGuardar, useTema…
├── lib/            Lógica pura con tests: fases, fechas (lib/fecha.ts), materialidad, muestreo, riesgo,
│                   actividad (las frases de la bitácora), errores, proyectos (reglas de miembros y borrado)…
├── layouts/        AppLayout (con sesión) y BlankLayout (login, registro, definir contraseña)
├── router/         Rutas + guardas (sesión, soloAdministrador, contraseña temporal)
├── schemas/        Esquemas Zod de los formularios; limites.ts tiene los largos de columna de la base
├── stores/         auth.ts (sesión y perfil)
├── types/          ProblemDetail, Page<T> y los enums del dominio
└── views/          Una carpeta por área: auth, dashboard, proyectos (con su bitácora), fases, perfil,
                    notificaciones, usuarios, diccionario, banco de preguntas, auditoría, sistema, error
```

## Qué hace

- **Proyectos** con período, ciclos de negocio, equipo con roles por proyecto (socio, gerente, supervisor, senior,
  junior), invitaciones, declaración de independencia, hallazgos, evaluación del equipo y una **bitácora** de la
  actividad para todo el equipo.
- **Las 12 sub-fases** de la planificación en 5 fases, cada una con su contenido y la máquina de estados: por
  iniciar → en proceso → preparado → revisado (bloquea el contenido) → aprobado, con observaciones y retiro de
  revisión.
- **Asistente de IA** en la 4.3 (riesgos), la 5.1 (asuntos clave) y la 5.3 (procedimientos): cada sugerencia
  muestra su fuente, ninguna se guarda sola y aceptarla exige una justificación escrita. Hay un límite de consultas
  por proyecto, y el diálogo muestra cuántas quedan.
- **Administración** (solo ADMINISTRADOR): usuarios, diccionario y base de conocimientos de la IA, banco de
  preguntas de la 3.1, bitácora del sistema y **Estado del sistema** (salud de los servicios y errores con un código
  de referencia).
- **Cuentas.** Se entra con contraseña o con Google; las cuentas nuevas se crean con Google y un correo institucional.
  Como no hay servicio de correo, no existe «olvidé mi contraseña»: un administrador genera una contraseña temporal
  (se muestra una sola vez) y quien la recibe tiene que definir una propia antes de seguir.

El `ADMINISTRADOR` entra a cualquier proyecto **solo a mirar**: si no es miembro, los formularios salen
deshabilitados y las firmas no se ofrecen (`usePermisos`, `AvisoSoloLectura`). El backend aplica lo mismo, y la
interfaz solo lo refleja.

## Convenciones

- **Español neutro** en el dominio, la interfaz y los nombres de negocio (el backend también está en español).
- La forma exacta de request/response es la de `http://localhost:8080/v3/api-docs` (solo con el backend en el perfil
  `dev`). Los tipos de `src/api/*` se escriben a mano y se confirman contra el backend real.
- Fechas `LocalDate` del backend: nunca con `new Date(texto)` (se corren un día en UTC-4), siempre con `lib/fecha.ts`.
- Bloqueo optimista: cada formulario manda la `version` que recibió; un 409 se resuelve recargando.
- Contraste WCAG AA en los dos temas y animaciones de 300 ms como máximo, neutralizadas con
  `prefers-reduced-motion`.
