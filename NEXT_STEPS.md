# NEXT_STEPS — Estado del desarrollo del frontend SAD-UCB

> **Propósito de este archivo.** Claude Code no recuerda sesiones anteriores. Este archivo es la
> memoria del proyecto **frontend** entre sesiones: qué está hecho, qué sigue, en qué orden, y qué
> decisiones se tomaron sobre la marcha. Es el equivalente del `NEXT_STEPS.md` del backend.
>
> **Actualízalo al final de cada sesión de trabajo.** Cuesta dos minutos y evita perder media hora
> reconstruyendo contexto la próxima vez.
>
> Contexto de dominio y contrato de API: `CLAUDE.md` (este repo) + `HANDOFF.md` y `NEXT_STEPS.md`
> del backend (`C:\Users\andre\OneDrive\Documentos\GitHub\sad-ucb-backend`). **Fuente de verdad del
> contrato real:** `http://localhost:8080/v3/api-docs` con el backend corriendo.
>
> **`GUIA_FRONTEND.md`** (raíz, generada del código del backend el 2026-09-03) es el mapa
> pantalla→endpoint al detalle — la referencia principal al implementar cada vista.
> **`docs/mockups-canvas.md`** tiene el texto de las 22 pantallas; el diseño visual está en el
> [canvas de mockups](https://claude.ai/code/artifact/7b2bafde-03d7-4a13-a6b7-8e58d14eec11).

---

## Estado actual

**Última actualización:** 3 de septiembre de 2026
**Sprint activo:** F1 casi terminado (falta la verificación manual del usuario en el navegador).
Próximo: Sprint FV.
**Backend:** Sprints 0–7B completos + Sprint 8 parcial (Docker/CI/CORS) + **módulo de invitaciones**
(nuevo, ver `GUIA_FRONTEND.md` §3.2). Sin IA, sin deploy real. Corre en local con
`docker compose up -d` + `mvn spring-boot:run -Dspring-boot.run.profiles=dev`.

### Completado

- [x] **Sprint F0 — Scaffolding** (ver `README.md` para la estructura completa)
  - [x] Vue 3 + TypeScript + Vite 8, generado con `create-vue`
  - [x] Vue Router (rutas + guard de sesión + guard `soloSuperadmin`)
  - [x] Pinia (`stores/auth.ts`: login, registro, logout, rehidratación de perfil)
  - [x] PrimeVue 4 (tema Aura, `cssLayer` para convivir con Tailwind, locale base en español)
  - [x] Tailwind CSS 4 (`@tailwindcss/vite` + `tailwindcss-primeui`)
  - [x] `api/http.ts` — instancia axios: adjunta el `Bearer`, **refresca el token una sola vez ante
        un 401 respetando la rotación del refresh** (guarda el par nuevo, deduplica refresh
        concurrente), `normalizarError()` a partir del `ProblemDetail` RFC 7807
  - [x] `api/session.ts` — tokens en `localStorage`, sin dependencias (usable desde el interceptor)
  - [x] `api/descargas.ts` — `descargarArchivo()`: `fetch` con header → `Blob` → link invisible
        (obligatorio por el header `Authorization`, ver `CLAUDE.md`)
  - [x] `types/domain.ts` — enums del dominio: roles (`esRevisor`/`esOperativo`), estados de fase
        con etiquetas (`null` → "Por iniciar"), catálogo de las **11 sub-fases** (espejo de
        `FaseCatalogo.java`), `ContextoEvidencia` (MAYÚSCULAS, como la API), `Moneda`,
        `TipoEntregable`, `ManejoRiesgo`, `NivelRiesgo`, `TipoElementoMuestra`, `CategoriaDiccionario`,
        `EstadoInvitacion`, whitelist de MIME
  - [x] `composables/usePermisos.ts` — helper de RBAC dinámico (rol por proyecto, bypass SUPERADMIN)
  - [x] Pantallas conectadas de verdad: **login, registro, dashboard** (`GET /dashboard`)
  - [x] Placeholders con nota de sus endpoints: proyectos, proyecto detalle, usuarios, diccionario
  - [x] `type-check`, `build` de producción y `test:unit` (3 tests) en verde; dev server levanta en :5173
  - [x] **Ajustes tras `GUIA_FRONTEND.md` (2026-09-03):** `/auth/register` no auto-loguea (no
        devuelve tokens) → el store hace `login()` después; `/auth/login` no trae el usuario → siempre
        `GET /auth/me`; `dashboard.notificacionesNoLeidas` es un **conteo**, no una lista;
        `ContextoEvidencia` pasado a MAYÚSCULAS
  - [ ] **Commit inicial pendiente** (todo staged, sin commitear — esperando visto bueno del usuario)

### En curso

Nada todavía. Próximo: Sprint F1.

### Decisiones resueltas (ver tabla más abajo)

1. **Mockups** — ✅ recibidos (2026-09-03): canvas de 22 pantallas con notas de backend, más
   `GUIA_FRONTEND.md` (mapa pantalla→endpoint). Seguir esos, ya están alineados al backend real.
2. **Estrategia** — *vertical slice* primero (Sprint FV), después rellenar módulo por módulo.
3. **Data-fetching** — **TanStack Query** (`@tanstack/vue-query`).
4. **Formularios** — **`@primevue/forms` + Zod**.

### Bloqueos activos

- Ninguno. Para empezar F1: levantar el backend y tener `GUIA_FRONTEND.md` a mano.

### Inventario de pantallas (canvas de mockups ↔ figuras de tesis)

| Página del canvas | Pantallas |
|---|---|
| Autenticación | 13 Login · 14 Registro |
| Dashboard y proyecto | 15 Dashboard · 20 Dashboard superadmin · 16 Nuevo proyecto · 17 Página del proyecto · 19 Lista de proyectos · 18 Diccionario |
| Fase 1–2 | 21 Entorno externo · 22 Naturaleza entidad · 23 Alcance y objetivos · 24 Tiempo y recursos |
| Fase 3 | 25 Cuestionarios CI · 26 Flujogramas · ~~28 Preguntas CI (retirada, sin backend)~~ |
| Fase 4 | 29 Materialidad · 30 Evaluación de riesgos · 32 Muestreo carga · 32b Población importada · 33 Configuración · 34 Resultado |
| Fase 5 y admin | 31 MPA · 27 Gestión de usuarios |

Notas de diseño que ya vienen resueltas en el canvas: nav = Dashboard · Diccionario · Perfil
(+ Usuarios para SUPERADMIN); "Nuevo hallazgo" y "Salir del proyecto" viven en la pantalla del
proyecto (17); "Entregables" y "Estructura de propiedad" que el mockup viejo mostraba como listas
son en realidad enum fijo / texto libre respectivamente; los botones de IA van atenuados con
"Próximamente — Sprint de IA".

---

## Convenciones transversales (establecer en F1, mantener siempre)

| Tema | Decisión / pendiente |
|---|---|
| **Idioma** | Español en dominio, UI y nombres de variables de negocio (el backend es español). Ver `CLAUDE.md`. |
| **Contrato de API** | No inventar shapes. Confirmar contra `/v3/api-docs`. Cuando el backend esté corriendo, evaluar generar un cliente/tipos desde el OpenAPI (`openapi-typescript`) en vez de escribir los tipos a mano. |
| **Estado de servidor** | **TanStack Query** (`@tanstack/vue-query`). Un `queryClient` global en `main.ts`; `queryKey` por recurso (`['proyectos']`, `['proyecto', id]`, `['fases', proyectoId]`, ...). Mutaciones invalidan las keys afectadas. Los `api/*.ts` siguen siendo funciones planas que devuelven promesas; los composables `useXxxQuery`/`useXxxMutation` los envuelven. |
| **Formularios** | **`@primevue/forms`** (`<Form>` + `resolver`) con **Zod**. Un esquema Zod por formulario en `src/schemas/`, reutilizado como tipo (`z.infer`) y como validación. Errores del backend (`ProblemDetail.errors`) se inyectan al estado del `<Form>` además de la validación de cliente. |
| **Errores de API** | Todo error es `ProblemDetail`. `normalizarError()` ya existe. Falta: un helper que muestre `detail` como `Toast` (errores generales) y mapee `errors` por campo (errores de formulario). |
| **Estados de carga/vacío/error** | TanStack Query da `isPending`/`isError`/`data`; un componente `<QueryState :query>` con slots para no repetir spinner/mensaje/empty en cada vista. Pendiente crear en F1. |
| **Fechas** | El backend manda `TIMESTAMPTZ` en UTC. El frontend convierte a `America/La_Paz` para mostrar. Elegir approach (Intl nativo vs. date-fns vs. dayjs) en F1. |
| **Permisos** | `usePermisos(rolEnProyecto)` para todo lo project-scoped. El rol sale de `GET /proyectos/{id}` o de la lista de miembros, **no** del perfil global. `SUPERADMIN` hace bypass. |
| **Sumar gente a un proyecto** | Vía **invitaciones** (`POST /proyectos/{id}/invitaciones` con `{email, rol}`), no agregado directo — el frontend no puede resolver `usuarioId` (`GET /usuarios` es solo SUPERADMIN). El invitado ve la invitación en el dashboard y la acepta/rechaza (`POST /invitaciones/{id}/aceptar|rechazar`). `GET /invitaciones` = mías pendientes; `GET /proyectos/{id}/invitaciones` = las del proyecto. La tarjeta de invitación del dashboard hay que **cruzarla a mano**: `GET /notificaciones` es solo texto, sin id de invitación. Ver `GUIA_FRONTEND.md` §3.2. |
| **Progreso %** | `GET /proyectos/{id}/fases` trae `progresoPorcentaje` por fase padre. Hoy es un **placeholder fijo** en el backend (cálculo real = deuda técnica). Definición pretendida: `% de sub-fases con estado != null` (contenido cargado, no aprobado) — un padre puede estar 100% y "En revisión" a la vez. No hay estado agregado por fase padre; si se muestra uno, es criterio del front (ej. la sub-fase más avanzada). |
| **Máquina de estados de fase** | `null`→`PREPARADO` (operativo) · `PREPARADO`→`APROBADO` (revisor, **terminal**) · `PREPARADO`→`OBSERVADO` (revisor, comentario obligatorio) · `OBSERVADO`→`PREPARADO` (operativo). **No hay desbloqueo secuencial.** Fase `APROBADO` = solo lectura (deshabilitar todos los `PUT`/subidas → el backend responde 409). |
| **Bloqueo optimista** | Las 4 tablas de contenido de fases 1–2 y `riesgo` tienen `@Version`. Un `PUT` sobre datos desactualizados → 409. Manejar con un mensaje claro ("alguien más modificó esto, recargá"). |
| **IA** | Los endpoints `sugerencias-ia` y `candidatos-ia` **no existen todavía**. Los botones se muestran deshabilitados con tooltip ("Disponible próximamente"), el flujo manual funciona completo sin ellos. |
| **i18n** | Por ahora español hardcodeado (no `vue-i18n`) salvo que se decida lo contrario. |
| **Estructura** | Una carpeta por área bajo `views/` y bajo `api/`. Componentes de dominio en `components/<area>/`. |

---

## Plan de trabajo (sprints ordenados por dependencia)

> Cada sprint deja la app compilando, con tests y verificada manualmente contra el backend real
> corriendo en local — mismo criterio que el backend. No pasar al siguiente con algo a medio hacer.

Estrategia elegida (2026-09-01): **vertical slice primero** (Sprint FV), después rellenar módulo por
módulo. Después de FV hay algo demostrable de punta a punta para el Dr. Mendoza.

| Sprint | Contenido | Depende de | Estado |
|---|---|---|---|
| **F0** | Scaffolding, routing, auth store, cliente HTTP, tema | — | ✅ Completado |
| **F1** | Auth completa, shell, fundaciones (TanStack Query, `@primevue/forms`+Zod, errores, fechas) | F0 | ⬜ Próximo |
| **FV** | **Vertical slice**: crear proyecto (mínimo) → índice de fases → 1 formulario de sub-fase → subir evidencia → preparar/aprobar/observar | F1 | ⬜ |
| **F2** | Usuarios (SUPERADMIN) — consolidar patrón tabla + formulario + confirm | F1 | ⬜ |
| **F3** | Proyectos completo: edición, borrado, gestión de miembros, validaciones | FV | ⬜ |
| **F4** | Fases completo: historial, notificaciones (página + campana), progreso % | FV | ⬜ |
| **F5** | Contenido fases 1–2 restante (4 formularios), evidencias, ciclos, fases 3.1/3.2 | FV, F4 | ⬜ |
| **F6** | Materialidad (4.1) + matriz de riesgos y mapa de calor (4.3) | F5 | ⬜ |
| **F7** | Muestreo (4.2) — el flujo más complejo | F6 | ⬜ |
| **F8** | MPA (5.1/5.2), hallazgos, diccionario, evaluación | F4, F5 | ⬜ |
| **F9** | Pulido: dark mode, responsive, accesibilidad, tests, build/deploy | todos | ⬜ |

---

### Sprint F1 — Autenticación completa, shell y fundaciones

**Objetivo:** dejar la sesión sólida de punta a punta y los patrones transversales listos para que
los sprints siguientes solo consuman endpoints. **Primero levantar el backend** y confirmar shapes.

- [x] **`@tanstack/vue-query`**: `queryClient` en `src/lib/query.ts` (no reintenta 4xx, 1 retry en
      5xx/red), `VueQueryPlugin` en `main.ts`. `DashboardView` refactorizado con `useDashboard()`
- [x] **`@primevue/forms` (4.5, no 5.x) + `zod` 4**. `src/schemas/auth.ts`. Login y registro con
      `<Form :resolver="zodResolver(...)">`. Import del resolver: `@primevue/forms/resolvers/zod`
- [x] Helpers de error: `src/lib/errores.ts` (`mensajeError`, `mostrarError` → toast,
      `erroresPorCampo`) + `normalizarError` mejorado (parsea el `detail` concatenado del backend
      `"campo: msg; campo2: msg2"`, mensajes por status, body de error tipo blob). Toast singleton en
      `src/lib/toast.ts` (registrado por `App.vue`)
- [x] `<QueryState :query>` (`src/components/QueryState.vue`) con slots loading/error/empty/default
- [x] **Sesión expirada**: interceptor → `notificarSesionExpirada()` → store pone `sesionExpiro`,
      toast; `App.vue` observa y redirige a login con `?redirect=`
- [x] **Fechas**: `src/lib/fecha.ts` — `formatearFecha`/`formatearFechaHora` con `Intl` +
      `America/La_Paz` (sin dependencia), `aFechaIso` para enviar `DATE`
- [x] **Perfil** (`/perfil`): datos de `auth.usuario` + rol. Sin cambio de contraseña (el backend no
      tiene endpoint)
- [x] Shell responsive: `Drawer` de PrimeVue en móvil (`< md`), nav completo en desktop
- [x] **Campana de notificaciones** (`NotificacionesBell` + `OverlayBadge`), cuenta de
      `dashboard.notificacionesNoLeidas`; `/notificaciones` con lista + marcar leída
      (`useNotificaciones`, `useMarcarLeida`)
- [x] **Dark mode**: `src/composables/useTema.ts` (clase `.app-dark`, persistido, `aplicarTemaGuardado()`
      en `main.ts` antes de montar para evitar flash), toggle en `AppLayout` y `BlankLayout`
- [x] Tests (13/13): guard de router (5), interceptor de refresh (3: un solo refresh, dedupe
      concurrente, refresh fallido notifica), `normalizarError` (2), dominio (3)
- [x] **Bug encontrado y corregido:** `authStore.autenticado = computed(() => haySesion() && usuario.value !== null)`
      nunca se recalculaba al iniciar sesión — si `haySesion()` daba `false` primero, el `&&`
      cortaba antes de leer `usuario.value` (la única dep reactiva). Se invirtió el orden
- [ ] Verificación manual del usuario en el navegador: login con `admin@ucb.edu.bo` / `admin123`,
      recarga mantiene sesión, dark mode, logout, registro. (Backend `UP`, CORS 5173 OK,
      `npm run dev` → http://localhost:5173)

**F1b — base de diseño mínima (hecho 2026-09-03):** para que FV y el resto se vean profesionales sin
un rediseño al final. NO se cambió de librería (PrimeVue 4 ya es capaz).

- [x] **Preset de Aura personalizado** (`src/assets/theme.ts`, `definePreset`): color primario azul
      (familia del `#1656c9` de los mockups), superficies `slate`, radios y focus ring contenidos.
      Wireado en `main.ts` (reemplaza a `Aura` pelado)
- [x] **Tipografía**: `@fontsource-variable/inter` (self-hosted, offline), `--font-sans` en el
      `@theme` de Tailwind + `body`
- [x] **Transiciones de ruta**: `<Transition name="ruta" mode="out-in">` en ambos layouts, con
      `prefers-reduced-motion`
- [x] **Barra de progreso superior** (`TopProgressBar.vue`): se activa al navegar (`lib/progreso.ts`
      + hooks del router) o cuando hay queries en vuelo (`useIsFetching`)
- [x] **Patrón de formulario de referencia**: label de texto plano arriba del campo (no `IftaLabel`
      — daba solapamiento, ver tabla de decisiones) en login/registro — es el molde que copian los
      formularios de FV en adelante
- [x] Scrollbars finas acordes al tema; `body` con fondo/tinta del tema
- [x] `@custom-variant dark (&:where(.app-dark, .app-dark *))` — el toggle de tema controla
      `dark:*` de Tailwind (antes solo respondía a la preferencia del SO)
- [x] `type-check` + `build` + lint en verde

**Para F9 (pulido real, sobre la app terminada):** skeletons de carga, micro-interacciones,
ilustraciones de estado vacío, auditoría responsive y de dark mode, transiciones de lista.

**F1c — cobertura de pruebas unitarias (hecho 2026-09-03):** a pedido del usuario, pensando en el
requisito de pruebas unitarias de la defensa de tesis. Resuelve la pregunta abierta 7 (nivel de
tests): **unit + component con Vitest**, sin E2E por ahora.

- [x] `@vitest/coverage-v8` + `npm run test:coverage` (reporte texto + HTML en `coverage/`)
- [x] `src/test/setup.ts` (`setupFiles` en `vitest.config.ts`): mockea `matchMedia` y
      `URL.createObjectURL` (jsdom no las trae), limpia `localStorage`/clases del `<html>` entre tests
- [x] `clearMocks: true` en `vitest.config.ts` — sin esto los mocks de `vi.mock` acumulaban llamadas
      entre tests de un mismo archivo (bug real que hizo fallar el primer test de la store)
- [x] Tests nuevos: `lib/fecha` (formateo + zona horaria), `schemas/auth` (las reglas de contraseña
      pedidas por el usuario: 8–100, 1 letra, 1 número, confirmación), `api/session` (ciclo de vida
      de tokens), `lib/errores`, `stores/auth` (login/registro/logout/restaurar +
      **test de regresión** para el bug de `autenticado` no reactivo), `composables/useTema`,
      `components/QueryState`, `types/domain` (ampliado)
- [x] **63/63 tests pasando** (eran 13). `type-check` + `build` + lint en verde
- [x] Cobertura: alta en la capa de lógica (`lib/fecha` 100%, `types/domain` 100%, `stores/auth` 91%,
      `components/QueryState` 93%, `composables/useTema` 92%, `api/http` 88%) — bajo, a propósito,
      en vistas/layouts todavía no estabilizados (crecen con FV y los sprints siguientes)

---

### Sprint FV — Vertical slice (camino demostrable de punta a punta)

**Objetivo:** un solo recorrido completo funcionando contra el backend real, para mostrarle avance
al Dr. Mendoza antes de rellenar los módulos. **No busca cobertura**: hace lo mínimo de cada pieza.
Referencia: `GUIA_FRONTEND.md` (Figuras 16, 17, 21, 25) + `docs/mockups-canvas.md`.

- [ ] `api/proyectos.ts` + `api/fases.ts` + `api/contenido.ts` + `api/evidencias.ts` +
      `api/invitaciones.ts` (solo lo que usa este recorrido)
- [ ] **Crear proyecto** (Figura 16): datos generales `{nombre, razonSocial, fechaInicio, fechaFin,
      horasPresupuestadas, moneda (BOB/USD), rolCreador}` + `miembros: []` siempre. El backend siembra
      las 11 sub-fases y agrega al creador con `rolCreador`. `fechaFin < fechaInicio` → 400
- [ ] **Invitar al equipo**: tras crear, un `POST /proyectos/{id}/invitaciones {email, rol}` por
      persona. Email inexistente → 404, ya es miembro → 409: mostrar cuáles fallaron sin deshacer la
      creación
- [ ] **Aceptar invitación**: widget mínimo en el dashboard — `GET /invitaciones` (mías pendientes)
      con botones Aceptar/Rechazar. Con esto el segundo usuario entra al proyecto de prueba
- [ ] **Lista de proyectos** básica (Figura 19: nombre + estado + link al detalle)
- [ ] **Detalle de proyecto** (Figura 17): índice de las 11 sub-fases agrupadas por fase padre, con
      su estado (`GET /proyectos/{id}/fases`)
- [ ] **Una sub-fase con formulario**: 1.1 Entorno externo (Figura 21,
      `GET/PUT /fases/{id}/entorno-externo`), con la lista de competidores (reemplazo completo)
- [ ] **`<SubidaEvidencias>` mínimo**: subir a una fase (`POST /evidencias` multipart: `archivo`,
      `faseId`, `contexto`, `cicloId?`), listar (`GET /proyectos/{id}/evidencias?contexto=`),
      descargar (`descargarArchivo`)
- [ ] **Máquina de estados** (encabezado Preparado/Revisado, `GUIA_FRONTEND.md` §1): preparar
      (operativo) / aprobar / observar (revisor, body `{comentario}` obligatorio), permisos vía
      `usePermisos`. Fase `APROBADO` → formulario en solo lectura
- [ ] Verificación manual con **dos usuarios** (un operativo, un revisor): crear proyecto, invitar,
      aceptar; el operativo llena 1.1, sube evidencia y prepara; el revisor observa; el operativo
      corrige y re-prepara; el revisor aprueba; el formulario queda bloqueado
- [ ] Anotar acá qué quedó "de juguete" y qué sprint lo completa (F3 proyectos, F4 fases, F5 resto)

---

### Sprint F2 — Usuarios (solo SUPERADMIN)

**Objetivo:** módulo autocontenido y simple para consolidar el patrón CRUD (tabla paginada +
formulario en diálogo + confirmación de borrado) que se repite en casi todos los sprints siguientes.

- [ ] `api/usuarios.ts`: `GET /usuarios` (paginado), `POST`, `PUT /{id}`, `DELETE /{id}`
- [ ] `DataTable` de PrimeVue con **paginación server-side** (el backend devuelve `PagedModel`):
      columnas ID, nombre, email, estado (activo/inactivo), rol de sistema
- [ ] Diálogo de alta/edición con validación (nombre, email, contraseña en alta, rol)
- [ ] Borrado con `ConfirmDialog` → es **borrado lógico** (`activo = false`), reflejarlo en la UI
      (fila atenuada / filtro "mostrar inactivos")
- [ ] Solo visible/accesible para SUPERADMIN (el guard ya está; verificar que el ítem de menú
      también)
- [ ] Tests de componente del formulario (validación) + verificación manual

---

### Sprint F3 — Proyectos y miembros (completo)

**Objetivo:** llevar lo que FV dejó mínimo (crear + listar) a un módulo completo.

- [ ] `api/proyectos.ts` completo: `PUT /{id}`, `DELETE /{id}`,
      `PUT/DELETE /proyectos/{id}/miembros/{usuarioId}`
- [ ] `api/invitaciones.ts` completo: `GET /proyectos/{id}/invitaciones` (todas, con estado)
- [ ] **Lista de proyectos** con todo: razón social, estado (`Tag` con color por `EstadoProyecto`),
      búsqueda/filtro. Autoscoped al usuario (el backend filtra por membresía; SUPERADMIN ve todos)
- [ ] **Alta de proyecto** pulida (Figura 16): wizard datos generales + tabla de invitaciones a
      enviar. El **creador elige su propio rol** (`rolCreador`); al invitar se elige Gerente/Supervisor/
      Senior/Junior (la UI puede agrupar "Revisores" visualmente, ver `HANDOFF.md` §5)
- [ ] **Edición** de datos generales (cualquier miembro)
- [ ] **Gestión de miembros / invitaciones**: panel "invitaciones enviadas" con su estado; cambiar
      rol de un miembro (`PUT .../miembros/{id}`); quitar miembro (`DELETE`, guards: 409 si es el
      último, o si deja al proyecto sin revisor u operativo)
- [ ] **"Salir del proyecto"** (Figura 17): `DELETE /proyectos/{id}/miembros/{miId}` — mismos guards
- [ ] **Borrado** de proyecto: botón solo para revisores (`usePermisos().puedeBorrarProyecto`),
      `ConfirmDialog` fuerte (borrado físico en cascada)
- [ ] Validación de fechas en cliente (el backend además rechaza `fechaFin < fechaInicio` → 400)
- [ ] **Hallazgos** desde la pantalla del proyecto (Figura 17, botón "Nuevo Hallazgo"):
      `POST /proyectos/{id}/hallazgos {condicion, criterio, causa, efecto, recomendacion}` (todos
      opcionales). El CRUD completo va en F8, pero el alta rápida vive acá
- [ ] Tests + verificación manual: crear proyecto → invitar → aceptar → cambiar rol → salir

---

### Sprint F4 — Fases: historial, notificaciones, progreso (completo)

**Objetivo:** completar lo que FV dejó mínimo en la máquina de estados y sumar historial +
notificaciones. La lógica de transiciones y permisos ya quedó en FV.

- [ ] **Detalle de proyecto** pulido (Figura 17): las 5 fases padre como acordeón/secciones,
      **progreso %** por fase padre (`progresoPorcentaje` de la API — hoy placeholder fijo en el
      backend; mostrarlo tal cual)
- [ ] Mostrar `comentarioObservacion` cuando la fase está `OBSERVADO`
- [ ] **Historial de fase** (`GET /fases/{id}/historial`): timeline de transiciones (estado
      anterior/nuevo, usuario, comentario, fecha)
- [ ] **Notificaciones**: página completa (`GET /notificaciones` paginado — `{id, mensaje, leido,
      proyectoId, faseId, creadoEn}`), marcar leída (`PATCH /notificaciones/{id}/leer`); enganchar la
      campana del navbar de F1. Verificar que preparar/aprobar/observar generan notificaciones a los
      usuarios correctos (revisores al preparar; operativos al aprobar/observar)
- [ ] Invalidar las queries del proyecto tras cada transición (el backend recalcula `proyecto.estado`
      solo)
- [ ] Tests de permisos por rol más exhaustivos que los de FV
- [ ] Verificación manual con dos usuarios sobre varios proyectos

---

### Sprint F5 — Contenido de fases 1 y 2 (resto), evidencias, ciclos

**Objetivo:** completar los formularios que FV no tocó + endurecer `<SubidaEvidencias>` + ciclos.
FV ya dejó la fase 1.1 y una versión mínima de `<SubidaEvidencias>`.

- [ ] **Endurecer `<SubidaEvidencias>`**: filtro por `contexto` y por `cicloId`
      (`GET /proyectos/{id}/evidencias?contexto=&cicloId=`), validación de MIME y tamaño en cliente
      (whitelist, 25 MB) antes de subir, borrado con confirmación. Confirmar qué devuelve
      `GET /evidencias/{id}/download` en local (¿archivo directo o URL? `HANDOFF.md` dice "signed URL
      de GCS" pero GCS está inactivo)
- [ ] `api/contenido.ts` completo: `naturaleza-entidad`, `alcance-objetivo`, `tiempo-recurso`
- [ ] **Fase 1.2 — Naturaleza de la entidad**: formulario + subida de análisis de riesgo
      (`contexto = analisis_riesgo`)
- [ ] **Fase 2.1 — Alcance y objetivos**: formulario + equipo del encargo (roster de texto libre
      Nombre/Cargo/Responsabilidad — **no** es el RBAC, es descriptivo). Mejora sugerida: precargar
      con los datos de `proyecto_miembro` como valores iniciales editables
- [ ] **Fase 2.2 — Tiempo y recursos**: formulario + sucursales + entregables (dos listas hijas,
      reemplazo completo; entregable duplicado → 400)
- [ ] `GET` de un formulario antes del primer `PUT` devuelve `200` con campos en `null` (no `404`) —
      manejar como "formulario vacío"
- [ ] **Bloqueo optimista**: manejar el 409 al guardar (mensaje "recargá, alguien más editó")
- [ ] **Fase `APROBADO`**: todos los formularios y subidas en solo lectura
- [ ] **Ciclos de auditoría** (`api/ciclos.ts`): `GET/POST /proyectos/{id}/ciclos`,
      `PUT/DELETE /ciclos/{id}` — catálogo por proyecto (Compras, Ventas, Nómina, ...)
- [ ] **Fases 3.1 (cuestionarios CI) y 3.2 (flujogramas)**: son **solo subida** — reutilizan
      `<SubidaEvidencias>` con `contexto = cuestionario_ci` / `flujograma` y selector de ciclo
      opcional. UI que muestre cuestionario + flujograma emparejados por ciclo
- [ ] **Ignorar** las pantallas obsoletas del PDF de mockups: "Cuestionarios de control interno"
      interactivos y "Gestión de preguntas CI" (`HANDOFF.md` §9)
- [ ] Tests + verificación manual de cada formulario y de la subida/descarga real de un archivo

---

### Sprint F6 — Materialidad y matriz de riesgos (fase 4)

**Objetivo:** fases 4.1 y 4.3 (4.2 va en su propio sprint por complejidad).

- [ ] **Fase 4.1 — Materialidad** (`GET/PUT /fases/{id}/materialidad`): formulario de dos pasos
  - Paso 1 (global): `monto base × porcentaje seleccionado = materialidad calculada` + campo de
    **redondeo manual** (lo tipea el auditor, no es fórmula — `HANDOFF.md` decisión 2026-08-25)
  - Paso 2 (desempeño): `materialidad global redondeada × porcentaje desempeño` (rango sugerido
    70–80 %) + su propio redondeo manual
  - Reproducir el cálculo en vivo en la UI (mostrar el número calculado, el usuario confirma/ajusta
    el redondeo). Usar **decimales con cuidado** (montos)
  - Subida de EEFF (`contexto = estados_financieros`) + Excel de materialidad (`contexto = materialidad`)
- [ ] **Fase 4.3 — Matriz de riesgos** (`GET/POST /fases/{id}/riesgos`, `PUT/DELETE /riesgos/{id}`):
  - Tabla CRUD: descripción, categoría, impacto (1–5), probabilidad (1–5). `puntuacion` la calcula
    el backend (columna generada) — mostrarla, **no** enviarla
  - `sugerido_por_ia` / `referencia_nia`: mostrar un badge cuando vengan en `true` (hoy nunca, hasta
    el sprint de IA del backend)
  - Botón "Sugerencias de riesgos IA" **deshabilitado** con tooltip
- [ ] **Mapa de calor** (`GET /fases/{id}/riesgos/mapa-calor`): grilla 5×5, el backend devuelve
      `{impacto, probabilidad, puntuacion, cantidadRiesgos}` por celda. **Las bandas de color
      (bajo/moderado/alto) las decide el frontend** — no hay norma. Definir los umbrales y dejarlo
      anotado en la tabla de decisiones
- [ ] Bloqueo optimista en `riesgo` (tiene `@Version` desde la migración V7)
- [ ] Tests + verificación manual reproduciendo un ejemplo numérico real

---

### Sprint F7 — Muestreo de auditoría (fase 4.2)

**Objetivo:** el flujo más largo del sistema. 3 sub-pasos visibles (población → configuración →
resultado) con varios pasos intermedios.

- [ ] `api/muestreo.ts` con los 8 endpoints (`HANDOFF.md` §10, sección Muestreo)
- [ ] **Paso A — Carga de población**:
  - Subir Excel → `POST .../poblacion/vista-previa` (primeras ~15 filas crudas, sin persistir)
  - UI para que el usuario **indique la fila de encabezado y mapee las columnas**
    (número de fila, código, cliente, saldo) — los Excel reales no tienen layout fijo
  - `POST .../poblacion` (importación real con el mapeo) — también guarda el Excel como evidencia
  - `GET .../poblacion` — vista previa paginada + totales (puede haber decenas de miles de filas)
- [ ] **Partidas específicas**: el usuario marca a mano los saldos anómalos/grandes
      (`POST .../partidas-especificas`, reemplazo completo del set). Botón "Candidatos IA"
      **deshabilitado** con tooltip
- [ ] **Paso B — Configuración** (`GET/PUT .../muestreo`): cuestionario (materialidad de ejecución,
      factor de confianza, ...). `POST .../ejecutar` calcula intervalo y tamaño y corre la selección
      sistemática. Validaciones del backend → 400 (config incompleta, factor no numérico, población
      vacía): mostrarlas claras
- [ ] **Paso C — Resultado** (`GET .../resultado`): lista de `muestreo_elemento` seleccionados.
      `POST .../confirmar` — solo valida que `ejecutar` corrió, **no cambia el estado de la fase**
      (el usuario manda la fase a revisión aparte con la acción de F4)
- [ ] Componente de "stepper" (PrimeVue `Steps`) para el flujo
- [ ] Tests + verificación manual de punta a punta con un Excel real

---

### Sprint F8 — MPA, programas de auditoría, hallazgos, diccionario, evaluación

**Objetivo:** fase padre 5 + los módulos de cierre. Varios son CRUD sencillos (reutilizan el patrón
de F2).

- [ ] **Fase 5.1 — Programas de auditoría**: solo subida (`<SubidaEvidencias>` con
      `contexto = PROGRAMA_AUDITORIA`)
- [ ] **Fase 5.2 — MPA** (`GET /fases/{id}/mpa`, `GET /fases/{id}/mpa/borrador`,
      `POST /fases/{id}/mpa/final`):
  - Botón "Descargar borrador" → `descargarArchivo()` del `.docx` generado al vuelo
  - Subir versión final (`mpa/final`) — marca `bloqueado = true` automático; reflejar en UI
  - Mostrar estado (bloqueado / no) y las evidencias asociadas
- [ ] **Hallazgos** (`api/hallazgos.ts`): CRUD `GET/POST /proyectos/{id}/hallazgos`,
      `PUT/DELETE /hallazgos/{id}` — cualquier miembro. Es project-scoped (no por fase)
- [ ] **Diccionario** (`api/diccionario.ts`): `GET /diccionario` (lectura abierta a cualquier
      autenticado), `POST/DELETE` solo SUPERADMIN, `GET /diccionario/{id}/download`
  - `categoria = DOCUMENTO` → archivo descargable (`descargarArchivo`)
  - `categoria = VIDEO` → enlace externo embebido (YouTube/Drive/Vimeo), nunca se sube archivo
  - Agrupar/filtrar por `descripcion` (nomenclatura libre)
- [ ] **Evaluación** (`api/evaluaciones.ts`): `GET/POST /proyectos/{id}/evaluaciones` — un **revisor**
      pone nota (0–100) a un miembro; upsert por `(proyecto, usuario)`. Visible solo para revisores.
      **No tiene pantalla en el canvas** — diseñar una simple (tabla de miembros + campo nota)
- [ ] Tests + verificación manual

---

### Sprint F9 — Pulido, accesibilidad, tests, build/deploy

**Objetivo:** dejarlo presentable y desplegable.

- [ ] Repaso de **responsive** en todas las pantallas (tablas con scroll, formularios en móvil)
- [ ] Repaso de **dark mode** en todas las pantallas
- [ ] **Accesibilidad**: labels, foco, roles ARIA, navegación por teclado en diálogos
- [ ] Estados vacíos y de error consistentes en todo el sistema
- [ ] **Manual de usuario** / capturas para el documento de tesis
- [ ] Completar cobertura de **tests** de las áreas críticas que se van sumando: permisos por rol,
      la máquina de estados de fase en la UI, cada módulo de FV en adelante (la base ya quedó en F1c)
- [ ] ¿Tests **E2E** (Playwright)? — evaluar si hace falta para la defensa; unit + component ya cubre
      la lógica (decisión F1c)
- [ ] **Build de producción** parametrizado por entorno (`VITE_API_BASE_URL` de prod)
- [ ] **Deploy** — decidir destino (Firebase Hosting / Cloud Run estático / Netlify). Coordinar con
      el `SAD_UCB_CORS_ALLOWED_ORIGINS` del backend cuando exista la URL real
- [ ] Actualizar `CLAUDE.md` con lo que haya cambiado

---

## Decisiones tomadas durante el desarrollo

> Registra acá cualquier decisión técnica del frontend, con su motivo. Insumo para el capítulo de
> implementación de la tesis.

| Fecha | Decisión | Motivo |
|---|---|---|
| 2026-09-01 | Vue 3 + **TypeScript** (no JS plano) | Tipar el contrato de la API contra un backend en español con muchos DTOs anidados; menos errores de shape |
| 2026-09-01 | **Vite 8** como build tool | Estándar actual de Vue; `HANDOFF.md` no lo fija pero lo da por hecho |
| 2026-09-01 | **PrimeVue 4** (tema Aura) como kit de UI | App con mucho formulario y tabla (DataTable server-side, diálogos, stepper, upload); PrimeVue trae todo eso y tiene locale español |
| 2026-09-01 | **Tailwind CSS 4** además de PrimeVue, con `tailwindcss-primeui` y `@layer` ordenado | Utilidades de layout sin escribir CSS a mano; el plugin alinea los tokens (`surface-*`, `primary-*`) con el tema de PrimeVue |
| 2026-09-01 | **Pinia** para estado de sesión; el resto del estado de servidor, por definir (F1) | Sesión/perfil es estado global de cliente; los datos de la API son otra cosa (ver pregunta abierta sobre data-fetching) |
| 2026-09-01 | Tokens en **`localStorage`** (no `httpOnly` cookie) | El backend entrega los JWT en el body de `/login`, no como cookie; una SPA pura contra una API con `Authorization: Bearer` no puede usar cookies `httpOnly` sin cambios en el backend |
| 2026-09-01 | Refresh **proactivo-reactivo**: se refresca ante el primer 401, con deduplicación de refresh concurrente, respetando la rotación | El refresh del backend es rotativo (un solo uso); varios requests en paralelo que reciben 401 no deben disparar N refresh |
| 2026-09-01 | Puerto de dev **fijo en 5173** (`strictPort`) | Es uno de los tres orígenes que el CORS del backend permite por defecto; evita tener que tocar `SAD_UCB_CORS_ALLOWED_ORIGINS` |
| 2026-09-01 | Se subieron `oxlint`/`eslint-plugin-oxlint` a `~1.81.0` | `create-vue` los generó en versiones incompatibles entre sí (conflicto de peer dependency) |
| 2026-09-01 | **Vertical slice primero** (Sprint FV) antes de rellenar módulos | Decisión del usuario: tener algo demostrable de punta a punta para el Dr. Mendoza cuanto antes; mismo espíritu que el resecuenciamiento del backend |
| 2026-09-01 | **TanStack Query** (`@tanstack/vue-query`) para el estado de servidor | Decisión del usuario: caché/revalidación/reintentos/estados de carga sin reimplementarlos; estándar para apps con mucho CRUD |
| 2026-09-01 | **`@primevue/forms` + Zod** para formularios | Decisión del usuario: integrado con el kit de UI ya elegido; esquemas Zod reutilizados como tipo y como validación |
| 2026-09-03 | Se incorporan `GUIA_FRONTEND.md` (mapa pantalla→endpoint) y `docs/mockups-canvas.md` (22 pantallas) — generados desde el repo del backend | El usuario los produjo con Claude Code del lado del backend; son la referencia de implementación, ya alineados al código real |
| 2026-09-03 | Sumar miembros = **invitaciones** (`/proyectos/{id}/invitaciones` + `/invitaciones/{id}/aceptar\|rechazar`), no agregado directo | `GET /usuarios` (única forma de resolver `usuarioId`) es solo SUPERADMIN; el módulo `invitacion` del backend resuelve el email sin exponer el padrón. Afecta FV y F3 |
| 2026-09-03 | `ContextoEvidencia` en el frontend usa **MAYÚSCULAS** (`CUESTIONARIO_CI`...) | La API (DTOs) las expone así aunque el `CHECK` de la BD sea minúsculas — lo traduce un converter del backend. `GUIA_FRONTEND.md` confirma los valores de la API |
| 2026-09-03 | `/auth/register` **no** deja la sesión iniciada (no devuelve tokens); el store hace `login()` después | Confirmado en `GUIA_FRONTEND.md` §2 — `register` devuelve `UsuarioResponse`, no un `TokenResponse` |
| 2026-09-03 | `dashboard.notificacionesNoLeidas` se trata como **conteo** (número), no lista | El DTO real (`DashboardResponse`) devuelve un `number`; la lista va por `GET /notificaciones` paginado |
| 2026-09-03 | `@primevue/forms` pineado a **4.5.x** (no 5.x, que npm instala por defecto) | PrimeVue core está en 4.5; `@primevue/forms@5` es para PrimeVue 5 |
| 2026-09-03 | **Fechas con `Intl` nativo** + `America/La_Paz` (`src/lib/fecha.ts`), sin `date-fns`/`dayjs` | Solo se necesita formateo para mostrar; se suma una lib si aparece aritmética de fechas |
| 2026-09-03 | **Español hardcodeado**, sin `vue-i18n` | El backend es solo español; i18n formal es peso muerto para este alcance |
| 2026-09-03 | Errores de validación: se **parsea el `detail`** concatenado del backend (`"campo: msg; ..."`) a un mapa por campo | El backend no manda `ProblemDetail.errors`; mete todo en `detail` (confirmado con llamadas reales) |
| 2026-09-03 | Toast accesible fuera de componentes vía singleton (`src/lib/toast.ts`, registrado por `App.vue`) | `useToast()` de PrimeVue necesita contexto de componente; interceptores y stores no lo tienen |
| 2026-09-03 | **No se cambia de librería de UI.** Se invierte en un preset de Aura propio + Inter + transiciones + barra de progreso (F1b), y el pulido fino queda para F9 | PrimeVue 4 ya cubre lo que pediría cualquier "librería potente"; cambiar es re-scaffolding sin ganancia. Retrofitear diseño sobre 22 pantallas al final es más caro que fijar la base ahora |
| 2026-09-03 | Color primario **azul** (familia `#1656c9` de los mockups), superficies `slate` | Institucional/"software de gestión"; los mockups son wireframes grises así que no hay un diseño visual que respetar al pie de la letra |
| 2026-09-03 | Formularios: **label arriba del campo** (texto plano), no `IftaLabel`/`FloatLabel` | `IftaLabel` daba solapamiento del valor con el label; el label externo es a prueba de balas y también se lee profesional. Es el molde para FV |
| 2026-09-03 | Se corrigió el **orden de capas CSS de PrimeVue + Tailwind v4**: `@import 'tailwindcss/theme.css' layer(tailwind-base)` + `preflight` + `utilities` en `tailwind-utilities`, dejando `primevue` en el medio | El `@import 'tailwindcss'` pelado deja la capa `primevue` después de las utilidades de Tailwind — los estilos de componente ganaban a las utilidades. Setup documentado por PrimeVue |
| 2026-09-03 | **Español neutro** en la UI (no voseo): "Ingresa", "Regístrate", "Tienes", "Inicia sesión" — no "Ingresá", "Tenés" | Pedido del usuario. Aplica a texto de cara al usuario; los docs internos pueden quedar como están |
| 2026-09-03 | Sin medidor de fuerza de contraseña (`:feedback="false"` en todos los `Password`) | El backend solo exige 8–100 caracteres; el medidor traía texto en inglés y complejidad visual sin respaldo en una regla real. La validación de longitud la da el esquema Zod |
| 2026-09-03 | Política de contraseña en el registro: 8–100 + al menos 1 letra y 1 número (`src/schemas/auth.ts`). Se evita exigir mayúsculas/símbolos (NIST 800-63B) | Pedido del usuario para acercarse a estándares de seguridad. **Por ahora es solo del frontend** — ver deuda técnica |
| 2026-09-03 | Nivel de tests: **unit + component con Vitest**, sin E2E por ahora | Decisión del usuario, pensando en el requisito de pruebas unitarias de la defensa. Resuelve la pregunta abierta 7. Reevaluar E2E (Playwright) en F9 si hace falta |
| 2026-09-03 | `clearMocks: true` en `vitest.config.ts` | Sin esto, los mocks de `vi.mock` (usados en `stores/auth.spec.ts`) acumulan llamadas entre tests del mismo archivo — hizo fallar un test real (`register` "llamado 3 veces" en vez de 1) |
| 2026-09-03 | `@vitest/coverage-v8` + `npm run test:coverage`, cobertura alta a propósito solo en la capa de lógica (lib/stores/schemas/types), no en vistas | Las vistas todavía cambian mucho sprint a sprint; testearlas ahora sería frágil. La lógica (fechas, validación, sesión, tema) ya es estable y es donde un bug es más costoso |

---

## Deuda técnica y pendientes

- [ ] **Commit inicial del scaffolding + plan + guía** — todo staged, sin commitear (esperando visto bueno)
- [ ] Los tipos de `src/api/*.ts` y `src/types/domain.ts` salen de `HANDOFF.md` + `GUIA_FRONTEND.md`,
      no del OpenAPI real. Confirmar cada uno contra `/v3/api-docs` al implementar su pantalla.
      Evaluar generar tipos con `openapi-typescript`
- [x] ~~Shape de `POST /proyectos`~~ — resuelto por `GUIA_FRONTEND.md`: `{nombre, razonSocial,
      fechaInicio, fechaFin, horasPresupuestadas, moneda, rolCreador, miembros: []}`
- [ ] `GET /evidencias/{id}/download` con storage local (GCS inactivo): confirmar si devuelve el
      archivo en streaming (lo que asume `descargarArchivo()`) o un `302` a signed URL. Con GCS
      activo es `302` y `fetch`/`axios` siguen la redirección solos
- [ ] `GET /auth/me` — confirmar el shape exacto (`GUIA_FRONTEND.md` no lo detalla campo por campo)
- [ ] **Política de contraseña también en el backend.** El frontend (`src/schemas/auth.ts`) exige
      8–100 + 1 letra + 1 número en el registro; el backend solo valida `@Size(8,100)`. Para que sea
      un control real hay que replicar la regla en `RegisterRequest` del repo `sad-ucb-backend`
      (y decidir si aplica también a un futuro endpoint de cambio de contraseña). Coordinar con esa sesión
- [ ] Endpoint de cambio de contraseña en el perfil — probablemente no existe (`GUIA_FRONTEND.md` §2
      dice "no hay olvidé mi contraseña"); confirmar si hay alguno para cambiarla estando logueado
- [ ] Umbrales del mapa de calor (bandas bajo/moderado/alto) — los define el frontend, decidir en F6
      (referencia visual: `0105_Risk-Assessment-Spreadsheet.xlsm` del repo backend, hoja "Heat Map")
- [ ] La tarjeta de invitación del dashboard necesita cruzar `GET /notificaciones` (texto) con
      `GET /invitaciones` (accionable) — el backend no une las dos fuentes todavía (`GUIA_FRONTEND.md` §8)

---

## Preguntas abiertas (para el usuario y/o tutores)

**Resueltas:** (1) mockups → recibidos (canvas + `GUIA_FRONTEND.md`, 2026-09-03) · (2) estrategia →
vertical slice primero · (3) data-fetching → TanStack Query · (4) formularios → `@primevue/forms` +
Zod · (5) fechas → `Intl` nativo (`src/lib/fecha.ts`) · (6) i18n → español hardcodeado · (7) tests →
**unit + component con Vitest, sin E2E por ahora** (F1c, 63 tests + coverage; reevaluar E2E recién en
F9 si hace falta). Ver tabla de decisiones.

**Todavía abiertas** (ninguna bloquea F1):

8. **Deploy del frontend.** ¿Ya hay idea de dónde (Firebase Hosting, Cloud Run, Netlify, Vercel)?
   Afecta el `VITE_API_BASE_URL` de producción y el CORS del backend. (Puede quedar para F9.)
9. **Autoscoping de proyectos.** El backend filtra por membresía (un operativo ve solo los suyos) —
   `GUIA_FRONTEND.md` lo confirma como intencional. Cerrada salvo que quieras otra cosa.

---

## Notas de la última sesión

_(Reemplaza esta sección al final de cada jornada de trabajo)_

**Sesión 1 de septiembre de 2026:** primera sesión del repo frontend. Se leyeron los tres documentos
de contexto (`CLAUDE.md`, `HANDOFF.md` y `NEXT_STEPS.md` del backend) y se armó el **scaffolding
completo** (Sprint F0): Vue 3 + TS + Vite 8, PrimeVue 4 + Tailwind 4, Pinia, Vue Router con guards,
cliente axios con refresh rotativo e interceptor de errores `ProblemDetail`, helper de descargas con
`Blob`, enums del dominio, helper de RBAC. Login, registro y dashboard conectados; el resto son
placeholders. `type-check` + `build` + 3 tests en verde. El backend **no se levantó** en esta
sesión, así que los tipos de la API son aproximados (ver deuda técnica).

Después se generó este `NEXT_STEPS.md` con el plan de trabajo ordenado por dependencia, la tabla de
decisiones y las preguntas abiertas. El usuario respondió las 4 preguntas clave: **vertical slice
primero** (se insertó el Sprint FV), **TanStack Query** para estado de servidor, **`@primevue/forms`
+ Zod** para formularios, y va a **pasar el archivo de mockups** (mientras tanto, criterio propio).

**Sesión 3 de septiembre de 2026:** el usuario compartió dos entregables generados desde el repo del
backend: `GUIA_FRONTEND.md` (mapa pantalla→endpoint, 22 pantallas, generado del código real) y el
**canvas de mockups** (artifact de Claude Design). Se extrajo el texto de las 22 pantallas a
`docs/mockups-canvas.md` (el diseño visual queda en el artifact). Con eso se corrigió el scaffolding
y el plan:
- `types/domain.ts`: `ContextoEvidencia` a MAYÚSCULAS + enums nuevos (`Moneda`, `TipoEntregable`,
  `ManejoRiesgo`, `NivelRiesgo`, `TipoElementoMuestra`, `CategoriaDiccionario`, `EstadoInvitacion`),
  whitelist de MIME
- `stores/auth.ts` + `api/auth.ts`: `register` no auto-loguea → hace `login()` después; `login` no
  trae el usuario → siempre `GET /auth/me`
- `api/dashboard.ts` + `DashboardView`: `notificacionesNoLeidas` es un conteo, no una lista
- `NEXT_STEPS.md`: nuevo **módulo de invitaciones** (afecta FV y F3), inventario de pantallas,
  definición real del progreso %, tabla de decisiones y deuda técnica actualizadas
- `type-check` + `build` + tests: re-verificar tras estos cambios

**Sesión 3 de septiembre (tarde) — Sprint F1:** con el backend corriendo, se confirmaron los
contratos de auth contra `/v3/api-docs` y con llamadas reales. Hallazgo: los **errores de validación
no vienen en un mapa `errors`**, sino concatenados en `detail` (`"campo: msg; campo2: msg2"`) — el
helper de errores lo parsea.

Implementado F1 (ver checklist arriba): TanStack Query + `@primevue/forms`+Zod (pin a 4.5, no 5.x),
helpers de error/toast/fecha, `<QueryState>`, sesión-expirada con redirect, perfil, campana +
página de notificaciones, dark mode, shell responsive con `Drawer`. Login/registro/dashboard
refactorizados. **Bug corregido** en `authStore.autenticado` (computed sin dependencia reactiva por
el orden del `&&`). 13/13 tests, `type-check` + `build` + lint en verde.

Y **F1b — base de diseño** (a pedido del usuario, ver checklist): preset de Aura propio (azul +
slate), Inter self-hosted, transiciones de ruta, barra de progreso superior, formularios con
`IftaLabel`. Sin cambiar de librería. Todo sigue en verde.

> **Corrección (misma sesión, más tarde):** `IftaLabel` daba solapamiento del texto escrito con el
> label — se reemplazó por label de texto plano arriba del campo en login/registro (ver F1b
> actualizado arriba). También se corrigió el orden de capas CSS de PrimeVue+Tailwind v4 y se agregó
> `@custom-variant dark` para que el toggle de tema controle `dark:*` (antes solo la preferencia del
> SO). Y se pasó todo el texto de la UI a español neutro (sin voseo), a pedido del usuario.

**Sesión 3 de septiembre (noche) — política de contraseña + F1c (cobertura de tests):** el usuario
pidió agregar una regla de "al menos 1 número" a la contraseña de registro, pensando en estándares
de seguridad. Se implementó **8–100 + 1 letra + 1 número** (`src/schemas/auth.ts`), evitando a
propósito exigir mayúsculas/símbolos (NIST 800-63B recomienda en contra de reglas de composición
rígidas). Se agregó el requisito como texto siempre visible al lado del label "Contraseña" (pedido
explícito del usuario, para que no sea sorpresa al enviar). **Queda anotado en deuda técnica**: hoy
es solo del frontend, el backend solo valida `@Size(8,100)`.

Después el usuario preguntó si hacen falta pruebas unitarias en el frontend para la defensa de tesis
(el backend ya tiene 111+). Se confirmó que sí es lo esperado y se armó el **Sprint F1c**: se agregó
`@vitest/coverage-v8`, un `setupFiles` (mockea `matchMedia`/`URL.createObjectURL`, limpia estado
entre tests) y **63 tests nuevos** cubriendo la capa de lógica que ya existe (fechas, esquemas de
validación —incluida la regla de contraseña recién agregada—, ciclo de vida de tokens, helpers de
error, el store de auth completo con un test de regresión para el bug de reactividad de la sesión
anterior, el toggle de tema, y el componente `QueryState`). En el camino se encontró un bug real de
testing (`vi.mock` sin `clearMocks: true` acumulaba llamadas entre tests) — resuelto en
`vitest.config.ts`, no en el código de la app. 63/63 tests, `type-check` + `build` + lint en verde.

**Pendiente inmediato:**
- Que el usuario haga la **verificación manual en el navegador** (`npm run dev`, login con
  `admin@ucb.edu.bo` / `admin123`, dark mode, logout, recarga, registro con la nueva regla de
  contraseña).
- Commit de F1 + F1b + F1c (todavía no se commiteó nada de esta sesión).
- Sprint FV (vertical slice): `POST /proyectos` ya tiene el shape confirmado
  (`{nombre, razonSocial, fechaInicio, fechaFin, horasPresupuestadas, moneda, rolCreador, miembros: []}`).
