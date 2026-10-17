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

El backend debe estar corriendo en `http://localhost:8080`, **en el perfil `dev`**. Cómo
levantarlo está en el `README.md` del backend, incluida la variante para PowerShell (ahí el
argumento `-Dspring-boot.run.profiles=dev` va entre comillas, o falla). El puerto 5173 ya está
permitido por el CORS del backend. Usuario ADMINISTRADOR de arranque: `admin@ucb.edu.bo` /
`admin123`.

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

## Integración continua

`.github/workflows/ci.yaml` corre en cada push y PR a `main`, con Node 24: `npm ci`, oxlint y ESLint
**sin `--fix`** (los scripts `lint:*` corrigen en silencio, que en CI escondería el problema),
`vue-tsc`, los tests de Vitest y el build de producción. No necesita backend: la API está mockeada en
los tests. El ensayo del ciclo completo sí lo necesita, y por eso queda fuera de la CI.

## Tests

Unit + component con Vitest, **870 tests** (sin E2E por ahora — ver `NEXT_STEPS.md`, decisión F1c).
Sí hay un **ensayo del ciclo completo contra el backend real**, `tests/integracion/ensayo-ciclo.mjs`, con 125
comprobaciones: no es E2E de navegador, es la API de punta a punta con dos usuarios y roles reales.
Cada módulo de lógica (`lib/`, `schemas/`, `stores/`, `composables/`, `api/`) tiene su
`__tests__/*.spec.ts` al lado. Las vistas todavía no se testean sistemáticamente — cambian mucho
sprint a sprint; se testean los componentes y las funciones puras que extraen su lógica.

`tests/unitarias/setup.ts` mockea lo que jsdom no trae (`matchMedia`, `URL.createObjectURL`), registra el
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
│   │                 (el refresh es rotativo), normaliza errores ProblemDetail.
│   │                 Dos topes de tiempo: 30 s general y 5 min para archivos
│   ├── session.ts    Almacenamiento de tokens (localStorage), sin dependencias
│   ├── descargas.ts  Descarga de archivos con header Authorization (fetch → Blob)
│   ├── auth.ts / dashboard.ts / notificaciones.ts   Sesión, panel, notificaciones
│   ├── proyectos.ts / invitaciones.ts / usuarios.ts  Proyectos, equipo, usuarios
│   ├── fases.ts      Índice de fases y máquina de estados (preparar/retirar/aprobar/observar)
│   ├── evidencias.ts Subida genérica de archivos por sub-fase
│   ├── ciclos.ts     Catálogo de ciclos de auditoría, por proyecto (3.1 y 3.2)
│   ├── riesgos.ts    Matriz de riesgos y mapa de calor (4.3)
│   ├── materialidad.ts / muestreo.ts / mpa.ts   Sub-fases 4.1, 4.2 y 5.2
│   ├── hallazgos.ts / evaluaciones.ts  Módulos del proyecto (no de una fase)
│   ├── diccionario.ts  Catálogo del sistema: plantillas, normativa y videos
│   ├── auditoria.ts  Bitácora del sistema (solo lectura)
│   └── entornoExterno.ts / naturalezaEntidad.ts / alcanceObjetivo.ts /
│       tiempoRecurso.ts    Contenido de las sub-fases 1.1, 1.2, 2.1 y 2.2
├── assets/
│   ├── theme.ts      Preset de PrimeVue (definePreset sobre Aura): color, superficies, radios
│   └── main.css       Integración Tailwind v4 + PrimeVue (capas), fuente, transiciones
├── components/     Reutilizables: PageHeader, QueryState, EstadoFaseTag, TopProgressBar,
│   │               AvisoSoloLectura (el cartel del administrador en proyectos ajenos)…
│   ├── esqueleto/    Placeholders de carga con la forma de lo que va a aparecer
│   ├── fase/         EncabezadoFase (máquina de estados), los formularios de contenido de
│   │                 las 11 sub-fases, MatrizRiesgos + MapaCalorRiesgos, MuestreoPanel
│   │                 (3 pasos), MpaPanel, SubidaEvidencias + EvidenciasPorCiclo (3.1/3.2)
│   │                 con DialogoSubirArchivo (descripción opcional), AvisoConflicto (409)
│   ├── proyecto/     PanelEquipo (miembros, cambio de rol, historial de invitaciones y
│   │                 cancelación de las pendientes),
│   │                 FormInvitacion, SelectorPeriodo, EditarProyecto, BorrarProyecto,
│   │                 PanelHallazgos, PanelEvaluaciones
│   ├── diccionario/  FormDocumento (alta), TarjetaDocumento (descarga o reproducción)
│   ├── usuario/      FormUsuario (alta y edición), DialogoPasswordTemporal (la contraseña
│   │                 generada, visible una sola vez)
│   └── perfil/       CambiarPassword
├── composables/    Un módulo por recurso: useProyectos, useFases, useInvitaciones,
│   │               useEvidencias, useUsuarios, useCiclos, useDashboard, useNotificaciones
│   │               y uno por formulario de contenido (useEntornoExterno, …)
│   ├── useCambiosSinGuardar.ts  Avisa antes de perder lo escrito (salir de la página,
│   │                      cambiar de paso en 4.2) y guarda lo pendiente antes de preparar
│   ├── useDebounce.ts     Retardo del texto de los buscadores (300 ms)
│   ├── usePermisos.ts     RBAC dinámico (el rol depende del proyecto). El ADMINISTRADOR
│   │                      ve todo pero no firma nada donde no es miembro
│   ├── useAuditoria.ts    Bitácora del sistema (solo lectura, sin mutaciones)
│   └── useTema.ts         Modo claro/oscuro (clase `.app-dark`, persistido)
├── lib/            Helpers transversales sin dependencia del framework
│   ├── errores.ts    mensajeError / mostrarError (toast) / erroresPorCampo
│   ├── toast.ts      Toast accesible fuera de componentes (interceptores, stores)
│   ├── fecha.ts       Formateo con Intl + America/La_Paz (los LocalDate no se convierten,
│   │                  ni al mostrarlos ni al sembrar un DatePicker — ver deFechaIso)
│   ├── fases.ts       Reglas puras de la máquina de estados + qué contenido tiene cada sub-fase
│   ├── periodo.ts     Período académico del proyecto (formato AAAA-N) y centinela SIN_PERIODO
│   ├── usuarios.ts    Reglas por fila de la pantalla de usuarios: no quitarse el acceso a
│   │                  uno mismo, y no restablecer la contraseña de una cuenta inactiva
│   ├── auditoria.ts   Traduce la bitácora a lenguaje corriente (acción + detalle JSON)
│   ├── proyectos.ts   Reglas de borrado de proyecto y de cambio de rol de un miembro
│   │                  (nadie cambia su propio rol: el backend también lo rechaza con 409)
│   ├── riesgo.ts      Bandas del mapa de calor (1-5 / 6-12 / 15-25) y grilla 5x5
│   ├── materialidad.ts  Cálculo en vivo; aísla la doble escala de porcentaje del contrato
│   ├── muestreo.ts    Mapeo de columnas del Excel; aísla la doble convención de índices
│   ├── diccionario.ts Enlaces seguros, videos incrustables y agrupación del catálogo
│   ├── formato.ts     Tamaños de archivo, montos y el separador decimal del navegador
│   ├── ciclos.ts      Ciclos de negocio de 3.1/3.2 con el estado de emparejamiento de cada uno
│   ├── mpa.ts         Textos de la confirmación al preparar la 5.2
│   ├── notificaciones.ts  Empareja una notificación con su invitación
│   ├── listaEditable.ts   Identidad estable de las filas que se editan en memoria
│   ├── objetivos.ts   Objetivos específicos de 2.1: texto (uno por línea) ⇄ lista
│   ├── escapeEnDialogos.ts  Que Escape cierre un diálogo aunque el foco esté en un Select
│   ├── query.ts       queryClient de TanStack Query
│   └── progreso.ts    Estado de "navegando" para la barra de progreso
├── layouts/        AppLayout (con sesión) y BlankLayout (login, registro y definir contraseña:
│                   pantallas sin navegación)
├── router/         Rutas + guard (sesión, soloAdministrador, contraseña temporal)
├── schemas/        Esquemas Zod de formularios (espejo de los *Request del backend)
│   └── limites.ts    Largos máximos que impone la BDD. El backend también los valida
│                     (400 nombrando el campo); acá avisan mientras se escribe
├── stores/
│   └── auth.ts      Store Pinia de sesión y perfil
├── test/
│   └── setup.ts      setupFiles de Vitest: mocks de jsdom, limpieza entre tests
├── types/
│   ├── api.ts        ProblemDetail, Page<T>
│   └── domain.ts     Enums del dominio: roles, estados de fase, catálogo de 11 sub-fases
└── views/          Una carpeta por área (auth, dashboard, perfil, notificaciones,
                    proyectos, fases, usuarios, diccionario, auditoria, error)
```

**Ya no queda ninguna pantalla en placeholder.** Están conectados de verdad: auth, panel, **perfil**
(con cambio de contraseña), notificaciones, **proyectos** (listar con búsqueda y filtros por estado y
período, crear, editar, borrar, y el detalle con el índice de las 11 sub-fases, el equipo —con
cambio de rol e historial de invitaciones—, los **hallazgos** y la **evaluación del equipo**), **fases** (máquina de estados y contenido propio en
**las 11**: formularios en 1.1/1.2/2.1/2.2, subida con ciclos en 3.1/3.2/5.1, materialidad en 4.1,
muestreo en 3 pasos en 4.2 —que sugiere el valor monetario desde la población cargada—, matriz de riesgos con mapa de calor en 4.3 y el panel del MPA en 5.2),
**usuarios** (CRUD completo con búsqueda, solo ADMINISTRADOR; la UI impide que uno se quite el acceso a
sí mismo — ver `lib/usuarios.ts`— y permite **restablecer la contraseña** de alguien, que es lo que
reemplaza al "olvidé mi contraseña" que no puede existir sin correo), el **diccionario** (listado agrupado, búsqueda, descarga de
documentos y reproducción de videos; alta y borrado solo para ADMINISTRADOR) y la **bitácora**
(registro del sistema, solo lectura, con filtros por autor, acción y fechas).

El `ADMINISTRADOR` entra a cualquier proyecto **solo a mirar**: si no es miembro, los formularios
salen deshabilitados y las acciones de la máquina de estados no se ofrecen (`usePermisos`,
`AvisoSoloLectura`). Espeja lo que aplica el backend, que responde 403 a toda escritura.

**Contraseña temporal.** Como no hay servicio de correo, no puede haber un "olvidé mi contraseña":
en su lugar, un administrador restablece la de otra persona desde la tabla de usuarios y le entrega
a mano la contraseña generada, que se muestra **una sola vez**. Quien la recibe entra con ella y no
puede ir a ninguna pantalla hasta definir una propia (`/definir-password` + guard del router). Igual
que arriba, es un espejo: el backend responde 403 a toda la API para esa cuenta salvo ver el perfil,
cambiar la contraseña y cerrar sesión.

El recorrido de planificación se puede completar de principio a fin. Qué contenido corresponde a
cada `codigo` se decide en `lib/fases.ts`.

Cada módulo de lógica (`lib/`, `schemas/`, `stores/`, `composables/`, `api/`) tiene sus tests en un
`__tests__/` al lado — ver la sección "Tests" más arriba.

## Convenciones

- **Idioma español** en dominio, UI y nombres de variables que reflejen el negocio
  (el backend está en español). Ver `CLAUDE.md`.
- La forma exacta de request/response de la API es la de `http://localhost:8080/v3/api-docs`
  (con el backend en el perfil `dev`: fuera de él no existe). Los tipos de `src/api/*` se
  escriben a mano y cada uno se confirmó contra el backend real al construir su pantalla; si
  se agrega un endpoint, hay que hacer lo mismo — no hay generación automática de tipos.
- Endpoints de IA (`sugerencias-ia`, `candidatos-ia`) **todavía no existen** en el backend:
  las pantallas 4.2 y 4.3 deben funcionar sin ellos.
