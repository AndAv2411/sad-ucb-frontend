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

**Última actualización:** 1 de octubre de 2026. **El 30 de septiembre** auditoría vio el sistema y dejó 17
observaciones; se implementaron en seis lotes (detalle en las notas del final, entradas del 2026-09-30):

1. Textos y ajustes chicos, botones de estado al pie de la sub-fase, «Recordar pendientes».
2. Riesgos por **ciclo** con mapa de calor por ciclo, **varias aserciones** por procedimiento, **resultado
   normalizado** en las materialidades.
3. **Fase 5 en tres sub-fases**: 5.1 Asuntos clave (sin formulario todavía), 5.2 MPA, 5.3 Planificación detallada (el
   programa). Mapas de calor por ciclo en el borrador del MPA.
4. Rol **Socio** y **tres firmas** (elaborado → revisado → aprobado), avisos amarillos de equipo incompleto.
5. **Versiones** de los archivos adjuntos.
6. **Muestreo aleatorio simple con semilla**, como IDEA: varios muestreos por sub-fase, saldo opcional,
   observaciones descargables en `.txt`.

Además, el mismo día: **Continuar con Google** (V40), sin límite de dominio, con confirmación antes de crear una
cuenta y «Definir contraseña» para las cuentas creadas con Google. Probado en un navegador real el 2026-10-01.

**1 de octubre:** población del muestreo desde CSV, las cuatro auditorías automáticas en cero (scripts en
`scripts/auditorias/`), 2.2 con los datos del proyecto, revisión de entradas (path traversal y topes de columna) y las
reglas de fechas, ciclos y textos. Por la tarde, **reunión con el Dr. Mendoza: trece observaciones** más, ordenadas en
el plan B1–B8 (sección «Próximo: observaciones del Dr. Mendoza», justo antes del plan de sprints), con las
decisiones del autor. **B1 hecho** el mismo día: «Enfoque de la auditoría» en 2.1, justificación del nivel de riesgo
y «Estrategia de auditoría» en 4.3 (backend V43). Detalle en las notas del final.

**B2 hecho el 2026-10-02:** el estilo «Marcado», su ampliación (campos vivos, sin autocompletado, notificaciones con
autor, backend V44) y un «maquillaje» final antes de volver a mostrar el sistema (marca propia, inicio de sesión en
dos mitades, indicadores en el panel, firmas como pasos…). Detalle en las notas del final. **Siguiente: B3, gráficos
y paneles.**

**Commits:** B1 y B2 commiteados (B2 en el frontend: `fc9f022`). **Sin commitear:** la tanda de la noche del
2026-10-02 —en el frontend: diccionario como biblioteca, animaciones, búsqueda rápida con Ctrl+K, el arreglo de fechas
que hizo fallar la integración continua, la población y la muestra de 4.2 recorribles, hallazgos en fichas y
confirmaciones más angostas, pantallas de archivos y materialidad; en el backend: la población filtrable y
ordenable (V45)— y la del 2026-10-04 —nuevo proyecto en dos columnas, las fichas de texto de 1.1 a 2.2 por
apartados, las rúbricas de 4.1 y 4.3 con su flecha—. Detalle en las últimas notas.

**Las 12 sub-fases tienen pantalla**, y todas menos la 5.1 tienen su contenido propio. Formulario en 1.1, 1.2, 2.1,
2.2, 4.1, 4.3 y 5.3 (programa de auditoría, con sugerencias de IA); subida de archivos por ciclo en 3.1 y 3.2; los
muestreos en 4.2; el panel del MPA en 5.2. La 5.1 todavía muestra el aviso de «sin formulario» y deja adjuntar
respaldos y firmar; **su formulario quedó definido el 2026-10-01** y va en B7. Fuera de las fases: hallazgos y evaluación final en la pantalla del
proyecto, el diccionario y la bitácora.

**Lo que queda NO son defectos, es trabajo pendiente:**

- **Tanda C — manual de usuario y capturas.** No empezó, y **es un entregable de la tesis**, no
  pulido opcional. Hay un proyecto sembrado listo para eso: el **99, "Auditoría Industrias Altiplano
  S.A."**, con las 11 sub-fases de antes llenas (la 5.1 nueva está vacía), equipo, hallazgos, evaluaciones y estados variados. El
  **guion de demostración** (`docs/guion-demostracion.md`, 2026-09-16) es un buen punto de partida
  para el manual. Ojo: ya
  no se puede borrar por UI porque tiene fases aprobadas, y su materialidad se revisó (usa 1 %
  entero, no arrastra el truncado viejo de porcentajes)
- **Tanda D — despliegue**, bloqueada por la cuenta de GCP. La **tanda E, IA**, ya funciona en local
  con Ollama desde el 2026-09-28/29; falta la revisión del MPA por IA
- **5.1 Asuntos clave de auditoría**: definida el 2026-10-01 (varios asuntos clave, cada uno con título, lo que
  hace la empresa, lo que dice la norma y lo que hace el auditor). Va en B7, con sugerencias de IA cuando llegue la
  base que prometió auditoría
- ~~El administrador del sistema~~ — **hecho el 20 de septiembre.** El rol `SUPERADMIN` pasó a
  llamarse `ADMINISTRADOR`, su acceso a proyectos ajenos quedó en **solo lectura**, y se sumó la
  pantalla **Bitácora**. Detalle en las notas del final
- ~~Restablecer la contraseña de un usuario~~ — **hecho el 20 de septiembre.** Cerraba el agujero de
  que una contraseña perdida era una cuenta perdida, porque sin correo no puede haber "olvidé mi
  contraseña". Detalle en las notas del final

**Calidad medida (2026-09-30):** **808 tests** (backend: 455; servicio de IA: 105; ensayo contra el backend real:
135/135).
`type-check`, `lint` y el build, **en verde desde el 2026-09-22**, y lo comprueba solo la
**integración continua** (`.github/workflows/ci.yaml`) en cada push y PR a `main`: lint sin `--fix`,
tipos, tests y build. Prettier **no** está en la CI: 19 archivos ya estaban sin formatear y no forma
parte de `npm run lint`. Cuatro auditorías automáticas, **todas en cero el 2026-10-01**, guardadas en
**`scripts/auditorias/`** (antes vivían en el scratchpad y se perdieron; cómo correrlas, en `pantallas.mjs`).
`preparar.mjs` arma un proyecto de prueba con el administrador como Socio (pantallas editables y con firmas), un
muestreo sorteado y una cuenta con contraseña temporal; las cuatro recorren las **24 pantallas** de hoy:

- **Visual** — 24 pantallas × 2 anchos × 2 temas: sin desbordes, sin blancos de clic bajo 24 px, sin
  texto bajo 11 px, consola limpia (`auditar.mjs`)
- **Contraste** — unos 3.000 textos en los dos temas, contra WCAG AA (`contraste.mjs`). El texto sobre el
  degradado del login no se puede medir con el color de fondo: el script lo lista aparte y se calculó a mano contra
  los extremos del degradado (mínimo 5,45:1, el amarillo «UCB»)
- **Teclado** — 285 paradas de tabulación en 13 pantallas con indicador de foco, y 8 diálogos atrapando el
  foco y cerrando con Escape (`teclado.mjs`)
- **Movimiento** — las 24 pantallas **con y sin `prefers-reduced-motion`**: nada queda atascado
  invisible, ninguna clase de transición se cuelga, ninguna animación pasa de 300 ms (`movimiento.mjs`)

Lo que encontró la pasada del 2026-10-01, corregido: el encabezado del proyecto se salía 199 px en el celular
(`PageHeader` ahora deja bajar las acciones a otra línea); los atajos «Bases habituales» de 4.1 medían 22 px; y con la
paleta UCB (el fondo de página es el gris 50, no blanco) los botones secundarios, el rojo de «Borrar proyecto» y el
celeste de «Revisado» quedaban en 4,29:1 — corregidos en `theme.ts`. Más dos grises de 4.1 en oscuro. Dos falsos
positivos del medidor, también corregidos: el degradado del login y el anillo de foco de los Checkbox (lo dibuja la
caja vecina, no el `<input>`). **No cubiertas**: las pantallas de una cuenta creada con Google (el aviso de
contraseña y «Definir contraseña con Google» en el perfil), porque el script no puede obtener un ID token real.

**Guardas automáticas que conviene conocer antes de tocar plantillas**
(`src/components/__tests__/invariantesDeFormulario.spec.ts`): fallan si aparece un campo sin `id` ni
`aria-label`, un `InputNumber` sin `:locale="LOCALE_NUMEROS"` o con `:min`/`:max` (recortan en
silencio), un `target="_blank"` sin `rel="noopener"`, **un `<div>`/`<li>` con `@click` que el teclado
no alcanza**, o **un componente usado en la plantilla sin importar** — esta última atrapa algo que ni
ESLint ni `vue-tsc` ven, y que ya se coló una vez. Y `src/schemas/limites.ts` concentra los largos de
columna de la base: **varias son `VARCHAR(n)` con `n` chico y el backend no siempre valida, así que
pasarse da un 500 opaco.**

**Reglas de estilo que salieron de medir y conviene no deshacer:**

0. **El estilo «Marcado» (2026-10-02, B2).** Tokens en `assets/theme.ts` (campos rellenos y de solo lectura
   legibles, naranja 800 en «Observado») y el resto en `assets/estilo-marca.css`, **sin capa** para ganarle a
   PrimeVue: ahí van solo selectores de componente (`.p-card`, `.p-dialog-header`…) o de clase propia
   (`.fondo-app`, `.barra-app`, `.encabezado-fase`), **nunca de elemento suelto** — un `h1 { color }` global pintó
   de azul el «SAD-» blanco del inicio de sesión. Texto a 17 px de base (`html { font-size: 106.25% }`) y
   `text-xs` a 13 px, en `main.css`.
1. **El texto secundario es la utilidad `texto-secundario`** (`main.css`, gris 700 en claro y 300 en oscuro), que
   reemplazó al par `text-surface-600 dark:text-surface-400` en sus 200 usos. No `surface-500` ni `surface-400`
   sueltos: los dos fallan AA en uno de los dos temas.
2. **No se atenúa texto con `opacity`.** Se usaba para marcar lo ya atendido —notificaciones leídas,
   invitaciones resueltas, usuarios desactivados— y hundía el texto secundario hasta 2,3:1. En los
   tres casos el estado ya lo dice una etiqueta con todas las letras.
3. **Los errores de carga van con `<ErrorDeCarga>`**, que siempre trae botón de reintentar, y **los
   estados vacíos con `<EstadoVacio>`** (icono + qué falta + cómo se llena).
4. **El movimiento acompaña, con tope.** Las duraciones salen de la escala del `@theme`
   (`--movimiento-rapido/normal/lento`, tope 300 ms) y **nada se anima sin respetar
   `prefers-reduced-motion`**, que se neutraliza globalmente. Desde B2 (pedido del Dr. Mendoza de «más
   animaciones») también hay movimiento de respuesta: tarjetas que entran escalonadas, halo al enfocar un campo,
   botones que se hunden. La auditoría de movimiento lo controla.
5. **Las listas editables se identifican con `claveLocal`** (`lib/listaEditable.ts`), nunca con el
   índice del array — hay una guarda que lo comprueba.

**Backend:** migraciones hasta **V39**. **La IA funciona en local** (servicio `sad-ucb-ia`, Ollama con
`llama3.1:8b`): la base de conocimiento desde el diccionario, las sugerencias de riesgos en 4.3 y las de
procedimientos en 5.3. **Sin despliegue real** (bloqueado por la cuenta de GCP). Corre en local con
`docker compose up -d` + `mvn spring-boot:run -Dspring-boot.run.profiles=dev`, con `SAD_UCB_IA_URL=http://localhost:8000`
para la IA; **Docker solo levanta la base, Spring y el servicio de IA hay que arrancarlos aparte**.

Entre el 7 y el 9 de septiembre el backend cerró, a pedido de este repo: auto-bloqueo de SUPERADMIN,
FK que impedían borrar proyectos, contraseña por bytes, filtro `SIN_PERIODO`, break-glass del
bootstrap, cambio de contraseña, bloqueo optimista con `version`, privacidad de `GET /evaluaciones`,
500 → 400 en el diccionario, extensión en su descarga (V14), `PUT /miembros` restringido a revisor
con 409 sobre el rol propio, `DELETE /invitaciones/{id}`, precisión de los porcentajes de
materialidad (**V15**) y `estructura_propiedad` a `TEXT` (**V16**).

**Lo único del flujo que no verifiqué yo:** la descarga de una evidencia — confirmada por el usuario
el 2026-09-06 (el navegador headless cancela la escritura del archivo, es limitación del entorno).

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
  - [x] Commit inicial (`a68b600`, "inicial")

### En curso

Nada. FV cerrado (sin commitear todavía al momento de escribir esto). Próximo: **F2 o F3**.

### Decisiones resueltas (ver tabla más abajo)

1. **Mockups** — ✅ recibidos (2026-09-03): canvas de 22 pantallas con notas de backend, más
   `GUIA_FRONTEND.md` (mapa pantalla→endpoint). Seguir esos, ya están alineados al backend real.
2. **Estrategia** — *vertical slice* primero (Sprint FV), después rellenar módulo por módulo.
3. **Data-fetching** — **TanStack Query** (`@tanstack/vue-query`).
4. **Formularios** — **`@primevue/forms` + Zod**.

### Bloqueos activos

- Ninguno.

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
| **Permisos** | `usePermisos(rolEnProyecto)` para todo lo project-scoped. El rol sale de `GET /proyectos/{id}` o de la lista de miembros, **no** del perfil global. **[ACTUALIZACIÓN — 2026-09-20]** El `ADMINISTRADOR` ya **no** hace bypass de todo: solo puede **ver** el proyecto y borrarlo; preparar, aprobar y editar contenido dependen de su rol *en el proyecto*, como para cualquiera. `soloLecturaPorAdministracion` distingue "administrador mirando de afuera" de "miembro sin ese rol", y es lo que dispara el `AvisoSoloLectura`. |
| **Sumar gente a un proyecto** | Vía **invitaciones** (`POST /proyectos/{id}/invitaciones` con `{email, rol}`), no agregado directo — el frontend no puede resolver `usuarioId` (`GET /usuarios` es solo SUPERADMIN). El invitado ve la invitación en el dashboard y la acepta/rechaza (`POST /invitaciones/{id}/aceptar|rechazar`). `GET /invitaciones` = mías pendientes; `GET /proyectos/{id}/invitaciones` = las del proyecto. La tarjeta de invitación del dashboard hay que **cruzarla a mano**: `GET /notificaciones` es solo texto, sin id de invitación. Ver `GUIA_FRONTEND.md` §3.2. |
| **Progreso %** | `GET /proyectos/{id}/fases` trae `progresoPorcentaje` por fase padre. Hoy es un **placeholder fijo** en el backend (cálculo real = deuda técnica). Definición pretendida: `% de sub-fases con estado != null` (contenido cargado, no aprobado) — un padre puede estar 100% y "En revisión" a la vez. No hay estado agregado por fase padre; si se muestra uno, es criterio del front (ej. la sub-fase más avanzada). |
| **Máquina de estados de fase** | `null`→`PREPARADO` (operativo) · `PREPARADO`→`APROBADO` (revisor, **terminal**) · `PREPARADO`→`OBSERVADO` (revisor, comentario obligatorio) · `OBSERVADO`→`PREPARADO` (operativo). **No hay desbloqueo secuencial.** Fase `APROBADO` = solo lectura (deshabilitar todos los `PUT`/subidas → el backend responde 409). |
| **Bloqueo optimista** | Las 4 tablas de contenido de fases 1–2 y `riesgo` tienen `@Version`. Un `PUT` sobre datos desactualizados → 409. Manejar con un mensaje claro ("alguien más modificó esto, recargá"). |
| **IA** | Los endpoints `sugerencias-ia` y `candidatos-ia` **no existen todavía**. Los botones se muestran deshabilitados con tooltip ("Disponible próximamente"), el flujo manual funciona completo sin ellos. |
| **i18n** | Por ahora español hardcodeado (no `vue-i18n`) salvo que se decida lo contrario. |
| **Estructura** | Una carpeta por área bajo `views/` y bajo `api/`. Componentes de dominio en `components/<area>/`. |

---

## Próximo: observaciones del Dr. Mendoza (2026-10-01)

Reunión de revisión del 2026-10-01; el registro se mandó por correo a los docentes. Son trece observaciones y
ninguna es un defecto. Van en bloques ordenados por dependencia y por lo que más se nota, con el mismo criterio que
los sprints de abajo: cada bloque deja todo compilando, con tests y verificado contra el backend real. Un commit por
bloque, para poder volver a cualquiera.

**Antes de empezar:** commitear lo pendiente de los tres repos; pedir a auditoría la base para la IA de 5.1 (lo
único que depende de afuera, y lo que más puede tardar); responder las decisiones de abajo.

| Bloque | Contenido | Tamaño | Por qué en este lugar |
|---|---|---|---|
| **B1 Cambios rápidos** ✅ 2026-10-01 | 4.3: «Estrategia de auditoría» en vez de «de control» (rótulos y prompt de la IA; el campo `estrategiaControl` de la API no cambia) · 4.3: justificación del nivel de riesgo (campo nuevo; la IA de riesgos también la propone) · «Enfoque de la auditoría» | chico | Sin dependencias; deja un primer avance para mostrar |
| **B2 Base visual** ✅ 2026-10-02 | Diagnóstico medido y propuesta con capturas antes/después, que se aprueba antes de aplicarla a todo · tipografía y pesos, texto secundario más oscuro, profundidad en las superficies, color por fase, animaciones de respuesta en los campos · revisar la regla 4 de estilo (movimiento): se mantienen el tope de 300 ms y `prefers-reduced-motion` | grande | Es la crítica más insistente y es global: lo que se construya después nace con el estilo nuevo en vez de rehacerse |
| **B3 Gráficos y paneles** | Librería de gráficos (hoy no hay ninguna: el mapa de calor está hecho a mano) · 4.3: barras por nivel de riesgo y ciclo · panel gerencial del administrador y panel del proyecto (ideas abajo) | mediano | Usa la paleta de B2; cada bloque siguiente suma su indicador al panel |
| **B4 Fase 3** | 3.1: preguntas del cuestionario por ciclo, que revisores y socio aprueban o rechazan una por una, con motivo (sin Sí / No / No aplica) · las aprobadas pasan también como contexto a la IA de riesgos, que hoy lee los archivos de 3.1 · 3.2: draw.io embebido, servido desde un Docker propio, guardado por ciclo como PNG que lleva el diagrama adentro (se ve en cualquier lado y se vuelve a editar), con las versiones de siempre | grande | Lo más pedido en lo funcional, y lo que más decisiones necesita |
| **B5 Notas y tareas por sub-fase** | Nota dirigida a un miembro o a uno mismo, visible solo para quien la manda y quien la recibe · quien la recibe la marca como lista · varias por sub-fase, en una ventana desde el encabezado · aviso en la campana · «Mis tareas» en el panel | mediano | Transversal e independiente; reusa las notificaciones |
| **B6 Muestreo 4.2** | Semilla principal y semilla de prueba: el sorteo de prueba no reemplaza la muestra · ~~filtros y orden por columna en la tabla de población, resueltos en el servidor~~ **hecho el 2026-10-02**: orden por cualquier columna (clic en el encabezado) y filtros por columna —de texto y numéricos, combinables, rangos— más búsqueda, «Ir al registro» y solo partidas específicas (backend V45) | mediano | Queda la semilla de prueba |
| **B7 Fase 5 e IA** | 5.3: ciclo o cuenta, uno de los dos, y el prompt de procedimientos (`sad-ucb-ia/app/procedimientos.py`) · 5.1: formulario de asuntos clave (lo que hace la empresa / lo que dice la norma / lo que hace el auditor) · sugerencias de IA para 5.1 con la base de auditoría | grande | La IA de 5.1 depende de la base externa: va al final para darle tiempo a llegar |
| **B8 Cierre** | Las cuatro auditorías automáticas, el ensayo de punta a punta con los flujos nuevos, `GUIA_FRONTEND`/`HANDOFF`/`NEXT_STEPS`, correo de avance a los docentes | chico | — |

**Después: tanda C, el manual de usuario.** Va al final a propósito: con el cambio visual de B2, cualquier captura
tomada antes habría que rehacerla.

**Sobre B2.** El doctor lo vio en la computadora del autor, no solo proyectado, y opina lo mismo: no es un problema
del proyector. No dio ninguna referencia, y al autor y a Milton les gusta como está. Por eso la propuesta **evoluciona
el estilo actual** (misma identidad UCB) en vez de reemplazarlo: más jerarquía, profundidad, contraste en el texto y
animación, en dos variantes para elegir con capturas antes/después.

**Decisiones del autor (2026-10-01):**
1. (B1) «Enfoque de la auditoría» va en **2.1**, junto al objetivo y el alcance. No se definió el formato: va como
   texto libre, igual que los otros campos de 2.1; si después piden una lista, se agrega.
2. (B2) Sin referencia (ver arriba).
3. (B4) Cuestionario: preguntas **por ciclo**; una rechazada se **corrige y vuelve a revisión** (editar una aprobada
   también la devuelve a revisión); los **archivos de cuestionario se mantienen**. No se firma la sub-fase con
   preguntas sin resolver, leído así: «Preparado» no se puede con preguntas rechazadas (hay que corregirlas antes de
   entregar), y «Revisado» y «Aprobado» no se pueden con preguntas pendientes o rechazadas. Las pendientes son
   justamente lo que el revisor revisa después de «Preparado».
4. (B6) Semilla: **una principal por muestreo**, como hoy, que es el registro del intento válido para replicarlo. La
   prueba **se guarda** y la siguiente prueba reemplaza a la anterior.
5. (B7) 5.3: la cuenta es **texto libre**, y hay que elegir **exactamente una** de las dos, ciclo o cuenta (el autor
   lo consultó con los docentes).
6. (B7) 5.1: **varios asuntos clave** por proyecto, cada uno con un título y los tres campos. Si después dicen que es
   uno solo, se recorta.

**Ideas para los paneles (B3, a elegir).**
- Administrador: proyectos por estado y período; avance de las sub-fases de todos los proyectos; en qué sub-fases se
  concentran las observaciones; días entre «preparado» y la revisión; cuántos riesgos y procedimientos vinieron de
  la IA; actividad por semana, de la bitácora.
- Proyecto: avance por fase y firmas pendientes por persona; tareas abiertas por persona (con B5); en 4.3, riesgos
  por nivel y ciclo, por manejo del riesgo, y propios frente a sugeridos por la IA; en 4.2, qué parte del monto de la
  población cubre la muestra (diseño de la muestra, no evaluación de resultados).

## Plan de trabajo (sprints ordenados por dependencia)

> Cada sprint deja la app compilando, con tests y verificada manualmente contra el backend real
> corriendo en local — mismo criterio que el backend. No pasar al siguiente con algo a medio hacer.

> ⚠️ **Las casillas `- [ ]` de un sprint marcado como completo son historia, no pendientes.** Se
> escribieron al planificarlo y nunca se fueron tachando una por una; lo que dice si un sprint está
> hecho es la tabla de estado de acá abajo y la sección "Estado actual" del principio, no las
> casillas. Verificado el 2026-09-21: de las 34 casillas sin marcar de este archivo, la enorme
> mayoría describe cosas que existen hace semanas (`api/proyectos.ts` con PUT y DELETE, la
> materialidad, la matriz de riesgos, el mapa de calor, la pantalla de notificaciones…).
> **Para saber qué falta de verdad, mirar "Deuda técnica y pendientes" y las tandas C/D/E de F9.**

Estrategia elegida (2026-09-01): **vertical slice primero** (Sprint FV), después rellenar módulo por
módulo. Después de FV hay algo demostrable de punta a punta para el Dr. Mendoza.

| Sprint | Contenido | Depende de | Estado |
|---|---|---|---|
| **F0** | Scaffolding, routing, auth store, cliente HTTP, tema | — | ✅ Completado |
| **F1** | Auth completa, shell, fundaciones (TanStack Query, `@primevue/forms`+Zod, errores, fechas) + F1b (diseño) + F1c (63 tests + coverage) | F0 | ✅ Completado |
| **FV** | **Vertical slice**: crear proyecto → invitar/aceptar → índice de fases → formulario 1.1 → subir evidencia → preparar/aprobar/observar (127 tests) | F1 | ✅ Completado |
| **F2** | Usuarios (SUPERADMIN) — consolidar patrón tabla + formulario + confirm | F1 | ⬜ Próximo |
| **F3** | Proyectos completo: edición, borrado, gestión de miembros, validaciones | FV | ⬜ Próximo |
| **F4** | Fases completo: historial, notificaciones (página + campana), progreso % | FV | ⬜ |
| **F5** | Contenido fases 1–2 restante (4 formularios), evidencias, ciclos, fases 3.1/3.2 | FV, F4 | ⬜ |
| **F6** | Materialidad (4.1) + matriz de riesgos y mapa de calor (4.3) | F5 | ⬜ |
| **F7** | Muestreo (4.2) — el flujo más complejo | F6 | ⬜ |
| **F8** | MPA (5.1/5.2), hallazgos, diccionario, evaluación | F4, F5 | ✅ Completado |
| **F9** | Pulido: dark mode, responsive, accesibilidad, tests, build/deploy | todos | ⬜ Próximo |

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
- [x] Verificación manual del usuario en el navegador: login con `admin@ucb.edu.bo` / `admin123`,
      recarga mantiene sesión, dark mode, logout, registro — confirmado ("se ve perfecto") tras los
      ajustes de español neutro, labels y CSS de F1b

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

- [x] `api/proyectos.ts`, `api/fases.ts`, `api/invitaciones.ts`, `api/evidencias.ts`,
      `api/entornoExterno.ts` — **todos los shapes verificados contra `/v3/api-docs` y con llamadas
      reales**, no deducidos de la documentación
- [x] Composables por recurso (`useProyectos`, `useInvitaciones`, `useFases`, `useEvidencias`,
      `useEntornoExterno`) con invalidación cruzada de queries tras cada mutación
- [x] **Crear proyecto** (Figura 16, `views/proyectos/ProyectoNuevoView.vue`): datos generales +
      `miembros: []` siempre. Zod (`schemas/proyecto.ts`) valida `fechaFin >= fechaInicio` en cliente
- [x] **Invitar al equipo**: las invitaciones se acumulan en memoria mientras se llena el formulario
      y se mandan **después** de que `POST /proyectos` devuelva el `id` real. Si alguna falla (404
      email sin cuenta, 409 duplicada) se avisa cuáles, **sin deshacer** la creación
- [x] **Aceptar invitación**: `components/InvitacionesPendientes.vue` en el panel — `GET /invitaciones`
      con Aceptar/Rechazar; al aceptar se invalidan proyectos + dashboard + notificaciones
- [x] **Lista de proyectos** (Figura 19): `DataTable` con **paginación server-side**,
      `keepPreviousData` para no parpadear al cambiar de página, fila clickeable, estado vacío propio
- [x] **Detalle de proyecto** (Figura 17): datos del encargo, índice de las 11 sub-fases agrupadas en
      los 5 padres con `ProgressBar` de `progresoPorcentaje`, y panel de equipo (miembros +
      invitaciones pendientes + invitar + **salir del proyecto**)
- [x] **Sub-fase 1.1 — Entorno externo** (Figura 21): 3 campos de texto + lista de competidores con
      agregar/quitar, guardado como **reemplazo completo** (el `orden` se deriva de la posición)
- [x] **`<SubidaEvidencias>`**: subir, listar, descargar (vía `Blob`) y borrar con confirmación;
      valida MIME y 25 MB en cliente antes de gastar la subida; resuelve el nombre de quien subió
      cruzando contra `GET /proyectos/{id}/miembros`
- [x] **Máquina de estados** (`components/fase/EncabezadoFase.vue`): preparar / aprobar / observar
      (comentario obligatorio) + historial en diálogo. Las reglas del estado viven en
      `lib/fases.ts::transicionesDisponibles` (función pura, testeada) y se combinan con `usePermisos`
- [x] `views/fases/FaseView.vue` resuelve **qué contenido mostrar según el `codigo`** de la sub-fase
      (`lib/fases.ts::CONTENIDO_SUBFASE`). Las 7 sub-fases sin pantalla propia muestran el encabezado
      —que sí funciona— y un aviso, en vez de romper la navegación
- [x] **127 tests** (eran 63): `lib/fases`, `lib/formato`, `schemas/proyecto|invitacion|entornoExterno`,
      `api/proyectos|fases|invitaciones|evidencias`, `components/EstadoFaseTag|FormInvitacion`,
      `types/domain` ampliado, `lib/fecha` con la regresión de `LocalDate`
- [x] **Verificado en el navegador de punta a punta** (headless + CDP, ver notas de sesión): crear
      proyecto por la UI con invitación → detalle → llenar 1.1 y guardar (persistido en el backend) →
      preparar → observar con comentario → subir evidencia → aprobar → todo queda bloqueado. Sin
      errores de consola

**Qué quedó mínimo a propósito y qué sprint lo completa:**

| Quedó así | Lo completa |
|---|---|
| Proyecto: no se puede editar ni borrar; no se cambia el rol de un miembro | **F3** |
| Invitaciones: no se listan las ya resueltas ni se cancela una pendiente | **F3** |
| Evidencias: sin selector de ciclo (`cicloId`) ni badge de emparejamiento cuestionario↔flujograma | **F5** |
| Historial: diálogo simple, muestra `usuarioId` sin resolver a nombre | **F4** |
| Bloqueo optimista (409 por `@Version`) no tiene manejo dedicado — cae en el toast genérico | **F5** |
| Faltan 10 de las 11 sub-fases (solo 1.1 tiene formulario; 3.1/3.2/5.1 tienen subida de archivos) | **F5–F8** |

---

### Sprint F2 — Usuarios (solo SUPERADMIN) ✅ COMPLETO (2026-09-04)

**Objetivo:** módulo autocontenido y simple para consolidar el patrón CRUD (tabla paginada +
formulario en diálogo + confirmación de borrado) que se repite en casi todos los sprints siguientes.

- [x] `api/usuarios.ts`: `GET /usuarios` (paginado), `POST`, `PUT /{id}`, `DELETE /{id}`
- [x] `DataTable` de PrimeVue con **paginación server-side**: nombre, correo, rol, estado, acciones
- [x] Diálogo de alta/edición (`components/usuario/FormUsuario.vue`). La contraseña aparece **solo
      al crear** — el backend no tiene endpoint para cambiar la de otro usuario. La regla de
      contraseña se **importa** de `schemas/auth.ts`, no se copia, para que no diverjan
- [x] Borrado con `ConfirmDialog` → **borrado lógico** (`activo = false`): fila atenuada
      (`opacity-55`) + `Tag` "Inactivo". Reactivar es un `PUT` con `activo: true`, no hay endpoint
      dedicado
- [x] Solo SUPERADMIN (guard de ruta + `SecurityConfig` del backend)
- [x] **Guard contra auto-bloqueo** (`lib/usuarios.ts`) — ver la fila de la tabla de decisiones
- [x] 30 tests nuevos (`api/usuarios`, `lib/usuarios`, `schemas/usuario`, `FormUsuario`) — 164 en
      total. Verificado en navegador: alta, edición, desactivación, reactivación y bloqueo propio

- [x] **Búsqueda y filtro por estado** (2026-09-04, tras implementarlo el backend): `q` (nombre o
      email, parcial, case-insensitive) + `activo`. Input con debounce de 300 ms, `Select`
      Todos/Activos/Inactivos, reseteo a la página 0 al cambiar el filtro y estado vacío propio de
      "ningún usuario coincide" con botón de limpiar

**Lo que NO cubre** (no está en el contrato del backend): la búsqueda **no ignora acentos** ("Perez"
no encuentra a "Pérez" — decisión asumida del backend, avisada en la UI) y el borrado es siempre
lógico — la fila nunca se elimina.

> Esta lista decía también "no hay forma de restablecer la contraseña de nadie". **Dejó de ser
> cierto el 2026-09-20**: ver el sprint de restablecimiento de contraseña más abajo.

---

### Sprint F3 — Proyectos y miembros (completo)

**Objetivo:** llevar lo que FV dejó mínimo (crear + listar) a un módulo completo.

- [ ] `api/proyectos.ts` completo: `PUT /{id}`, `DELETE /{id}`,
      `PUT/DELETE /proyectos/{id}/miembros/{usuarioId}`
- [ ] `api/invitaciones.ts` completo: `GET /proyectos/{id}/invitaciones` (todas, con estado)
- [x] ~~**Lista de proyectos** con todo: razón social, estado (`Tag` con color por `EstadoProyecto`),
      búsqueda/filtro~~ — **hecho el 2026-09-04**, adelantado a F3 porque desde SUPERADMIN la lista ya
      era inmanejable. Autoscoped al usuario (verificado: los filtros no relajan el recorte por
      membresía)
- [ ] **Alta de proyecto** pulida (Figura 16): wizard datos generales + tabla de invitaciones a
      enviar. El **creador elige su propio rol** (`rolCreador`); al invitar se elige Gerente/Supervisor/
      Senior/Junior (la UI puede agrupar "Revisores" visualmente, ver `HANDOFF.md` §5)
- [x] ~~**Edición** de datos generales (cualquier miembro)~~ — **hecho el 2026-09-07**. Diálogo en
      el detalle (`EditarProyecto.vue`), reutilizando `SelectorPeriodo`. **Trampa del contrato:**
      `ProyectoService.actualizar` hace `setPeriodo(request.periodo())` sin condición, así que un
      cuerpo sin `periodo` **borra** la cohorte en vez de conservarla — el formulario manda siempre
      el valor actual, y una casilla explícita decide entre asignar y dejar sin cohorte (si el
      selector apareciera preseleccionado en un proyecto legado, guardar cualquier cambio le
      asignaría un período que nadie eligió). Se agregó `deFechaIso` a `lib/fecha.ts` para sembrar
      los DatePicker sin el desfase de zona horaria
- [x] ~~**Gestión de miembros / invitaciones**~~ — completado en la **tanda A de F9** (2026-09-08):
      panel "invitaciones enviadas" con los tres estados y las resueltas atenuadas; cambio de rol
      (`PUT .../miembros/{id}`) con guarda propia contra la autopromoción; quitar miembro ya estaba
- [x] ~~**"Salir del proyecto"**~~ — ya estaba hecho antes de F9 y este archivo no lo registraba
      (`PanelEquipo.vue`, con confirmación y redirección a la lista)
- [x] ~~**Borrado** de proyecto~~ — hecho el 2026-09-07, pero **solo para SUPERADMIN**, no para todos los revisores (ver tabla de decisiones). Texto original del plan:
- [ ] ~~botón solo para revisores (`usePermisos().puedeBorrarProyecto`),
      `ConfirmDialog` fuerte (borrado físico en cascada)
- [x] ~~Validación de fechas en cliente~~ — el `refine` de `proyectoSchema`, compartido ahora con `proyectoEditarSchema`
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
- [x] ~~`api/contenido.ts` completo~~ — se hizo **un módulo por recurso** (`api/naturalezaEntidad.ts`, `api/alcanceObjetivo.ts`, `api/tiempoRecurso.ts`) en vez de un archivo común, igual que `entornoExterno.ts`: cada uno tiene su composable y su esquema al lado
- [x] ~~**Fase 1.2 — Naturaleza de la entidad**~~ — hecho el 2026-09-07: tres campos de texto + bloque de análisis de riesgo (`contexto=ANALISIS_RIESGO`)
- [x] ~~**Fase 2.1 — Alcance y objetivos**~~ — hecho el 2026-09-07. Se implementó la mejora sugerida, pero con un botón **explícito** ("Traer del equipo del proyecto") y no precargando solo: rellenarlo automáticamente confundiría el roster descriptivo con el RBAC y escribiría datos que el usuario no puso. No duplica si se pulsa dos veces, y precarga el cargo con el rol de proyecto como punto de partida editable
- [x] ~~**Fase 2.2 — Tiempo y recursos**~~ — hecho el 2026-09-07. Los **entregables son tres casillas fijas**, no una lista libre: así el duplicado que el backend rechaza con 400 no se puede ni construir. Las cinco fechas usan `deFechaIso`/`aFechaIso`, y el esquema cruza las dos parejas de fechas (el backend no las valida entre sí)
- [ ] `GET` de un formulario antes del primer `PUT` devuelve `200` con campos en `null` (no `404`) —
      manejar como "formulario vacío"
- [x] ~~**Bloqueo optimista**: manejar el 409 al guardar~~ — hecho, con una **salvedad importante**: las cuatro entidades llevan `@Version` y el backend devuelve 409 "Conflicto de edición", pero **el `PUT` no manda ninguna versión**, así que esto NO detecta "alguien editó mientras tenías el formulario abierto" — ese caso pasa sin conflicto y gana quien guarda último. El 409 solo salta con dos escrituras **en vuelo**. Se maneja igual (`esConflictoDeEdicion` + `AvisoConflicto.vue`, con botón de recargar y sin ofrecer reintentar, que pisaría lo ajeno). Para detectar de verdad el formulario obsoleto haría falta que el request lleve la versión — cambio de contrato, ver deuda técnica
- [x] ~~**Fase `APROBADO`**: todos los formularios y subidas en solo lectura~~ — verificado en navegador sobre 2.2 aprobada: datos cargados y visibles, todos los campos deshabilitados, sin botones de guardar ni de agregar filas, y el bloque de subida con su aviso
- [x] ~~**Ciclos de auditoría**~~ — hecho el 2026-09-07. Catálogo por proyecto, con alta rápida desde 3.1 y desde 3.2 indistintamente (no hay orden obligatorio entre esas sub-fases). El 409 por nombre repetido se muestra **dentro del diálogo**, que queda abierto para corregir
- [x] ~~**Fases 3.1 y 3.2**: selector de ciclo~~ — `SubidaEvidencias` gana el prop `conCiclo` (solo 3.1 y 3.2 lo activan): filtra el listado, etiqueta lo que se sube y agrega la columna "Ciclo". Falta la vista de emparejamiento cuestionario↔flujograma lado a lado, que se puede hacer cuando haga falta
- [ ] **Ignorar** las pantallas obsoletas del PDF de mockups: "Cuestionarios de control interno"
      interactivos y "Gestión de preguntas CI" (`HANDOFF.md` §9)
- [ ] Tests + verificación manual de cada formulario y de la subida/descarga real de un archivo

---

### Sprint F6 — Materialidad y matriz de riesgos (fase 4) ✅ COMPLETO (2026-09-08)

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

### Sprint F7 — Muestreo de auditoría (fase 4.2) ✅ COMPLETO (2026-09-08)

**Objetivo:** el flujo más largo del sistema. 3 sub-pasos visibles (población → configuración →
resultado) con varios pasos intermedios.

- [x] `api/muestreo.ts` con los 8 endpoints (`HANDOFF.md` §10, sección Muestreo)
- [x] **Paso A — Carga de población**:
  - Subir Excel → `POST .../poblacion/vista-previa` (primeras ~15 filas crudas, sin persistir)
  - UI para que el usuario **indique la fila de encabezado y mapee las columnas**
    (número de fila, código, cliente, saldo) — los Excel reales no tienen layout fijo
  - `POST .../poblacion` (importación real con el mapeo) — también guarda el Excel como evidencia
  - `GET .../poblacion` — vista previa paginada + totales (puede haber decenas de miles de filas)
- [x] **Partidas específicas**: el usuario marca a mano los saldos anómalos/grandes
      (`POST .../partidas-especificas`, reemplazo completo del set). Botón "Candidatos IA"
      **deshabilitado** con tooltip
- [x] **Paso B — Configuración** (`GET/PUT .../muestreo`): cuestionario (materialidad de ejecución,
      factor de confianza, ...). `POST .../ejecutar` calcula intervalo y tamaño y corre la selección
      sistemática. Validaciones del backend → 400 (config incompleta, factor no numérico, población
      vacía): mostrarlas claras
- [x] **Paso C — Resultado** (`GET .../resultado`): lista de `muestreo_elemento` seleccionados.
      `POST .../confirmar` — solo valida que `ejecutar` corrió, **no cambia el estado de la fase**
      (el usuario manda la fase a revisión aparte con la acción de F4)
- [x] Componente de "stepper" (PrimeVue `Steps`) para el flujo
- [x] Tests + verificación manual de punta a punta con un Excel real

---

### Sprint F8 — MPA, programas de auditoría, hallazgos, diccionario, evaluación ✅ COMPLETO (2026-09-08)

**Objetivo:** fase padre 5 + los módulos de cierre. Varios son CRUD sencillos (reutilizan el patrón
de F2).

- [x] **Fase 5.1 — Programas de auditoría**: solo subida (`<SubidaEvidencias>` con
      `contexto = PROGRAMA_AUDITORIA`) — ya venía de F5
- [x] **Fase 5.2 — MPA** (`components/fase/MpaPanel.vue`): descarga del borrador `.docx`, subida de
      la versión final y estado de bloqueo con su fecha
- [x] **Hallazgos** (`api/hallazgos.ts` + `components/proyecto/PanelHallazgos.vue`): CRUD completo,
      colgado del **proyecto**, en la pantalla de detalle
- [x] **Diccionario** (`api/diccionario.ts` + `views/diccionario/DiccionarioView.vue`): listado
      agrupado por `descripcion`, búsqueda, filtro por categoría, alta y borrado para SUPERADMIN.
      `DOCUMENTO` se descarga; `VIDEO` se reproduce en un diálogo (YouTube / Vimeo / Drive) o se
      abre en una pestaña si el proveedor no se reconoce
- [x] **Evaluación** (`api/evaluaciones.ts` + `components/proyecto/PanelEvaluaciones.vue`): lista de
      miembros con su nota, diálogo para ponerla. Sin figura en el canvas, diseñada acá
- [x] Tests (342 en total) + verificación de punta a punta en el navegador

**Lo que se encontró verificando el contrato contra el backend corriendo** (2026-09-08):

| Hallazgo | Cómo se resolvió del lado del frontend |
|---|---|
| ~~`POST /diccionario` **sin cuerpo multipart** responde 500, no 400~~ — **corregido en el backend el 2026-09-08** (tres excepciones de Spring MVC sin handler propio caían en el catch-all; ahora son 400) | `crearDocumento` manda siempre un `FormData`, vacío si hace falta. Se mantiene: sin cuerpo la petición se rechaza igual por Content-Type y no se ve el motivo real |
| El `url` de un `DOCUMENTO` viene como `/api/v1/diccionario/{id}/download`, con el prefijo que ya está en el `baseURL` de axios | La descarga arma la ruta por su cuenta; ese campo no se usa para pedir el archivo |
| ~~El `Content-Disposition` del diccionario trae el **nombre del registro sin extensión**~~ — **corregido en el backend** (migración V14: guarda el nombre del archivo original). Los registros **anteriores** a la migración siguen bajando sin extensión | `descargarArchivo` completa la extensión a partir del tipo real de la respuesta. Sigue haciendo falta para esos registros viejos; para los nuevos no hace nada |
| `POST /fases/{id}/mpa/final` es **repetible**: la segunda subida responde 200 y deja *otra* evidencia `MPA_FINAL`, sin reemplazar la anterior | La pantalla lista las versiones subidas y permite borrar la vieja, en vez de mostrar "el" archivo final |
| Ninguno de los endpoints de MPA valida que la fase sea la 5.2 (sobre cualquier otra responden 200) | El panel se monta solo desde `lib/fases`, en 5.2 |
| `POST /proyectos/{id}/hallazgos` con `{}` responde 201 y crea un hallazgo con los cinco campos en `null` | `schemas/hallazgo` exige al menos uno lleno |
| ~~`GET /proyectos/{id}/evaluaciones` lo responde **cualquier miembro**, con las notas de todo el equipo~~ — **corregido en el backend**: ahora exige revisor igual que el `POST` | El panel se le muestra solo a revisores, y desde el arreglo eso **coincide con lo que el servidor permite** en vez de taparlo |
| ~~Un `usuarioId` inexistente en `POST /evaluaciones` responde **500**~~ — **corregido en el backend**: valida existencia y devuelve 404 con el motivo | No se llega desde la UI igual (el miembro se elige de una lista) |

**Defecto propio encontrado en la verificación y corregido:** el campo de la nota usaba
`InputNumber` con `:min`/`:max`. El navegador corre en `es-419`, donde el separador decimal es la
**coma**: escribir `87.5` daba `875`, y el `:max` lo recortaba a **100 en silencio**. En un campo de
calificaciones eso convierte un 87,5 en la nota más alta sin avisar. Se quitó el `:max` —el rango lo
valida el esquema, con el mensaje a la vista— y se agregó una ayuda que dice qué separador espera
este navegador (`lib/formato.ts` → `separadorDecimal()`, leído del mismo `Intl` que usa el
componente para que no puedan discrepar).

---

### Sprint F9 — Cierre (en curso)

Se reorganizó en tandas porque la IA y el despliegue se están destrabando recién ahora: **A, B y C
no dependen de nada externo; D y E se activan solo si esas trabas se levantan.** Si no salen a
tiempo, A+B+C dejan el proyecto defendible igual.

#### Tanda A — Los tres pendientes de F3 ✅ COMPLETA (2026-09-08)

- [x] **Historial de invitaciones enviadas** en `PanelEquipo.vue`: los tres estados
      (`PENDIENTE`/`ACEPTADA`/`RECHAZADA`) con las resueltas atenuadas, porque la lista es historial
      y no cola de trabajo. Antes solo se listaban las pendientes
- [x] **Cambiar el rol de un miembro** (`PUT /proyectos/{id}/miembros/{usuarioId}`, body
      `{ rol }`), con diálogo propio y las opciones inviables **atenuadas y con su motivo** en vez
      de ocultas
- [x] **Salir del proyecto** — ya estaba implementado; se verificó de punta a punta

- [x] **Cancelar una invitación pendiente** (`DELETE /invitaciones/{id}`) — llegó del backend el
      mismo día, ver abajo

**Hallazgo de seguridad, encontrado acá y ya cerrado en el backend:** `PUT .../miembros/{usuarioId}`
exigía solo `@proyectoSecurity.esMiembro`. **Cualquier miembro podía cambiarle el rol a cualquiera,
incluido a sí mismo** — un JUNIOR podía ascenderse a GERENTE y pasar a aprobar sus propias fases,
que es exactamente lo que la herramienta existe para impedir. Es la misma forma del auto-bloqueo de
SUPERADMIN que se atajó en F2.

Se atajó primero en la UI (`motivoBloqueoCambiarRol`, `lib/proyectos.ts`) dejando claro que **una
guarda de cliente no es una protección**, y el backend lo cerró después, el 2026-09-08: ahora exige
`esRevisor` y responde 409 (`CambioRolPropioException`) si alguien intenta cambiar su propio rol.
Verificado: JUNIOR y SENIOR reciben 403, el autoascenso 403, y un SUPERVISOR sobre sí mismo 409.

**Ajuste que salió de esa verificación:** la guarda del frontend exceptuaba al SUPERADMIN de la
regla del rol propio, con el argumento de que su poder viene del rol de sistema y cambiárselo no le
suma nada. El backend **no** hace esa excepción: un SUPERADMIN que además es miembro recibe el mismo
409. Se quitó la excepción — el argumento era defendible, pero ofrecer un botón que siempre termina
en error es peor que no ofrecerlo.

También se agregó `motivoRolDejariaSinCobertura`, que espeja el `validarBalanceMinimo` del servidor
para poder atenuar la opción imposible en el desplegable en vez de dejar elegirla y fallar con un
409 después.

**Cancelar invitaciones** (`DELETE /invitaciones/{id}`, también del 2026-09-08): lo puede hacer
**cualquier miembro del proyecto**, no solo quien la mandó; 409 si ya fue respondida; la persona
invitada no puede (para ella el camino es rechazar). **Es un borrado, no un estado**: la invitación
desaparece del historial, no queda como "CANCELADA". La confirmación lo dice.

**Verificado en el navegador con tres sesiones sobre el mismo proyecto** (SUPERADMIN, operativo y
SUPERVISOR): el operativo no tiene ningún botón de rol habilitado pero sí puede cancelar
invitaciones, el revisor puede con los demás pero no consigo mismo, el SUPERADMIN tampoco sobre su
propia fila, la cancelación desaparece del backend y de la pantalla, y salir del proyecto redirige y
quita la membresía. Consola limpia y sin peticiones fallidas en los tres roles.

#### Tanda B — Auditoría, validación y pulido ✅

**Auditoría hecha el 2026-09-08/09**: 21 pantallas × 2 anchos (390 / 1440) × 2 temas = 84
combinaciones, sobre un proyecto sembrado con las 11 sub-fases llenas, equipo, hallazgos y estados
variados (`scratchpad/sembrar.mjs`). Medición automática de desbordes, texto diminuto y blancos de
clic, más revisión visual de las capturas.

**El hallazgo principal no fue visual.** Al sembrar datos realistas aparecieron cuatro campos donde
**la columna de la base es mucho más corta que lo que el formulario dejaba escribir**, y el backend
—que no tiene `@Size` en los DTO de las fases 1 y 2— responde un **500 opaco** en vez de un mensaje:

| Campo | Columna | El esquema permitía |
|---|---|---|
| 1.2 `estructuraPropiedad` | `VARCHAR(60)` | **5000** |
| 2.1 `equipo.cargo` | `VARCHAR(100)` | 200 |
| 2.1 `equipo.responsabilidad` | `VARCHAR(255)` | 500 |
| 2.1 `equipo.nombre`, 2.2 `sucursal`, 1.1 `competidor` | 150 / 150 / 200 | sin tope |

El peor es `estructuraPropiedad`: **60 caracteres es menos que una frase**, y el comentario del
esquema afirmaba que las tres columnas eran `TEXT` — era falso.

- [x] **`schemas/limites.ts`**: los largos de columna en un solo lugar, comparables de un vistazo
      contra `V1__baseline.sql`. Estaban implícitos o directamente mal, y así se coló el bug
- [x] Corregidos los cuatro esquemas de las fases 1 y 2
- [x] **Escritos los dos esquemas que faltaban**: `schemas/materialidad.ts` y `schemas/muestreo.ts`.
      `MaterialidadForm` (4.1) y `MuestreoConfiguracion` (4.2) eran los **únicos formularios sin
      ninguna validación de cliente** — mandaban lo que se escribiera
- [x] Validación del nombre de población en el paso A de 4.2 (`VARCHAR(150)`, se prellena con el
      nombre del archivo, que puede ser larguísimo)
- [x] Quitados los `:min`/`:max` de los `InputNumber` de 4.1 y 4.2 — **recortan en silencio** al
      perder el foco, el mismo defecto que ya se había corregido en el campo de nota de F8. El rango
      lo valida el esquema, con el mensaje a la vista
- [x] `ResizeObserver` en `test/setup.ts`: sin él no se puede montar en tests ningún componente con
      un `Textarea` de PrimeVue
- [x] Tests: `schemas/__tests__/limites.spec.ts` prueba **el límite y el límite + 1** de cada campo
      (un test con un valor enorme habría pasado igual con el número mal), y
      `components/__tests__/ValidacionFormulariosFase.spec.ts` verifica que el error salga junto al
      campo y que ejecutar el muestreo tampoco saltee la validación
- [x] **Verificado en el navegador contra el backend real** (2026-09-09): 1.1 competidor (200),
      1.2 estructura de propiedad (60), 2.2 sucursal (150), 4.1 punto de referencia (60) y 4.2 factor
      de confianza (20). En los cinco el error sale junto al campo, **no se dispara ninguna petición**
      y no aparece ningún 500. El camino feliz sigue guardando y persistiendo (comprobado releyendo
      del backend). Los tres campos del equipo del encargo (2.1) quedan cubiertos por los tests de
      esquema: son el mismo patrón de lista que 1.1 y 2.2, ya verificados

**Segunda tanda de arreglos de calidad (2026-09-09), los tres verificados en el navegador:**

- [x] **`api/http.ts` no definía ningún `timeout`** — axios por defecto es infinito, así que una
      petición colgada dejaba el spinner girando para siempre, sin mensaje ni salida salvo recargar.
      Ahora hay `TIMEOUT_MS` (30 s, holgado a propósito por el arranque en frío de Cloud Run) y
      `TIMEOUT_ARCHIVOS_MS` (5 min) para todo lo que sube o baja archivos: evidencias, diccionario,
      MPA, población del muestreo y descargas. El mensaje del timeout se traduce a algo legible —
      el de axios es "timeout of 30000ms exceeded"
- [x] **El input de competidores (1.1) no tenía `aria-label`**, a diferencia de sus dos hermanos:
      2.1 (equipo) y 2.2 (sucursales) sí lo tienen. Solo llevaba `placeholder`, que desaparece al
      escribir y no cuenta como etiqueta para un lector de pantalla
- [x] **Quedaban tres `InputNumber` con `:min="0"`** (presupuesto en 2.2, horas presupuestadas al
      crear y al editar proyecto). Mismo recorte silencioso que ya se había quitado en 4.1 y 4.2;
      dejarlos hacía a la app inconsistente consigo misma. Verificado: escribir `-5` ahora lo deja
      escrito y avisa "No puede ser negativo", en vez de convertirlo en 0 sin decir nada

**Cierre de la tanda B (2026-09-09), los tres hallazgos de la auditoría:**

- [x] **Desborde horizontal en `/proyectos/:id`** — era la única pantalla que se salía del viewport
      (45 px con correos realistas, 153 px con correos largos). **La causa raíz estaba en el grid**,
      no en los paneles: los dos `lg:col-span-*` no tenían `min-w-0`, y un item de grid tiene
      `min-width: auto`, o sea que no puede encoger por debajo del ancho mínimo de su contenido. El
      `truncate` de adentro no alcanzaba porque necesita un contenedor con ancho definido. Se agregó
      `min-w-0` a las dos columnas y `flex-1 min-w-0` al lado del texto de cada fila (equipo,
      invitaciones y evaluación), y de paso la lista de invitaciones ahora trunca como la de
      miembros — antes eran la misma tarjeta con marcado distinto
- [x] **Mapa de calor**: las celdas **vacías se atenúan enteras** (35 %) y las que tienen riesgos
      llevan un anillo sutil. Antes todas iban a plena saturación y el mapa se leía como un degradado
      donde no se distinguía dónde caían los riesgos — lo único que un mapa de calor debe contestar
      de un vistazo. El color de banda se conserva en las 25 celdas para que la escala siga
      entendiéndose, y el texto para lector de pantalla ahora dice si hay riesgos o no
- [x] **Blancos de clic**: los cuatro enlaces de texto por debajo de 24 px ("Regístrate", "Inicia
      sesión", los nombres de proyecto del panel y "Ver todos los proyectos") pasaron a `py-1 -my-1`,
      que agranda el área sin mover nada de sitio
- [x] Borrado `components/ViewPendiente.vue`, sin uso desde F8

**Resultado de repetir la auditoría completa: 84 combinaciones, cero hallazgos.** Las 42 capturas
móviles miden exactamente 390 px (la del detalle de proyecto medía 543). Ningún desborde, ningún
blanco de clic chico, ningún texto diminuto, consola limpia.

**Cierre de la tanda B (2026-09-09, tarde): los tres puntos que no salían de la medición visual.**

La lección de esta tanda es que las tres cosas que faltaban **no se ven mirando capturas**, y por eso
habían sobrevivido a una auditoría de 84 combinaciones sin un solo hallazgo. Hubo que medirlas.

**1 · Dark mode → contraste.** El barrido de clases dio cero: no quedaba ni una clase clara sin su
pareja `dark:`. Pero midiendo el contraste real de cada texto contra su fondo aparecieron **464
incumplimientos de WCAG AA**, 293 de ellos en oscuro. La causa era una sola y estaba en todas partes:

- `text-surface-500`, el gris del texto secundario de la aplicación, da **3,75:1 en oscuro** (203
  casos). Y `text-surface-400` da **2,56:1 en claro**. Se unificaron en
  `text-surface-600 dark:text-surface-400`, que pasa en los dos temas (7,58 y 6,96)
- **La atenuación por `opacity` multiplicaba el problema.** Notificaciones leídas al 60 %,
  invitaciones resueltas al 60 %, usuarios desactivados al 55 %: el texto secundario de esas filas
  caía a 2,3:1. Se quitó en los tres — el estado ya lo dice una etiqueta, que se lee mejor que un
  matiz
- **El mapa de calor se contradecía a sí mismo.** Su comentario decía que los números van siempre
  "para quien no distinga rojo de verde", y la celda vacía los dibujaba al **24 % de opacidad**
  (0,35 de la celda × 0,7 del número), a 1,5:1. La atenuación pasó al fondo (`CLASES_BANDA_VACIA`):
  la celda se sigue viendo apagada y los números se leen
- **Aura pinta varias severidades con el escalón 500, que no llega a 4,5:1.** El peor era el botón
  **"Aprobar"** —la acción principal del revisor— a **2,28:1**. Corregido en `assets/theme.ts` junto
  con el badge de notificaciones, "Observar", los avisos de fase y el filtro del diccionario

**2 · Accesibilidad.** Tres `<div>`/`<li>` con `@click` que **el teclado no alcanzaba**, y el peor
era el índice de sub-fases del proyecto: *la única puerta de entrada a las 11 pantallas de trabajo*.
Ahora es un `<RouterLink>` de verdad (teclado, Enter, y abrir en otra pestaña para comparar dos
sub-fases). Las notificaciones pasaron a `<button>`.

También: **Escape no cerraba los diálogos** cuando el foco estaba en un `Select` — PrimeVue detiene
la tecla aunque su desplegable esté cerrado, y el `Dialog`, que escucha en burbuja, nunca se entera.
Afectaba a casi todos los diálogos, porque casi todos tienen un `Select`. Se corrige desde fuera en
`lib/escapeEnDialogos.ts`, y **solo cuando la tecla se tragó de verdad**, para no competir con el
comportamiento normal. Y se tradujeron los textos ARIA de PrimeVue: el botón de cerrar de todos los
diálogos se anunciaba como *"Close"* en una aplicación entera en español.

Lo que **no** hizo falta tocar: el foco es visible en las 123 paradas de tabulación. Los campos de
Aura lo señalan tiñendo el borde (3,16:1 contra el estado en reposo, por encima del 3:1 que pide
WCAG 2.4.11), no con anillo — es un indicador válido, solo distinto.

**3 · Estados de error.** Existía `QueryState` con su botón "Reintentar"… y **solo lo usaban dos
vistas**. Los otros dieciocho componentes escribían a mano un `<Message severity="error">` sin
salida: ante un fallo de red el usuario quedaba mirando "No se pudo cargar el contenido de la fase."
con la única opción de recargar la página. Se unificaron todos en `components/ErrorDeCarga.vue`, que
`QueryState` también usa, así que ahora hay **una sola implementación y un solo aspecto**.

Y de paso apareció algo peor, cortando la API con el navegador para probarlo: **el backend caído te
cerraba la sesión.** `restaurar()` trataba cualquier fallo de `/auth/me` como sesión inválida y
**borraba los tokens**, que seguían siendo válidos; al volver el servidor había que iniciar sesión de
nuevo. Ahora solo cierra ante un 401/403 —lo que el servidor dice sobre la sesión— y no ante un
timeout, un corte de red o un 500. Es el criterio que el propio archivo ya enunciaba tres líneas más
abajo, para `refrescarPerfil()`, y que `restaurar()` no seguía.

**Dos veces la herramienta acusó a la aplicación y estaba equivocada ella**, y las dos veces valió la
pena comprobarlo antes de "arreglar" nada:

- Los primeros 1.005 hallazgos de contraste, con ratios de 1:1, salían de leer los `oklch()` de
  Tailwind 4 con un regex de números. Se pasó a convertir el color con un canvas
- Los `Message` "invisibles" eran la ventana de Edge tapada: **con la página oculta el navegador
  congela las animaciones**, la transición de entrada no termina, Vue no retira la clase
  `enter-from` y todo lo que entra con un fundido se queda en `opacity: 0`

Las tres herramientas llevan ahora **anclas de cordura** que abortan la corrida si el medidor no es
de fiar (blanco que no da blanco, `oklch` que da negro, texto del `body` bajo 7:1, ventana oculta).

#### Pulido visual — esqueletos, movimiento y estados vacíos ✅ (2026-09-09)

Cierra los cuatro puntos que quedaban del apunte de F1b (`NEXT_STEPS.md:256`, escrito el
2026-09-03): *skeletons de carga, micro-interacciones, ilustraciones de estado vacío y transiciones
de lista*. Va **antes** de la tanda C porque los esqueletos y los estados vacíos cambian lo que se ve
en una captura.

**Ninguna librería nueva.** Vue 3 ya hace FLIP en `<TransitionGroup>` (que es lo que se compraría con
`@formkit/auto-animate`), Tailwind 4 cubre duraciones y curvas, y PrimeVue ya traía `Skeleton`
instalado. Se descartó `motion-v`/`@vueuse/motion` (20–30 kB de física de resortes que un formulario
de auditoría no necesita) y **se decidió no activar `Ripple`**: la onda al pulsar es un gesto de
Material Design y contradice la estética sobria de Aura.

**El principio, que ordena todo lo demás:** cada animación tiene que contestar *"¿qué acaba de
cambiar y por qué?"*. Los errores de validación, las confirmaciones destructivas y el bucle
preparar/aprobar/observar siguen siendo instantáneos.

- [x] **Escala de movimiento en el `@theme`**: tres duraciones y dos curvas, con tope de 300 ms.
      Coincide con lo que Aura ya usaba (0,2 s / 0,15 s) en vez de inventar otra
- [x] **`prefers-reduced-motion` global.** Antes cubría **solo** las clases `.ruta-*`: ni la barra de
      progreso ni una sola animación de PrimeVue quedaban neutralizadas. Las duraciones se ponen en
      `0.01ms` y **no en `none`**, porque Vue espera `transitionend`/`animationend` para retirar la
      clase `enter-from` y sin ese evento el elemento se queda en `opacity: 0` para siempre
- [x] **Claves estables en las listas editables** (`lib/listaEditable.ts`). Las tres listas hijas de
      las sub-fases usaban el índice, y **eso ya se veía mal sin animación de por medio**: al borrar
      la fila 2 de 4 las claves se corrían, Vue reutilizaba los nodos y los textos parecían saltar
      hacia arriba en vez de desaparecer la fila borrada. Verificado en vivo: ahora desaparece la que
      corresponde
- [x] **Esqueletos de carga** (`components/esqueleto/`, sobre el `Skeleton` de PrimeVue) en lugar de
      los 15 `<p>Cargando…</p>` y 4 de los 6 spinners de página. Era el salto de layout más repetido
      del sistema: **las 11 sub-fases** sustituían una línea de texto por un formulario entero.
      Medido: el hueco de 1.2 ocupa **141 px, exactamente lo que ocupa el contenido cargado**
- [x] **Transiciones de lista** con `<TransitionGroup>`: las de las sub-fases y la de invitaciones al
      crear proyecto. `.lista-leave-active` va en posición absoluta para que los demás elementos
      empiecen a subir mientras el que se va todavía se desvanece
- [x] **`components/EstadoVacio.vue`**, una implementación y un aspecto. Había **dos patrones**: los
      listados de proyectos y usuarios con icono + frase + acción, y todo el resto con un `<p>`
      suelto. Mismo movimiento que se hizo con `ErrorDeCarga`
- [x] **Micro-interacciones**: resaltado breve del `EstadoFaseTag` al cambiar de estado (el toast sale
      lejos y llega en otro momento que el propio cambio), transición de color en las celdas del mapa
      de calor, fundido del contador de la campana, y transición en los seis `hover:` que saltaban

**Y seis defectos que aparecieron al mirar de cerca, que no eran de estética:**

- [x] **El router no tenía `scrollBehavior`.** Entrar a una sub-fase desde el pie del índice **no
      subía al tope**: heredaba el desplazamiento. Verificado: de 3.615 px a 0
- [x] **De sub-fase a sub-fase no había transición**: el `:key` era `route.name`, y dos fases son la
      misma ruta con nombre. Ahora es `route.path` (no `fullPath`, que incluiría los parámetros de
      consulta y remontaría la vista en cada tecla si algún día se sincronizan filtros a la URL)
- [x] **El filtro del diccionario no tenía debounce**, a diferencia de proyectos y usuarios: cada
      tecla recomponía la lista y desaparecían secciones enteras letra por letra
- [x] **Los avisos de materialidad parpadeaban al teclear**: escribiendo "75" el aviso aparecía con
      el 7 y se iba con el 5. El cálculo sigue siendo inmediato; lo que se demora es mostrarlo
- [x] **La barra de progreso superior** desaparecía de un corte seco (su `transition` no incluía
      `opacity`) y llevaba `role="progressbar"` junto a `aria-hidden="true"`, que se contradicen.
      Y las barras del detalle de proyecto tardaban **1 segundo** en llegar a su valor mientras el
      porcentaje en texto aparecía al instante: durante ese segundo decían cosas distintas
- [x] **La insignia de la campana se veía mordida** (reportado por el usuario). No era lo que
      parecía: la insignia **no se sale del botón** —queda 1 px adentro por arriba y 5 px por la
      derecha—. El botón es `rounded`, o sea `border-radius: 50%`, **y PrimeVue le pone
      `overflow: hidden`**: esa combinación recorta contra el **círculo**, no contra el cuadrado, y
      la insignia vive justo en la esquina que queda afuera (su vértice cae a 25,6 px del centro,
      con radio de 21 px). Se resuelve con `overflow-visible`, que se puede quitar sin riesgo porque
      ese `hidden` está para contener la onda del ripple y el ripple está desactivado.
      De paso: el `OverlayBadge` es un bloque y su hijo es un elemento en línea, así que su alto lo
      marcaba la línea de texto (24 px) en vez del icono (16 px) y la campana quedaba **2 px sobre
      el centro**; con `flex` se ajusta. Verificado en los dos temas: ningún ancestro recorta e icono
      centrado en 0 px

**Verificación:** 431 tests (16 nuevos: `listaEditable`, `EstadoVacio`, `EstadoFaseTag`), las tres
auditorías anteriores sin regresiones (contraste **0**, teclado **0**, visual **0**) y una nueva de
movimiento en cero. La guarda de invariantes gana una regla: ninguna lista se identifica por la
posición, con una salida explícita (`clave-por-posicion: …`) para el único caso legítimo — las celdas
de una fila de planilla, donde la posición *es* la identidad.

#### Tanda C — Manual de usuario y capturas ⬜

- [ ] Recorrido completo con datos realistas y capturas por pantalla. **Es un entregable de la
      tesis**, no pulido opcional. Va después de B para no rehacer capturas

#### Tanda D — Despliegue ⬜ (bloqueada por GCP)

**Precondición ajena al frontend:** el backend tampoco está desplegado (tiene `Dockerfile` y CI,
pero ningún pipeline de deploy ni proyecto de GCP).

- [ ] Build con `VITE_API_BASE_URL` real; elegir hosting estático
- [ ] Agregar el origen a `SAD_UCB_CORS_ALLOWED_ORIGINS` — **es CSV sin espacios**: el backend hace
      `split(",")` sin `trim()`, así que un espacio tras la coma rompe el match
- [ ] **Probar las descargas contra un bucket real.** Con `storage.tipo=gcs` los endpoints de
      descarga responden **302 a una signed URL**; axios sigue redirecciones solo, pero el bucket
      necesita CORS y el `Content-Disposition` puede faltar (ahí se vuelve load-bearing el
      completado de extensión de `api/descargas.ts`). El propio backend documenta ese camino como
      nunca ejecutado
- [x] ~~**Timeout explícito en axios**~~ — **ya está, y la nota quedó vieja** (verificado el
      2026-09-21). `api/http.ts` define dos topes: 30 s general y 5 min para archivos. Lo que sigue
      valiendo del apunte original es el motivo por el que importa: Cloud Run escala a cero y la
      primera petición tras un rato puede tardar varios segundos, así que al desplegar conviene
      comprobar que 30 s alcanzan para un arranque en frío

#### Tanda E — Cablear la IA ⬜ (bloqueada por el pago de Gemini)

Los dos botones ya existen deshabilitados (`MatrizRiesgos.vue`, `MuestreoPoblacion.vue`) y el badge
"IA" de la matriz ya se pinta cuando `sugeridoPorIa` llegue en `true`.

- [ ] `POST /fases/{id}/riesgos/sugerencias-ia` y `POST /fases/{id}/muestreo/candidatos-ia`.
      **Síncronos** (el backend usa `RestClient`, bloqueante) y **persisten del lado del servidor**:
      el patrón es POST → spinner → refetch del listado que ya se consume
- [ ] Sumar `candidatoIa` a `PoblacionElemento` — el DTO del backend todavía no lo expone aunque la
      columna exista. `candidatoIa` y `seleccionado` son **independientes**: la tabla necesita las
      dos columnas ("nunca los fusiones", `HANDOFF.md` §7)
- [ ] Timeout propio más largo y degradación elegante: si la IA se cae, se sigue trabajando a mano
- **No implementar el botón "Revisión IA" del MPA** aunque el mockup lo muestre: `HANDOFF.md:370` lo
  declara descartado. `MpaPanel.vue` no lo tiene, y así debe quedar

**Riesgo de E:** el contrato frontend↔backend de esos dos endpoints **no está escrito en ningún
lado** — `HANDOFF.md` §7 solo especifica el contrato interno con el microservicio Python y está
marcado "(propuesto)". No se pueden tipar los DTOs por adelantado; hay que verificarlos contra
`/v3/api-docs` cuando existan.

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
| 2026-09-03 | Política de contraseña en el registro: 8–100 + al menos 1 letra y 1 número (`src/schemas/auth.ts`). Se evita exigir mayúsculas/símbolos (NIST 800-63B) | Pedido del usuario para acercarse a estándares de seguridad. **Por ahora es solo del frontend** — ver deuda técnica. **Actualizado el 2026-09-04: el máximo pasó a 72 y la regla ya vive en el backend (`@PasswordSegura`), ver fila del 2026-09-04** |
| 2026-09-03 | Nivel de tests: **unit + component con Vitest**, sin E2E por ahora | Decisión del usuario, pensando en el requisito de pruebas unitarias de la defensa. Resuelve la pregunta abierta 7. Reevaluar E2E (Playwright) en F9 si hace falta |
| 2026-09-03 | `clearMocks: true` en `vitest.config.ts` | Sin esto, los mocks de `vi.mock` (usados en `stores/auth.spec.ts`) acumulan llamadas entre tests del mismo archivo — hizo fallar un test real (`register` "llamado 3 veces" en vez de 1) |
| 2026-09-03 | `@vitest/coverage-v8` + `npm run test:coverage`, cobertura alta a propósito solo en la capa de lógica (lib/stores/schemas/types), no en vistas | Las vistas todavía cambian mucho sprint a sprint; testearlas ahora sería frágil. La lógica (fechas, validación, sesión, tema) ya es estable y es donde un bug es más costoso |
| 2026-09-04 | `POST /evidencias` manda `faseId`/`contexto`/`cicloId` como **query params** (el multipart lleva solo `archivo`) | El backend los declara con `@RequestParam`, que en multipart Spring resuelve tanto de la query como de las partes del formulario: **las dos formas funcionan** (verificado, `201` en ambas). Se eligió query param porque es lo que muestra el OpenAPI; `GUIA_FRONTEND.md` §1, que describe la variante multipart, también es correcta |
| 2026-09-04 | Las reglas de la máquina de estados viven en una **función pura** (`lib/fases.ts::transicionesDisponibles`), no dentro del componente | Es la lógica de negocio más delicada del sistema (APROBADO es terminal, no hay despreparar). Fuera del componente se puede testear sin montar nada y se reutiliza cuando otras pantallas la necesiten |
| 2026-09-04 | `lib/fases.ts::CONTENIDO_SUBFASE` mapea `codigo` → qué renderizar; las sub-fases sin pantalla muestran el encabezado + un aviso | Una sola vista de fase para las 11, en vez de 11 rutas. Las que faltan siguen navegables y su flujo de aprobación funciona desde ya |
| 2026-09-04 | Los `LocalDate` del backend (`"YYYY-MM-DD"`) se formatean **sin pasar por `Date`** | `new Date("2026-01-01")` es medianoche **UTC**; al mostrarlo en `America/La_Paz` (UTC-4) restaba un día. Bug real detectado en la verificación con navegador; hay test de regresión |
| 2026-09-04 | `FormInvitacion` usa **container queries** (`@container` / `@md:`), no breakpoints de viewport | El mismo formulario vive en una tarjeta ancha (nuevo proyecto) y en la columna angosta del panel de equipo. Con `sm:` se aplastaba en la columna angosta, porque mide la ventana y no el contenedor |
| 2026-09-04 | El plugin de PrimeVue se registra global en `src/test/setup.ts` (`config.global.plugins`) | Sus componentes leen `$primevue` al renderizar: sin el plugin, montar cualquiera revienta. Global evita repetirlo en cada test de componente |
| 2026-09-04 | Se agregó el script `build-only` que faltaba en `package.json` | `"build": "run-p type-check \"build-only {@}\""` referenciaba una tarea inexistente — `npm run build` fallaba desde el scaffolding inicial |
| 2026-09-04 | Los layouts envuelven la vista enrutada en un `<div :key="route.name">` **dentro** del `<Transition>` | `mode="out-in"` necesita un único elemento raíz para saber cuándo terminó la salida. Las vistas devuelven fragments (`PageHeader` + contenido) y la transición quedaba trabada: pantalla en blanco permanente al navegar por clic. Envolver es más robusto que exigirle una sola raíz a cada vista futura |
| 2026-09-04 | La verificación en navegador tiene que incluir **navegación por clic**, no solo cargas de URL directa | El bug de la transición solo aparece cuando hay un componente saliente. Con `Page.navigate` (recarga completa) no se reproduce nunca — se escapó por eso |
| 2026-09-04 | **No se suma `sweetalert2`**: los avisos siguen con el `Toast` de PrimeVue que ya estaba montado | El usuario lo propuso como ejemplo, abierto a alternativas. Toast ya está integrado al preset y al modo oscuro, y se usa en toda la app; sweetalert2 sería una dependencia extra que hace lo mismo con otro estilo. Si más adelante se quiere un modal bloqueante para alguna confirmación crítica, PrimeVue ya trae `ConfirmDialog` (registrado en `main.ts`) |
| 2026-09-04 | Regla de dónde va cada aviso: **Toast si la pantalla cambia, recuadro en el formulario si el usuario se queda** | Un mensaje dentro del formulario se pierde al navegar (caso del registro exitoso, que redirige al panel); un Toast que se va a los 3 s es malo para un error que hay que leer y corregir. Se quitó la duplicación (Toast + recuadro a la vez) que tenía el alta de proyecto |
| 2026-09-04 | **Bloque "Documentos de respaldo" (`contexto=OTRO`) en las 11 sub-fases**, además del entregable característico de cada una | Requisito del usuario: buena parte del trabajo de auditoría se hace fuera del sistema y tiene que quedar adjunto al workflow. Ya estaba contemplado en el backend (`HANDOFF.md` §8: `evidencia` es la tabla centralizada de TODOS los archivos; `otro` existe para esto). Verificado: las 11 sub-fases aceptan subida |
| 2026-09-04 | Las notificaciones muestran **el nombre del proyecto**, resuelto en el frontend desde `notificacion.proyectoId` (`useNombresDeProyecto` con `useQueries`) | El backend arma el texto sin el proyecto ("La fase 1.1 — Entorno externo fue preparada…"), lo cual es ambiguo para quien participa en varios. Se resolvió sin tocar el backend: la notificación ya trae `proyectoId`, y la query comparte `queryKey` con `useProyecto`, así que sale de caché si el proyecto ya se abrió. Si algún día el backend suma el nombre al mensaje, esto se puede quitar |
| 2026-09-04 | ~~El listado de evidencias se **recorta por `faseId` en el cliente** (`soloDeLaFase`)~~ → **el recorte lo hace el servidor** | Se pidió el filtro `faseId` al backend y llegó ese mismo día, así que `soloDeLaFase` se eliminó (con sus tests) y `listarEvidencias` manda el parámetro. Cada sub-fase baja solo sus archivos en vez de la lista entera del proyecto — importa por `contexto=OTRO`, que vive en las 11. El test "manda faseId para no mezclar los archivos de otras sub-fases" es la red: si alguien lo quita, la pantalla vuelve a mezclar sin que nada falle a la vista |
| 2026-09-04 | El buscador de usuarios **filtra en el servidor** (`q` + `activo`), con debounce de 300 ms y reseteo a la página 0 al cambiar el filtro | Filtrar en el cliente solo afectaría a la página descargada y el paginador seguiría mostrando el total sin filtrar: un buscador que aparenta funcionar y esconde resultados. El reseteo de página evita el otro fallo silencioso — filtrar estando en la página 4 deja la tabla vacía porque el resultado filtrado tiene menos páginas. Verificado en navegador: teclear "estudiante" (10 teclas) genera **1 sola petición**, y `activo=false` viaja como filtro y no como ausencia |
| 2026-09-04 | **Buscador de proyectos** (`q` sobre nombre/razón social + filtro por `estado`), con el mismo patrón que el de usuarios: filtrado en el servidor, debounce de 300 ms, reseteo a la página 0 y estado vacío propio | Con 32 proyectos ya eran 4 páginas, y desde SUPERADMIN —que los ve todos— crece cada semestre con los equipos de cada cohorte. **Se verificó que los filtros no relajan el autoscoping**, que era el riesgo real: el backend mantiene dos consultas separadas y el recorte por membresía es incondicional. Comprobado desde la UI con un usuario miembro de un solo proyecto — al buscar el nombre exacto de un proyecto ajeno obtiene "ningún proyecto coincide", mientras el SUPERADMIN sí lo encuentra. El buscador se oculta cuando la lista está vacía de verdad (sin filtros): un buscador sobre una lista vacía es solo ruido |
| 2026-09-07 | **Borrar proyecto solo para SUPERADMIN**, aunque el backend lo permita a cualquier revisor del proyecto (`esRevisor` = SUPERADMIN, GERENTE o SUPERVISOR) | En este sistema los roles de proyecto los tienen **estudiantes**, y el guard del servidor solo protege el trabajo *aprobado*: un equipo con ocho fases preparadas y ninguna aprobada podría perderlo entero por un clic de su propio gerente. El riesgo es asimétrico — el caso legítimo (proyecto creado por error) cuesta pedírselo al administrador; el caso malo cuesta medio semestre. Si algún día se decide abrirlo a los revisores, lo correcto es **endurecer la regla en el backend** (ninguna fase con estado distinto de `null`), no aflojarla en el cliente. La confirmación exige **escribir el nombre del proyecto**: el borrado es físico y en cascada, así que un "¿Estás seguro?" es poco. Con fases aprobadas el botón sale deshabilitado con el motivo, en vez de dejar chocar con el 409 — el chequeo del cliente es comodidad, la autoridad sigue siendo el servidor |
| 2026-09-04 | **Período académico del proyecto** (`"2026-2"`): campo obligatorio al crear, columna en la lista y tercer filtro del buscador, poblado desde `GET /proyectos/periodos` | Cada semestre entra una cohorte nueva y la lista crece para siempre. Se descartó resolverlo borrando lo viejo: son trabajos calificados y el historial de fases es la evidencia de lo que hizo cada alumno. Agrupar por cohorte deja la lista manejable **sin destruir nada** y sirve además para mostrar trabajos de años anteriores. El período **no se escribe a mano**: `SelectorPeriodo.vue` lo arma con dos desplegables (año + semestre) porque el backend valida el formato con `@Pattern` y rechaza todo lo demás con un 400 — hasta un espacio al final—, así que un campo de texto sería regalarle al usuario un error evitable. Preseleccionado al semestre en curso (corte en julio, aproximación al calendario UCB, editable). **Decisión del usuario:** la lista **no** arranca filtrada, para que un proyecto de un semestre anterior no parezca haber desaparecido |
| 2026-09-04 | La UI **avisa que la búsqueda distingue acentos** cuando hay texto escrito | El backend decidió no usar `unaccent` (desproporcionado para una tabla administrativa) y lo documentó. Callarlo en la UI haría que un resultado incompleto pareciera un bug; decirlo convierte la limitación en algo que el usuario puede sortear escribiendo el acento |
| 2026-09-04 | ~~**Un solo SUPERADMIN por ahora**~~ **(revertida el 2026-09-20)**, apoyándose en el guard de auto-bloqueo en vez de en un segundo administrador | Decisión del usuario. El sistema **sí** permite varios (`POST /usuarios` con `rolSistema: SUPERADMIN` es la única forma de crearlos), pero mientras todo sea local el riesgo es bajo: `AdminBootstrapRunner` vuelve a sembrar el admin si no queda ninguno — siempre que se aplique el arreglo de que compruebe `activo`. **Reconsiderar en el despliegue**, donde el runner no corre (`@Profile("dev")`). Lo que un segundo admin NO resolvería igual: **no existe recuperación de contraseña en todo el sistema** (sin endpoint de cambio ni reseteo, y `UsuarioUpdateRequest` no lleva `password`), así que un admin único que olvide su contraseña deja el sistema sin administrar y el guard no lo evita — la contraseña guardada en un gestor **es** el plan de recuperación. Si algún día se suman más admins, tener en cuenta que SUPERADMIN tiene bypass total sobre todos los proyectos y que **las acciones de gestión de usuarios no se auditan**: `@Auditable` solo cubre preparar/aprobar/observar fases |
| 2026-09-04 | **La UI impide que un SUPERADMIN se quite el acceso a sí mismo** (`lib/usuarios.ts`): en la fila propia, "Desactivar" queda deshabilitado con el motivo en el tooltip, y en el diálogo de edición se bloquean el rol y el interruptor de activo | El backend **no protege** contra esto: `DELETE /usuarios/{miId}` devuelve 204, el token muere en el acto y el login siguiente da 401 (verificado con un SUPERADMIN descartable, no con la cuenta real). Y el sembrado de arranque no rescata, porque `existsByRolSistema` no mira `activo`: ve la fila desactivada y no crea a nadie → el último SUPERADMIN puede dejar el sistema sin administrador de forma permanente. Basta con bloquear el auto-bloqueo: si solo se puede desactivar o degradar a **otros**, siempre queda al menos un SUPERADMIN activo, el que hace el cambio. Es comodidad, no seguridad — por la API directa sigue siendo posible |
| 2026-09-04 | La política de contraseña del frontend baja de **100 a 72** caracteres y suma un límite de **72 bytes UTF-8** | El backend implementó `@PasswordSegura` con máximo 72 (límite duro de bcrypt), no 100: mantener 100 en el frontend habría dejado pasar contraseñas que la API rechaza. El límite extra en bytes cubre un bug del backend, que cuenta caracteres donde bcrypt cuenta bytes y devuelve 500 con contraseñas acentuadas largas — ver deuda técnica |

---
| 2026-09-08 | El **diccionario se busca del lado del cliente** (`GET /diccionario` completo + filtro en memoria); solo la categoría la filtra el servidor | El endpoint no tiene un parámetro `q` como usuarios y proyectos, y el catálogo es una lista curada a mano por el docente. Si creciera, el arreglo es pedir `q` al backend, no paginar en el cliente |
| 2026-09-08 | Los videos del diccionario **solo se incrustan si el proveedor se reconoce** (YouTube vía `youtube-nocookie`, Vimeo, Drive); el resto se abre en pestaña nueva | Un `<iframe>` a un dominio cualquiera es código de terceros corriendo dentro de la app. Además, `esEnlaceSeguro` descarta todo lo que no sea `http`/`https`: la url es texto libre que el backend no valida, y `v-bind:href` no sanea |
| 2026-09-08 | **El panel de evaluación se muestra solo a revisores** — y desde el arreglo del backend, ese `v-if` coincide con lo que el servidor permite | Nació como decisión de presentación (el `GET` estaba abierto a cualquier miembro: un estudiante podía leer las notas del equipo por API). El backend cerró el `GET` a revisor el mismo día. **Efecto secundario asumido:** un estudiante tampoco ve su propia nota; devolvérsela pediría un endpoint nuevo, no relajar este |
| 2026-09-08 | El campo de nota **no usa `:max`** de `InputNumber`; el rango lo valida Zod | `InputNumber` recorta al máximo en silencio al perder el foco. Con el separador decimal de `es-419` (coma), escribir "87.5" daba 875 → 100 guardado sin aviso. Un error visible es infinitamente mejor que una nota cambiada a escondidas |
| 2026-09-08 | Un hallazgo **exige al menos un campo lleno**, aunque el backend acepte los cinco en `null` | La tabla es compartida por todo el equipo y cualquier miembro puede borrar; sin la guarda, un clic de más deja filas en blanco que nadie sabe si son basura o trabajo a medias |
| 2026-09-08 | **Nadie puede cambiarse el rol a sí mismo, SUPERADMIN incluido** (`lib/proyectos.ts` → `motivoBloqueoCambiarRol`), y solo los revisores reparten roles | Nació como guarda de cliente cuando el endpoint pedía solo `esMiembro` y un JUNIOR podía ascenderse a GERENTE. El backend lo cerró el mismo día (`esRevisor` + 409 `CambioRolPropioException`), así que ahora la guarda **espeja** al servidor en vez de suplirlo. Se probó exceptuar al SUPERADMIN —su poder viene del rol de sistema— pero el backend le responde 409 igual, y un botón que siempre falla es peor que ninguno |
| 2026-09-08 | En el desplegable de rol, las opciones inviables salen **atenuadas con su motivo**, no ocultas | Si el gerente no ve que "Junior" existe, no entiende por qué no puede degradarse; si la ve deshabilitada con "es el único revisor del proyecto", sí. `motivoRolDejariaSinCobertura` espeja el `validarBalanceMinimo` del backend para poder anticiparlo en vez de comerse el 409 |
| 2026-09-08 | El panel de invitaciones muestra **el historial completo**, con las resueltas atenuadas, en vez de solo las pendientes | Saber que a alguien lo invitaron y dijo que no es lo que evita volver a invitarlo. Atenuarlas deja claro que es historial y no cola de trabajo |
| 2026-09-09 | **Los largos de columna de la base viven en `schemas/limites.ts`**, en un solo lugar y no repartidos por los esquemas | Es un acoplamiento con el esquema de la base, no una regla de negocio: conviene que se vea como tal y que se pueda auditar contra `V1__baseline.sql` de un vistazo. Estaban implícitos —o mal: 5000 permitidos para una columna de 60— y nadie lo notó hasta sembrar datos realistas |
| 2026-09-09 | **Ningún `InputNumber` usa `:min`/`:max`**; el rango lo valida el esquema | PrimeVue recorta al límite **en silencio** al perder el foco. Ya había mordido en el campo de nota de F8 (escribir "87.5" guardaba 100); en 4.1 y 4.2 estaba el mismo patrón esperando. Un error visible es mejor que un valor cambiado a escondidas |
| 2026-09-09 | **Dos topes de tiempo en `api/http.ts`**: 30 s general y 5 min para archivos | Axios no trae ninguno y un cuelgue mudo es de lo peor que le puede pasar a una UI. Son dos porque un archivo de 25 MB en conexión lenta no entra en 30 s: cortar una subida que iba bien sería peor que esperar. El general se dejó holgado por el arranque en frío de Cloud Run, donde la primera petición del día tarda segundos |
| 2026-09-16 | **Los mensajes de error que arma el cliente son genéricos**: sin puertos, sin la palabra "backend", sin textos crudos de axios. El detalle técnico va a la consola, solo en desarrollo (`pistaDesarrollo` en `api/http.ts`) | Pedido del usuario por seguridad: el mensaje de red decía "¿El backend está corriendo en :8080?", que le cuenta a cualquiera cómo está armado el sistema. **No es una protección real** —la URL de la API está en el JavaScript compilado y en la pestaña de red—, pero no hay por qué anunciarla en pantalla. El mismo criterio se aplicó en el backend el mismo día |
| 2026-09-16 | **El MPA (5.2) se bloquea al marcar la sub-fase como preparada, no al subir la versión final**, con confirmación que nombra los archivos que se entregan. Una observación lo desbloquea | Decisión del usuario: un documento equivocado por error humano quedaba como el final sin forma de corregirlo. Preparar es entregar a revisión, así que es ahí donde tiene sentido fijarlo. El backend lo hace cumplir (409 "MPA bloqueado") y deriva `bloqueado` del estado de la fase |
| 2026-09-16 | **Cambios sin guardar en los formularios de fase**: "Marcar preparada" guarda antes lo pendiente (y no prepara si el guardado falla), y salir de la página con cambios pide confirmación. **Sin autoguardado mientras se escribe** | Pedido del usuario: lo escrito se perdía sin pulsar Guardar. Preparar con cambios sin guardar mandaba a revisión la versión vieja. El autoguardado se descartó: con dos personas en la misma sub-fase, guardar cada pocos segundos haría saltar el 409 de bloqueo optimista sin que nadie hubiera pulsado nada |
| 2026-09-17 | **La 4.3 valora el riesgo de control y deriva el de incorrección material**; el mapa de calor pasa a leerse como el **riesgo inherente**. Y 3.1/3.2 se reorganizan **por ciclo** (`EvidenciasPorCiclo`) en vez de un selector suelto | Decisión del usuario sobre dos alternativas. Pedir los tres riesgos a mano dejaba dos escalas que podían contradecirse en la misma pantalla; la NIA 315 valora el inherente por verosimilitud y magnitud, que es lo que la matriz ya pedía. En 3.1/3.2, el selector hacía de filtro y de etiqueta a la vez y su opción por defecto era "Todos los ciclos" |
| 2026-09-19 | **El marco regulatorio y el normativo son dos campos en la 1.1**, con ayuda persistente que nombra al otro, y el formulario pasa al patrón `CAMPOS` | Pedido de la cátedra: un solo campo mezclaba el entorno legal del negocio con las normas contables y de auditoría. La ayuda va en un `<p>` y no en el `placeholder` porque el placeholder desaparece con la primera tecla, justo cuando más se necesita |
| 2026-09-20 | **El `ADMINISTRADOR` deja de tener bypass de escritura sobre proyectos ajenos** (`usePermisos` solo le habilita ver y borrar; `AvisoSoloLectura` lo explica en pantalla) | Espeja la separación de funciones del backend. Si la UI no lo espejara, seguiría dibujando botones que el servidor rechaza con 403, que es la peor forma de comunicar un permiso. El aviso además dice **cómo salir** de la situación: pedir que lo inviten al proyecto |
| 2026-09-20 | **Revierte la decisión del 2026-09-04 ("un solo administrador por ahora")**: el sistema admite varios y la UI lo acompaña — confirmación al suspender a un administrador nombrando la consecuencia, y aviso a los demás | Un administrador único es un punto de falla y el rescate exige reiniciar el servidor. ISO/IEC 27001 A.8.2 y NIST SP 800-53 AC-2/AC-6 no piden jerarquías entre administradores sino controles alrededor del privilegio: acción reversible, registro y monitoreo |
| 2026-09-20 | **La bitácora traduce acción y detalle a lenguaje corriente** (`lib/auditoria.ts`) y **no esconde lo que no conoce**: una acción sin traducción se muestra con su nombre crudo legible, y un detalle que no parsea no rompe la pantalla | Mostrar `USUARIO_ROL_CAMBIADO` y un JSON crudo convertiría la pantalla en un volcado de base de datos. Y una bitácora que esconde lo que no sabe explicar no sirve como prueba de nada |

## Deuda técnica y pendientes

- [x] ~~**Bloqueo optimista en 4.1, 4.2 y 4.3**~~ — **hecho el mismo 2026-09-16** (ver la nota de ese día). (Anotado 2026-09-16.) 1.1, 1.2, 2.1 y 2.2 mandan `version` y
      el segundo en guardar recibe 409 sin pisar nada. Materialidad, la configuración del muestreo
      y la edición de un riesgo **no**: tienen `@Version` en la entidad pero el DTO no la lleva, así
      que gana quien guarda último sin aviso. Necesita el backend (campo `version` + comparación,
      mismo molde que `EntornoExternoService`) y después mandarla desde el frontend
- [x] ~~**4.2: cambiar de paso descarta la configuración sin guardar**~~ — **hecho el 2026-09-21.**
      `MuestreoPanel` ahora consulta el mismo registro que usa `FaseView`
      (`usarRegistroFormularios`, nuevo en `useCambiosSinGuardar.ts`) y, si hay cambios sin guardar,
      pregunta con el mismo diálogo y las mismas palabras que el aviso de salida de la página, antes
      de desmontar el paso. Cinco tests fijan las tres ramas: sin cambios no pregunta nada, con
      cambios pregunta y espera, y tanto cancelar como cerrar con Escape dejan el paso donde estaba
- [x] ~~**Decidir si registro e invitaciones deben dejar de confirmar qué correos tienen cuenta**~~ —
      **decidido el 2026-09-21: se dejan como están.** (Planteado el 2026-09-16, anotado también en el
      backend, donde está el razonamiento completo.) En corto: **invitar** exige ser miembro del proyecto,
      así que no es enumeración anónima y el mensaje hace falta; **registrarse** sí es público, pero sin
      servicio de correo no se puede a la vez avisarle a quien ya tiene cuenta y ocultárselo a quien
      enumera. Un mensaje vago no cierra nada (el 409 se distingue del 400 igual) y deja al usuario sin
      saber qué pasó. La mitigación real —limitar intentos por IP— va en el despliegue, no en el código.
      El login, que es el caso que más importa, **ya está bien**: "Email o contraseña incorrectos" en
      los dos casos
- [x] ~~🔴 **Pedirle al backend que el logout revoque también el refresh token**~~ — **hecho el
      2026-09-21.** (Hallado el 2026-09-16.) `POST /auth/logout` revocaba solo el access token, así
      que el refresh seguía canjeable siete días: cerrar sesión no cerraba la sesión. Se resolvió
      **sin cambiar el contrato**: el access token ahora lleva grabado cuál es su refresh (claims
      `rjti`/`rexp`) y el servidor revoca los dos, así que el frontend no manda nada nuevo. Cierra
      solo este dispositivo, a propósito. Detalle en `HANDOFF.md` §10, nota del 2026-09-21.
      En el ensayo, la línea del refresh tras el logout dejó de ser una nota informativa y es una
      comprobación: **124/124**
- [x] ~~**Pedirle al backend que invalide `ProyectoMembresiaCache`**~~ — **hecho el 2026-09-16**
      desde esta sesión, con autorización del usuario (ver la nota de ese día). (Hallado el 2026-09-16.) Caffeine
      con 60 s de vida y **ningún `@CacheEvict`**: al cambiar un rol, quitar a un miembro o aceptar
      una invitación, el permiso viejo dura hasta un minuto. Verificado: un JUNIOR ascendido a
      SUPERVISOR recibe 403 al aprobar y 200 a los 62 s. También cachea el "no es miembro": quien
      consultó un proyecto antes de aceptar la invitación tarda un minuto en entrar. Quitar a alguien
      le deja un minuto de acceso. Arreglo natural: `@CacheEvict` con la clave
      `proyectoId:usuarioId` en aceptar invitación, cambiar rol y quitar miembro. **Desde el
      2026-09-16 se nota más:** aceptar desde la notificación lleva al proyecto, y la lista de
      notificaciones ya pidió ese proyecto (para su nombre) cuando todavía no eras miembro, así que
      se aterriza en un 403 durante hasta un minuto. Reproducido en el navegador
- [x] ~~**4.2: precargar el valor monetario de la población**~~ — **hecho el 2026-09-21.** Si el
      campo está vacío y ya se conoce `totalMontoPoblacion` (población cargada), se sugiere ese valor
      con un hint ("Sugerido a partir del total de la población cargada"). La sugerencia se registra
      como un cambio sin guardar de verdad, no como un dato ya persistido: reusa
      `useCambiosSinGuardar`, así que "Marcar preparada" la guarda sola y salir sin confirmarla avisa,
      igual que con cualquier otro campo tocado a mano. **No se sugiere nada en solo lectura** — ver
      la nota de la sesión. Seis tests en `MuestreoConfiguracion.spec.ts`

- [x] ~~**Pedirle al backend que cierre el cambio de rol de miembros**~~ — **implementado y
      verificado el 2026-09-08.** `PUT /proyectos/{id}/miembros/{usuarioId}` exige `esRevisor` y
      responde 409 (`CambioRolPropioException`) sobre el rol propio, sin exceptuar al SUPERADMIN.
      La guarda del frontend se alineó con eso
- [x] ~~**Pedir un endpoint para cancelar una invitación pendiente**~~ — **implementado y verificado
      el 2026-09-08.** `DELETE /invitaciones/{id}`, cualquier miembro del proyecto, 409 si ya fue
      respondida. Es un borrado: la invitación desaparece del historial
- [x] ~~🔴 **Pedirle al backend que ensanche los porcentajes de materialidad**~~ — **implementado y
      verificado el 2026-09-09.** Migración `V15`: `porcentaje_seleccionado` y `.porcentaje_desempeno`
      pasaron a `NUMERIC(5,4)`, con las anotaciones `@Column` actualizadas. Comprobado releyendo con
      `GET`: 1,5 % · 0,5 % · 2,5 % · 0,75 % se persisten exactos y `valorCalculado` es coherente con
      el porcentaje real. **Queda un límite documentado, no un bug**: 4 decimales de fracción son
      2 decimales de porcentaje, así que 0,125 % no entra — los `InputNumber` de esos dos campos
      usan `DECIMALES_PORCENTAJE` para no ofrecer una precisión que no se puede guardar
- [x] ~~**Que `estructura_propiedad` sea `TEXT`**~~ — **implementado (migración `V16`) y verificado**:
      guarda 2000 caracteres sin problema. El campo del frontend volvió a ser un `Textarea` con su
      ayuda completa, y se retiró el contador `n/60` que era el parche provisional
- [x] ~~**Que `estructura_propiedad` sea `TEXT`**~~ — **entrada duplicada, borrada el 2026-09-21.**
      Era la misma pedida de la línea de arriba, que ya está hecha (`V16`, verificada). Quedó
      abierta por descuido y hacía parecer pendiente algo resuelto
- [x] ~~**Pedirle al backend `@Size` en los DTO de las fases 1 y 2**~~ — **hecho el 2026-09-21.**
      Pasarse del largo ahora devuelve un 400 que nombra el campo, y los campos `TEXT` ganaron un
      tope de cordura de 5000 (el mismo que aplica `schemas/limites.ts`). **De paso apareció algo
      peor que lo que se venía a arreglar:** las tres listas anidadas —`competidores`, `equipo`,
      `sucursales`— se declaraban sin `@Valid`, así que sus `@NotBlank` **nunca se estaban
      evaluando** y se podía guardar un competidor sin nombre. Lo de
      `naturaleza_entidad.estructura_propiedad` ya estaba resuelto desde `V16`
- [x] ~~**Un valor de enum inválido en `PUT /fases/{id}/muestreo` responde 500**~~ — **ya no, y hacía
      rato.** El reporte es del 2026-09-09; el handler que lo arregla (`HttpMessageNotReadableException`)
      entró el 2026-09-11. La nota siguió abierta dos semanas de más por no tener un test que lo
      fijara. Ahora lo tiene (`MuestreoControllerTest.riesgoIncorreccionMaterialInvalidoDevuelve400`)
- [x] ~~`components/ViewPendiente.vue` quedó sin usar al terminar F8~~ — **borrado en la tanda B**
      (2026-09-09), junto con su verificación de que no quedaran referencias
- [x] ~~**Pedirle al backend cuatro cosas que salieron de la verificación de F8**~~ — **las cuatro
      implementadas y verificadas contra el backend corriendo el 2026-09-08:**
  1. `GET /proyectos/{id}/evaluaciones` **ya exige revisor**, igual que el `POST` (JUNIOR 403,
      SUPERVISOR 200, SUPERADMIN 200 por bypass). Era la única con impacto de privacidad
  2. `POST /diccionario` **ya devuelve 400 con el motivo** en los cuatro casos malos probados (sin
      cuerpo multipart, sin `nombre`, `categoria` inválida, sin ningún parámetro). El backend le dio
      handler propio a tres excepciones de Spring MVC que caían en el catch-all — arreglo
      transversal, no solo de este endpoint
  3. `POST /evaluaciones` con un `usuarioId` inexistente **responde 404** ("No existe un usuario con
      id: …") en vez de 500
  4. La descarga del diccionario **ya trae la extensión** (migración V14, guarda el nombre del
      archivo original). **Los registros anteriores a la migración siguen bajando sin ella** —
      comprobado con los que había en la base—, así que el completado de extensión de
      `descargarArchivo` se queda: para lo nuevo no hace nada, para lo viejo lo salva
- [x] ~~Los tipos de los `src/api/*.ts` **que todavía no se implementaron**~~ — **la premisa ya no
      aplica** (verificado el 2026-09-21): los 24 módulos de `api/` están implementados y no queda
      ninguna pantalla en placeholder, así que cada tipo ya se confirmó contra el backend real al
      construir su pantalla. FV había encontrado una diferencia real (los query params de
      `POST /evidencias`), y ese fue el motivo de la nota. **Lo que sigue en pie como idea, no como
      deuda:** generar los tipos con `openapi-typescript` en vez de mantenerlos a mano — hoy son dos
      listas que se sincronizan por disciplina, igual que `limites.ts`
- [x] ~~`GUIA_FRONTEND.md` §1 estaría mal en el punto de subida de archivos~~ — **falsa alarma,
      aclarado el 2026-09-04**: el backend usa `@RequestParam`, que en multipart Spring resuelve de
      la query string **y** de las partes del formulario. Las dos formas devuelven `201`. La guía no
      tiene error; el OpenAPI los muestra como `in: query` solo porque springdoc no sabe expresar ese
      doble origen. **No hay nada que corregir en el repo del backend por esto**
- [x] ~~Pedir un filtro `faseId` en `GET /proyectos/{id}/evidencias`~~ — **implementado en el backend
      y adoptado el 2026-09-04**. El recorte en memoria (`soloDeLaFase`) se eliminó junto con sus
      tests; `listarEvidencias` manda `faseId` y ahora cada sub-fase baja solo sus archivos.
      Verificado con 11 respaldos (uno por sub-fase) en un mismo proyecto: cada pantalla muestra el
      suyo. El filtro combina con `contexto`, funciona sin él, y no cruza proyectos (un `faseId` de
      otro proyecto devuelve `[]`, no los archivos de este)
- [x] ~~Shape de `POST /proyectos`~~ — resuelto por `GUIA_FRONTEND.md`: `{nombre, razonSocial,
      fechaInicio, fechaFin, horasPresupuestadas, moneda, rolCreador, miembros: []}`
- [x] ~~`GET /evidencias/{id}/download`: ¿streaming o `302`?~~ — **resuelto 2026-09-04**: con storage
      local responde `200` con el archivo y `Content-Disposition: attachment; filename="..."`, que es
      justo lo que asume `descargarArchivo()`. Con GCS activo sería `302` y axios seguiría la
      redirección solo (sin probar, no hay bucket)
- [x] ~~La descarga por la UI sigue sin verificarse de punta a punta~~ — **confirmada por el usuario
      el 2026-09-06**: baja normalmente desde la pantalla de sub-fase. Nunca fue un problema de la
      app: el navegador headless lee el blob completo y después cancela la escritura, y un
      `<a download>` de control se comportaba igual, o sea limitación del entorno de verificación.
      El `revokeObjectURL` diferido de `api/descargas.ts` se había puesto como prevención y se queda
      —no molesta—, pero **no era el arreglo de nada**: no había nada roto
- [x] ~~`progresoPorcentaje`: ¿real o placeholder?~~ — **resuelto 2026-09-04**: está implementado de
      verdad en `ProyectoService.obtenerFasesIndice`, como
      `100 × (sub-fases con estado != null) / total del padre`. Coincide exacto con lo que documenta
      el frontend
- [x] ~~`GET /auth/me` — confirmar el shape~~ — **resuelto 2026-09-04**: devuelve
      `{id, nombre, email, rolSistema, activo}`, idéntico a la interfaz `UsuarioActual` del frontend
- [x] ~~Política de contraseña también en el backend~~ — **implementada el 2026-09-04**:
      `@PasswordSegura` en `RegisterRequest` y `UsuarioCreateRequest` (no en `LoginRequest`, como
      corresponde). El máximo real es **72, no 100** — es el límite duro de bcrypt —, así que
      `src/schemas/auth.ts` se bajó a 72 para no aceptar contraseñas que el backend va a rechazar.
      Verificado endpoint contra endpoint: sin número → 400, sin letra → 400, 7 → 400, 73 → 400,
      8 y 72 exactos → 201
- [x] ~~**Bug del backend: el límite de 72 se cuenta en caracteres, pero bcrypt cuenta BYTES.**~~ — **corregido el 2026-09-07**: valida por bytes UTF-8, la contraseña de 71 `á` + 1 dígito ahora devuelve 400 en vez de 500 (verificado). El `refine` por bytes del frontend se queda como espejo de la regla, ya no como parche. Detalle original: Una
      contraseña de 71 `á` + 1 dígito son 72 caracteres y 143 bytes: pasa `@PasswordSegura` y
      revienta después en el encoder con **`500` y traza de stack expuesta**
      (`IllegalArgumentException: password cannot be more than 72 bytes`, verificado el 2026-09-04).
      Es justo el caso que el comentario de `PasswordSeguraValidator` dice querer evitar. Arreglo:
      medir `password.getBytes(StandardCharsets.UTF_8).length` en vez de `password.length()`.
      Mitigado en el frontend con un `refine` sobre bytes en `src/schemas/auth.ts`, pero eso es un
      parche de comodidad: la API sigue devolviendo 500 si le pegan directo
- [x] ~~**Bug del backend: un SUPERADMIN puede dejar el sistema sin administrador.**~~ — **corregido el 2026-09-07**: los tres caminos (DELETE propio, PUT `activo:false` propio, PUT degradándose) devuelven **409 "Auto-bloqueo"**; editar lo inofensivo de la propia cuenta sigue en 200 y actuar sobre otros sigue permitido (verificado). Detalle original: `DELETE /usuarios/{id}`
      no comprueba que el id no sea el propio, ni que quede otro SUPERADMIN activo. Peor: el rescate
      automático no sirve, porque `AdminBootstrapRunner` sale temprano con
      `existsByRolSistema(SUPERADMIN)`, que **no filtra por `activo`** — encuentra la fila
      desactivada y no crea a nadie (y en prod ni siquiera corre: es `@Profile("dev")`). Verificado
      el 2026-09-04 con un SUPERADMIN descartable: 204 al desactivarse, 401 con el token y 401 al
      reloguear. Arreglo sugerido: rechazar con 409 si `id` es el del autenticado, y si sería el
      último SUPERADMIN activo; y que el bootstrap compruebe `existsByRolSistemaAndActivoTrue`.
      Mitigado en la UI (`lib/usuarios.ts`), pero por la API directa sigue abierto
- [x] ~~**El Javadoc de `PasswordSegura` quedó desactualizado**~~ — corregido en la misma sesión. Detalle original:: dice "8 a 100 caracteres" cuando el
      validador y el `message` usan 72. Menor, pero induce a error a quien lo lea
- [x] ~~Endpoint de cambio de contraseña en el perfil~~ — **implementado el 2026-09-08**: `POST /auth/cambiar-password` sobre la cuenta autenticada. Sigue **sin haber recuperación** de contraseña olvidada: si se pierde, hace falta que un administrador cree una cuenta nueva
- [x] ~~Umbrales del mapa de calor (bandas bajo/moderado/alto)~~ — **decididos en F6**: 1–5 bajo, 6–12 moderado, 15–25 alto (`lib/riesgo.ts`). La leyenda los muestra calculados, no escritos a mano, para que no puedan desfasarse de la lógica
      (referencia visual: `0105_Risk-Assessment-Spreadsheet.xlsm` del repo backend, hoja "Heat Map")
- [x] ~~La tarjeta de invitación del dashboard necesita cruzar `GET /notificaciones` con
      `GET /invitaciones`~~ — **resuelto en FV**: en vez de cruzarlas, `InvitacionesPendientes.vue`
      usa solo `GET /invitaciones` como bloque propio arriba del panel. Más simple y sin heurísticas
      sobre el texto de la notificación. La notificación de texto sigue apareciendo en su lista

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

Verificación manual en el navegador hecha por el usuario — confirmó que se ve bien tras los ajustes
de español neutro, labels y CSS. Preguntó de paso qué son `describe` y la carpeta `__tests__/`
(aclarado en la conversación, sin cambios de código).

**Cierre de sesión:** el usuario commiteó y pusheó todo el trabajo de F1 + F1b + política de
contraseña + F1c en un solo commit — `0b83f74` ("tests fase 1"), sobre `a68b600` ("inicial", el
scaffolding de F0). `origin/main` está al día.

**Sesión 4 de septiembre de 2026 — Sprint FV (vertical slice) completo.** Se implementó el recorrido
entero de una sola vez, con el backend corriendo y confirmando cada contrato contra `/v3/api-docs`
antes de escribir el cliente (ver checklist de FV arriba).

Lo que se encontró en el camino, que es lo que más vale anotar:

1. **`POST /evidencias`: los campos van como query params** (el multipart lleva solo `archivo`).
   > **Corrección posterior (2026-09-04):** en su momento se anotó que `GUIA_FRONTEND.md` §1 estaba
   > mal por describir la variante multipart. **Era falsa alarma.** El backend los declara con
   > `@RequestParam`, que en una petición multipart Spring resuelve tanto de la query string como de
   > las partes del formulario: las dos formas devuelven `201` (verificado con subidas reales). El
   > OpenAPI los muestra como `in: query` porque springdoc no sabe expresar ese doble origen. La guía
   > no tiene error y no hay nada que corregir en el backend por esto.
2. **Bug de fechas propio, encontrado verificando en el navegador.** Un proyecto creado con
   `2026-01-01` se mostraba como `31/12/2025`: `formatearFecha` pasaba los `LocalDate` (`"YYYY-MM-DD"`,
   sin hora ni zona) por `new Date()`, que los toma como medianoche UTC, y al mostrarlos en UTC-4
   restaba un día. Corregido con test de regresión; los timestamps reales siguen convirtiéndose.
3. **Bug de layout, misma verificación.** El formulario de invitar se aplastaba en la columna angosta
   del panel de equipo porque usaba `sm:` (mide la ventana, no el contenedor). Pasado a container
   queries de Tailwind 4.
4. **`npm run build` estaba roto desde el scaffolding**: el script `build` invocaba una tarea
   `build-only` que nunca existió en `package.json`. Agregada.
5. **Bug de bug de reactividad del store** (sesión anterior) no reapareció; el test de regresión sigue
   en verde.

**Verificación de punta a punta** (headless Edge + Chrome DevTools Protocol, porque no hay acceso
directo al navegador): se creó un proyecto **desde la UI** con una invitación adjunta, se comprobó que
la invitación llegó al backend, se llenó y guardó el formulario 1.1 (verificado releyendo
`GET /fases/{id}/entorno-externo`), se ejercitó preparar → observar con comentario → el comentario
aparece en pantalla, se subió una evidencia por el input real (`DOM.setFileInputFiles`) y quedó en el
backend, y se aprobó la fase comprobando que desaparecen los botones de transición, el de subir y el
de eliminar. Cero errores de consola en todo el recorrido.

`type-check` + `build` + lint + **127/127 tests** en verde.

**Corrección posterior (misma sesión), reportada por el usuario:** al hacer clic en "Nuevo proyecto"
el área de contenido quedaba **en blanco**, y seguía en blanco al volver al panel. Sin errores en
consola (el error de `reportAllChanges`/`startTime` que se veía era de `web-vitals`, inyectado por el
plugin de Vue DevTools — ruido ajeno a la app).

Causa: `<Transition mode="out-in">` de los layouts espera a que termine la animación de salida para
montar la vista entrante, y necesita un **único elemento raíz** para engancharse. Todas las vistas
devuelven fragments (`PageHeader` + contenido), así que ese fin de transición no llegaba nunca:
`<main>` quedaba con un comentario vacío. Vue lo avisaba con *"Component inside `<Transition>`
renders non-element root node that cannot be animated"*.

**Por qué se escapó:** toda la verificación de FV se hizo cargando URLs directas (`Page.navigate`),
y así no hay componente saliente — el bug solo aparece navegando del lado del cliente, o sea haciendo
clic, que es lo que hace un usuario. Quedó anotado en la tabla de decisiones.

Arreglado envolviendo la vista en un `<div :key="route.name">` dentro del `<Transition>`, en ambos
layouts. Verificado con un recorrido completo **solo con clics** (11 pantallas, sin warnings). Se
agregó `src/layouts/__tests__/transicionRuta.spec.ts`: como Vue Test Utils stubea `<Transition>` y
jsdom no corre transiciones CSS, el bloqueo no se puede reproducir en un test — lo que se verifica es
la invariante estructural (un único hijo). Se comprobó que el test **falla** al revertir el arreglo.

**Pendiente inmediato:**
- Commitear FV (nada commiteado de este sprint todavía).
- Elegir el siguiente sprint: **F3** (proyectos completo) es la continuación natural de lo que FV
  dejó mínimo; **F2** (usuarios) es más chico y autocontenido si se prefiere consolidar el patrón
  CRUD antes.
- ~~Probar una **descarga real** de evidencia por la UI~~ — hecho, confirmado por el usuario el
  2026-09-06: funciona. El flujo de archivos queda verificado de punta a punta (subir, listar,
  borrar y descargar).

**Sesión 4 de septiembre (noche) — adopción de dos cambios del backend + Sprint F2.**

El backend implementó las dos cosas que se le habían pedido, y el frontend las adoptó:

1. **Filtro `faseId` en `GET /proyectos/{id}/evidencias`** → se eliminó el recorte en cliente
   (`soloDeLaFase`). Verificado con 11 respaldos, uno por sub-fase: cada pantalla baja solo el suyo.
2. **Política de contraseña (`@PasswordSegura`)** → el máximo real resultó ser **72, no 100** (límite
   de bcrypt), así que el esquema del frontend se bajó para no aceptar lo que la API rechaza.

Dos hallazgos del backend, ninguno bloqueante pero los dos anotados en deuda técnica: el validador de
contraseña cuenta **caracteres** donde bcrypt cuenta **bytes** (500 con acentos), y **un SUPERADMIN
puede dejar el sistema sin administrador** desactivándose a sí mismo, sin rescate posible por el
sembrado automático.

Después se hizo **F2 (usuarios)** completo. Lo que más condicionó el diseño fue justamente ese
segundo hallazgo: la UI bloquea que uno se quite el acceso a sí mismo —en la fila propia y en el
diálogo de edición—, que es suficiente para garantizar que siempre quede un SUPERADMIN activo. El
test de ese bloqueo se comprobó **rojo sin el guard** antes de darlo por bueno, igual que se hizo con
el de la transición de rutas.

Verificado en navegador de punta a punta: alta (toast + usuario real en el backend), edición (sin
campo de contraseña, porque el backend no permite cambiarla), desactivación con confirmación, fila
atenuada con `Tag` "Inactivo", reactivación, y el bloqueo de la cuenta propia con su motivo visible
en el tooltip y en el diálogo. Sin errores ni warnings en consola. 164 tests.

**Nota de higiene:** las pruebas contra el backend real dejaron varias cuentas basura en la base de
dev (`pw.*`, `hash.*`, `f2.alta.*`, `superadmin.prueba.*`, `revisor.notif.*`). No molestan, pero
ensucian la tabla de usuarios; si estorban, se limpian con un `DELETE` directo en Postgres (la API
solo hace borrado lógico).

**Sesión 4 de septiembre (noche, continuación) — período académico.**

El backend implementó el campo `periodo` (migración `V10`), su filtro en `GET /proyectos` y el
endpoint `GET /proyectos/periodos`. Verificado **contra el backend real** antes de conectar nada:
validación de formato con mensaje claro (rechaza `2026-I`, `1/2026`, `2026-3`, `26-1` y hasta
`"2026-1 "` con espacio), comparación **exacta** y no parcial (`periodo=2026` devuelve 0),
`periodo` incluido en la fila del listado, `/periodos` ordenado descendente y **con el mismo
autoscoping** que la lista (un usuario miembro de un solo proyecto de `2024-1` ve exactamente
`["2024-1"]`, mientras el SUPERADMIN ve los cuatro).

Frontend conectado: filtro de período en la lista (tercero, junto a búsqueda y estado), columna
"Período" con marca explícita para los proyectos anteriores al campo, y `SelectorPeriodo.vue` en el
alta — dos desplegables en vez de texto libre, para que el formato inválido no se pueda construir.

**Verificado en navegador** (el backend se cayó a mitad de sesión y se retomó después de que el
usuario lo levantara):

- **Lista:** columna "Período" con el valor o la marca "Sin período" para los proyectos anteriores al
  campo; desplegable poblado desde `/periodos` con etiquetas legibles ("2026 · II semestre") y en
  orden descendente; al filtrar sale `?periodo=2026-2` y la tabla queda solo con esa cohorte.
- **Alta:** el selector preselecciona el semestre en curso (2026 · II semestre en septiembre);
  cambiar año y semestre actualiza el valor (se envió `periodo=2027-1` en el `POST`); el proyecto se
  crea y el backend lo devuelve con ese período.
- **Caché:** al crear un proyecto de una cohorte que no existía, "2027 · I semestre" aparece en el
  desplegable de la lista **sin recargar a mano** — `invalidateQueries` sobre `CLAVE_PROYECTOS`
  alcanza a `[...CLAVE_PROYECTOS, 'periodos']` por prefijo.

Sin errores ni warnings en consola en ninguna de las tres pruebas.

**Falta también en el backend, para completar lo decidido:** poder filtrar por **"sin período"**
(los proyectos anteriores al campo). Hoy `periodo` compara exacto contra un valor y no hay forma de
expresar `IS NULL`, así que esa opción del desplegable **todavía no existe** en la UI. Es lo único
que quedó a medias de la decisión que tomó el usuario.

**Sesión 7 de septiembre — el backend cerró los cinco pendientes.** Verificado uno por uno contra el
servidor corriendo antes de tocar el frontend:

1. **Auto-bloqueo de SUPERADMIN** → 409 en los tres caminos; editar nombre/correo propios sigue
   permitido, y desactivar o degradar a **otros** también. Los guards de la UI ya estaban y siguen
   valiendo: ahora previenen algo que además el servidor rechaza.
2. **Borrado de proyectos** → un proyecto con evidencias, notificaciones e historial se borra con
   204 (antes 500). Regla nueva: con alguna fase `APROBADO` responde **409 "Proyecto con fases
   aprobadas"**.
3. **Contraseña por bytes** → 400 en vez de 500 con acentos.
4. **`periodo=SIN_PERIODO`** → 38 de 48 proyectos, todos con `periodo` nulo, y combina con `estado`.
5. **Break-glass del bootstrap** → sin impacto en el frontend.

**Único cambio de frontend necesario:** la opción fija **"Sin período asignado"** en el desplegable
de la lista (`SIN_PERIODO` en `lib/periodo.ts`). No sale de `GET /proyectos/periodos`, que solo
lista cohortes reales, así que se agrega a mano al final. Verificado en navegador: manda
`?periodo=SIN_PERIODO`, trae 38 proyectos en 4 páginas y todos muestran "Sin período".

**Pendiente que esto habilita, todavía sin hacer:** el **botón de borrar proyecto**. El endpoint ya
funciona y `borrarProyecto()` está escrito desde FV, pero no hay UI. Cuando se agregue, tiene que
manejar el 409 de fases aprobadas y pedir algo más que un clic (escribir el nombre del proyecto),
porque el borrado es físico y en cascada.

⚠️ **Detalle de idioma a resolver con el backend:** los mensajes de la nueva excepción usan **voseo**
—"No podés desactivar tu propia cuenta", "No podés quitarte a vos mismo el rol"—, y el frontend
muestra el `detail` del `ProblemDetail` tal cual al usuario. Choca con la decisión de **español
neutro** en toda la UI (fila del 2026-09-03 en la tabla de decisiones). Conviene pedir que se
reescriban como "No puedes…" en vez de parchearlo en el frontend, que sería reescribir mensajes del
servidor a mano.

**Sesión 7 de septiembre (cierre) — botón de borrar proyecto.**

Se conectó el borrado, que era lo último que quedaba del lado del frontend. Antes se comprobó que el
backend **sí audita** la acción (`@Auditable(accion = "PROYECTO_ELIMINADO")`), con un detalle bien
resuelto: como el aspecto dispara después del borrado, el `proyecto_id` del log queda en null, así
que capturan el id borrado en el `detalle` JSON. Sin esa traza no habría valido la pena exponer el
botón.

Verificado en navegador, los tres caminos:

- **SUPERADMIN, proyecto borrable:** el diálogo exige escribir el nombre — el botón sigue
  deshabilitado sin texto y con un nombre equivocado, y se habilita solo con el exacto. Tras borrar,
  redirige a la lista y `GET /proyectos/{id}` devuelve 404.
- **SUPERADMIN, proyecto con fase `APROBADO`:** botón deshabilitado con el motivo visible.
- **Usuario normal que es GERENTE del proyecto:** la zona de peligro no aparece.

Sin errores ni warnings en consola.

**Estado del break-glass de producción (punto 5):** implementado y revisado. `AdminBootstrapRunner`
ya no tiene `@Profile`, se dispara con `existsByRolSistemaAndActivoTrue`, **reactiva** la cuenta
existente en vez de insertar a ciegas (que era la trampa del constraint `unique` sobre el email),
falla el arranque nombrando las variables que faltan si no hay admin activo ni configuración, y
registra en `WARN` cada creación o reactivación. No toca ningún contrato del frontend.

**Sesión 7 de septiembre (cierre 2) — edición de proyecto.**

Se hizo antes de pasar a F5 para cerrar un hueco abierto en la sesión anterior: el filtro "Sin
período asignado" permitía **encontrar** los proyectos legados pero no había forma de **asignarles**
una cohorte. Ahora sí.

Verificado en navegador los dos casos que importan:

- **Editar solo el nombre de un proyecto con período** → el `PUT` lleva `periodo=2026-1` y la cohorte
  sobrevive. Es la trampa del contrato: sin mandarlo explícitamente, el backend lo habría borrado.
- **Proyecto legado** → la casilla arranca desmarcada, el selector oculto y con un aviso; al marcarla
  aparece el selector y se guarda `periodo=2026-2`.

Las fechas se siembran sin desfase (10/03/2026 y 20/11/2026 sobre `2026-03-10`/`2026-11-20`),
gracias a `deFechaIso`, que tiene su propio test de ida y vuelta.

**Siguiente paso acordado: Sprint F5** — el contenido de las sub-fases 1.2, 2.1 y 2.2, más ciclos de
auditoría, bloqueo optimista (409) y modo solo lectura cuando la fase está `APROBADO`. Es el grueso
de lo que falta: hoy solo 4 de las 11 sub-fases tienen pantalla propia.

Lo que queda de F3 (panel de invitaciones enviadas, cambiar rol de un miembro, salir del proyecto)
se movió a F9: son mejoras de gestión, no bloquean el flujo de auditoría.

**Sesión 7 de septiembre (F5, parte 1) — los tres formularios que faltaban de las fases 1 y 2.**

Con 1.2, 2.1 y 2.2 ya son **7 de las 11 sub-fases** con pantalla propia (antes 4). Cada una se
verificó contra el backend real: guardar, releer y recargar la página.

Confirmado en las tres el contrato que documentaba `GUIA_FRONTEND.md`: el `GET` responde **200 con
los campos en `null`** cuando la fase no se llenó, nunca 404, así que la pantalla lo trata como
formulario en blanco sin distinguir casos.

Detalles que valen para las que faltan:

- **Cadena vacía → `null` al guardar.** Para el backend "sin llenar" es `null`; mandar `""` dejaría
  el campo como respondido con nada.
- **Las listas hijas son reemplazo completo** (el backend borra e inserta): hay que mandarlas
  enteras, y `orden` se deriva de la posición. En 2.1 y 2.2 `orden` es `short` y **no admite null**,
  a diferencia del `orden` de los competidores en 1.1.
- **Un enum acotado se modela como casillas, no como lista libre** — así el 400 por duplicado no
  llega a existir.

**Falta de F5:** ciclos de auditoría (catálogo por proyecto que necesitan 3.1 y 3.2), bloqueo
optimista (el 409 al guardar hoy cae en el toast genérico) y modo solo lectura cuando la fase está
`APROBADO` — el prop `bloqueado` ya está cableado en los cuatro formularios, falta comprobarlo de
punta a punta.

**Sesión 7 de septiembre (F5, parte 2) — ciclos, conflicto de edición y solo lectura.**

- **Ciclos de auditoría**: catálogo por proyecto con alta rápida desde 3.1 o 3.2. Verificado que el
  ciclo creado en 3.1 aparece en el desplegable de 3.2 (es lo que hace posible el emparejamiento por
  `evidencia.cicloId`) y que el nombre repetido devuelve 409 mostrado dentro del propio diálogo.
- **Solo lectura con la fase `APROBADO`**: verificado en 2.2 aprobada — campos deshabilitados, sin
  botones de guardar ni de agregar filas, y aviso en el bloque de subida.
- **Conflicto de edición**: ver la salvedad en el ítem correspondiente. Resumen: el mecanismo
  existe pero cubre menos de lo que parece.

**Bug que introduje y corregí en el camino:** al insertar el aviso de conflicto en los cuatro
formularios rompí la cadena `v-if / v-else-if / v-else`, con lo que el formulario pasaba a
renderizarse **también mientras cargaba y cuando el GET fallaba**. Se arregló envolviendo aviso y
formulario en un `<template v-else>`. Quedó un comentario en los cuatro archivos explicando por qué
el aviso no puede ir suelto ahí.

**F5 queda completo.** Lo único que no se hizo de su checklist es la vista que muestra cuestionario y
flujograma **emparejados lado a lado** por ciclo: con el selector y la columna de ciclo ya se navega
bien, y esa vista es presentación, no contrato. Se puede hacer cuando se necesite.

**Sesión 7 de septiembre (repaso) — cuatro correcciones menores.**

Al releer lo hecho aparecieron cuatro cosas, una de ellas un bug real que venía de FV:

1. **Bug: los errores de una lista dinámica quedaban señalando la fila equivocada.** Se indexan por
   posición (`competidores.1.razonSocial`), y `quitarCompetidor` borraba solo la clave de la fila
   eliminada — las de abajo se corrían y el mensaje aparecía sobre un campo que estaba bien. Venía
   de FV, en `EntornoExternoForm`. En 2.1 y 2.2 yo había puesto `errores.value = {}`, que evita el
   desalineo pero se lleva de paso los errores de los campos de texto. Ahora las tres usan
   `sinErroresDeLista(errores, prefijo)`, con sus tests.
2. **El aviso de conflicto prometía más de lo que el 409 detecta.** Decía "alguien más guardó
   mientras editabas", cuando el mecanismo solo salta con escrituras en vuelo (el `PUT` no manda
   versión). Reescrito a "otra persona guardó al mismo tiempo y tu cambio no se aplicó".
3. **Regex de fecha duplicada** en `lib/fecha.ts`: `deFechaIso` traía su propia copia de
   `SOLO_FECHA`. Ahora reutiliza la constante.
4. Anotadas sin corregir, por menores: los seis campos del proyecto están duplicados entre el alta y
   el diálogo de edición (formularios distintos que comparten esquema, no markup); el test de
   `sinImplementar` hay que actualizarlo cada vez que se construye una sub-fase (es su función, pero
   hace ruido); y `q=%` en los buscadores devuelve todo, porque el `%` llega crudo al `LIKE` del
   backend — irrelevante para nombres y correos, y escaparlo desde el cliente sería el lugar
   equivocado.

**Sesión 8 de septiembre — cambio de contraseña y bloqueo optimista de verdad.**

Las dos funciones que faltaban del backend llegaron y se conectaron.

**Cambio de contraseña (perfil).** Verificado: actual equivocada → 401 mostrado **sobre ese campo**
(es el error más frecuente, mandarlo a un aviso general escondería dónde está); nueva igual a la
actual → 400; nueva que no cumple la política → 400.

Lo delicado es el efecto colateral: el backend invalida **todas** las sesiones, **incluida la que
hace la llamada** — comprobado, el access token con el que se cambia queda inservible en el acto. Sin
hacer nada más, la app expulsaría a quien acaba de hacer lo correcto. Por eso, al recibir el 204 se
vuelve a iniciar sesión en el acto con la contraseña nueva. Eso **no** anula el propósito: las demás
sesiones siguen cerradas, solo se rescata la pestaña desde la que se hizo el cambio. La pantalla lo
dice antes de que el usuario pulse.

**Versión en los cuatro formularios.** El contrato quedó distinto de lo pedido y conviene saberlo:
`version` es un **timestamp ISO**, no un contador (`@Version` sobre `actualizadoEn`). Se trata como
opaca: se guarda la que vino en el `GET` y se devuelve tal cual.

El detalle que hace que funcione: la versión se captura **al sembrar el formulario**, no al guardar.
Leerla de la caché en el momento del `PUT` mandaría siempre la más fresca y el conflicto no se
detectaría nunca — justo lo contrario de lo que se busca.

Verificado con el escenario real: formulario abierto, otra persona guarda por API, y al guardar sale
el aviso con botón de recargar. Confirmado además que **el cambio ajeno no se pisó** y que la lista
hija quedó intacta. `version: null` sigue funcionando para el primer guardado de una fase vacía.

**Sesión 8 de septiembre — Sprint F6 completo (fases 4.1 y 4.3).**

**Umbrales del mapa de calor — decisión del usuario:** criterio **conservador, 1–5 / 6–12 / 15–25**.
Los cortes caen en huecos reales de la tabla (la puntuación es un producto de 1–5 × 1–5, así que
entre 5 y 6 y entre 12 y 15 no existe ningún valor) y un riesgo de impacto máximo con probabilidad
media (5 × 3 = 15) ya cuenta como alto. Vive en `lib/riesgo.ts`: ni el backend ni las pantallas saben
de bandas, así que afinarlo es tocar un archivo.

**La leyenda muestra los rangos numéricos y los calcula**, a pedido del usuario, para no tener que
recordarlos si se los preguntan en la defensa. El detalle que justifica calcularlos: la banda alta
empieza en **15, no en 13** — 13 y 14 no son productos posibles. Escribirlo a mano habría sido
incorrecto; hay un test que lo fija.

**Corrección de un supuesto mío que documenté como hecho:** afirmé que el mapa de calor solo devuelve
las celdas con riesgos. Devuelve **las 25**, con `cantidadRiesgos: 0`. Corregido en el comentario de
`construirGrilla`, en el componente y en el test. El relleno se mantiene como red, pero ya no se
presenta como lo que sostiene la pantalla.

**4.1 — Materialidad.** La trampa del contrato: `porcentajeSeleccionado` y `porcentajeDesempeno` van
en **fracción** (0.05 = 5 %) mientras que `rangoPieMin/Max` van en **puntos** (3.00 = 3 %).
Confundirlas da un resultado 100 veces mayor o menor **sin ningún error**. La conversión está
encapsulada en `lib/materialidad.ts` con tests que comparan las dos escalas explícitamente.

Verificado con un ejemplo numérico real contra el backend: base 12.500.000, 5 %, rango 3–5 %,
redondeo 630.000, desempeño 75 %. Los tres cálculos de la vista previa coinciden exactamente con los
del servidor (625.000 · 375.000–625.000 · 472.500), y los porcentajes van y vuelven sin deriva
(0.05 guardado → "5 %" en pantalla). Los avisos (fuera del rango sugerido 70–80 %, redondeo fuera del
criterio) **no bloquean**: apartarse es admisible si el auditor lo justifica.

**Dos arreglos de paso:**

- Había **dos botones con la etiqueta idéntica "Agregar riesgo"** visibles a la vez (encabezado y
  diálogo). Ambiguo para cualquiera y para un lector de pantalla; el del diálogo pasó a "Agregar".
- Los tests del guard del router fallaban por **timeout de 5 s** cuando la máquina estaba cargada
  (backend + Vite + navegador headless): navegan de verdad y Vite transforma los componentes de ruta
  en ese momento. Se les subió el timeout a 20 s, con el motivo anotado. Un guard roto sigue fallando
  por aserción, no por tiempo.

**Lo que NO se hizo de F6:** el bloqueo optimista en `riesgo`. La entidad tiene `@Version`, pero
`RiesgoRequest`/`RiesgoResponse` **no exponen el campo** (verificado), así que no hay nada que mandar
desde el cliente. Para un CRUD de filas el daño de un last-write-wins es mucho menor que en un
formulario completo, así que no se pidió el cambio de contrato.

**Próximo: Sprint F7 — Muestreo de auditoría (fase 4.2)**, la única sub-fase que sigue sin pantalla
propia.

**Sesión 8 de septiembre (tarde) — vista previa de notificaciones y un bug de sesión.**

**Panel: las 3 notificaciones sin leer más recientes**, en vez de solo el contador (pedido del
usuario; había un `TODO F4` justo ahí). Cada una muestra el proyecto del que viene, es clickeable y
al abrirla se marca leída.

Detalle del contrato: **`GET /notificaciones` no se puede filtrar por no leídas** — el repositorio es
`findByUsuarioIdOrderByCreadoEnDesc` y nada más. Así que se pide una página de 20 y se recorta en el
cliente, con el riesgo de que si las 20 más recientes están leídas el recorte quede vacío **aunque
haya pendientes**. Por eso el componente **nunca concluye por su cuenta que no hay nada**: se apoya en
`dashboard.notificacionesNoLeidas`, que es exacto, y cuando no alcanza a mostrarlas todas ofrece ir
al listado. Así la tarjeta no puede contradecir al número que tiene al lado. *(Pendiente opcional en
el backend: un filtro `leido=false`, consistente con `activo` en usuarios; con eso esto se
simplifica.)*

**🐛 Bug reportado por el usuario, con una causa más grave de la que aparentaba.** Tras iniciar
sesión como admin, el panel mostró "Sin proyectos todavía" y al volver aparecían. **No era falta de
indicador de carga** — `QueryState` ya distingue `isPending` correctamente. La causa real:

1. La caché de TanStack Query **nunca se vaciaba** al cerrar sesión (`limpiar()` solo borraba usuario
   y tokens).
2. **Ninguna clave lleva el id del usuario** (`['dashboard']`, `['proyectos']`, `['usuarios']`…).
3. Con `staleTime: 30_000`, al volver a entrar dentro de esos 30 s el dato viejo se considera
   **fresco**: se pinta de inmediato y puede ni repedirse.

O sea que lo consultado por una sesión quedaba disponible para la siguiente en la misma pestaña. El
síntoma era cosmético, pero el fondo es **exposición de datos entre sesiones**: en una herramienta
donde cada estudiante ve solo sus proyectos, eso no es aceptable.

Arreglado vaciando la caché en los **tres** caminos que terminan una sesión o empiezan otra:
`limpiar()`, `establecerSesion()` y el callback de sesión expirada (este último no pasaba por
`limpiar()`). Dos tests de regresión, comprobados **rojos sin el arreglo**. Reproducido y verificado
en navegador con el escenario exacto: usuario sin proyectos → cerrar sesión por el menú → entrar como
admin → los proyectos aparecen ya a 1,2 s.

**Sesión 8 de septiembre (noche) — Sprint F7 completo: muestreo (4.2).**

El flujo más largo del sistema, en tres pasos: población → configuración → resultado.

**La parte delicada era el mapeo de columnas del Excel**, porque el contrato mezcla dos
convenciones de índice y equivocarse **no da ningún error**: importa la población con los campos
corridos.

- `FilaPreviewDto.numeroFilaExcel` es **base 1**; `celdas` es un arreglo **base 0**.
- `filaHeader` **no es la fila de cabecera**: el parser recorre `for (i = filaHeader; …)`, o sea que
  es el índice base 0 de la **primera fila de datos**. Como `numeroFilaExcel = índice + 1`, el valor
  correcto coincide con el `numeroFilaExcel` de la cabecera — coincidencia aritmética, no
  equivalencia conceptual. Encapsulado en `lib/muestreo.ts` con tests.

Verificado con un Excel generado a propósito para ser incómodo: membrete en la fila 1, fila 2 vacía,
cabecera en la 3 y columnas en orden no obvio (Cliente, N°, Saldo, Código). Resultado:
`filaHeader=3&colNumeroFila=1&colCodigo=3&colCliente=0&colSaldo=2`, **8 registros** y monto 183.100,
con la primera fila mapeada correctamente. **Que sean exactamente 8 es la prueba del índice**: con un
desplazamiento de uno habrían salido 9 (cabecera importada como dato) o 7 (primera fila saltada).

Después: partida específica marcada y guardada, configuración, ejecutar (intervalo 5.000, muestra
24), salto automático al resultado con los dos criterios (`PARTIDA_ESPECIFICA` / `ALEATORIO`) y
confirmación. Sin errores en consola.

**Decisiones de diseño:**

- **El stepper es navegable, no un asistente que bloquea.** El auditor vuelve constantemente a la
  población para revisar un saldo o cambiar una partida; cada paso avisa por su cuenta de lo que le
  falta, en vez de impedir el paso.
- **Al abrir se arranca donde está el trabajo**: con muestra → resultado; con población sin muestra
  → configuración.
- **Se guarda la configuración antes de ejecutar**: si no, se calcularía sobre lo último persistido
  y no sobre lo que la persona tiene en pantalla.
- **Se dice explícitamente que confirmar no envía la fase a revisión** (el backend solo valida que
  `ejecutar` haya corrido); sin eso, cualquiera creería que ya entregó.
- El mapeo rechaza **dos campos apuntando a la misma columna**, que el backend no valida: importaría
  el mismo dato duplicado sin quejarse.

**Nota de entorno:** para verificar hizo falta un `.xlsx` real; se instaló `exceljs` **solo en el
scratchpad temporal**, no en el proyecto.

**Sesión 8 de septiembre (noche) — Sprint F8:** con el backend levantado se verificó **todo el
contrato de F8 contra la API real antes de escribir una línea** (`/v3/api-docs` + llamadas con
usuarios de distintos roles), y varias suposiciones de `GUIA_FRONTEND.md` cambiaron: la subida final
del MPA es repetible y acumula evidencias, el `POST` del diccionario necesita cuerpo multipart aunque
no lleve archivo, y el `GET` de evaluaciones lo responde cualquier miembro, no solo un revisor. Están
todas en la tabla del sprint F8, arriba.

Implementado: panel del MPA (5.2), CRUD de hallazgos y panel de evaluación en la pantalla del
proyecto, y el diccionario completo — que era la última vista con `ViewPendiente`. Con eso **no queda
ninguna pantalla en placeholder** y las 11 sub-fases tienen contenido propio.

Se corrigió de paso un error de las notas de F7: decían "las 11 sub-fases tienen pantalla propia"
cuando eran 10 — faltaba 5.2.

La verificación en el navegador encontró un **defecto propio serio en el campo de la nota**: con el
separador decimal de `es-419` (coma), escribir "87.5" daba 875 y el `:max` de `InputNumber` lo
recortaba a **100 sin decir nada**. Arreglado quitando el `:max` y mostrando qué separador espera el
navegador. También salió a la luz un error de lint preexistente en `Muestreo.vue`
(`vue/multi-word-component-names`) que la caché de ESLint había tapado en la sesión anterior: el
archivo pasó a llamarse `MuestreoPanel.vue`.

`type-check` + lint + build en verde, **342 tests**. Datos de prueba borrados del diccionario y de
la lista de proyectos. Vite y el navegador headless apagados; el backend sigue corriendo.

**Sesión 8 de septiembre (cierre) — adopción de los arreglos del backend:** el backend implementó
los cuatro pedidos de F8 y se verificaron los cuatro contra la API corriendo, con usuarios de rol
JUNIOR y SUPERVISOR creados a propósito. Todos pasan. Detalle que solo aparece probando: la
migración V14 arregla la extensión de los archivos **nuevos**, pero los registros del diccionario
anteriores a ella no guardaron el nombre original y siguen bajando sin extensión — por eso el
completado de `descargarArchivo` no se quita, cambia de motivo.

Se actualizaron los comentarios que ahora decían algo falso (`api/evaluaciones.ts`,
`api/diccionario.ts`, `api/descargas.ts`, `PanelEvaluaciones.vue` y los dos tests correspondientes):
todos describían el bug, no el arreglo. **Ningún cambio de código fue necesario** — las cuatro
defensas que se habían puesto siguen siendo la forma correcta de llamar a la API, solo cambió por
qué.

**Efecto secundario del arreglo 1 que conviene tener presente:** al cerrar el `GET` a revisores, un
estudiante ya no puede ver **su propia** nota. Es lo correcto por defecto, pero si en la defensa se
pide que el alumno vea su calificación, hace falta un endpoint nuevo (la suya, no la del equipo), no
volver a abrir este.

**Sesión 8 de septiembre (cierre de jornada) — F9, tanda A:** se arrancó el último sprint,
reorganizado en tandas porque la IA y el despliegue se están destrabando recién ahora (ver el sprint
F9 arriba). Solo se ejecutó la **tanda A**; el resto quedó como hoja de ruta y cada tanda se pide
por separado.

Al abrir el código apareció que **dos de los tres pendientes ya estaban hechos** y este archivo no lo
registraba: "salir del proyecto" entero, y las invitaciones a medias (se listaban solo las
`PENDIENTE`). El trabajo real fue entonces el historial completo de invitaciones y el cambio de rol,
que no existía.

Verificando que el cambio de rol fuera implementable salió un **hueco de seguridad del backend**:
`PUT /proyectos/{id}/miembros/{usuarioId}` pide solo `esMiembro`, así que un estudiante puede
ascenderse a GERENTE y aprobar su propio trabajo. Se atajó en la UI y se anotó como pedido al
backend. También quedó documentado que **no hay forma de cancelar una invitación pendiente**.

Un desliz propio, corregido: el comentario de `motivoBloqueoCambiarRol` decía "nadie cambia su
propio rol, ni siquiera un GERENTE" mientras el código exceptuaba al SUPERADMIN. La verificación en
el navegador lo mostró (el botón de la fila del admin salía habilitado). Se dejó la excepción —es
correcta, su poder no viene del rol de proyecto— y se arregló el texto, que era lo que mentía.

Nota de entorno: Vite dejó `primevue_select` y `primevue_dialog` en 504 tras reoptimizar
dependencias, y eso rompía el import dinámico de `ProyectoDetalleView` con la página en blanco. No
era un error del código (`build` y `type-check` pasaban). Se resuelve matando Vite, borrando
`node_modules/.vite` y levantándolo de nuevo.

`type-check` + lint + build en verde, **354 tests**. Datos de prueba borrados. Vite y el navegador
headless apagados; el backend sigue corriendo.

**Sesión 8 de septiembre (cierre) — adopción de los dos arreglos de la tanda A:** el backend
implementó los dos pedidos y se verificaron contra la API corriendo, con usuarios de rol JUNIOR,
SENIOR y SUPERVISOR creados a propósito. Los dos pasan.

Lo que salió de probarlo y no estaba anticipado: **el backend tampoco exceptúa al SUPERADMIN** de la
regla del rol propio. Mi guarda sí lo hacía, con un argumento que había escrito y defendido —su
poder viene del rol de sistema, no del de proyecto—, así que la UI le habría ofrecido un botón que
siempre termina en 409. Se quitó la excepción y se alineó con el servidor.

Con `DELETE /invitaciones/{id}` disponible, el panel de invitaciones dejó de ser de solo lectura:
ahora las pendientes tienen botón de cancelar, con confirmación que aclara que **es un borrado** y
no queda registro. Lo puede usar cualquier miembro, incluido un operativo — que sigue sin poder
tocar roles.

`type-check` + lint + build en verde, **357 tests**. Verificado en el navegador con tres sesiones.
Datos de prueba borrados. Vite y el navegador headless apagados; el backend sigue corriendo.

**Sesión 9 de septiembre — tanda B, auditoría y validación:** se recorrieron las 21 pantallas a dos
anchos y en los dos temas (84 combinaciones) sobre un proyecto sembrado de punta a punta. **La
conclusión visual es buena**: 20 de 21 pantallas no desbordan a 390 px, el modo oscuro se ve sólido y
la consola quedó limpia en las 84.

Lo importante salió de otro lado: **al sembrar datos realistas aparecieron cuatro campos que rompen
con un 500 opaco** porque la columna es mucho más corta que lo que el formulario dejaba escribir. El
peor, "estructura de propiedad", tiene 60 caracteres — menos que una frase — y el esquema permitía
5000 mientras afirmaba por escrito que la columna era `TEXT`. Se arregló con `schemas/limites.ts`
como fuente única, y se escribieron los dos esquemas que faltaban por completo (4.1 y 4.2 eran los
únicos formularios sin validación de cliente).

De paso apareció otra vez el recorte silencioso de `InputNumber`, el mismo defecto que había
convertido un 87,5 en 100 en el campo de nota de F8. Estaba en todos los numéricos de 4.1 y 4.2.

`type-check` + lint + build en verde, **385 tests**. La verificación en el navegador de los dos
formularios nuevos **no se pudo correr** (Docker Desktop apagado, backend caído), así que se cubrió
con tests de componente montando los formularios con los composables mockeados — que es más durable
que una pasada por el navegador. Los límites en sí sí están verificados contra el backend real: los
números salieron de medirlos, no de leer el DDL.

**Sesión 9 de septiembre (cierre) — verificación en el navegador:** con el backend levantado se probó
de punta a punta lo que la sesión anterior había quedado debiendo. Los cinco campos que antes daban
un 500 opaco ahora muestran el error junto al campo sin llegar a llamar a la API, y el camino feliz
sigue guardando (releído del backend, no solo del toast).

Dos tropiezos del arnés de verificación, ninguno de la app: `Input.insertText` mete la cadena de
golpe y el `InputNumber` de PrimeVue no la parsea —hay que teclear carácter a carácter—, y el
`DatePicker` de PrimeVue renderiza un `input[type=text]`, así que un selector genérico apunta a una
fecha en vez de al campo de la lista. El primer intento en 2.2 dio un falso negativo por eso.

De paso quedó anotado: el backend no estaba corriendo aunque Docker sí; los dos procesos `java` que
se veían eran el servidor de lenguaje de VS Code. Se levanta con
`mvn spring-boot:run -Dspring-boot.run.profiles=dev` desde el repo del backend.

**Sesión 9 de septiembre (cierre) — tres arreglos de calidad:** salieron de revisar el código con lo
aprendido en la auditoría, y los tres apuntan a lo mismo: que el sistema falle de forma visible y
coherente.

El más valioso es el **timeout**: `api/http.ts` no definía ninguno, así que una petición que no
volviera dejaba al usuario mirando un spinner eterno. Hoy en local no se nota porque el backend
responde en milisegundos; con la red del campus o después del despliegue, sí.

Los otros dos son de consistencia: un `aria-label` que faltaba solo en 1.1 (2.1 y 2.2 lo tenían), y
los últimos tres `InputNumber` que seguían recortando en silencio.

Un detalle del arnés de tests que conviene recordar: **agregar un export a `api/http.ts` rompe todos
los specs que lo mockean** con un factory parcial. Aparecieron siete fallos de golpe por eso, todos
del mismo tipo. También se corrigió un test de muestreo que afirmaba `config === undefined` como
proxy de "no lleva mapeo": era frágil y dejó de valer en cuanto la llamada sumó un `timeout`, sin que
el contrato hubiera cambiado. Ahora comprueba lo que de verdad importa, que no viajen `params`.

`type-check` + lint + build en verde, **392 tests**. Verificado contra el backend real: el uso normal
no se corta, una subida de archivo pasa por el tope largo, el competidor guarda con su etiqueta, y el
presupuesto negativo avisa en vez de convertirse en cero.

**Sesión 9 de septiembre (tarde) — cierre de la tanda B:** se arreglaron los tres hallazgos de la
auditoría y se repitió la auditoría entera para comprobarlo: **84 combinaciones, cero hallazgos**,
contra las 10 con problemas de la primera pasada.

Lo interesante del desborde fue que **la causa no estaba donde apuntaban los síntomas**. Todo señalaba
a los correos largos del panel de equipo, pero el origen era el grid: un item de grid tiene
`min-width: auto` y no puede encoger por debajo de su contenido, así que el `truncate` de adentro
nunca llegaba a activarse. Con `min-w-0` en las dos columnas se arreglan los dos casos —el de 45 px y
el de 153 px— de una vez.

**Aviso sobre el arnés de auditoría, que casi me hace reportar un resultado falso:** la primera
corrida dio "cero hallazgos" y era mentira. Usaba los tokens guardados en `seed.json`, de horas
antes; el access token dura 30 minutos, así que la app redirigía a `/auth/login` y el script
fotografió 21 veces la pantalla de login — que, naturalmente, no desborda. Se detectó al mirar una
captura. `auditar.mjs` ahora **inicia sesión fresco** y **aborta la medición si una pantalla con
sesión termina en `/auth/`**, marcándolo como fallo del arnés en vez de contarlo como limpio. Es la
clase de error que hace que una verificación mienta a favor.

`type-check` + lint + build en verde, **392 tests**.

**Sesión 9 de septiembre (noche) — cuatro correcciones de calidad:** salieron de un barrido por
clases de defecto, no de mirar pantallas.

1. **Un campo que pedía más de lo que aceptaba.** `estructuraPropiedad` (1.2) se dibujaba como un
   `Textarea` de tres líneas con una ayuda de 67 caracteres que pedía dos cosas, sobre una columna
   de **60**. El enunciado era más largo que la respuesta posible. Ahora es de una línea, con
   contador `n/60` y una ayuda de 42 caracteres.
2. **La app mostraba números en un idioma y los leía en otro.** `formatearMonto` tenía `'es-BO'`
   escrito a mano; los `InputNumber` no declaraban locale, así que parseaban con el del navegador.
   En una máquina en inglés la pantalla mostraría `1.234,50` y el campo esperaría `1234.50`. Se
   creó `LOCALE_NUMEROS` en `lib/formato.ts` como fuente única, se pasó a los 13 `InputNumber` y
   `separadorDecimal()` ahora sale de ahí en vez del navegador.
3. **Un campo obligatorio sin etiqueta**: el comentario al observar una fase
   (`EncabezadoFase.vue`) tenía solo `placeholder`. Ahora tiene `<label>` y `aria-describedby`.
4. **La materialidad se guardaba con un porcentaje distinto del que el auditor escribía** — ver
   abajo, es la más grave y apareció verificando la 2.

**Guardas nuevas** (`components/__tests__/invariantesDeFormulario.spec.ts`): escanean todos los
`.vue` y fallan si aparece un campo sin identificar, un `InputNumber` sin `:locale`, uno con
`:min`/`:max` (recorte silencioso) o un `target="_blank"` sin `rel="noopener"`. Son reglas de
codebase, no de componente: lo que falla es que un archivo nuevo se olvide, y eso solo se ve
mirando todos.

**Un error propio, encontrado al probar que las guardas sirvieran:** la primera versión buscaba la
subcadena `'id="'`, que **también matchea `:invalid="`**. O sea que daba por identificado a casi
cualquier campo. Se comprobó inyectando violaciones a propósito y viendo que el test las atrapara —
sin eso habría quedado un guard que no podía fallar. Corregido a comparar nombres de atributo
completos; reescaneado, el resto del código estaba limpio.

`type-check` + lint + build en verde, **400 tests**.

**Sesión 9 de septiembre (cierre) — adopción de V15 y V16:** el backend implementó los dos pedidos y
se verificaron contra la API corriendo antes de tocar nada. Los dos pasan.

Del lado del frontend la adopción fue **retirar parches**: `estructuraPropiedad` volvió a ser un
`Textarea` con su ayuda completa (el contador `n/60` y el campo de una línea eran provisionales), y
el esquema volvió a `MAX_TEXTO_LARGO`. `MAX_ESTRUCTURA_PROPIEDAD` desapareció de `schemas/limites.ts`
y el test que celebraba ese tope quedó **dado vuelta**, para que reintroducirlo se lea como una
regresión y no como una regla nueva.

Lo que sí hubo que ajustar: el `InputNumber` de `porcentajeSeleccionado` ofrecía **4 decimales de
porcentaje** mientras la base, incluso con V15, guarda **2** (4 decimales de *fracción*). Era el
mismo desajuste de antes en pequeño — ofrecer precisión que no se puede guardar. Ahora los dos
campos de porcentaje usan `DECIMALES_PORCENTAJE`, y escribir 0,125 % se ve recortar en el teclado en
vez de en la base.

Verificado en el navegador: 1,5 % se escribe, se guarda y se sigue mostrando como 1,5 %, con
`valorCalculado` en Bs 731.250 coherente. El proyecto sembrado (99) se revisó por si arrastraba el
truncado viejo — usaba 1 % entero, así que estaba sano.

`type-check` + lint + build en verde, **400 tests**.

**Sesión 9 de septiembre (noche) — cierre de la tanda B: contraste, teclado y estados de error.**

Los tres puntos que quedaban tenían algo en común: **no se ven mirando capturas**, y por eso habían
sobrevivido a una auditoría visual de 84 combinaciones sin un solo hallazgo. El detalle está arriba,
en la tanda B; acá va lo que conviene recordar como método.

**Medir en vez de mirar cambia el resultado por completo.** El barrido de clases de dark mode dio
cero problemas; midiendo el contraste real de cada texto contra su fondo salieron 464. El barrido de
accesibilidad dio cero botones sin nombre; pulsando Tab de verdad salió que el índice de sub-fases
—la única entrada a las 11 pantallas de trabajo— no se alcanzaba con el teclado.

**Y hay que medir al medidor.** Dos veces la herramienta acusó a la aplicación y la equivocada era
ella: los `oklch()` de Tailwind 4 leídos con un regex de números daban ratios de 1:1 en toda la app,
y los avisos "invisibles" eran la ventana del navegador tapada (**con la página oculta el navegador
congela las animaciones**, la transición de entrada nunca termina y todo lo que entra con un fundido
se queda en `opacity: 0`). Las tres herramientas llevan ahora anclas que abortan la corrida si el
medidor no es de fiar.

**Tres codemods, tres formas de fallar** — vale la pena tenerlas en cuenta antes del siguiente:

1. Un regex de atributos que se desalineaba con los apóstrofos del texto y se saltaba casos en
   silencio. Se rehízo a nivel de token, idempotente.
2. Una comprobación final que buscaba `text-surface-400` y matcheaba dentro de
   `dark:text-surface-400`, con lo que informaba 160 "sueltos" que no existían.
3. El peor: al migrar los errores **se perdió el `v-else-if`** (el error se habría dibujado siempre,
   rompiendo la cadena `v-if`/`v-else` de al lado) y el `import` se insertó **dentro** de otro import
   multilínea. Ni ESLint ni `vue-tsc` atraparon el uso de `<ErrorDeCarga>` sin importar en
   `FaseView`, que solo habría fallado el día que algo fallara. De ahí salió la guarda nueva.

**Dos guardas nuevas** en `invariantesDeFormulario.spec.ts`, las dos probadas inyectando la
violación: nada clicable fuera del alcance del teclado, y ningún componente usado en una plantilla
sin importar.

`type-check` + lint + build en verde, **415 tests**. Contraste: 0 incumplimientos AA en 21 pantallas
× 2 temas. Teclado: 123 paradas con foco visible y los 5 diálogos cerrando con Escape.

**Sesión 9 de septiembre (noche, 2) — pulido visual: esqueletos, movimiento y estados vacíos.**

Cierra los cuatro puntos que quedaban del apunte de F1b escrito seis días antes. El detalle está
arriba; acá va lo que conviene recordar.

**El punto de partida era casi cero movimiento**: dos `<Transition>` en todo el proyecto (las dos de
ruta), cero `<TransitionGroup>`, cero `@keyframes`, y las únicas tres clases de movimiento de
Tailwind estaban en la misma línea. No hacía falta ninguna librería para cambiarlo: `<TransitionGroup>`
ya hace FLIP, que es lo que venden las librerías de animación de listas.

**Varias cosas que parecían estética resultaron ser defectos.** El router sin `scrollBehavior` dejaba
entrar a una sub-fase a media página; las listas hijas con `:key` por índice hacían saltar los textos
al borrar una fila del medio; los avisos de materialidad parpadeaban al teclear; el diccionario
filtraba sin debounce. Ninguno se ve mirando una captura, y por eso habían sobrevivido a la tanda B.

**Lo más valioso fue el arnés nuevo**, `scratchpad/movimiento.mjs`: recorre las pantallas **con y sin
`prefers-reduced-motion`** y verifica que nada quede atascado en `opacity: 0` ni con clases
`*-enter-from` colgadas. Es exactamente el modo de fallo que apareció en la auditoría de contraste, y
ahora tiene quién lo vigile. Encontró de paso que las barras de progreso de PrimeVue duran 1 s,
por encima del techo de 300 ms.

**Tres tropiezos del arnés que vale la pena no repetir:**

1. Con latencia alta **la aplicación no renderiza nada**, porque el guard del router espera a
   `/auth/me`. Para ver un estado de carga hay que navegar **dentro** de la SPA, con la sesión ya en
   memoria.
2. Con `staleTime` de 30 s, volver a una pantalla ya visitada **no muestra ningún estado de carga**:
   para medir un esqueleto hay que ir a una sub-fase que no se haya abierto todavía.
3. El proyecto sembrado (99) tiene **todas las fases aprobadas**, así que sus formularios son de solo
   lectura y no tienen botones de agregar ni quitar. Para probar listas editables hay que crear un
   proyecto nuevo por API.

`type-check` + lint + build en verde, **431 tests**. Contraste, teclado, visual y movimiento en cero.

**Cierre de la sesión — la insignia de la campana.** El usuario reportó que se veía cortada. Vale
como recordatorio de dos cosas.

**Primero, comprobar antes de aceptar la culpa.** Lo primero que hice fue mirar si lo había roto el
fundido que acababa de agregarle: no, un `<Transition>` no genera ningún elemento y la geometría era
idéntica a la versión commiteada. El defecto venía de antes.

**Segundo, medir antes de arreglar.** Mi primera hipótesis —que la insignia se salía del botón y algo
la recortaba— era **falsa**: queda 1 px adentro por arriba y 5 px por la derecha. La causa real es
que un botón `rounded` con `overflow: hidden` recorta contra el **círculo**, no contra el rectángulo,
y una insignia de esquina cae justo en la zona del cuadrado que el círculo deja afuera. Si me hubiera
guiado por la hipótesis habría "arreglado" márgenes que no tenían nada que ver.

De yapa apareció un segundo defecto que nadie había reportado: la campana estaba 2 px sobre el centro
del botón, porque el `OverlayBadge` es un bloque y su alto lo marcaba la línea de texto en vez del
icono.

**Nota sobre capturas por CDP:** costó varios intentos sacar la foto. `Page.captureScreenshot` con
`clip` recorta sobre la **ventana real**, no sobre el viewport emulado con
`Emulation.setDeviceMetricsOverride`, así que medir con métricas emuladas y recortar con esas
coordenadas apunta a un hueco vacío y sale todo blanco. Lo que sí funciona: capturar el viewport
entero sin `clip`.

**Sesión 11 de septiembre (desde el repo del backend) — base de conocimiento de la IA en el diccionario.**

El backend agregó `POST/DELETE /diccionario/{id}/ia` (migración V17) para que el SUPERADMIN elija
qué documentos consulta la IA. Del lado del frontend:

- `components/diccionario/BaseIaDocumento.vue`, dentro de `TarjetaDocumento` (prop nueva
  `puedeGestionarIa`):
  - "Usar en la IA" en PDF o Word (`admiteIa`), e "Indexando…" mientras dura.
  - Una etiqueta con los fragmentos y "Quitar de la IA".
  - "Reintentar" en un `ERROR` o en un `INDEXANDO` colgado.
  - Quien no administra solo ve "Consultado por la IA".
- `api/diccionario.ts`: campos `admiteIa`, `estadoIa` y `fragmentosIa`; `incorporarAIa` y
  `retirarDeIa` con `TIMEOUT_IA_MS` (6 min, uno más que el tope del backend, para que corte el
  backend y llegue su 503 con el estado ya guardado).
- `useIncorporarAIa` y `useRetirarDeIa` invalidan el listado también cuando fallan.
- `estadoIaVisible` en `lib/diccionario.ts`: un `ERROR` con fragmentos avisa que la IA sigue con la
  versión anterior.
- Hasta que exista el servicio Python, el botón responde "El servicio de IA no está disponible…" y
  la tarjeta queda en "No se pudo indexar"; "Quitar de la IA" lo limpia sin llamar a la IA.
- `GUIA_FRONTEND.md` (Figura 18) actualizado.

448 tests (17 nuevos), ESLint limpio en los archivos tocados y build de Vite OK.

**Ojo:** `npm run type-check` y `npm run lint` fallan por errores que ya estaban en `526862f` y no
son de esta sesión:
- `ErrorDeCarga.spec.ts:26` y `EstadoVacio.spec.ts:14`: props tipadas como `Record<string, unknown>`.
- `ErrorDeCarga.spec.ts:20` y `escapeEnDialogos.spec.ts:24`: `vi.fn()` sin tipo.

Se comprobó corriendo el type-check sobre el árbol commiteado. Como `build` corre el type-check, hoy
`npm run build` falla por ellos.

No se verificó en el navegador: no hay Playwright instalado, y los estados se cubren con los tests de
`BaseIaDocumento`. El mockup de la Figura 18 no muestra estos controles.

**Sesión 16 de septiembre — ensayo del ciclo completo para la demostración al tutor.**

El usuario pidió probar todas las funciones de punta a punta para mostrárselas al Dr. Mendoza. Se
hicieron cuatro cosas:

1. **`scripts/ensayo-ciclo.mjs`**: ensayo automático contra el backend real, con docente, estudiante
   y admin. Cubre las 11 sub-fases releyendo lo guardado, la máquina de estados con sus permisos,
   muestreo con Excel real, MPA, hallazgos, evaluación, diccionario, usuarios, contraseña y borrado.
   **109/109.** Crea usuarios y un proyecto `Ensayo ciclo completo …` en cada corrida, y el proyecto
   no se puede borrar (tiene fases aprobadas).
2. **`docs/guion-demostracion.md`**: guion en 10 actos (50 min, o 25 en versión corta), con usuarios,
   archivos, valores exactos para teclear, qué mencionar y qué hacer si algo falla. Sirve también de
   borrador para el manual de la tanda C.
3. **Elenco con contraseña conocida** (`Demo2026`): `docente.demo`, `estudiante.demo` y
   `companero.demo`, `@ucb.edu.bo`. Docente y estudiante se sumaron al **proyecto 99** como
   SUPERVISOR y JUNIOR. Archivos de ejemplo en `C:\Users\andre\OneDrive\Documentos\SAD-UCB-demo\archivos`.
4. Corrección de lo anotado el 9 de septiembre ("tercer tropiezo del arnés"): el proyecto 99
   **no** tiene todas las fases aprobadas.
   Tiene 1.1, 1.2 y 2.1 aprobadas; 2.2, 3.1, 4.1 y 4.3 en revisión; 3.2 observada; y 4.2, 5.1 y 5.2
   sin iniciar.

**Defecto propio encontrado y corregido: cerrar sesión no revocaba nada.** `api/auth.ts` mandaba
`{ refreshToken }` en el cuerpo, pero el backend lee el access token del header `Authorization` y
sin él responde 401. El store descartaba ese error, así que en pantalla todo parecía funcionar
**desde el scaffolding**. El test del store no podía verlo porque mockea el módulo entero, y
encima fijaba el contrato equivocado. Ahora se manda el header, con un test a nivel de API; los
dos tests salen rojos sin el arreglo.

**Dos hallazgos del backend**, en deuda técnica: el logout no revoca el refresh token, y la caché
de membresía no se invalida (un cambio de rol tarda hasta 60 s en surtir efecto).

**Cambio de UX pedido por el usuario:** la campana alterna. Estando en `/notificaciones`, vuelve al
panel (`NotificacionesBell.vue`, con su test). Va al panel y no "atrás" porque a notificaciones
también se llega por URL directa. **[Cambiado el 16 de septiembre, ver la nota de ese día: ahora
vuelve a la página anterior si es de la app, y al panel solo si no la hay.]**

**451 tests**, ESLint y Prettier limpios en los archivos tocados. Sin commitear.

**Misma jornada (16 de septiembre) — mensajes de error sin detalles internos.** Pedido del usuario
por seguridad, después de ver con el backend apagado: *"No se pudo conectar con el servidor. ¿El
backend está corriendo en :8080?"*.

En el frontend (`api/http.ts`):
- **Sin conexión:** "No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo en
  unos minutos."
- **Timeout:** ya no dice "que el servidor esté arrancando".
- **Errores sin ProblemDetail** (por ejemplo un 502 de un proxy): antes se mostraba `error.message`
  crudo ("Request failed with status code 502"); ahora es un genérico en español.
- **Tooltips de los botones de IA** (`MatrizRiesgos.vue`, `MuestreoPoblacion.vue`): de "el backend aún
  no tiene los endpoints de IA" a "Disponible próximamente".
- El detalle técnico se escribe con `console.warn` **solo en desarrollo** y fuera de los tests
  (`pistaDesarrollo`), para no empeorar la depuración en local: la causa más común es haberse
  olvidado de levantar el backend.
- Tests nuevos en `api/__tests__/http.spec.ts`: fallan si un mensaje del cliente vuelve a mencionar
  el puerto, "backend", "localhost" o textos de axios, y comprueban que el `detail` que manda el
  servidor se sigue mostrando tal cual.

Verificado en el navegador simulando la caída con `Network.setBlockedURLs`, **sin apagar el backend
real**. Tropiezo del arnés: el primer intento dio un falso "todo bien" porque el backend sí estaba
arriba (el health check se había agotado por tiempo justo al arrancar) y el login entró normalmente.

**En el backend**, a pedido del usuario, se corrigieron los mensajes que exponían detalles internos:
los errores estándar de Spring MVC en inglés, la ruta interna del storage en "archivo no
encontrado", la ruta y el valor recibidos devueltos tal cual, el tipo de token esperado y el voseo
del 500. **216 tests del backend, 0 fallos.** El detalle está en el `NEXT_STEPS.md` de ese repo.

**456 tests** en el frontend. `type-check` y `lint` siguen fallando solo por los errores previos en
specs ajenos a este cambio (`ErrorDeCarga`, `EstadoVacio`, `escapeEnDialogos`) y en
`scripts/ensayo-ciclo.mjs`. Sin commitear.

**Misma jornada (16 de septiembre) — abrir una notificación de invitación daba 403.** Bug reportado
por el usuario: el aviso "X te invitó a unirte a…" trae `proyectoId` sin `faseId`, así que llevaba al
detalle del proyecto, y quien todavía no es miembro no lo puede leer.

- **Invitación pendiente → diálogo** (`DialogoInvitacion.vue`) con Aceptar / Rechazar / Más tarde.
  Aceptar lleva al proyecto; rechazar deja donde estabas. Funciona desde la página de notificaciones
  y desde la vista previa del panel, que ahora comparten `useAbrirNotificacion()`.
- **El aviso no trae el id de la invitación**, así que se deduce (`lib/notificaciones.ts`,
  `invitacionDeNotificacion`): la invitación pendiente del mismo proyecto, que es única por
  proyecto y persona. Un aviso **anterior** a esa invitación (una vieja, rechazada o cancelada antes
  de volver a invitar) no se empareja — es exactamente el caso de la captura del usuario, SENIOR y
  después JUNIOR en el mismo proyecto. Margen de 1 s: con 5 s, la prueba (que reinvitó en 1,5 s)
  abría la invitación nueva desde el aviso viejo.
- **Proyecto que ya no se puede leer** (invitación respondida o cancelada, o proyecto del que
  saliste) → no se navega; aviso "Sin acceso". Se sabe por el estado de la query del nombre del
  proyecto, que la lista ya pidió.
- Las invitaciones pendientes muestran el **nombre del proyecto** (sale de la invitación) en vez de
  "Proyecto #120".
- `useResponderInvitacionConAviso()` junta el aceptar/rechazar con su toast, que antes vivía solo en
  `InvitacionesPendientes.vue`. Si responder falla, se refrescan las invitaciones: el caso típico es
  que ya no estaba pendiente.

Verificado en el navegador con un usuario nuevo (invitado como SENIOR, rechaza, reinvitado como
JUNIOR): diálogo desde el panel y desde la página, "Más tarde", aviso en el viejo, 375 px sin
desborde, aceptar crea la membresía. **Pero al aterrizar en el proyecto hubo 403**: era
`ProyectoMembresiaCache` del backend, no el frontend — por API, sin consultar el proyecto antes de
aceptar, entraba directo.

**Arreglado en el backend** con autorización del usuario: la caché se invalida al crear el
proyecto, agregar o quitar un miembro, cambiar un rol y aceptar una invitación (de paso se cierra
el minuto de acceso que le quedaba a un miembro quitado). 4 tests nuevos que fallan sin el arreglo;
**230 tests del backend, 0 fallos.** Detalle en el `NEXT_STEPS.md` de ese repo. Repetida la
verificación en el navegador: aceptar lleva al proyecto sin 403, y el aviso viejo, ya siendo
miembro, también. Proyectos de prueba borrados y usuarios de prueba desactivados.

**462 tests** en el frontend. Commiteado después por el usuario (`7db0517` en el frontend, `7aa9661` en el backend).

**Misma jornada (16 de septiembre) — el MPA se bloquea al preparar, no al subir.** Pedido del
usuario: por error humano se puede subir el documento equivocado, y subir lo bloqueaba en el acto.

- **Backend** (con autorización del usuario; detalle en su `NEXT_STEPS.md`): `GET /mpa` deriva
  `bloqueado` del estado de la 5.2 (`PREPARADO`/`APROBADO`, fecha = `preparadoEn`); subir ya no
  bloquea; con la sub-fase preparada, subir o borrar una evidencia `MPA_FINAL` da 409 `"MPA
  bloqueado"`, también por `/evidencias`. Observar desbloquea. **234 tests, 0 fallos.**
- **"Marcar preparada" en la 5.2 pide confirmación** (`lib/mpa.ts`, `confirmacionPrepararMpa`):
  nombra la versión o las versiones que se entregan, avisa si no hay ninguna y dice cómo se
  desbloquea. `EncabezadoFase` recibe el texto por la prop `confirmacionPreparar`; `FaseView` lo
  arma con la misma query de versiones que usa `MpaPanel` (a `useEvidencias` se le agregó
  `habilitado`, para no pedirla en las otras sub-fases).
- **`MpaPanel`**: subir ya no pide confirmación ni habla de bloqueo; con el MPA bloqueado se ocultan
  subir y borrar, y un aviso dice desde cuándo y que hace falta una observación. Con más de una
  versión, un aviso pide borrar las que sobren antes de preparar. Tag "Bloqueado" / "Sin bloquear".
- `useTransicionFase` invalida `['mpa']`: preparar y observar cambian el bloqueo.
- **Voseo corregido**: "Descargá el borrador, editalo… y subilo acá" → "Descarga el borrador,
  edítalo fuera del sistema y súbelo aquí".
- `GUIA_FRONTEND.md` (Figura 31) actualizada con el contrato nuevo.

Verificado en el navegador: subir no bloquea, borrar el equivocado desde la UI, la confirmación
nombra `mpa-firmado.pdf`, Cancelar no prepara, Marcar preparada bloquea (sin botones, 409 por API),
observar desbloquea. Consola limpia, sin peticiones fallidas. Datos de prueba borrados.

**466 tests.** `type-check` sigue fallando solo por los dos specs previos (`ErrorDeCarga`,
`EstadoVacio`). Sin commitear.

**Misma jornada (16 de septiembre) — cambios sin guardar.** Pedido del usuario: si no se pulsaba
"Guardar", lo escrito se perdía; propuso guardar al marcar la fase como preparada.

- **`composables/useCambiosSinGuardar.ts`**:
  - `FaseView` provee un registro (`proveerFormulariosDeFase`);
  - cada formulario se registra con `useCambiosSinGuardar(form, guardar)`;
  - la comparación es contra lo último sembrado o guardado, serializado: escribir y borrar no cuenta como cambio, y agregar una fila vacía sí;
  - `marcarGuardado()` se llama al sembrar y después de guardar, porque si lo guardado es igual a la caché TanStack conserva el objeto y el `watch` no vuelve a dispararse.
- **Registrados seis formularios:** 1.1, 1.2, 2.1, 2.2, 4.1 y la configuración del muestreo (4.2). En cada uno, `onGuardar` pasó a `guardarFormulario({ silencioso })`, que devuelve si guardó.
- **"Marcar preparada" guarda lo pendiente primero** (`antesDePreparar` en `EncabezadoFase`).
  - Si falla (validación, conflicto, red), **no prepara**: el motivo queda en el formulario y un toast explica por qué no se preparó.
  - Si guardó, un solo toast avisa de los dos pasos.
- **Salir con cambios:**
  - `onBeforeRouteLeave` y `onBeforeRouteUpdate` piden confirmación ("Seguir editando" / "Salir sin guardar");
  - `beforeunload` cubre recargar o cerrar la pestaña, con el aviso genérico del navegador.
- **Corregido de paso:**
  - el comentario de `esConflictoDeEdicion`, que decía que el `PUT` no llevaba versión;
  - el texto de `AvisoConflicto` ("al mismo tiempo" → "mientras la editabas");
  - el voseo "Agregá los competidores" en 1.1.
- **Descartado:** el autoguardado mientras se escribe (ver decisiones).
- **Pendientes nuevos** (deuda técnica):
  - bloqueo optimista en 4.1, 4.2 y 4.3;
  - cambiar de paso en 4.2 descarta la configuración.

**Verificado en el navegador** (1.1):
- sin cambios, salir no pregunta;
- con cambios, pregunta, y "Seguir editando" conserva el texto;
- recargar dispara el aviso nativo;
- con un competidor vacío, "Marcar preparada" no prepara y marca el campo;
- corregido, guarda y prepara, y el texto queda en el backend;
- "Salir sin guardar" descarta.

Consola limpia, sin peticiones fallidas. Proyecto de prueba borrado.

**474 tests.** `type-check` sigue fallando solo por los dos specs previos. Sin commitear.

**Misma jornada (16 de septiembre) — bloqueo optimista en 4.1, 4.2 y 4.3.** A pedido del usuario,
tras preguntar cuál es la forma más efectiva de manejar dos personas guardando a la vez. Respuesta:
el bloqueo optimista con `version` que ya tenían 1.1–2.2. Se descartaron el bloqueo pesimista ("X está
editando", se traba si alguien cierra la laptop) y la coedición en tiempo real (desproporcionado).

- **Backend** (con autorización del usuario; detalle en su `NEXT_STEPS.md`):
  - `version` en el request y el response de materialidad, configuración del muestreo y riesgo;
  - misma comparación que `EntornoExternoService`, con `saveAndFlush` + `refresh`;
  - de paso, voseo "Ejecutá el muestreo" corregido;
  - **237 tests, 0 fallos**.
- **Frontend:**
  - `version` en `MaterialidadCampos`, `ConfiguracionMuestreo`, `Riesgo` y `RiesgoCreate`.
  - Materialidad y muestreo la capturan al sembrar y la actualizan con la respuesta del `PUT`. Materialidad relee la caché después, y sin eso un segundo guardado inmediato chocaba contra el propio.
  - El riesgo manda la versión de la fila tal como estaba al abrir el diálogo.
  - En los tres, el 409 muestra `AvisoConflicto`, que ahora admite `mensaje` y `etiquetaBoton`. En el riesgo se muestra dentro del diálogo, con "Cargar la actual", que relee la fila y avisa si otra persona la borró.
- **Verificado en el navegador**, con otra persona simulada por API guardando mientras la pantalla estaba abierta:
  - en las tres pantallas aparece el aviso, lo del otro queda intacto en el backend y recargar muestra su versión;
  - aplicar el cambio sobre la versión actual funciona;
  - dos guardados propios seguidos no dan falso conflicto.
  - Consola limpia; los únicos 409 son los provocados. Proyecto de prueba borrado.

**474 tests.** Sin commitear.

**Misma jornada (16 de septiembre) — pasar de sub-fase a sub-fase, y la campana vuelve atrás.** Dos
pedidos del usuario.

- **`NavegacionFases.vue`**: enlaces a la sub-fase anterior y la siguiente en cada pantalla de fase.
  - Arriba, compacto (solo códigos, en la fila de "Volver al proyecto"); abajo, con los nombres, que en pantallas chicas se ocultan.
  - Sale de `faseVecinas` (`lib/fases.ts`), que aplana el índice y ordena por `orden`, así que cruza de una fase padre a la siguiente (2.2 → 3.1). Usa el mismo índice que la portada del proyecto.
  - Son enlaces y no botones, porque es navegación pura. Con cambios sin guardar salta el aviso de `FaseView`, ya que pasa por `onBeforeRouteUpdate`.
- **Campana**: cerrarla **vuelve a la página de la que se vino** con `router.back()`.
  - Solo si `history.state.back` existe, que el router llena únicamente para páginas de esta app, y no es `/auth…`.
  - Si no, va al panel como antes, así que entrar por URL directa no saca de la aplicación.
  - Se usa `back()` y no `push` para que el "atrás" del navegador no rebote entre las dos páginas.
  - El `aria-label` pasó a "Cerrar notificaciones".
- **Tests**:
  - `faseVecinas.spec.ts`;
  - `NotificacionesBell.spec.ts` reescrito con `createWebHistory`, porque el historial de memoria no guarda `state.back`. Cubre volver al proyecto, entrar por URL y venir del login.

**Verificado en el navegador**:
- 4.2 → 4.3 → 4.2 por arriba y por abajo;
- 2.2 → 3.1;
- 1.1 sin anterior y 5.2 sin siguiente;
- con cambios sin guardar, pregunta antes de cambiar;
- 375 px sin desborde;
- campana desde un proyecto y desde la 4.2 vuelve a esa página; entrando por URL, al panel.

Consola limpia en carga sin caché (dos avisos de "Failed to resolve component" eran de un módulo viejo en caché del HMR). Proyectos de prueba borrados.

**480 tests.** Sin commitear.

**Misma jornada (16 de septiembre) — progreso total en `/proyectos`.** Pedido del usuario.

- **Backend** (con autorización del usuario; detalle en su `NEXT_STEPS.md`): `ProyectoListItem` trae `fasesTotal`, `fasesAprobadas` y `fasesIniciadas`, en una sola consulta por página, también en `dashboard.proyectosRecientes`. **238 tests, 0 fallos.**
- **Decisión: el porcentaje cuenta sub-fases aprobadas, no iniciadas** (`progresoProyecto` en `lib/proyectos.ts`).
  - La portada muestra "% iniciado" por fase padre, pero como total engaña: todo preparado y nada aprobado marcaría 100 %.
  - Lo preparado u observado se ve como tramo claro de la barra, sin sumarse al número.
  - Se redondea hacia abajo, así que 10/11 muestra 90 % y no 100 %.
- **`ProgresoProyecto.vue`**:
  - barra propia de dos tramos, porque `ProgressBar` de PrimeVue admite un solo valor;
  - `role="progressbar"` con `aria-valuetext` ("3 de 11 sub-fases aprobadas, 2 en curso");
  - columna "Progreso" en la tabla.

**Verificado en el navegador**: un proyecto con 3 aprobadas y 2 más preparadas muestra 27 %, 3/11 y los tramos 27 % + 18 %. Sin desborde a 375 px: la tabla se desplaza dentro de su contenedor. Consola limpia.

El proyecto de prueba tenía sub-fases aprobadas, así que el backend no deja borrarlo (a propósito). Se borró con SQL en la base local, por id y nombre.

**Visto de paso, sin tocar:**
- los dos filtros de `/proyectos` se ven vacíos en vez de "Todos los períodos" / "Todos los estados";
- algunos proyectos viejos de prueba tienen 10 sub-fases y no 11.

**485 tests.** Sin commitear.

**Sesión 17 de septiembre — modelo de riesgo de auditoría (4.3) y 3.1/3.2 por ciclo.** Dos
observaciones del usuario probando el sistema.

### 1. La 4.3 no contemplaba el modelo de riesgo de las NIA

Verificado antes de tocar nada: "riesgo inherente", "de control" y "de detección" no aparecían en
ningún archivo de los dos repos. La matriz era de gestión de riesgos (impacto × probabilidad), y el
único campo con vocabulario de auditoría —`riesgoIncorreccionMaterial` en el muestreo— se elegía a
mano, sin relación con nada. Nunca se discutió en las decisiones registradas: era un hueco.

- **Decisión (del usuario, sobre dos alternativas):** el mapa de calor **es** el riesgo inherente
  (la NIA 315 lo valora por verosimilitud y magnitud, que es lo que la matriz ya pedía), así que no
  se pregunta dos veces. Solo se agrega el **riesgo de control**; el de **incorrección material** se
  deriva con una tabla 3×3 y el de **detección** se sugiere como su inverso y se puede ajustar.
  Se descartó pedir los tres a mano: dejaba dos escalas que podían contradecirse en la misma
  pantalla.
- **Backend** (detalle en su `NEXT_STEPS.md`): migración `V19`, `ModeloRiesgoAuditoria`, dos campos
  nuevos en el request y cuatro en el response, y una columna más en la sección 6 del MPA.
  **250 tests, 0 fallos.**
- **Frontend**: `lib/riesgo.ts` gana `riesgoInherente`, `incorreccionMaterial`, `deteccionSugerida`
  y `resumenIncorreccionMaterial`; el diálogo de `MatrizRiesgos` muestra el inherente derivado, pide
  el control y precarga la detección sugerida **sin volver a pisarla** una vez que se elige a mano;
  la tabla gana una sola columna ("Incorrección material") y el detalle queda en el diálogo.
- **Puente con 4.2**: `SugerenciaRiesgoMuestreo.vue` muestra el desglose de la 4.3 y ofrece el nivel
  **más alto** (un solo riesgo alto ya exige más alcance; la moda lo escondería) con un botón que
  rellena el campo — no guarda nada solo. Va en un componente aparte para no meterle consultas al
  formulario, cuyos tests lo montan suelto.
- **Los cortes de las bandas (5 y 12) ahora viven en los dos repos**: dejaron de ser color al entrar
  en el documento del MPA. Los mismos nueve pares están testeados de los dos lados.

### 2. La subida de cuestionarios y flujogramas confundía

El selector hacía de filtro y de etiqueta a la vez, su opción por defecto era "Todos los ciclos", el
botón de subir estaba antes del selector, y sin ciclos creados no pasaba nada especial.

- **`EvidenciasPorCiclo.vue`** (nuevo) reemplaza a `SubidaEvidencias` **solo en 3.1 y 3.2**: un
  bloque por ciclo con sus archivos, el botón de subir adentro, el estado ("Completo" / "Falta el
  flujograma") y lo que hay del mismo ciclo en la otra sub-fase, con enlace para ir.
- **`lib/ciclos.ts`**: `armarCiclosConEmparejamiento` cruza catálogo + archivos propios + archivos
  del par. Los archivos sin ciclo (o con un ciclo borrado) se muestran aparte: **no hay endpoint
  para reasignar el ciclo de una evidencia**, así que el texto dice que hay que volver a subirlos.
- **Renombrar y eliminar ciclos** quedaron cableados (sus composables existían sin usar). Al
  renombrar se siembra la descripción, porque el `PUT` reemplaza el registro entero y si no la
  borraría en silencio; al eliminar, el aviso dice cuántos archivos quedan sin ciclo.
- **Corregido de paso:** `useBorrarCiclo` solo invalidaba los ciclos; ahora también las evidencias,
  que son las que cambian de estado al borrarlo.
- `SubidaEvidencias` quedó sin el selector, la columna "Ciclo" y el diálogo de alta (~90 líneas
  menos), y sigue sirviendo a 1.2, 4.1, 4.3, 5.1 y los documentos de respaldo.

**Verificado en el navegador**: en la 4.3, puntuar 5×3 da inherente Alto, con control Moderado da
incorrección Alta y sugiere detección Baja; al elegirla a mano ya no se pisa y avisa que difiere; se
guarda y se relee. En la 4.2, la sugerencia aparece con el desglose y el botón rellena sin guardar.
En 3.1/3.2: estado guiado sin ciclos, subir dentro del ciclo, el ciclo pasa a "Completo" visto desde
las dos, renombrar conserva la descripción, borrar deja los archivos en "Archivos sin ciclo". 375 px
sin desborde y consola limpia. **Un fallo encontrado y corregido durante la verificación:** al
borrar el último ciclo, los archivos sueltos desaparecían de la pantalla.

**513 tests.** `type-check` sigue fallando solo por los dos specs previos. Sin commitear.

**Sesión 19 de septiembre — la fase 1 separa marco regulatorio de marco normativo.** Pedido de
la cátedra al usuario, más una revisión de si los campos de la 1.1 alcanzaban.

### El desdoblamiento

`marcoRegulatorioEspecifico` mezclaba dos cosas distintas: el entorno legal del **negocio** (quién
regula a la entidad: ASFI, Ley 393, el SIN) y el marco técnico del **trabajo** (bajo qué normas se
preparan los estados financieros —NIIF— y se auditan —NIA—). La confusión estaba en el propio repo:
`MpaControllerTest` sembraba `"marcoRegulatorioEspecifico": "NIA"`, y en la base de desarrollo había
una fila con `"NIIF para Pymes"` guardado en el campo regulatorio.

- **Se renombró la columna** (`V20`) en vez de crear una nueva y migrar el dato: el `RENAME` conserva
  lo cargado y el único cliente de la API es este frontend, que se actualizó en el mismo cambio.
  **Verificado contra la base local**: las 14 filas existentes conservaron su texto.
- El texto viejo **no se parte automáticamente** — puede traer las dos cosas mezcladas y no hay forma
  de separarlo sin leerlo. `marcoNormativo` nace vacío y lo completa el usuario.

### Qué más se agregó (y qué se decidió NO agregar)

Se revisó si la fase 1 necesitaba más campos. El criterio que se fijó: **un campo se justifica solo
si su texto tiene que llegar al MPA o alimentar otra parte del sistema**; si no, va al bloque
"Documentos de respaldo" que ya existe en las 11 sub-fases. Con ese criterio se descartaron
proveedores, sistema contable y la nómina de partes relacionadas, y entró uno solo:

- **"Objetivos, estrategias y riesgos del negocio"** (1.1). Va al numeral 1 del MPA y es el insumo
  natural de la matriz de riesgos de la 4.3.
- Además, dos cosas que salieron gratis: la 1.2 recuperó **"y gobierno"** en su etiqueta (el mockup
  decía "Estructura de Propiedad/Gobernanza" y la implementación se había quedado con la propiedad),
  y el **numeral 10 del MPA** —"Normas y disposiciones legales aplicables"— dejó de nacer con
  `[Completar]`: lo llenan los dos marcos.

### La 4.3

"Referencia NIA" pasó a llamarse **"Referencia normativa"**, con un placeholder que muestra ejemplos
(`NIA 315, COSO, Ley 393…`). Un riesgo también se identifica con COSO o con normativa sectorial. Es
**solo la etiqueta**: renombrar el campo tocaba ~15 archivos y el contrato de IA del `HANDOFF.md`
§7, para un campo que hoy no llena nadie.

### Frontend

- `EntornoExternoForm.vue` pasó de bloques escritos a mano a la constante **`CAMPOS`** con `v-for`,
  el patrón que ya usaba la 1.2. Con cinco campos la repetición no se sostenía, y el patrón trae la
  **ayuda persistente** debajo del campo: la diferencia entre los dos marcos hay que poder leerla
  *mientras se escribe*, y el `placeholder` que había antes se borra con la primera tecla. Cada marco
  **nombra al otro** en su ayuda ("las normas contables no van acá, van en «Marco normativo»").
- El `id` de `CAMPOS` está acotado a las claves de texto: `form` tiene además `competidores`, y sin
  esa restricción `form[campo.id]` se infiere como `string | ConClave<…>[]` y `vue-tsc` lo rechaza.
- **Corregido de paso:** el `<Textarea>` tenía `id="marcoRegulatorio"` pero su modelo era
  `marcoRegulatorioEspecifico`; y `NaturalezaEntidadForm` tenía un docblock duplicado y obsoleto.
- Tests nuevos: `api/entornoExterno.spec.ts` (fija las claves del contrato con `Object.keys` — el
  backend ignora en silencio una clave desconocida y responde 200, así que mandar el nombre viejo
  vaciaría el campo sin ningún error visible) y `EntornoExternoForm.spec.ts` (cada campo viaja en su
  propia clave: un `id` repetido en `CAMPOS` haría que dos textareas compartan modelo).

### El ensayo tenía dos problemas, y los dos son del tipo que más importa

1. **Un agujero silencioso.** `ensayo-ciclo.mjs` corregía la observación haciendo spread del GET
   anterior. Con la clave mal escrita, Jackson la ignora, el endpoint responde 200 y el
   `ok('estudiante corrige', …)` **pasaba igual con la corrección perdida**. Ahora relee y compara el
   valor en vez de conformarse con el 200.
2. **Una afirmación vieja.** Seguía comprobando que subir la versión final del MPA bloqueaba la 5.2,
   comportamiento que cambió el 16 de septiembre (ahora bloquea al **preparar** la sub-fase). Se
   actualizó a los tres pasos reales: subir no bloquea → preparar bloquea → observar desbloquea. Eso
   último además devuelve la fase a un estado preparable, que es lo que espera la sección 4 del
   ensayo.

El guion de demostración y el ensayo cambiaron juntos: la observación del Acto 3 pasó a ser por el
marco normativo faltante, que es la mejor vitrina para mostrarle a la cátedra que su pedido está
implementado. **Corrida completa contra el backend real: 110/110 comprobaciones OK.**

**Verificado en el navegador** (backend + base reales): la 1.1 muestra los cinco campos con sus
ayudas, se guarda y se relee **sin que los dos marcos se crucen**; la 1.2 dice "Estructura de
propiedad y gobierno"; el diálogo de la 4.3 dice "Referencia normativa"; el `.docx` del MPA trae el
numeral 10 lleno, el numeral 1 remitiendo sin repetir el texto, y los numerales 8-9-10-11 en orden;
375 px sin desborde y consola limpia.

**520 tests.** `type-check` sigue fallando solo por los dos specs previos; `lint` falla por 7 errores
**previos y ajenos** (archivos que este cambio no toca — comprobado sobre HEAD limpio).
Commiteado en `9817103` («Desdoblamiento del marco regulatorio y objetivos del negocio»); el backend,
en `f902afd`.

### Lo que se decidió al final de la sesión, sin implementar todavía

El usuario preguntó si el administrador debería poder darle su propio rol a otros. Revisando el
código apareció algo más de fondo: **el rol mezcla administrar el sistema con firmar trabajo de
auditoría** (`ProyectoSecurity` le concede `esRevisor`/`esOperativo` en cualquier proyecto), y
**ninguna acción sobre usuarios queda registrada**. Se armó y se aprobó un plan de cuatro partes —
renombre a `ADMINISTRADOR`, bypass de solo lectura, bitácora con aviso entre administradores, y
documentación—, que **arranca cuando el usuario lo pida**. Ver "Lo que queda" arriba y el
`NEXT_STEPS.md` del backend para el detalle técnico.

Sobre la pregunta original: se resolvió **permitir** que un administrador delegue el rol y suspenda a
otro administrador, que es lo que hacen ISO/IEC 27001 A.8.2, NIST SP 800-53 AC-2/AC-6 y la práctica
de Google Workspace, Entra, AWS IAM y GitHub — ninguno construye jerarquías de administradores, todos
exigen controles alrededor. Los que ya existían (acción reversible, protección del último
administrador, cuenta de rescate) se completan con registro y aviso.

**Sesión 20 de septiembre — el administrador del sistema.** Salió de una pregunta del usuario (¿el
administrador debería poder darle su propio rol a otros?) y terminó siendo un cambio de fondo en los
dos repos. El detalle técnico del backend está en su `NEXT_STEPS.md`; acá, lo del frontend.

### Qué cambió, y por qué importa acá

El backend dejó de conceder escritura al administrador sobre proyectos donde no es miembro. **Si el
frontend no espejaba esa regla, seguiría dibujando botones que el servidor rechaza con 403**, que es
la peor forma de comunicar un permiso.

- **`usePermisos`** tenía un único `bypass` que habilitaba todo. Ahora el rol de sistema solo habilita
  **ver** el proyecto y **borrarlo**; `puedeRevisar` y `puedePreparar` dependen del rol *en el
  proyecto*, como para cualquier otro. Se agregó `soloLecturaPorAdministracion`, que es lo que
  distingue "administrador mirando de afuera" de "miembro sin ese rol".
- **`AvisoSoloLectura`** (nuevo) explica la situación en la sub-fase y en el detalle del proyecto, y
  dice **cómo salir de ella** (pedir que lo inviten). Sin ese cartel, los campos deshabilitados se
  leen como una pantalla rota.
- **`FaseView`** suma la condición al `bloqueado` que ya tenía por fase aprobada: dos motivos
  distintos para lo mismo, los dos comentados.
- **`PanelEquipo` y `lib/proyectos`** dejaron de exceptuar al administrador: armar el equipo es del
  equipo. El parámetro `esAdministrador` de `motivoBloqueoCambiarRol` **desapareció** en vez de
  quedar en `false` — no es que hoy dé falso, es que ya no interviene.

### Pantalla nueva: Bitácora

`views/auditoria/BitacoraView.vue`, solo para el rol de administración. La tabla `auditoria_log`
existía desde el primer sprint y **no había forma de leerla sin entrar a la base**.

- **`lib/auditoria.ts`** traduce la acción (`USUARIO_ROL_CAMBIADO`) y el detalle (JSON crudo) a algo
  legible ("juan@ucb.edu.bo: de Usuario a Administrador"). Lo que **no** conoce no lo esconde: una
  acción nueva del backend se muestra igual, con el nombre crudo hecho legible, y un JSON roto no
  tumba la pantalla. Tampoco repite el autor ni el proyecto, que ya tienen su columna.
- El desplegable de acciones se pide al backend (`GET /auditoria/acciones`) en vez de escribir la
  lista acá, para que no quede corto cuando el backend registre algo nuevo.
- **Filtros por autor** (agregados el mismo día, después de que el usuario preguntara si la
  bitácora muestra lo de todos): un buscador por nombre o correo —con el mismo `useDebounce`
  que la pantalla de Usuarios, en vez de un selector que obligaría a cargar la lista entera— y
  un desplegable **Todos / Solo administradores**. Es desplegable y no casilla porque nombra
  las dos opciones: una casilla suelta deja al lector adivinando qué pasa cuando está apagada.
  Con el filtro activo aparece una línea que avisa que mira el rol **de hoy**, no el que la
  persona tenía al ejecutar la acción: un resultado que se lee mal es peor que no filtrar.

### Dos cosas que encontró la verificación en el navegador, no los tests

1. **La bitácora salía al revés.** `GET /auditoria` paginaba sin orden, así que la primera página
   traía lo más antiguo: con 293 entradas, lo que acababa de pasar estaba en la última página.
   Corregido en el backend con un orden por defecto y fijado con un test.
2. **`replaceAll` no compila** con el target de TS del proyecto. Lo agarró `vue-tsc`, no los tests.

**541 tests** (520 + 21: `usePermisos`, `lib/auditoria` y `api/auditoria`). `type-check` sigue
fallando solo por los dos specs previos y `lint` por los 7 errores previos y ajenos. El ensayo E2E
sigue en **110/110** sin tocarlo: ningún paso dependía del pase de escritura del administrador.
Commiteado en `7e29347` («Bitácora del sistema y administrador en solo lectura»); el backend, en
`37fb374` («Renombre a ADMINISTRADOR, separación de funciones y bitácora»).

---

**Sesión 20 de septiembre de 2026 (segunda parte) — restablecer la contraseña de un usuario.**
A pedido del usuario: *"como de momento el sistema no tiene un correo que envíe reseteos de
contraseña, ¿podrías implementar en la pantalla de gestión de usuarios, para los administradores,
que permita resetear contraseña de los usuarios, dándoles una nueva generada aleatoriamente?"*

**El agujero que cierra.** Sin correo no puede existir un "olvidé mi contraseña", así que una
contraseña perdida era una **cuenta perdida**: la única salida era crear otra cuenta, y la persona
perdía su historial mientras las fases seguían apuntando al usuario viejo (`preparado_por`,
`revisado_por`). Estaba previsto como hueco, no como olvido — `HANDOFF.md` decía textualmente *"no
hay endpoint todavía"*, y la lista de "lo que NO cubre" de F2 lo nombraba.

**Decisión de fondo del usuario, consultada antes de empezar: la contraseña generada es _temporal_.**
La persona entra con ella y lo primero y único que puede hacer es definir una propia. Sin ese paso
el administrador quedaría conociendo indefinidamente una credencial válida de otra persona, lo que
vacía la autoría que este sistema existe para registrar. Es además lo que pide NIST SP 800-63B para
un secreto generado por el sistema y entregado por un tercero. El usuario eligió también los cuatro
efectos: cerrar las sesiones abiertas del afectado, registrar en la bitácora, **avisarle al
afectado** y avisar a los demás administradores si el afectado administra.

**Lo que se construyó.**

- **Backend:** migración `V22` (`usuario.password_temporal`), `GeneradorPasswordTemporal`,
  `POST /usuarios/{id}/resetear-password`, y `PasswordTemporalFilter` — ver `HANDOFF.md` §10, nota
  del 2026-09-20, que tiene el detalle y los porqués.
- **Frontend:** botón de la llave en la tabla de usuarios con confirmación previa,
  `DialogoPasswordTemporal.vue` (la contraseña se ve **una sola vez**, con botón de copiar y sin
  forma de cerrarlo por accidente), etiqueta "Contraseña temporal" en la fila, ruta
  `/definir-password` fuera del `AppLayout` con su guard, y `esContrasenaTemporalPendiente()` en
  `lib/errores.ts`.

**Tres cosas que aparecieron y conviene no perder.**

1. **El candado también va en el backend, no solo en el guard del router.** Un guard de router se
   saltea llamando la API directo; si la obligación viviera solo ahí, "está obligado a cambiarla"
   sería falso y se caería el motivo entero de que la contraseña sea temporal. Mismo criterio que
   `AvisoSoloLectura` / `ProyectoSecurity`: el frontend espeja lo que el servidor aplica.
2. **Los dos 403 hay que distinguirlos.** `sesionRechazada()` trataba cualquier 403 como sesión
   inválida, y `auth.restaurar()` borra los tokens cuando eso da `true`. Con un 403 genérico, el
   candado **expulsaba** al usuario en vez de encerrarlo. Se resolvió con un `title` propio desde el
   backend y `esContrasenaTemporalPendiente()` del lado del cliente, con su test.
3. **`getServletPath()` devuelve cadena vacía** cuando el servlet está mapeado en la raíz, que es el
   caso. La lista blanca del filtro no coincidía con nada y bloqueaba también las tres rutas de
   salida — encerrando al usuario sin poder ni siquiera cerrar sesión. Lo atraparon los tests del
   candado; se usa `getRequestURI()` menos el context path.

**Verificación.** Backend **283 tests** (263 + 20). Frontend **565** (541 + 24). El ensayo contra el
backend real pasó de 110 a **123/123**, con el ciclo completo del restablecimiento incluido — es lo
único que ejercita el candado de punta a punta con HTTP real. Además, dos comprobaciones que ninguna
suite cubre: que el 403 llegue **con cabeceras de CORS** (con `curl` no se ve; sin ellas el navegador
reporta un error de CORS en vez del 403) y el recorrido entero por navegador headless, incluido que
el diálogo de la contraseña no se cierre con Escape. `type-check` y `lint` siguen fallando **solo**
por los 2 + 7 errores previos y ajenos.

**Fuera de alcance a propósito**, por si se retoma: marcar como temporal también la contraseña que
el administrador inventa al crear una cuenta (una línea, cierra el mismo agujero, pero cambia el
alta de usuarios y no es lo que se pidió); vencimiento de la contraseña temporal (sin correo,
"venció" y "pedile otra al administrador" son la misma cosa); y `@Version` en `Usuario`, que solo
haría falta para el caso de dos administradores restableciendo a la misma persona a la vez — hoy
gana el último y el otro se queda con un papel inservible, anotado como limitación asumida.

**Dos correcciones del 21 de septiembre, las dos señaladas por el usuario leyendo la pantalla** —
ninguna la atrapó un test, y las dos son del mismo tipo: texto que estaba mal, no código que
fallara.

1. **Voseo.** El diálogo de confirmación del reset decía *"La nueva se muestra una sola vez, acá en
   pantalla: vas a tener que comunicársela vos"*. La convención del proyecto es español neutro,
   tuteo, nunca voseo, y `HANDOFF.md` §15 ya advertía que **no hay test ni lint que lo atrape**.
   Había dos más del lado del backend (el 409 de cuenta propia y el aviso al afectado). Corregidos
   los tres; el resto de los "acá" que aparecen en un grep son **comentarios de código**, donde la
   convención sí permite voseo. De paso salió "Selecciónala con el mouse" del aviso del
   portapapeles: en una pantalla táctil no aplica.

2. **El aviso al afectado pedía algo que ya estaba hecho.** Decía *"La próxima vez que entres
   tendrás que definir una nueva"*, pero ese aviso es **imposible de leer antes de haberlo hecho**:
   con la contraseña temporal puesta, `GET /notificaciones` responde 403 y el guard no deja salir de
   `/definir-password`, que no tiene campana. Recién después de definir la contraseña se llega a la
   bandeja, y entonces la instrucción en futuro sonaba a que quedaba algo pendiente. Ahora es un
   hecho más una salida: *"X restableció tu contraseña. Si no lo pediste, avisa a un administrador"*.
   Es lo que encaja con para lo que el aviso existe — no guiar a nadie, que de eso ya se encarga el
   candado, sino ser el rastro ante un restablecimiento que nadie pidió.

**Señalado y no hecho:** la pantalla de definir contraseña dice *"Un administrador restableció tu
contraseña"*, en genérico. Nombrar **quién** sería el primer momento en que alguien podría notar
algo raro, pero pide un dato que `/auth/me` hoy no trae. Queda como opción.

**Sin cambios en los números:** backend **283 tests**, frontend **565**, ensayo **123/123**.

---

**Sesión 21 de septiembre de 2026 (segunda parte) — deuda técnica.** A pedido del usuario, tras
repasar el registro: se atacaron la única deuda 🔴 (el logout) y los 500 que debían ser 400.

Del lado del frontend el cambio es mínimo —`scripts/ensayo-ciclo.mjs` y el comentario de cabecera de
`src/schemas/limites.ts`—, porque las dos correcciones son del backend. Lo que sí conviene que quede
acá, porque afecta cómo leer este archivo:

- **Dos de las entradas de deuda ya estaban resueltas.** El 500 del enum del muestreo se arregló el
  2026-09-11 y la nota siguió abierta hasta hoy; `estructura_propiedad` figuraba a la vez como hecha
  y como pendiente. Sumadas a las dos de ayer, **la lista de deuda de este archivo exagera el
  trabajo pendiente**: conviene verificar contra el código antes de estimar a partir de ella.
- **Apareció un defecto que no estaba en ninguna lista**, y era peor que los anotados: las listas
  anidadas de las fases 1 y 2 no tenían `@Valid`, así que sus `@NotBlank` no se evaluaban desde el
  baseline. Se podía guardar un competidor sin nombre.
- **`schemas/limites.ts` ya no es la única defensa.** El backend valida estos largos desde hoy y
  responde 400 nombrando el campo. Los topes del frontend siguen haciendo falta —avisan mientras se
  escribe, no después de Guardar—, pero el comentario del archivo decía que el backend no validaba,
  y eso quedó corregido.

Backend **293 tests** (eran 263 al empezar el día). Frontend **565**, sin cambios. Ensayo contra el
backend real: **124/124**.

---

**Sesión 21 de septiembre de 2026 (tercera parte) — las tres deudas restantes.** A pedido del
usuario. Dos son del backend (documentadas ahí); del lado del frontend, **4.2 ya no pierde la
configuración al cambiar de paso sin guardar**.

`MuestreoPanel` monta sus tres pasos con `v-if`, así que ir de "Configuración" a "Población"
desmontaba el formulario y lo escrito se perdía en silencio. La página tiene el mecanismo para
esto desde el 2026-09-16 (`useCambiosSinGuardar`), pero solo cubría salir de la página, no moverse
dentro de ella. Se expuso el registro (`usarRegistroFormularios`, nuevo) para que el panel pueda
preguntarle si hay cambios sin guardar, y reusa el mismo diálogo y las mismas palabras que ya usa
`FaseView` — no un aviso propio con otro tono.

De paso se encontraron y corrigieron **dos errores propios** que se me habían pasado en el trabajo
de contraseña temporal de esta misma sesión: dos `vi.fn()` sin parámetro de tipo (lint) y una firma
de helper de test que no coincidía con el mock que la llamaba (type-check). Ninguno afectaba el
comportamiento — los tres tests seguían pasando—, pero `type-check` y `lint` habían subido de la
línea base sin que nadie lo notara hasta correr la suite completa otra vez.

Backend **297 tests**. Frontend **570** (565 + 5 de `MuestreoPanel`). `type-check` y `lint` de
vuelta en los 2 y 7 errores previos y ajenos. Ensayo contra el backend real: **124/124**.

---

**Sesión 21 de septiembre de 2026 (cuarta parte) — la mejora de 4.2.** A pedido del usuario:
precargar el valor monetario de la población cuando ya se conoce por la población subida, en vez de
obligar a escribirlo a mano y arriesgarse al 400 de "Ejecutar muestreo".

**La decisión que importa no es que se precargue, sino que la precarga cuente como un cambio sin
guardar de verdad.** La alternativa más simple —marcarla como ya guardada al sembrar el formulario—
tenía un agujero: alguien podría "Marcar preparada" viendo un número en pantalla que nunca se
persistió, y quien revisara después vería el campo en blanco. Se resolvió aplicando la precarga
**después** de `marcarGuardado()`, no antes, para que quede como una edición pendiente real y el
mecanismo que ya existe (`useCambiosSinGuardar`) la guarde sola antes de preparar.

Verificado además el contrato real: `GET /fases/{id}/muestreo` trae `totalMontoPoblacion` con el
nombre y el tipo que ya se asumían en `api/muestreo.ts`, así que no hizo falta tocar los tipos.

**Un defecto propio que solo apareció al mirar la pantalla.** La primera versión precargaba también
en **solo lectura**: un revisor —o el administrador entrando a un proyecto ajeno— abría la sub-fase y
veía el número sugerido como si fuera el dato guardado, sin poder guardarlo. Es el mismo problema que
el comentario del código decía evitar, pero al revés: en vez de preparar algo que no se guardó, era
*revisar* algo que nunca se guardó. Los seis tests de componente no lo habrían encontrado solos,
porque ninguno montaba el formulario con `bloqueado`. Lo encontró la comprobación por CDP contra la
base real, sobre la fase 1363 del proyecto 125 — donde el admin no es miembro. Corregido y fijado con
un test propio.

Verificado en el navegador de los dos lados, con datos reales: en la 1363 (solo lectura) el campo
queda vacío y sin aviso; en la 1055 del proyecto 97 (editable) llega precargado con el total y con el
hint. Las dos fases tenían el valor en `NULL` en la base antes de abrirlas.

**576 tests** (570 + 6). `type-check` y `lint` sin moverse de su línea base.

---

### 2026-09-22 — Integración continua, años de gestión y encabezado

**Integración continua** (`.github/workflows/ci.yaml`), pedida para que el frontend tenga el mismo
control que el backend: en cada push y PR a `main` corre `npm ci`, oxlint, ESLint con
`--max-warnings 0`, `vue-tsc`, Vitest y el build, con Node 24. El lint va **sin `--fix`**: los
scripts `lint:*` corrigen en silencio, y en la CI eso escondería el problema en vez de reportarlo.
Los tests se probaron antes con `TZ=UTC`, la zona del runner de GitHub, porque en local corren con
la de Bolivia y hay tests de fechas: pasan igual.

**Para poder activarla hubo que dejar todo en verde primero**, porque habría salido roja desde el
primer push. Se corrigieron los 2 errores de `type-check` (`ErrorDeCarga.spec.ts` y
`EstadoVacio.spec.ts` tipaban las props como `Record<string, unknown>`) y los 7 de lint (los
`vi.fn()` sin parámetro de tipo, una variable sin usar en el ensayo y un `fetch` que armaba `body`
también en los GET). Prettier quedó **fuera** de la CI: 19 archivos ya estaban sin formatear y no es
parte de `npm run lint`; si se quiere sumar, primero hay que correr `npm run format` en un commit
aparte.

**Años de gestión** (`aniosDisponibles` en `lib/periodo.ts`): el selector ofrecía el año anterior, el
actual y el siguiente; ahora llega a **tres por delante** (en 2026, hasta 2029). Es una ventana
relativa y no un año fijo, para que no haya que tocarla cada año. El backend acepta cualquier año de
cuatro dígitos, así que no hubo cambio del otro lado.

**Encabezado de página** (`PageHeader.vue`): el contenedor de acciones no separaba sus elementos, y
en la pantalla del proyecto la etiqueta de estado quedaba pegada al botón "Editar". Ahora es flex con
`gap-3`. Las demás páginas ponen un solo botón ahí, así que no cambian.

**577 tests** (576 + 1). `type-check`, `lint` y build en verde.

### 2026-09-22 — 1.2 sin "Análisis de riesgo" propio, y descripción opcional en los archivos

1.2 tenía **dos bloques de subida**: su "Análisis de riesgo" y los documentos de respaldo, y el
primero repetía el nombre del de 4.3. A pedido del usuario quedó solo el de documentos de respaldo
(`lib/fases.ts`), y a **todos** los archivos se les puede poner una descripción opcional. El backend
lo acompañó con la V24, que además pasó a documentos de respaldo los 11 archivos que ya estaban
subidos como análisis de riesgo en 1.2, para que no quedaran invisibles.

- **`DialogoSubirArchivo.vue`** (nuevo, `components/fase/`): elegir el archivo ya no lo sube de
  inmediato; abre un diálogo con el nombre y el peso del archivo y un campo "Descripción
  (opcional)". Es el mismo diálogo en `SubidaEvidencias` y en `EvidenciasPorCiclo`, para que subir se
  sienta igual en todas las sub-fases. Se eligió un diálogo y no un campo suelto junto al botón
  porque en 3.1/3.2 hay un botón por ciclo, y un campo al lado de cada uno recargaba la pantalla. De
  paso, deja confirmar que se eligió el archivo correcto. Si la subida falla, el diálogo queda
  abierto con lo escrito, para poder reintentar.
- La descripción se muestra debajo del nombre del archivo, en las dos listas.
- `api/evidencias.ts`: `descripcion` va en el **multipart** y no en la query (es texto libre del
  usuario, con tildes y hasta 500 caracteres); en blanco no se manda. `Evidencia.descripcion: string |
  null`. El tope vive en `schemas/limites.ts` (`MAX_DESCRIPCION_EVIDENCIA = 500`), con el mismo
  criterio que los demás largos de columna.
- Verificado en el navegador (CDP) contra la base real: en la 1.2 aprobada del proyecto 97 ya no
  hay bloque de análisis de riesgo, y su archivo migrado aparece en documentos de respaldo. En la 1.2
  editable del proyecto 72 hay un solo botón de subida; elegir el archivo abre el diálogo sin subir
  nada; al subir, el archivo queda en la lista con su descripción y en la base como `OTRO` con el
  texto recortado. El archivo de prueba se borró al terminar.

9 tests nuevos (7 del diálogo, incluido el que fija que un archivo nuevo **no** arrastra la
descripción del anterior, y 2 de la API). **586 tests.** `type-check`, `lint` y build en verde. El
ensayo sube ahora el archivo de 1.2 como documento de respaldo con descripción, y comprueba que la
descripción vuelve recortada: **125/125** (una comprobación reemplazada, dos nuevas).

### 2026-09-22 — Retirar de revisión

Quien marcaba una sub-fase como preparada por error dependía de que un revisor la observara. Ahora
el operativo puede **retirarla de revisión**. El backend agregó `POST /fases/{id}/retirar` y la V25.

- **`EncabezadoFase.vue`**: cuando la sub-fase está en revisión y quien mira es operativo, el botón
  "Retirar de revisión" ocupa el lugar de "Marcar preparada", que en ese estado no se podía usar. Pide
  confirmación y dice a qué estado vuelve: "Por iniciar", o "Observada" con la observación a la vista.
  El aviso de "En revisión" suma "Si la marcaste por error, puedes retirarla de revisión". En el
  historial, un retiro se marca "Retirada de revisión": sin eso, retirar una sub-fase observada se
  leería como una observación del revisor.
- **`lib/fases.ts`**:
  - `transicionesDisponibles` suma `retirar` (solo desde `PREPARADO`). Sus tests dejaron de decir que
    no existe "despreparar".
  - Nuevo `estadoAlRetirar`, con la misma regla del backend: si hay observación, vuelve a
    `OBSERVADO`.
- **Otros archivos:**
  - `api/fases.ts`: `retirarFase`, y `FaseHistorial.retirada`.
  - `useTransicionFase`: `retirar`, que invalida lo mismo que las demás transiciones, incluido el
    bloqueo del MPA.
  - `lib/auditoria.ts`: etiqueta para `FASE_RETIRADA`.
- **Verificado en el navegador**, contra la base real, en la 1.2 del proyecto 72, donde el
  administrador es SENIOR:
  - en "Por iniciar" no se ofrece retirar;
  - al marcarla preparada aparece "Retirar de revisión";
  - la confirmación dice que vuelve a "Por iniciar";
  - después de retirarla, la base queda en `NULL` y el historial muestra el retiro;
  - "Aprobar" y "Observar" siguen deshabilitados para ese rol.

  La sub-fase quedó como estaba ("Por iniciar"), con dos filas de prueba en su historial.

**588 tests** (586 + 2). `type-check`, `lint` y build en verde. Backend: **307 tests**.

### 2026-09-22 — Objetivos específicos como lista

"Objetivos específicos" (2.1) era un área de texto libre. Ahora es una **lista**: un campo por
objetivo, numerados por la pantalla, con "Agregar objetivo" y un botón para quitar cada uno. **Enter
agrega el siguiente** y le pasa el foco, en vez de enviar el formulario. Vacía, la lista arranca con
un campo listo para escribir; en solo lectura no hay campo vacío ni ayuda de Enter.

- **La base no cambió:** sigue siendo un solo texto, un objetivo por línea.
  - `lib/objetivos.ts` convierte en los dos sentidos. `partirObjetivos` quita la numeración escrita
    a mano, solo si la sigue un espacio. `unirObjetivos` descarta los vacíos y aplana los saltos de
    línea internos, que partirían un objetivo en dos al volver a cargar.
  - Es la misma regla que `ObjetivosEspecificos.java`, que el backend usa para imprimirlos numerados
    en el borrador del MPA.
- **Cada objetivo es un `Textarea` de una fila que crece, y no un `InputText`**: la primera versión
  cortaba los objetivos largos, y en la pantalla se vio que el 2 del proyecto 97 casi no entraba.
- **Voseo corregido de paso:** el estado vacío del equipo decía *"Agregalos uno por uno, o traé…"*.
- **Verificado en el navegador (CDP), contra la base real:**
  - En la 2.1 aprobada del proyecto 97, su lista numerada a mano se lee como 5 objetivos, sin la
    numeración vieja, en solo lectura y sin ninguno cortado.
  - En la 2.1 del proyecto 72, la lista arranca con un campo vacío. Enter agrega el siguiente sin
    guardar y "Agregar objetivo" suma al final. Al guardar queda un objetivo por línea, sin el vacío.
    Al recargar se ven numerados 1 y 2, y quitar uno deja el otro.
  - Al terminar, la 2.1 del proyecto 72 quedó otra vez sin objetivos.

10 tests nuevos en `objetivos.spec.ts`. **598 tests.** `type-check`, `lint` y build en verde.
Backend: **313 tests**.

### 2026-09-22 — Elegir la hoja del Excel de población (4.2)

Hasta hoy el backend leía siempre la primera hoja, y la pantalla no decía nada si había otras.
Ahora, si el libro tiene más de una hoja **visible**, aparece un selector **"Hoja"** encima de la
vista previa. Con una sola hoja no aparece nada nuevo.

- **Cambiar de hoja** vuelve a pedir la vista previa de esa hoja y reinicia el mapeo: vuelve a
  proponer la fila de cabecera y deja las cuatro columnas sin elegir. Las columnas de otra hoja son
  otras, y dejar las anteriores importaría la hoja nueva con el mapeo de la vieja.
- **La importación lleva la misma hoja** que se previsualizó.
- **`api/muestreo.ts`**:
  - `vistaPreviaPoblacion` devuelve la respuesta entera (`hojas`, `hoja`, `filas`) y acepta `hoja`.
  - `ImportarPoblacionArgs.hoja` es la hoja que viaja con la importación.
  - Las dos usan `!= null`, porque la hoja 0 es una hoja; hay tests que lo fijan.
- **Verificado en el navegador (CDP)**, en la 4.2 del proyecto 72, con un .xlsx de tres hojas:
  carátula, una oculta y la población.
  - El selector aparece y arranca en la carátula.
  - Ofrece solo "Carátula" y "Poblacion".
  - Al elegir "Poblacion" se ve la población y la cabecera propuesta pasa a la fila 3.
  - **No se importó nada:** la población de la fase quedó igual. La importación de la hoja elegida
    la cubren los tests del backend.
- Nota para quien escriba scripts de CDP: `.click()` sobre una opción de un `Select` de PrimeVue no
  la selecciona. Hace falta un clic real (`Input.dispatchMouseEvent`).

2 tests nuevos en `api/__tests__/muestreo.spec.ts`. **600 tests.** `type-check`, `lint` y build en
verde. Backend: **317 tests**.

### 2026-09-22 — Importación de población con la planilla real de BEBA (4.2)

Con la práctica de BEBA la importación se cortaba: primero por un cliente sin saldo, y después se
habría cortado por la fila de totales y por un saldo negativo escrito como texto. El detalle de lo
que cambió en el backend está en su `NEXT_STEPS.md`. En la pantalla:

- **Columnas opcionales.** N° de registro ofrece "Numerar automáticamente (n.º de fila del Excel)",
  y código y cliente ofrecen "(no tiene)". El saldo sigue siendo obligatorio.
  - En el desplegable, "sin columna" es `SIN_COLUMNA` (−1) y no `null`, porque `null` es lo que deja
    un `Select` sin elegir y hay que distinguir "todavía no lo dijo" de "dijo que no hay".
  - `columnaParaApi` convierte −1 en `null`, y el cliente de la API no manda esos parámetros.
  - "(no tiene)" se puede repetir en varios campos; lo que no se puede es que dos campos lean la
    misma columna.
- **Aviso después de importar**, que queda a la vista hasta la próxima carga porque el servidor no
  lo guarda:
  - los clientes sin saldo que no se importaron, con nombre y fila (hasta 10, y el resto contado);
  - las filas saltadas por no identificar a nadie (totales);
  - los saldos negativos y en cero, que suman al total pero no entran a la muestra. Un saldo
    negativo en cuentas por cobrar es acreedor y se revisa aparte.
- **Un error propio corregido antes de publicarlo.** La primera versión del aviso decía "márcalos
  como partidas específicas", pero `ejecutar` también descarta los saldos no positivos de las
  partidas específicas, así que ese consejo no servía.
- **Verificado en el navegador** con el archivo real, en un proyecto temporal que después se borró:
  - hoja "LISTA DE CLIENTES", cabecera en la fila 7, código "(no tiene)";
  - 462 importados;
  - los tres avisos (Comextro en la fila 73, la fila 472 y 4 negativos);
  - el registro 374 en −2.181,61;
  - los códigos vacíos;
  - el total de 1.594.858,84.

5 tests nuevos (4 en `lib/muestreo.spec.ts` y 1 en `api/muestreo.spec.ts`). **605 tests.**
`type-check`, `lint` y build en verde. Backend: **328 tests**.

### 2026-09-22 — Volver del paso 2 al 1 en el muestreo, y el factor de confianza

**Un atasco en el stepper de 4.2.** Con la población recién cargada, el paso 2 precarga el valor
monetario, que cuenta a propósito como cambio pendiente, así que volver al paso 1 pedía
confirmación. Hasta ahí, bien. El problema: `Steps` de PrimeVue **cambia su paso activo apenas se lo
pulsa**, antes de que el panel decida. Si se elegía "Seguir editando", el stepper quedaba marcando
el paso 1 mientras la pantalla seguía en el 2, y pulsar el paso 1 otra vez no hacía nada, porque
para el componente ya estaba ahí.

- **`MuestreoPanel.vue`**: el stepper se remonta (`:key="versionPasos"`) cada vez que un cambio de
  paso no se concreta, así vuelve a marcar el paso real.
- **La confirmación tiene ahora tres salidas:**
  - **"Guardar y cambiar"**: usa `guardarPendientes`; si falla, se queda donde está, con el error a
    la vista en el formulario.
  - **"Descartar y cambiar"**.
  - **Cerrar con la X o Escape**, que es quedarse.

  Antes solo había "Seguir editando" y "Cambiar sin guardar", y faltaba la salida útil: guardar e
  irse. Es también la que conviene cuando lo pendiente es solo el valor precargado.
- **El test del atasco hace clic de verdad en el paso** (`.p-steps-item-link`). La primera versión
  emitía el evento directo y pasaba también sin la corrección, porque el estado interno de `Steps`
  cambia en su manejador de clic. Se comprobó que la versión nueva falla sin el arreglo.

**Factor de confianza.** Ahora hay una ayuda bajo el campo: "Es el factor de confiabilidad, no el
porcentaje: 3 para un 95 % de confianza, 2,31 para 90 %, 4,61 para 99 %". Y hay un aviso mientras se
escribe (`motivoFactorConfianza` en `lib/muestreo.ts`, la misma regla que `FactorConfianza.java`):
se toma el número del comienzo, con coma o punto, y tiene que estar entre 1 y 10.

**Verificado en el navegador**, en un proyecto temporal que después se borró:
- escribir 95 muestra el aviso;
- volver al paso 1 pregunta, con las tres salidas;
- Escape deja el stepper en el paso 2;
- pulsar el paso 1 otra vez vuelve a preguntar; antes no hacía nada;
- "Guardar y cambiar" lleva a Población y deja guardado el valor precargado;
- ir de nuevo al paso 2 ya no pregunta.

6 tests nuevos (2 del panel y 4 del factor). **611 tests.** `type-check`, `lint` y build en verde.
Backend: **332 tests**.

### 2026-09-22 — El comentario de la evaluación, legible

Pedido del usuario: en la pantalla del proyecto, el comentario que deja el revisor al calificar se
veía con la letra más chica del panel (`text-xs`) y el color más apagado, el mismo de los datos
secundarios, cuando es justamente lo que la persona evaluada necesita leer.

- Pasó a `text-sm`, el mismo tamaño que el nombre del miembro, con más contraste y una barra
  lateral que lo separa de la autoría.
- **Y la fila se reorganizó en dos renglones.** Subir el tamaño dejó al descubierto lo otro: el
  comentario compartía renglón con la nota y el botón, así que en el panel lateral del proyecto
  quedaba en una columna de tres palabras de ancho. Ahora va debajo, a todo el ancho.
- Verificado en el navegador, en un proyecto temporal que después se borró: 14 px, el mismo tamaño
  que el nombre, y el texto entero en cuatro renglones en vez de diez.

Sin tests nuevos: es solo presentación, y el panel no tiene tests de componente. **611 tests.**

---

### 2026-09-22 — Los rangos de fecha no dejan elegir un intervalo inválido

Pedido del usuario: el backend ya rechazaba los intervalos al guardar, pero enterarse ahí es tarde —
ya elegiste las dos fechas. Ahora el día inválido está deshabilitado en el calendario.

Son **cuatro rangos** en toda la aplicación, y los cuatro se limitan en los dos sentidos con
`:min-date` / `:max-date` de PrimeVue:

| Pantalla | Rango |
|---|---|
| `ProyectoNuevoView` | inicio / fin del proyecto |
| `EditarProyecto` | inicio / fin del proyecto |
| `TiempoRecursoForm` (2.2) | encargo, y trabajo de campo |
| `BitacoraView` | filtros desde / hasta |

**En los dos sentidos, no solo hacia adelante.** Elegido el inicio, el calendario del fin no deja
elegir nada anterior; y al revés. Mover un rango entero hacia adelante obliga a cambiar primero el
fin y después el inicio: es un orden distinto, no un callejón sin salida, porque el fin nunca tiene
tope superior.

**En 2.2, solo los dos pares.** Las cinco fechas se arman con un `v-for`, así que el catálogo
`FECHAS` ahora dice, por fecha, cuál es su pareja (`noAntesDe` / `noDespuesDe`). La reunión de cierre
queda libre: encadenarla al trabajo de campo sería suponer cómo trabaja cada equipo (decisión del
usuario). El backend valida exactamente los mismos dos pares — antes no validaba ninguno.

`RangosDeFecha.spec.ts`: 5 casos montando 2.2 (que cada calendario reciba el tope de su pareja, que
sin la otra fecha no haya tope, y que la reunión de cierre siga libre) y 6 estáticos para los otros
tres rangos, leyendo el `.vue` — montarlos arrastraría router, query y sesión para comprobar dos
atributos, y lo que se quiere atajar es que alguien los borre al editar el formulario.

**622 tests.** `type-check`, `lint` y build en verde. Backend: **360 tests**.

---

### 2026-09-22 — El período académico, aparte y hasta arriba

Pedido del usuario: el registro del período académico no es un dato del encargo de auditoría —es
un dato del sistema, para agrupar proyectos por semestre y encontrarlos después—, así que no debe
mezclarse con los campos reales de la auditoría (nombre, razón social, fechas, presupuesto). Pidió
que aparezca separado y arriba de todo, en las dos pantallas donde se toca.

**Nuevo proyecto** (`ProyectoNuevoView.vue`): el selector de período salió de la Card "Datos
generales" y pasó a su propia Card, primera del formulario, con un párrafo que explica por qué está
aparte. "Datos generales" queda con los campos que sí son del encargo.

**Editar proyecto** (`EditarProyecto.vue`): es un diálogo de un solo formulario, sin Cards. El
bloque de período (casilla "Asignar un período académico" + selector) pasó de estar cerca del final
—después de fechas y moneda— a ser el primer campo del formulario, separado del resto con un
`border-b` (mismo criterio que usan `MaterialidadForm`, `MatrizRiesgos` y otros para separar
sub-secciones dentro de un formulario) y una línea que aclara que es un registro del sistema.

Ningún test dependía del orden de estos campos; `RangosDeFecha.spec.ts` sigue en verde porque
comprueba los `:min-date`/`:max-date` de las fechas, no la posición del período. Sin tests nuevos:
es solo reordenar markup, no hay lógica nueva. **622 tests.** `type-check`, `lint` y build en
verde.

---

### 2026-09-22 — El botón de borrar un archivo, solo para quien lo subió

Pedido del usuario, junto con el cambio de fondo en el backend: antes cualquier miembro del
proyecto veía el botón de borrar sobre **cualquier** archivo, no solo el suyo, y recién al pulsarlo
se enteraba (o no: el backend lo permitía sin más hasta hoy). El backend ya rechaza con 403 al que
no es el autor (`ProyectoSecurity.esAutorDeEvidencia`); acá se ocultó el botón para no ofrecer una
acción que va a fallar.

`lib/evidencias.ts` suma `esAutorDeEvidencia(evidencia, usuarioId)`, una función pura: compara
`evidencia.subidoPor` contra el id del usuario actual (`useAuthStore().usuario?.id`), y da `false`
mientras el perfil todavía no cargó (`usuario` arranca en `null`) — no se es autor de nada hasta
saber quién sos.

Se usa en las tres pantallas que muestran el botón de borrar un archivo: `SubidaEvidencias.vue`
(las sub-fases genéricas), `EvidenciasPorCiclo.vue` (3.1/3.2, dos veces: los archivos con ciclo y
los sueltos) y `MpaPanel.vue` (5.2, las versiones del MPA final). El `v-if` que ya tenían por
`bloqueado`/`editable` ahora suma `&& esAutorDeEvidencia(...)`.

**No se tocó** el borrado de ciclos de auditoría (`useBorrarCiclo`, en la misma pantalla de 3.1/3.2):
un ciclo es un catálogo del proyecto, no una evidencia subida por alguien, y no era parte de lo
reportado.

`lib/__tests__/evidencias.spec.ts`: 3 tests de la función pura. `SubidaEvidencias.spec.ts` (nuevo):
4 tests de mount real —el botón aparece en lo propio, no aparece en lo ajeno, filtra bien con los
dos mezclados, y no aparece mientras la sesión no cargó—, con `setActivePinia`/`createPinia` como en
`usePermisos.spec.ts`.

**629 tests.** `type-check`, `lint` y build en verde. Backend: revisar su propio `NEXT_STEPS.md`
para el número final de esta sesión.

---

### 2026-09-22 — El borrado de evidencias, traducido en la bitácora

Pregunta del usuario, sobre el cambio anterior: ¿queda en la bitácora que ven los administradores?
No quedaba —el backend no lo registraba—, y ahora sí (`EVIDENCIA_ELIMINADA`, ver el
`NEXT_STEPS.md` del backend). `lib/auditoria.ts` le da traducción propia:

- **Etiqueta y color**: "Evidencia eliminada", en `danger` (borra algo, mismo criterio que
  `PROYECTO_ELIMINADO`), con la aclaración de que es borrado lógico.
- **Resumen del detalle, caso propio y no genérico.** El detalle trae `{id, usuarioId}`, donde
  `id` es el de la **evidencia**. El volcado genérico (`generico()`) traduce la clave `id` como
  "Proyecto" —es lo que significa en `PROYECTO_ELIMINADO`, la única otra acción con esa forma—, así
  que sin un caso propio la fila habría dicho "Proyecto: 55" sobre un archivo borrado. Ahora dice
  "Archivo #55".

`lib/__tests__/auditoria.spec.ts` suma un test dedicado a esa trampa (que el texto no contenga
"Proyecto") y dos aserciones más en tests ya existentes (`severidadAccion`, `descripcionAccion`).
**630 tests.** `type-check`, `lint` y build en verde. Backend: **365 tests**.

### 2026-09-22 — Materialidad: el signo menos, y un Backspace que no borraba

A raíz de dos observaciones del usuario sobre 4.1: el valor base dejaba escribir negativos, y en los
campos del rango PIE **lo que se escribía no se quitaba con Backspace**.

**Se reprodujo antes de tocar nada.** En los campos con sufijo `" %"` (el rango PIE mínimo y máximo,
y los dos porcentajes), una vez escrito un `-` **el Backspace ya no lo borraba** (quedaba `-` por
más que se pulsara), y lo que se escribía después se le pegaba (`-25 %`). Sin sufijo (valor base)
sí se borraba. Los cuatro campos con sufijo están todos en 4.1.

- **`bloquearSignoMenos`** (`lib/formato.ts`), en `@keydown` de los siete `InputNumber` numéricos de
  4.1: cancela la tecla del signo menos. Si el `-` nunca entra, el problema del Backspace tampoco
  existe.
- **Por qué no `:min="0"`.** Fue lo primero que se puso, y **el test de invariantes lo atrapó**
  (`invariantesDeFormulario.spec.ts`): el proyecto prohíbe `:min`/`:max` en los `InputNumber` desde el
  2026-09-09, porque PrimeVue recorta al límite **en silencio** al perder el foco (ya mordió en el
  campo de nota: escribir 87,5 guardaba 100). Se rehízo con el manejador de la tecla, que cumple la
  regla.
- **Lo pegado sigue dando un error visible.** Comprobado en el navegador: pegar `-5` en el rango PIE
  lo deja como `-5 %` (no lo recorta a 0) y al guardar aparece *"No puede ser negativo"*.
- Verificado con teclas reales en el navegador: el `-` no entra y el Backspace borra todo, con
  y sin sufijo.
- **Ayuda bajo el valor base:** *"Si esta magnitud es negativa (por ejemplo, una pérdida), elige otra
  base."*
- El backend ahora valida lo mismo (piso en 0 y los techos de las columnas): ver su `NEXT_STEPS.md`.

10 tests nuevos: los de `MaterialidadForm.spec.ts` (los siete campos cancelan la tecla y dejan pasar
dígitos y separador; se comprobó que falla si a un campo se le quita el bloqueo) y los de
`bloquearSignoMenos` en `formato.spec.ts`. Backspace y Delete no se prueban en Vitest, porque
PrimeVue cancela ese `keydown` por su cuenta: se comprobaron en el navegador.

**640 tests** (backend: 373). `type-check`, `lint` y build en verde.

### 2026-09-23 — 4.2 sugiere la materialidad de ejecución desde 4.1, y el % seleccionado dentro del rango

**1. La materialidad de ejecución de 4.2 se sugiere desde la global calculada de 4.1.** Pedido del
usuario, porque los papeles de la cátedra usan esa (la práctica de BEBA toma 1.965.925,82162852, con
todos sus decimales, no una cifra redondeada). El campo ya decía *"Viene de la sub-fase 4.1"* sin que
fuera cierto.

- Se toma **`valorCalculado`, no el redondeado** (487.500 con los datos del proyecto 99, no 490.000).
- **Sigue editable**: es una sugerencia, no un enlace. Solo se sugiere si todavía no hay una guardada
  (lo que el auditor confirmó no se pisa), si 4.1 ya calculó algo y si el valor es positivo (el backend
  exige `> 0`). Se aplica **una sola vez**: si el auditor borra el campo, no reaparece. En solo lectura no
  se sugiere nada.
- Como la precarga del valor monetario, va **después** de `marcarGuardado()`: cuenta como cambio sin
  guardar de verdad, y `useCambiosSinGuardar` la guarda al marcar preparada o avisa.
- Nuevo `useMaterialidadGlobalCalculada` (`composables/useMaterialidad.ts`): saca el id de 4.1 del índice
  de fases, como la sugerencia de riesgo de 4.3. Va en un composable aparte para poder simularlo en los
  tests. Regla pura en `lib/muestreo.ts` (`materialidadEjecucionSugerida`).
- Verificado en el navegador, en un proyecto temporal que se borró: 4.1 calcula 487.500; 4.2 abre con
  487.500 y el aviso; se edita a 500.000, se guarda y al reabrir queda 500.000 sin volver a sugerir.
- **Los tests de `ValidacionFormulariosFase.spec.ts` no simulaban el composable nuevo** y 4 fallaron
  (`MuestreoConfiguracion` ya lo llama); se agregó a su mock.

**2. El % seleccionado tiene que estar dentro del rango PIE elegido.** Pedido del usuario: se podía
guardar 5 % con un rango de 0,5 % a 2 %.

- `motivoPorcentajeFueraDelRango` (`lib/materialidad.ts`), **una sola función** que usan el esquema
  (`superRefine`, que bloquea el guardado) y el formulario (aviso en vivo, con la misma demora de 500 ms
  que los otros). Los bordes cuentan como dentro. La misma regla está en el backend.
- **Un defecto propio que salió al probarlo en pantalla:** tras corregir el valor, el aviso rojo se
  quedaba pegado, porque es el error del intento de guardado anterior y solo se limpiaba en el próximo
  Guardar. Ahora se suelta cuando el valor **ya es válido**. Una primera versión lo soltaba siempre y el
  test del formulario la rechazó: escondía el motivo de un guardado que acababa de fallar.

**660 tests** (backend: 376). `type-check`, `lint` y build en verde.

### 2026-09-23 — Materialidad de desempeño: primero el rango, después el %

Dos pedidos seguidos del usuario sobre 4.1, y el segundo explica el primero.

**1. Se quitó el "rango sugerido 70 %–80 %".** Eran dos textos: la ayuda fija bajo el % de desempeño y el
aviso amarillo al salirse del rango (con su cálculo y su demora, que quedaron sin uso). No venían de la
cátedra. También salió del guion de demostración el paso que hacía escribir 60 % para mostrar el aviso.

**2. En su lugar, el rango lo elige el auditor** (ejemplo de la cátedra: *"Rango % para no PIE"* 70 %–80 %,
*"% elegido"* 75 %, monto resultante). Es el mismo esquema que el Rango PIE de la materialidad global.

- **Dos campos nuevos, "Rango de desempeño % (min–max)", antes del "% desempeño".** Mientras el rango no
  esté completo, el campo del % está **deshabilitado**, con la indicación *"Elige el rango antes de
  indicar el % usado"*: se elige el umbral antes del usado. Si la fila ya trae un %, queda habilitado
  (filas guardadas antes de que existiera el rango).
- **Esquema:** el % de desempeño tiene que caer dentro del rango (bordes incluidos), un % sin rango no se
  guarda (*"Elige el rango de desempeño antes de indicar el % usado."*) y un rango invertido tampoco.
  El aviso sale en vivo al escribir, con la misma demora de 500 ms, y el error viejo se suelta cuando el
  valor ya es válido.
- **Una sola regla para las dos parejas** (`motivoPorcentajeFueraDelRango`, con los nombres como
  parámetros; `motivoDesempenoFueraDeRango` fija los del desempeño). Los dos campos nuevos también
  bloquean el signo menos.
- El backend guarda el rango (V29) y valida lo mismo, pero **no lo exige**: ver su `NEXT_STEPS.md`.
- **El "aviso rojo" de un intento de guardado anterior** sigue la regla que ya tenía el % seleccionado:
  se suelta solo cuando el valor es válido.
- **Verificado en el navegador**, en un proyecto temporal que se borró, con el ejemplo del guion (base
  12.500.000, rango PIE 3–5 %, 5 %): sin rango el % está deshabilitado; con solo el mínimo sigue
  deshabilitado; con 70–80 % se habilita; 60 % avisa y 75 % no; el calculado de desempeño es 472.500; se
  guarda y al reabrir se ven 70 %, 80 % y 75 %.

15 tests nuevos entre `materialidad.spec.ts`, `ValidacionFormulariosFase.spec.ts` y `MaterialidadForm.spec.ts`
(se comprobó que los del bloqueo fallan si se lo quita), más el fixture de `limites.spec.ts`, que ahora trae los dos campos nuevos. El ensayo ahora manda el rango de desempeño.
**676 tests** (backend: 380). `type-check`, `lint` y build en verde.

### 2026-09-23 — 4.2 rehecha según la NIA 530: el factor ya no se teclea

Pedido del usuario: *«sigo sin entender cómo se establece el tamaño de la muestra, y cambia eso de que 3
equivale a 95 %; que el usuario introduzca el valor en porcentaje como en 4.1»*.

**Lo que se encontró al empezar:** el backend ya había rehecho el muestreo (V26–V27, 2026-09-22, sesión
aparte) y **el factor de confianza había dejado de existir como dato**: el servidor lo calcula con
`-ln(riesgo)`. La pantalla de 4.2 seguía siendo la vieja, con cinco campos que el servidor ignoraba y no
devolvía (factor, desviaciones, dos reducciones de riesgo, valor monetario tecleado): quien los escribía
creía que contaban. Era pendiente conocido —la guía del backend decía "la pantalla hay que rehacerla"—.

**Por qué no se agregó un campo de "confianza %".** Meter el porcentaje que teclea el usuario habría
reintroducido justo lo que la NIA 530 y la sesión anterior sacaron: un número suelto que nadie deriva. El
riesgo de aceptación sale de lo que el auditor ya valoró en 4.3 (riesgo de incorrección material) y de si hay
otros procedimientos sustantivos. **El porcentaje se ve, pero calculado**: la confianza deja de ser el "95 %
de memoria" (con riesgo moderado y sin otros procedimientos es 91,67 %). Si el usuario prefiere elegir la
confianza a mano, es un cambio de contrato del backend, no de esta pantalla.

**La pantalla nueva** (`MuestreoConfiguracion.vue`):
- **Cuatro decisiones y la justificación:** materialidad de ejecución (sugerida desde la global calculada de
  4.1, editable), incorrección esperada (monto, opcional), riesgo de incorrección material (con la sugerencia
  de 4.3 de siempre) y un checkbox «otros procedimientos sustantivos».
- **Bloque de solo lectura con la población:** total, partidas específicas (se examinan al 100 %) y población
  sujeta a muestreo, que es sobre la que se calcula.
- **«Cómo se calcula la muestra»**, en pasos y con porcentajes: riesgo de aceptación incorrecta → confianza
  que se busca → factor de confiabilidad → (incorrección esperada ajustada, solo si se espera alguna) →
  intervalo → tamaño. Si falta materialidad o riesgo, dice qué falta en vez de mostrar un bloque vacío. Si
  el cuestionario cambió sin guardar, avisa que el cálculo es el del último guardado.
- **"Ejecutar"** avisa en el campo si falta materialidad o riesgo (antes esperaba el 400). Tras ejecutar se
  ve la corrida: elementos seleccionados y arranque aleatorio.
- Materialidad e incorrección esperada bloquean el signo menos (`bloquearSignoMenos`); el esquema exige la
  materialidad > 0 y ambos montos dentro de `NUMERIC(14,2)`.
- **Se fueron:** `motivoFactorConfianza` y sus tests, `MAX_FACTOR_CONFIANZA` / `MAX_DESVIACIONES_ESPERADAS` /
  `MAX_REDUCCION_RIESGO`, la precarga del valor monetario. `MuestreoPanel` decide "ya ejecutado" por
  `ejecucion != null` (antes `tamanoMuestra`, que ahora vive dentro de `calculo`).
- Nuevos `formatearFraccionComoPorcentaje` (0,05 → "5 %") y `formatearFactor` (3 → "3,00") en `lib/formato`.
- El ensayo (`scripts/ensayo-ciclo.mjs`) manda el cuestionario nuevo y comprueba `calculo` y `ejecucion`
  (solo se verificó sintaxis; no se corrió, para no dejar más proyectos de prueba en la base).

**Verificado en el navegador** con la planilla real de BEBA (462 clientes, total 1.594.858,84) en un proyecto
temporal que se borró: 15 comprobaciones. Sin riesgo, "Ejecutar" avisa en el campo; con riesgo moderado el
riesgo de aceptación sale 8,33 %, la confianza 91,67 % y el factor 2,49, sin haberlo escrito; marcar «otros
procedimientos» sube el riesgo a 16,67 % (confianza 83,33 %) y antes de guardar avisa que el cálculo está
desactualizado; ejecutar lleva al Resultado, el backend guardó la corrida y al volver se ven los elementos y el
arranque.

**692 tests** (backend: 381). `type-check`, `lint` y build en verde.

### 2026-09-23 — De dónde venían los campos de 4.2, y el caso de la cátedra

Después de rehacer la pantalla, el usuario mostró **el origen de los campos del cuestionario viejo**:
un papel de trabajo de su cátedra, diez filas pregunta/respuesta. No eran invención del mockup. El
detalle, la tabla comparada fila por fila y la verificación están en el `NEXT_STEPS.md` del backend
(nota del mismo día).

Lo que importa para esta pantalla: **el caso de ese papel corre por el sistema y da lo mismo**.
Riesgo Alto y sin otros procedimientos → riesgo de aceptación 5 %, factor 3,00 (el papel escribe a
mano *"se usará el 95 % o 3,0"*), intervalo 655.308,67 y tamaño 7, con la partida específica de
72.796,91 fuera de la población sorteada. Es decir: **la pantalla nueva no contradice a la cátedra,
deriva lo que ahí se escribía a mano**.

Pendiente anotado, sin decidir: el papel tiene **"Finalidad de la prueba"** y la **afirmación**
(*"Existencia"*), que no tienen dónde guardarse; y su fila de reducción por otros procedimientos
admite tres respuestas donde acá hay un checkbox. Para la demostración, el caso se reproduce con el
checkbox **desmarcado**.

### 2026-09-23 — Los rangos por base salen de la tabla, y el checkbox PIE por fin hace algo

Del caso MACOFI y del cálculo de BEBA sale **la misma tabla de rangos**, y que dos fuentes independientes
coincidan es lo que la vuelve ofrecible:

| Base | PIE o listada | No PIE |
|---|---|---|
| Ingresos | 0,5 – 1 % | 0,5 – 3 % |
| Total activo | 0,5 – 1 % | 0,5 – 3 % |
| Utilidad antes de impuestos | 3 – 5 % | 3 – 10 % |
| Patrimonio | 0,5 – 2 % | 1 – 5 % |

**El agujero que cierra.** `empresaPie` se guardaba y **no hacía nada**, mientras su etiqueta prometía que
"cambia el rango de criterio aplicable". Quien lo marcaba con el rango ya cargado se quedaba con el número de
la otra columna y nadie se enteraba. Ahora decide qué columna aplica.

- **Cuatro atajos** bajo el punto de referencia escriben el nombre de la base y traen su rango. El punto de
  referencia **sigue siendo texto libre**: son sugerencias, no un desplegable cerrado.
- **Si la base se reconoce pero el rango no es el de la tabla, se ofrece el cambio** con un botón, y no se
  aplica solo: el auditor pudo haberlo movido a propósito.
- **La rúbrica va arriba de todo**, antes del formulario y fuera de él (pedido del usuario): se consulta
  **antes** de llenar nada, que es cuando hace falta. Es lo que vuelve defendible el % elegido ante quien
  revisa la sub-fase. Sigue plegada por defecto para no empujar el formulario hacia abajo, y al abrirla
  resalta la columna según el checkbox y la fila según el punto de referencia escrito.
- `baseDesdeTexto` reconoce cómo aparecen escritas en los papeles ("U.ANT.IMPUESTOS", "Activo Neto
  (Patrimonio)", "GANANCIA ANTES DE IMPUESTO"). **Exige que el sinónimo sea el comienzo del texto**, no que
  aparezca en cualquier parte: lo encontró un test con "Costo de ventas por sucursal", que con la primera
  versión se tomaba como Ingresos y habría sugerido un rango equivocado.

**Y la materialidad de desempeño ya no exige redondeo:** sale de la global redondeada, y si no se redondeó,
de la calculada. Es el caso BEBA, que no redondea nada; antes la pantalla no mostraba ningún desempeño y no
decía por qué. El texto de la sección decía "no sobre el valor calculado" y quedó corregido.

**Verificado en el navegador** con los dos casos reales, en un proyecto temporal que se borró: 12
comprobaciones. La rúbrica muestra los ocho rangos; elegir "Utilidad antes de impuestos" trae 3 – 10 %;
marcar PIE ofrece 3 – 5 % **sin aplicarlo solo** y al aceptarlo cambia; MACOFI da 14.813,30 y desempeño
11.250 sobre el redondeo; BEBA da 1.965.925,82 y desempeño **1.474.444,37 sin redondeo**; y el backend
guarda y calcula lo mismo.

27 tests nuevos (lib y formulario), con comprobación de mutación sobre la regla del desempeño.
**719 tests** (backend: 382). `type-check`, `lint` y build en verde.

### 2026-09-23 — La rúbrica del factor en 4.2

Primer punto del plan para actualizar la pantalla de muestreo con lo que salió de los papeles de la
cátedra. Contesta la pregunta con la que empezó este módulo: *"si el factor de confianza con 3 es 95 %,
¿cómo se hallan esos valores?"*.

Arriba del formulario, plegada, igual que la de 4.1:

- **Las seis combinaciones del cuestionario** con su riesgo de aceptación y su factor, y la fila de lo
  elegido resaltada. Son **datos de referencia, no un cálculo**: el factor que se ve abajo lo manda el
  servidor y esta pantalla no lo reproduce — hay una sola fuente. Las constantes son espejo de
  `ModeloMuestreoMumTest` del backend, y un test las ata a esos mismos seis pares para que no queden
  viejas explicando una cosa mientras la pantalla muestra otra.
- **La banda de la cátedra al lado**, con la diferencia a la vista: coincidimos en riesgo alto (3,00) y
  quedamos **por encima** en moderado (2,49 contra 1,6–2,3) y bajo (1,80 contra 1,1–1,4), o sea del lado
  de la muestra más grande. Esconder esa diferencia sería lo peor que se puede hacer con ella: quien
  defienda el trabajo tiene que poder explicarla.
- La fórmula escrita en una línea: riesgo de aceptación = 5 % ÷ (riesgo de incorrección material × otros
  procedimientos), y factor = −ln(riesgo).

**Un test viejo hubo que corregirlo**, y vale anotar por qué: prohibía que los números 2,31 y 4,61
aparecieran en cualquier parte de la pantalla, como prueba de que el factor ya no se teclea. Ahora esos
números salen legítimamente en la rúbrica que los explica. La aserción pasó a vigilar lo que de verdad
importaba —que no haya campo para escribir el factor ni texto que lo pida—, que es lo que el test quería
decir desde el principio.

**Verificado en el navegador** con la población de BEBA, en un proyecto temporal que se borró: 7
comprobaciones (arriba del formulario y plegada; las seis combinaciones; la fórmula; la banda; el aviso de
la diferencia; ninguna fila resaltada sin riesgo elegido; y al elegir Moderado se resalta solo la suya).

13 tests nuevos. **738 tests** (backend: 382). `type-check`, `lint` y build en verde.

**Lo que sigue en 4.2** (plan acordado, sin empezar): la **ficha de la prueba** —los siete campos de texto
del papel que hoy caen todos en "Justificación": finalidad, cuenta examinada, objetivo/afirmación,
población a probar, unidad de muestreo, procedimiento y definición de error—, migración V30 y todo
opcional; enganchar la sugerencia de materialidad a la **específica** cuando exista en 4.1; y la
**selección**, donde el papel hace "cada N ítems" y nosotros vamos por peso monetario — decisión pendiente
del usuario.

### 2026-09-23 — Materialidad específica por cuenta en 4.1

La pieza que más faltaba de los papeles de la cátedra. Una **lista** de cuentas —el caso de BEBA tiene
cuatro— con su saldo, y el monto derivado al lado: **materialidad de desempeño × √(saldo ÷ base)**. La base
es una sola para todas y la elige el auditor (ingresos o total del activo), porque los dos casos usan una
distinta.

El monto no se escribe: se calcula en vivo mientras se teclea, como el resto de 4.1, y el valor que vale lo
recalcula el backend.

**Dos defectos que aparecieron al hacerlo**, los dos encontrados por tests que escribí esperando que
pasaran:

1. **Los errores de fila no se mostraban nunca.** El formulario guardaba `errores[issue.path[0]]`, y en una
   lista la ruta es `especificas.0.saldo`: todos los errores de todas las filas caían en la misma clave
   `especificas` y la plantilla, que busca por la ruta entera, no encontraba ninguno. Ahora se guarda la ruta
   completa. `MatrizRiesgos.vue` y `MuestreoConfiguracion.vue` tienen el mismo `path[0]`, pero **sin listas
   anidadas**, así que ahí no cambia nada — queda anotado por si alguna crece.
2. **Una fila vacía impedía guardar el formulario entero.** Agregar una cuenta y no llenarla es lo más fácil
   del mundo. Ahora las filas del todo vacías se ignoran, y una **a medias** sí avisa junto al campo. Va con
   `superRefine` y no con validaciones por campo a propósito: si se filtraran las vacías antes de validar,
   los índices se correrían y el mensaje aparecería junto a la fila equivocada.

**Verificado en el navegador**, en un proyecto temporal que se borró: 6 comprobaciones con el caso BEBA
entero —base ingresos, 2 %, desempeño 75 % → 1.474.444,37, y las cuatro cuentas dando 476.243,09 /
341.687,51 / 301.110,07 / 639.761,38—, más que una cuenta a medias avisa y no guarda, que el backend calcula
lo mismo y que al reabrir se ven las cuatro.

19 tests nuevos. **757 tests** (backend: 388). `type-check`, `lint` y build en verde.

### 2026-09-23 — La ficha de la prueba en 4.2

El usuario señaló, con razón, que 4.2 "se veía exactamente igual": lo anterior había sido una tabla
**plegada**, y lo sustancial de sus Excel seguía sin estar. Esto sí cambia la pantalla.

Una sección nueva, **"La prueba"**, arriba del cuestionario numérico, con los siete campos del papel de
trabajo: finalidad, cuenta examinada, objetivo (la afirmación), población a ser probada, unidad de muestreo,
procedimiento a aplicar y definición de error. Cada uno lleva como marcador de posición **la respuesta del
caso de la cátedra**, que dice mejor que cualquier ayuda qué se espera ahí.

**"Justificación" se queda y cambia de sentido**: deja de ser el cajón donde iba todo y vuelve a ser lo que
dice, el juicio profesional detrás del cuestionario.

**Verificado en el navegador**, en un proyecto temporal que se borró: 6 comprobaciones con las respuestas
del caso MACOFI —los siete rótulos, que se guardan, que al reabrir siguen ahí, que la justificación sigue
aparte y que **la ficha no toca el cálculo**—.

7 tests nuevos. **764 tests** (backend: 392). `type-check`, `lint` y build en verde.

**Lo que queda de 4.2**, sin empezar: enganchar la sugerencia de materialidad a la **específica** de 4.1
ahora que existe (hoy se sugiere la global, que viene de BEBA; MACOFI usa la de desempeño y lo correcto es
la específica de la cuenta), y la **selección**, donde el papel hace "cada N ítems" y nosotros vamos por peso
monetario — decisión pendiente del usuario entre las tres salidas que se le plantearon.

### 2026-09-23 — El panel del factor, más corto: solo las tablas del papel

El usuario dijo que el desplegable "De dónde sale el factor de confiabilidad" se veía **muy confuso** y
pidió que mostrara solo lo que está en sus Excel. Tenía razón, y el motivo es concreto: la tabla de seis
combinaciones que traía **la había armado yo**, derivada de nuestro modelo, y no estaba en su material.
Encima llevaba la fórmula escrita en prosa y un párrafo comparando nuestro modelo con su banda.

Ahora el panel son **las dos tablas de la hoja MUESTREO, tal como están ahí**, lado a lado: la de nivel de
confianza → factor (50 % a 99 %) y la de reducción del riesgo requerida → confianza → factor. Más una sola
línea de cierre: el factor lo deriva el sistema del riesgo valorado en 4.3, no hace falta escribirlo.

**Falta a propósito la fila del 98 %.** Su papel dice 3,7 ahí, la fórmula da 3,91 y el sistema calcularía
3,92: es el único valor de las doce filas que no encaja, y parece un error de tipeo en su planilla.
Mostrarlo obligaría a elegir entre contradecir su papel o contradecir al propio sistema.

`COMBINACIONES_FACTOR` y `combinacionDe` se eliminaron con sus tests: sin la tabla en pantalla eran código
muerto. En su lugar, `TABLA_FACTORES`, con un test que comprueba que **ninguna fila se aparta de
`-ln(1 - confianza)`**. La tolerancia es de un decimal y no del redondeo exacto porque su papel no redondea
siempre igual: el 65 % lo lleva hacia arriba (1,0498 → 1,1) y el 60 % hacia abajo (0,9163 → 0,9).

Al recortar borré sin querer `CAMPOS_FICHA` del componente; lo atrapó `type-check` y quedó restaurado.

**Verificado en el navegador**: 5 comprobaciones, incluida una que cuenta lo que hay dentro del panel (dos
tablas, catorce filas, una sola línea de texto) en vez de medir píxeles, que era un umbral inventado por mí.

**767 tests** (backend: 392). `type-check`, `lint` y build en verde.

### 2026-09-23 — 4.2 toma la materialidad de la cascada de 4.1

Cierra la cadena que faltaba: la materialidad específica que 4.1 calcula ya **alimenta** 4.2, en vez de
quedar ahí mostrada sin servir para nada.

El orden es **específica de la cuenta → de desempeño → global**, y es el de los papeles: el error tolerable
de una cuenta concreta es su materialidad específica. Antes se sugería siempre la global, que venía del caso
BEBA; MACOFI usa la de desempeño. En cada escalón manda el **redondeo si lo hay**, la misma regla que ya
rige dentro de 4.1.

- **La cuenta se busca por el nombre de la ficha** (`cuentaExaminada`, de la V31), normalizado: "MAQUINARIA"
  encuentra a "Maquinaria". Si no se escribió ninguna pero 4.1 tiene **una sola** específica, se toma esa —
  con una sola no hay ambigüedad. Con varias y sin nombre **no se elige ninguna** y se baja al desempeño:
  elegir por el auditor es justo lo que no hay que hacer.
- **La sugerencia dice cuál es**: "Sugerida: la materialidad específica de «Maquinaria», de 4.1". Un monto
  suelto no se puede confirmar ni discutir.
- **Y hay un botón para el caso que la carga automática no cubre.** La sugerencia corre una vez al abrir, y
  ahí la ficha puede estar vacía todavía; si la cuenta se escribe después, aparece "4.1 calculó la
  materialidad específica de «Maquinaria»: 639.761,38 — Usarla". Se ofrece, no se aplica.

`useMaterialidadGlobalCalculada` pasó a ser `useMaterialidad41` y devuelve el objeto entero: hacen falta los
tres escalones y la lista de cuentas, no un monto suelto.

**Verificado en el navegador** de punta a punta, con 4.1 cargada con el caso BEBA y dos cuentas: sin cuenta
escrita sugiere el desempeño (1.474.444,37); al escribir "Maquinaria" ofrece su específica (639.761,38); al
usarla el campo cambia; el backend guarda las dos cosas; y al reabrir **no vuelve a sugerir**, porque ya hay
una guardada. 5 de 5.

16 tests nuevos. **779 tests** (backend: 392). `type-check`, `lint` y build en verde.

### 2026-09-23 — Las ayudas de la ficha, generales en vez del caso

El usuario señaló que los marcadores de posición de los siete campos de 4.2 **repetían las respuestas
literales del caso de la cátedra** —activos fijos, escrituras, pólizas de seguro, "diferencia de lo
recontado con lo registrado"—, y que así no se entiende qué va en cada campo. Tenía razón, y el motivo es
simple: quien prueba cuentas por cobrar leía un texto sobre bienes raíces. Una consigna general sirve en
cualquier encargo; un ejemplo de un caso ajeno, solo en ese caso.

Ahora cada una dice **qué va en el campo**: *"La cuenta o rubro de los estados financieros que se somete a
la prueba"*, *"Qué es cada elemento de la población: un saldo, una factura, un asiento…"*, *"Qué hallazgo
cuenta como error al examinar un elemento"*. La del objetivo lleva la lista de afirmaciones —existencia,
integridad, exactitud, valuación, derechos y obligaciones, corte—, que es la que más se confunde.

Dos tests lo fijan: uno comprueba el texto de cuatro campos y el otro que **ninguno** vuelva a traer el
vocabulario del caso. Se verificó por mutación que los dos fallan si se reintroduce.

**Verificado en el navegador**, leyendo los siete marcadores tal como los ve el auditor. Ahí apareció algo
que conviene anotar: la primera corrida mostró el texto viejo aunque el archivo en disco ya estaba bien —
**Vite no se enteró del cambio porque el archivo se restauró con `mv`**, que no dispara su vigilancia. Se
resolvió reescribiendo el archivo. Si algo no se refleja en la pantalla y los tests pasan, es el primer
sospechoso.

De paso quedó corregido un comentario del componente que seguía diciendo que la materialidad se sugiere
desde la global, cuando desde hoy es la cascada.

**781 tests** (backend: 392). `type-check`, `lint` y build en verde.

### 2026-09-24 — La rúbrica de 4.3, la tercera de la fase

Pedido del usuario después de decidir que la matriz de riesgos **se queda con la lectura de la NIA** y no
se alinea con la del papel: que esa tabla se vea en la pantalla, en un desplegable como los de 4.1 y 4.2.

Mismo patrón que las otras dos: plegada, arriba del contenido, con los datos que sostienen cada número.

- **Riesgo inherente**: los tres tramos de la puntuación. Se muestran solo con **puntuaciones
  alcanzables** —1–5, 6–12 y **15–25**, no 13–25—, porque la puntuación es impacto × probabilidad con
  ambos de 1 a 5 y 13 y 14 no son productos posibles. Lo destapó un test donde yo había escrito 13–25:
  el código ya lo hacía bien, la suposición era mía.
- **Riesgo de incorrección material**: los nueve casos de inherente × control, la misma tabla que el
  backend tiene en `ModeloRiesgoAuditoria` y la que se decidió no cambiar.
- **La norma en que se apoya**, y nada más: *"Basado en las NIA 315 y 330"*. La primera versión explicaba
  por qué un control fuerte baja un escalón y no dos; el usuario pidió sacarlo. El porqué de cada casilla
  es criterio profesional y vive en el javadoc de `ModeloRiesgoAuditoria`, que es donde se busca cuando se
  quiere discutir el modelo — no en el panel, que está para consultar la tabla.

Los tramos del inherente también aparecen en la leyenda del mapa de calor, más abajo. Se dejan en los dos
lugares a propósito: la leyenda sirve para **leer el mapa**, y la rúbrica para ver **la cadena entera** sin
bajar — puntuación → inherente → × control → incorrección material.

`MatrizRiesgos.spec.ts` es nuevo: la pantalla no tenía tests propios. 4 tests.

**Verificado en el navegador**: 4 comprobaciones. Una falló primero por un selector mío —`firstElementChild`
no sirve para decir "va primera" porque PrimeVue envuelve el contenido de la tarjeta—, y se cambió por una
comparación de posición real.

**785 tests** (backend: 392). `type-check`, `lint` y build en verde.

### 2026-09-24 — El panel de revisión de la población (4.2)

La pantalla de la revisión aritmética, en el paso de Población y junto a las partidas específicas. Lista lo
que conviene mirar con su motivo, ordenado de mayor a menor saldo, y con un botón para marcarlos todos.

Tres cosas que quedaron fijadas con tests:

- **Señala, no marca.** "Marcar todos" agrega a la selección; guardar sigue siendo otra acción. Se comprobó
  por mutación: si el botón guardara, dos tests caen.
- **Lo ya confirmado no se repite**: los que ya están marcados como partida específica salen de la lista.
- **Dice que es aritmética y contra qué compara** —"intervalo 16.666,67"—, o avisa que las reglas con
  umbral no se aplican porque falta el cuestionario.

**Verificado en el navegador** con la planilla real de BEBA, en un proyecto temporal que se borró: 13
comprobaciones, incluida la de que marcar no guarda y que recién al pulsar Guardar se registran las
partidas específicas.

**Un detalle de navegación que conviene saber:** con población ya cargada, 4.2 abre en el paso de
Configuración, así que el panel se ve al importar y después hay que volver a "Población". Es el
comportamiento que ya existía; no se cambió.

9 tests nuevos (`MuestreoPoblacionRevision.spec.ts`, archivo nuevo: esa pantalla no tenía tests propios).

### 2026-09-24 — El panel de revisión, reordenado y con el número de registro

Tres pedidos del usuario sobre la pantalla de 4.2, los tres del mismo espíritu — que se entienda de dónde
sale cada cosa:

- **La tabla de la población va arriba y los hallazgos abajo.** Primero el dato, después lo que se observó
  sobre él. Antes el panel se leía antes de haber visto la población.
- **Entre las dos, una rúbrica plegable** —la cuarta de la fase 4, después de las de 4.1, 4.2 y 4.3— que
  dice **de dónde sale cada umbral**: el intervalo es materialidad de ejecución ÷ factor de confiabilidad y
  muestra su valor; la materialidad es lo cargado en la configuración; y las otras tres reglas dicen
  explícitamente "no usa umbral". Sin configuración avisa que falta completarla en vez de mostrar un hueco.
  Se ve aunque no haya hallazgos: sirve para saber qué se revisó.
- **Cada hallazgo empieza por su número de registro** (`N.º 370`). Es con lo que se busca la fila en la
  tabla de arriba; sin él había que rastrear a mano entre 462 filas.

**También se quitó el botón "Candidatos IA"** y la aclaración "son reglas aritméticas, no IA". El punto 2 de
la IA se mudó a 5.1, así que ese botón prometía algo que no va a llegar a esta pantalla, y sin él al lado la
aclaración era ruido defensivo. Hay un test que evita que vuelvan.

**Un test mío no probaba nada, y conviene saber por qué.** Al escribirlo, un heredoc convirtió los `` de
la expresión regular en **caracteres de retroceso literales** (0x08): el test buscaba `IA`, que no
aparece nunca, así que pasaba siempre sin comprobar nada. Se vio al intentar editar esa línea y no
encontrarla. Quedó con una clase de caracteres explícita y **comprobado por mutación**. Es la segunda vez en
el día que un heredoc corrompe contenido: conviene escribir estos archivos con la herramienta de archivos.

**Verificado en el navegador** con la planilla real de BEBA: 16 comprobaciones, incluidas el orden de los
tres bloques, que la rúbrica muestra el intervalo calculado (16.666,67) y que los hallazgos traen su número
de registro.

**799 tests** (backend: 412). `type-check`, `lint` y build en verde.

### 2026-09-24 — El paso 1 de 4.2 aceptaba menos archivos de los que debía

Salió de una pregunta del usuario: *¿los parámetros que pide el sistema aceptarían prácticamente cualquier
Excel con este tipo de datos?* El mapeo en sí sí es general —no asume nombres de columna, ni orden, ni que la
cabecera esté en la fila 1, y tres de las cuatro columnas son opcionales—, pero al revisarlo aparecieron dos
puertas donde un archivo **legítimo** rebotaba.

**1 · El formato se decidía por el MIME que manda el navegador.** En Windows el navegador lo saca del
registro, así que el mismo `.xlsx` llega como `application/vnd.openxmlformats-…` en una máquina con Excel
instalado y como `application/octet-stream` en una sin él. Medido contra el backend con la planilla real de
BEBA, los mismos bytes en los tres intentos:

```
application/vnd.openxmlformats-...spreadsheetml.sheet  → 200
application/octet-stream                               → 400  "Solo se aceptan archivos .xlsx"
application/vnd.ms-excel.sheet.macroEnabled.12         → 400  "Solo se aceptan archivos .xlsx"
```

Ahora manda el **contenido**: la firma ZIP de un archivo OOXML. Con eso entran el `.xlsx` mal declarado y el
`.xlsm` —que es el mismo formato por dentro y solo lo bloqueaba su MIME—, y lo que no entra se rechaza con
precisión: un `.xls` de Excel 97-2003 se reconoce por su firma OLE2 y el mensaje **dice cómo convertirlo**.

Un detalle que casi se escapa: la evidencia se archivaba con el MIME que dijo el navegador, y
`EvidenciaService` no acepta `octet-stream`. Sin cambiar eso, la importación parseaba el archivo entero bien
y fallaba recién al archivarlo. Se guarda el canónico, que es lo que el contenido ya demostró ser.

**2 · La cabecera tenía que estar en las primeras 15 filas.** La vista previa traía 15 filas fijas y el
desplegable solo ofrece lo que ella trajo, así que una planilla con carátula o con varias líneas de título
antes de la tabla era **imposible de mapear**: la fila correcta no aparecía en ninguna parte, y no había
mensaje que lo explicara. (La de BEBA tiene la suya en la fila 7, o sea que el caso conocido pasaba raspando.)
Ahora son 30 filas por tanda y hay un botón **"Ver más filas"** que pide la siguiente con `desdeFila`. Las
tandas se **acumulan**: si reemplazaran, el desplegable dejaría de ofrecer las filas de antes y no se podría
comparar el encabezado con los datos ya vistos.

**Y un tercero, que apareció al verificar los dos primeros en el navegador.** La pantalla decía *"Mostrando
las filas 1–30 de 1000"* sobre la planilla de BEBA, cuyos datos terminan en la 472: el total salía de
`getLastRowNum()`, que cuenta los renglones que Excel dejó creados aunque estén vacíos. Además de ser un
número falso, el botón de ver más seguía ofreciendo tandas en blanco mucho después del final. Ahora el
backend busca la última fila **con algo escrito**. Vale la pena anotar cómo salió: no lo encontró ningún
test, lo encontró abrir la pantalla con un archivo real.

**Lo que NO se tocó, y conviene tener anotado.** El saldo sigue teniendo que venir totalizado en **una sola
columna**: las carteras reales suelen traerlo partido por antigüedad (0-30 / 31-60 / 61-90 / +90) o en debe y
haber, y el sistema no suma ni resta columnas. Es una decisión, no un defecto, pero hoy no está dicho en la
pantalla. Tres cosas menores más: un N.º de registro no numérico aborta la importación entera sin sugerir
"Numerar automáticamente", que es la salida; las celdas combinadas importarían clientes sin nombre sin avisar
(leído del código, no comprobado); y no hay tope de filas, con POI cargando el libro entero en memoria.

**808 tests** en el frontend (backend: 417), ensayo **126/126**, y 13 comprobaciones en el navegador con la
planilla real. Una comprobación por mutación de las dos aserciones sutiles —que las tandas se acumulan y que
el contador no retrocede— las vio fallar con el código roto.

### 2026-09-24 — La fecha de creación, en el detalle del proyecto

Pedido del usuario. El dato existía en la tabla desde el baseline (`proyecto.creado_en`) pero **no salía por
la API**: `ProyectoResponse` no lo exponía. Ahora viaja y la pantalla de detalle lo muestra como un quinto
campo de "Datos del encargo", junto a inicio, fin, horas y moneda.

El único cuidado real es de qué tipo es. `creadoEn` es un **instante** (`TIMESTAMPTZ`), no una fecha de
calendario como `fechaInicio`: `formatearFecha` los trata distinto a propósito —al `LocalDate` le parte el
string y al instante lo convierte a la zona de Bolivia—, y confundirlos corre la fecha un día. Eso ya está
cubierto por los tests de `lib/fecha.ts`, incluido el caso `2026-01-01T02:00:00Z` → `31/12/2025`.

Verificado en el navegador: 6 comprobaciones, entre ellas que la API lo manda con zona y que la pantalla
muestra la fecha de hoy en hora de Bolivia. **808 tests** en el frontend (backend: 418).

### 2026-09-24 — Un campo numérico tiene que verse numérico: `CampoNumero`

Idea del usuario, y tenía razón: vacío, un `InputNumber` es **idéntico** a un `InputText`. De los 17 campos
numéricos de la app solo 6 se distinguían de algo, y por casualidad —los porcentajes, por su `%`—. Los
importes no se distinguían de nada.

**Cómo se distinguen ahora.** Dos señales, las dos con significado, ninguna decorativa:

- **Alineados a la derecha, con cifras tabulares.** Es la convención contable y acá gana doble: en 4.1 hay
  cuatro importes uno debajo del otro y alineados se comparan de un vistazo. `tabular-nums` evita además que
  el número "baile" mientras se escribe, porque en la tipografía por defecto los dígitos no tienen todos el
  mismo ancho.
- **La unidad, donde es inequívoca**: `%` (ya estaba) y `h` en las horas presupuestadas. Dice más que
  cualquier adorno —responde a *en qué unidad va esto*— y sigue visible después de escribir, cosa que un
  `placeholder` no hace.

**Lo que se descartó, y por qué.** Fondo o borde de otro color: en este diseño el color ya significa error y
deshabilitado, y un tercer significado lo vuelve ruido. Un icono de numeral: ocupa lugar sin decir la unidad.

**La moneda quedó fuera a propósito.** Sería la unidad natural de los importes, pero `Bs.` es directamente
**falso** en un proyecto en dólares, y `MaterialidadForm`/`MuestreoConfiguracion` no tienen hoy la moneda del
proyecto en alcance. Ponerla bien es bajarla hasta ellos. Mientras tanto el importe se distingue por la
alineación y no miente sobre su unidad. Queda anotado como lo que falta de esta idea.

**El componente, no la clase suelta.** `src/components/CampoNumero.vue` envuelve el `InputNumber`. Los cuatro
ajustes que todo campo numérico necesita —`:locale`, bloquear el signo menos, los decimales, `fluid`— estaban
copiados en 17 lugares; existía un test de invariantes leyendo los `.vue` justamente porque un archivo nuevo
se podía olvidar de alguno. Ahora el olvido es imposible.

**De paso se emparejó una inconsistencia real:** cuatro campos —presupuesto, las dos de horas y la nota— **sí
aceptaban tipear un negativo** y fallaban recién al validar, aunque los cuatro tienen `.min(0)` en su
esquema. El bloqueo se había ido agregando solo donde el bug del "-" pegado había aparecido. Ahora es del
componente, así que vale para todos.

**Y la invariante se volvió más fuerte, no más débil.** Al quedar un solo `InputNumber` en `src/`, la regla
"todos declaran `:locale`" habría pasado a ser cierta **por vacío** — justo la clase de test que deja de
proteger sin avisar. Se reemplazó por *"nadie usa `InputNumber` por su cuenta"*, que es lo que hace falta
vigilar ahora: saltearse el componente sería saltearse también la alineación y el bloqueo del signo. La
prohibición de `:min`/`:max` ahora cubre los dos nombres. Hay una sola excepción, explicada en el test: el
`InputNumber` de dentro del envoltorio no lleva `id` propio porque lo recibe por herencia; la cobertura no se
perdió, se mudó a cada llamada de `CampoNumero`.

**822 tests** (13 nuevos del componente, 1 de la invariante nueva). Mutación comprobada: quitar la alineación
o el bloqueo del signo hace fallar tres. Verificado en el navegador con 9 comprobaciones sobre el `text-align`
calculado —no sobre la clase—, incluida que el campo de texto de al lado **sigue** a la izquierda.

### 2026-09-28 — Diccionario: descripción de texto libre y edición

Pedido del autor, "para referencia". Dos cosas, y la primera tenía una trampa.

**La descripción ya existía, pero no era una descripción.** El campo `descripcion` del backend es la
**Sección** que agrupa el listado (máximo 80 caracteres): el formulario siempre la llamó así, pero la tarjeta
nunca mostraba nada más. Lo pedido es un campo **nuevo**, `detalle` (V32 en el backend), de texto libre y hasta
5.000 caracteres. No se renombró `descripcion` porque habría cambiado el contrato de la API; en su lugar, los
tipos y el javadoc lo dicen donde se lee.

- Se **muestra en la tarjeta**, plegada a tres líneas si es larga, con "Ver más".
- **El buscador busca también en ella**: es justamente para eso, poner "4.3" o "riesgos" y encontrar la norma.
- Va en el **cuerpo multipart y no en la URL** como el resto de los campos del alta. Medido contra el backend:
  una URL de más de ~8 KB responde 400 (8.046 bytes ya fallan); 5.000 caracteres de texto común ocupan ~6 KB
  codificados y pasan raspando, pero con muchas tildes o saltos de línea llegan a 30 KB. Antes de medirlo
  había escrito que "pasaba de 15 KB": era falso para texto común, y el comentario quedó con los números reales.

**Editar** (`PUT /diccionario/{id}`): nombre, sección, descripción y, en un video, el enlace. El mismo
`FormDocumento` sirve para las dos cosas: con `documento`, edita. **No** se cambian el tipo ni el archivo: si el
documento está en la base de la IA, sus fragmentos describen el archivo actual, y reemplazarlo los dejaría
hablando de uno que ya no existe. El formulario lo dice en lugar de ofrecer un campo que no haría nada.
Comprobado contra la base real: un documento indexado, editado, conserva **los mismos fragmentos en pgvector,
con los mismos ids**.

**840 tests** (13 de componentes nuevos, 5 de API y esquema). Mutación: mostrar el selector de tipo al editar, o
volver a exigir el archivo, hace fallar tres. De punta a punta: 14 comprobaciones por API y 11 en el navegador.

### 2026-09-28 — Espacio en pantalla: se revisó toda la app y se cambió solo el mapa de calor

Pregunta del autor: si los componentes podían ser más grandes para aprovechar el espacio vacío, sin romper el
responsive. Se midió con capturas a 1.920 y 1.366 px del panel, el proyecto, 1.1, 4.1, 4.3 y el diccionario.

**El contenedor general (`max-w-7xl`, 1.280 px) se dejó como está, a propósito.** En una laptop de 1.366 px
—lo más probable para estudiantes y para la demostración— el contenido ya usa el 94 % del ancho. En un monitor
de 1.920 px quedan 640 px de margen, pero ensanchar empeoraría lo que más usa el sistema, que son formularios:
en 4.1 el campo "Valor base" ya mide ~590 px para un número, y en el proyecto cada fila de fase separaría más
el nombre de su estado. Ese margen es margen, no desperdicio.

**El desperdicio real estaba adentro de una tarjeta: el mapa de calor de 4.3**, a todos los anchos. Era una
grilla fija de 80 × 56 px por celda, pegada a la izquierda, con dos tercios de la tarjeta vacíos y los números
en 10 px. Ahora:

- las celdas crecen con el espacio hasta 132 × 80 px, con tope para que sigan cerca de cuadradas;
- desde 1.024 px la leyenda y las notas pasan a una columna al costado;
- **los ejes tienen título visible** ("Probabilidad →", "Impacto ↑"): antes solo se veían los números del 1 al 5
  y cuál eje era cuál lo decía únicamente un texto para lectores de pantalla.

Verificado en el navegador a 1.920, 1.366 y 390 px (12 comprobaciones): sin desborde de página ni barra de
desplazamiento dentro del mapa. En el teléfono apareció una barra por 2 px —el ancho mínimo de 20rem superaba
los ~318 px útiles de la tarjeta— y se bajó a 18rem.

**843 tests** (3 del mapa).

### 2026-09-28 — Paleta institucional UCB en los dos modos

Pedido del autor: usar los colores de la universidad (blanco, amarillo, azul, negro) con algo de teoría del
color, para que el sistema se vea más llamativo en claro y en oscuro.

**De dónde salen los colores.** Del *Manual de Marca UCB* (p. 16): azul PANTONE 541 C (#005289), amarillo
PANTONE 116 C (#FFCD00) y celeste PANTONE 2995 C. El manual repite #005289 para los tres en RGB, así que el
amarillo y el celeste se tomaron de su Pantone. El manual también prohíbe imitar el dorado con un amarillo
RGB, y por eso el amarillo no se usa como "dorado" en ningún degradado.

**Cómo se reparten (regla 60-30-10):**

- **60 % neutros**: las superficies, que ahora son grises azulados (`NEUTRO_UCB`) en vez del gris puro de Aura.
  En oscuro la base es un azul marino casi negro, que resuelve el "negro" de la paleta sin ser negro plano.
- **30 % azul**: el azul es el `primary` (`AZUL_UCB`, con el 541 en el 700 y el celeste en el 400). En claro los
  botones son azul 700; en oscuro, celeste 400 con texto oscuro. Son análogos, así que el tema se lee como
  uno solo en los dos modos.
- **10 % amarillo**: solo acento de marca (tokens `amarillo-*` en `main.css`). Va en la franja de 3 px bajo el
  encabezado, en "UCB" del logotipo, en el avatar y en la línea a la izquierda de cada título de página. **No
  se usa en botones ni en estados**, donde se confundiría con una advertencia. Azul y amarillo son casi
  complementarios, y por eso el acento resalta tanto con tan poca superficie.

**Cambios:** `assets/theme.ts` (rampas nuevas; se conservan todos los arreglos de contraste anteriores; los
avisos `warn` pasan a naranja para que no se confundan con el amarillo de la marca), `main.css` (tokens
amarillos), `AppLayout.vue` (encabezado azul con franja amarilla; en oscuro, el azul más profundo de la rampa
para no encandilar), `PageHeader.vue` (línea amarilla del título) y `BlankLayout.vue` (login y registro sobre
un degradado azul).

**Contraste verificado: 25/25 pares en WCAG AA** (por ejemplo, blanco sobre el 541: 8,18:1; amarillo sobre el
encabezado: 5,45:1; texto oscuro sobre el celeste de los botones en oscuro: 7,04:1). Revisado en el navegador
con capturas de login, panel, proyecto y 4.3 en los dos modos. `type-check`, lint y **843 tests** en verde.

### 2026-09-28 — IA, punto 1: sugerencias de riesgos en 4.3 (funcionando de punta a punta)

El botón «Sugerencias IA» de la matriz de riesgos, que estaba deshabilitado desde F6, ahora funciona contra el
servicio de IA con Ollama. Toca los tres repos; acá, lo del frontend.

**Cómo se usa.** El botón abre `SugerenciasRiesgoIa.vue`, que consulta sola la primera vez. Cada sugerencia trae
descripción, categoría, impacto × probabilidad con su banda, la NIA que la fundamenta y el **porqué** (qué dato del
perfil o del cuestionario la originó). Tres acciones, que son el candado pedagógico de la tesis:

- **Aceptar**: el alta normal (`POST /fases/{id}/riesgos`) con `sugeridoPorIa: true`.
- **Editar y aceptar**: cierra las sugerencias y abre el diálogo de siempre, titulado «Revisar sugerencia de la IA»,
  con los datos cargados y el porqué arriba. Al guardar (o cancelar) se vuelve a las sugerencias.
- **Descartar**: solo local, no llama al servidor.

**Decisiones:**

- **Nada se guarda por consultar.** Lo dice el primer renglón del diálogo.
- **La consulta es una mutación, no una query**, aunque no escriba: cada llamada cuesta ~1 minuto de modelo y queda
  en el registro académico, así que solo corre cuando el usuario la pide (nunca por reintento o foco de ventana). El
  resultado sobrevive a cerrar y reabrir el diálogo; «Volver a consultar» repite a propósito.
- **Espera larga con señal de vida**: barra indeterminada, segundos transcurridos y el aviso de que el modelo corre
  en el equipo. Timeout del navegador `TIMEOUT_IA_MS` (6 min), el mismo que la base de conocimientos.
- **La pantalla dice qué leyó la IA**: cuestionarios leídos, los que no pudo leer y por qué (imagen, PDF escaneado,
  `.xls` viejo), normas consultadas y si el texto se recortó. Sin eso, una sugerencia floja no se distingue de un
  contexto pobre.
- **La marca «IA» en la matriz** tiene tooltip («Sugerido por la IA y aceptado por el equipo») y se conserva aunque
  el riesgo se edite: es procedencia, no aceptación.
- Oculto en solo lectura, como «Agregar riesgo».

**Verificación:** 11 tests de componente nuevos (**854** en total), type-check y lint en verde. En el navegador, contra
Ollama real, 16 comprobaciones: consultando → sugerencias (~80 s) → aceptar → editar y aceptar → descartar → la
matriz con las dos marcas «IA».

### 2026-09-29 — 5.1 con formulario, IA punto 2, y la justificación al aceptar una sugerencia

**Programa de auditoría (5.1, Figura 35).** Deja de ser solo una subida de archivos: `ProgramaAuditoria.vue` es
un CRUD de procedimientos como la matriz de 4.3, **agrupado por ciclo** como en el mockup ("Sin ciclo asignado"
al final). Cada procedimiento puede vincularse a un riesgo de 4.3, un ciclo, una aserción de la NIA 315, un
responsable (miembro del proyecto) y una Ref. P/T; lo único obligatorio es el texto. Las opciones salen de la
4.3 del mismo proyecto (vía `useIndiceFases`), de `useCiclos` y de `useMiembros`. La subida de archivos de 5.1
sigue debajo, ahora titulada «Archivos del programa de auditoría».

**IA, punto 2.** «Sugerir procedimientos con IA» abre `SugerenciasProcedimientoIa.vue`, mismo patrón que el de
4.3: cada sugerencia dice **a qué riesgo responde**; se acepta, se edita y acepta, o se descarta. Deshabilitado
con la matriz de 4.3 vacía (tooltip). Si quedaron riesgos fuera de la consulta, el diálogo lo dice y explica
que la próxima consulta empieza por los que no tienen procedimientos.

**Justificación al aceptar (pedido del usuario, 2026-09-28), en 4.3 y 5.1.** Aceptar ya no es un clic:
- En la tarjeta de la sugerencia, «Aceptar» abre `JustificarAceptacion.vue` («¿Por qué aceptas esta
  sugerencia?»); «Confirmar y agregar» no se habilita hasta 10 caracteres (`lib/ia.ts`, espejo del backend).
- En «Editar y aceptar», el diálogo del riesgo/procedimiento pide el mismo campo, y al editar después un
  elemento de la IA el campo aparece con su justificación para corregirla.
- La tabla muestra «Aceptado porque: …» bajo la descripción de cada elemento de la IA.

**Verificación:** 862 tests (7 nuevos de 5.1, 2 más del diálogo de 4.3), type-check y lint en verde. En el
navegador contra Ollama real, 19 comprobaciones (4.3: la justificación en tabla y edición; 5.1: vacío →
consulta → justificar → aceptar → editar y aceptar → tabla).

**Dos ajustes que salieron de probar en real:** el tope del servicio de IA hacia Ollama pasó de 120 s a 240 s
(con la precarga fallida, carga en frío + generación lo superaba), y la consulta de procedimientos pide 4
sugerencias y no 6 (con 6 llegó a 170 s porque el modelo quedó en parte en CPU: otra aplicación ocupaba memoria
de video). Queda el proyecto **230** con el programa armado, para verlo.

### 2026-09-29 — La IA lee más del proyecto (y por qué no los escaneados)

- Los dos diálogos de sugerencias listan en «Qué consultó la IA» las fuentes nuevas que devuelve el backend
  (`fuentesConsultadas`): materialidad con sus cuentas, alcance de 2.1, hallazgos, observaciones del revisor y, en
  5.1, el muestreo de 4.2. Tipos en `api/riesgos.ts` y `api/programa.ts`.
- **Cuestionarios escaneados o fotos:** no se leen (no tienen texto). No se pierden en silencio: salen en el aviso
  de omitidos con el motivo. Leer escaneados impresos pediría OCR (Tesseract); a mano, un modelo de visión, que
  compite con el de texto por la GPU. No se hizo: la recomendación es transcribirlos a Word/Excel.
- Un test de `ProgramaAuditoria.spec.ts` fallaba una de cada tres corridas de la suite completa por timeout del
  primer montaje en frío; el `describe` usa 20 s, como `guards.spec.ts`. **863 tests**.

### 2026-09-29 — Borrador del MPA con el programa de 5.1 y la identidad UCB

Del lado del frontend solo cambió el texto del paso 1 de 5.2 (`MpaPanel.vue`), que ahora dice que el borrador
incluye el programa de 5.1 y las marcas de IA con su justificación. El trabajo está en el backend: ver su
`NEXT_STEPS.md` (sección 7 nueva, renumeración, logo y colores del manual de marca, montos en formato boliviano).

### 2026-09-29 — Decisión de alcance: solo planificación

Acordado con los tutores: el sistema es **solo planificación**. La evaluación de los resultados de la muestra (NIA
530 ¶12-15) es ejecución y **no se implementa**; tampoco cualquier otra cosa de ejecución (resultados de pruebas,
conclusiones). Detalle en el `NEXT_STEPS.md` del backend.

### 2026-09-29 — Salir y volver durante una consulta a la IA

Pregunta del autor: qué pasa si se cierra el diálogo mientras la IA procesa. Respuesta: nada se cancelaba (ni el
backend ni el modelo), pero si además se salía de la sub-fase **el resultado se perdía** —vivía en el componente— y
al volver se lanzaba otra consulta que quedaba en cola detrás de la primera en el modelo.

- **`lib/consultasIa.ts`**: el estado de cada consulta (en curso, resultado, error, decisiones sobre cada
  sugerencia) vive fuera del componente, identificado por tipo y sub-fase. Al volver se ve el progreso real (el
  contador sigue desde el inicio verdadero) o el resultado con lo ya aceptado y descartado. Nunca hay dos consultas a
  la vez para la misma sub-fase desde el mismo navegador.
- Se vacía al iniciar, cerrar o expirar la sesión, junto con `queryClient.clear()`: son sugerencias sobre un proyecto.
  Una consulta que termina después de cerrar la sesión escribe en un objeto que ya no está en el mapa, así que no
  aparece en la sesión siguiente (lo fija un test).
- Los botones de IA de 4.3 y 5.1 muestran «IA consultando…» con un spinner mientras sigue una consulta de esa
  sub-fase, aunque se haya pedido antes de salir.
- Se quitaron `useSugerirRiesgos` y `useSugerirProcedimientos`: los diálogos piden a la API por medio del módulo.

Verificado en el navegador contra Ollama (8 comprobaciones): pedir → cerrar → ir a 4.2 → otra petición a 4.3 recibe
409 → volver → el botón dice «IA consultando…» → al reabrir el contador sigue (11 s, no 0) → llegan las sugerencias,
con **una sola** consulta registrada. **870 tests**, tres corridas seguidas estables.

**Nota:** durante esta sesión los tests fallaban por timeout al azar. La causa no era el proyecto: un minero de
criptomonedas (XMRig, disfrazado de `find.exe` en `C:\ProgramData\SwiftRescue-…`) tenía el procesador al 100 %. Se
detuvo y se borró, y se bloqueó su servidor en el firewall. Si los tests vuelven a fallar por timeout sin motivo, mirar
primero la carga del equipo.

### 2026-09-29 — Responsable de 5.1: el equipo de 2.1 primero

Pedido del autor: el selector de responsable solo traía los miembros del proyecto, y el equipo del encargo de 2.1
puede tener gente sin cuenta en el sistema. Ahora el responsable se guarda como **texto** (backend V34) y el selector
ofrece dos grupos, en este orden: **Equipo del encargo (2.1)** («Nombre · Cargo») y **Miembros del proyecto**
(«Nombre · Rol»).

- **`lib/responsables.ts`**: arma los grupos. Un miembro con la misma etiqueta que alguien de 2.1 no se repite; las
  filas de 2.1 sin nombre se saltan; al editar, un responsable que ya no figura en ninguna lista se conserva en un
  grupo «Asignado antes» para no borrarlo sin avisar.
- En la tabla, un responsable que ya no figura en ninguna lista se muestra con un aviso (`responsable-fuera`).
- `api/programa.ts`: `responsableId`/`responsableNombre` → `responsable: string | null`. GUIA actualizada.

Verificado: **878 tests** (dos corridas), navegador contra el backend real (se guarda y se muestra como texto).
Backend completo tras V34: **476 tests, 0 fallas**.

### 2026-09-30 — Observaciones de auditoría tras la presentación: plan y primer lote

La recepción fue positiva y dejaron 17 observaciones. Se agruparon en lotes; **hecho el lote 1** (los cambios chicos):

- Diccionario: «Categoría» en vez de «Sección» (solo el texto; el campo sigue siendo `descripcion`).
- Panel del proyecto: «Evaluación final» en vez de «Evaluación del equipo».
- Materialidad: «Activo total» («total activo» sigue reconociéndose como sinónimo al leer lo ya guardado).
- Botones del encabezado de la sub-fase en pasado: «Preparado», «Aprobado», «Observado».
- Los botones de estado van **al pie** de la sub-fase (`EncabezadoFase` los dibuja con `Teleport` en `#acciones-fase` de `FaseView`: mismo guardado previo
  y misma confirmación de la 5.2).
- Fecha de inicio anterior a hoy: **ya se podía** (ni el formulario ni el backend la limitan). Lo que sí limitaba era
  la gestión, que solo ofrecía el año anterior: ahora ofrece cinco hacia atrás (`ANIOS_HACIA_ATRAS`).
- «Recordar pendientes» en la página del proyecto, solo revisores: `POST /proyectos/{id}/recordatorio` notifica a los
  operativos las sub-fases por iniciar y observadas.

**Pendiente, en este orden** (decisiones ya tomadas entre paréntesis):

1. Lote 2: riesgos por **ciclo** en vez de categoría, con mapa de calor por ciclo; **varias aserciones** por
   procedimiento; campo **«resultado normalizado»** en todas las materialidades (un dato que escribe el usuario, no
   cambia el cálculo).
2. Fase 5: 5.1 Asuntos clave de auditoría (nueva, vacía por ahora, parecida a hallazgos), 5.2 MPA, 5.3 Planificación
   detallada (el programa de hoy). El borrador del MPA sigue incluyendo el programa, por ahora.
3. Rol **Socio** y tres firmas: elaborado → revisado (gerente/supervisor) → aprobado (socio). El socio también
   observa. Quien elaboró puede revisar, pero cada acción muestra bien claro quién la hizo. Confirmación en observar,
   revisar y aprobar; «revisado» se puede deshacer mientras no esté aprobado; «aprobado» es definitivo. **Todos los
   miembros pueden llenar y guardar** cualquier sub-fase. Aviso amarillo en `/proyectos` para los proyectos sin socio o
   sin gerente/supervisor. Supuesto sin confirmar: lo ya aprobado queda aprobado y el socio no es obligatorio al crear.
4. Muestreo aleatorio simple con semilla, varias poblaciones, importación sin saldo obligatorio, observaciones en un
   `.txt` descargable. **Falta que el autor diga de dónde sale el tamaño de la muestra.**
5. Versiones de archivos adjuntos (opcional para auditoría): cualquiera sube una versión nueva y queda registrado.

Verificado: 878 tests, tipos y lint en verde. Backend: `FaseControllerTest` 21/21 con los dos tests nuevos.

### 2026-09-30 — Observaciones de auditoría, lote 2: riesgos por ciclo, varias aserciones, resultado normalizado

- **Riesgos por ciclo.** La «Categoría» de texto libre de la matriz pasó a ser el **ciclo** del proyecto (los mismos de
  3.1 y 3.2): selector en el formulario, columna «Ciclo» en la tabla. Las categorías ya escritas no se perdieron: la
  migración V35 las convirtió en ciclos del proyecto. `MatrizRiesgos` y `MapaCalorRiesgos` reciben `proyectoId`.
- **Mapa de calor por ciclo.** Un selector «Ciclo» sobre el mapa; sin elegir, todos los riesgos. Filtra el backend
  (`?cicloId=`). Solo aparece si el proyecto tiene ciclos.
- **IA de 4.3.** La IA recibe los ciclos del proyecto y cuelga cada sugerencia de uno; si nombra otro, queda sin ciclo.
- **Varias aserciones.** En 5.1 el selector es múltiple (`MultiSelect`) y la tabla las lista separadas por coma.
  Al elegir un riesgo con ciclo, el procedimiento hereda ese ciclo si no tenía; una sugerencia de IA aceptada también.
- **Resultado normalizado.** Campo opcional junto a la materialidad global, a la de desempeño y en cada cuenta con
  materialidad específica. Admite negativos (`CampoNumero permitir-negativos`, su primer uso) y no toca el cálculo.
- Se quitó `MAX_CATEGORIA_RIESGO`.

**No hecho de este lote:** el borrador del MPA sigue con un solo mapa de calor (no uno por ciclo).

Verificado: 879 tests, tipos y lint en verde; backend 484/484; IA 104/104. Contra el backend real (proyecto 233): los
riesgos volvieron con su ciclo, el mapa por ciclo cuenta bien y los procedimientos traen `aserciones`. **No se miró en
el navegador.**

### 2026-09-30 — Observaciones de auditoría, lote 3: fase 5 reordenada y mapas de calor en el MPA

- **Fase 5 en tres sub-fases** (backend V36): 5.1 **Asuntos clave de auditoría** (nueva, sin formulario todavía: cae
  en el aviso de "sin implementar" y deja preparar/revisar y adjuntar respaldos), 5.2 **Memorando de Planificación de
  Auditoría General (MPA)** y 5.3 **Planificación detallada** (el programa, que era la 5.1). El proyecto tiene 12
  sub-fases. `CONTENIDO_SUBFASE` y `CATALOGO_SUBFASES` actualizados; `scripts/ensayo-ciclo.mjs` sube el programa a
  la 5.3 y espera 12 aprobadas.
- En los proyectos existentes los procedimientos se movieron solos con la sub-fase (cuelgan del id). Los TERMINADO
  pasaron a EN_PROCESO: les falta la 5.1 nueva.
- **Borrador del MPA:** la sección 7 se llama «Planificación detallada: programa de auditoría» y la sección 6 dibuja
  los **mapas de calor**: uno con todos los riesgos, uno por ciclo y, si hay riesgos con y sin ciclo, uno «Sin ciclo
  asignado». El anexo de imágenes subidas solo aparece si hay alguna. Revisado exportando el .docx del proyecto 233 a
  PDF con Word.

**Pendiente de auditoría:** el formulario de 5.1 (Asuntos clave), cuando lo definan.

Verificado: 880 tests, tipos y lint en verde; backend completo en verde; contra el backend real (proyecto 233) la
fase 5 muestra las tres sub-fases y los 3 procedimientos quedaron en la 5.3. **No se miró la pantalla en el navegador.**

### 2026-09-30 — Observaciones de auditoría, lote 4: rol Socio y tres firmas

Backend V37. Frontend:

- **Tres firmas**: `EncabezadoFase` muestra *Elaborado / Revisado / Aprobado* con nombre y fecha (o «Pendiente»), y
  al pie solo los botones del estado actual: Preparado → (Retirar de revisión) Revisado / Observado → (Deshacer la
  revisión) Aprobado / Observado. Los que el rol no permite, deshabilitados. **Revisar, deshacer y aprobar piden
  confirmación** diciendo a nombre de quién queda la firma; observar ya la tenía (el diálogo del comentario). El
  historial muestra quién hizo cada paso y distingue «Revisión deshecha» de «Retirada de revisión».
- **Permisos** (`usePermisos`): `puedePreparar` = cualquier miembro; `puedeRevisar` = gerente/supervisor;
  `puedeAprobar` = socio; `puedeObservar` y `puedeDirigir` (recordatorio, evaluaciones) = revisores o socio.
- **Revisada bloquea el contenido** (`contenidoBloqueado`), igual que aprobada: el socio aprueba lo que se revisó.
- **Etiquetas de estado en pasado**: Por iniciar, Preparado, Revisado, Aprobado, Observado.
- **Avisos amarillos**: en `/proyectos`, bajo el nombre de cada proyecto sin gerente/supervisor o sin socio
  (`faltaRevisor`/`faltaSocio` del listado), y arriba en la página del proyecto (`faltantesDelEquipo`).
- **Roles**: SOCIO en el alta, las invitaciones y el cambio de rol. Repartir roles: socio, gerente o supervisor. Ya no
  se impide dejar al proyecto sin operativos (el backend quitó esa regla).
- `scripts/ensayo-ciclo.mjs` usa un socio: **132/132** contra el backend real. Se corrigió además una comprobación
  vieja que esperaba 503 de la IA (hoy hay IA: 200 o 503 son válidos).

Verificado: 888 tests (6 nuevos del encabezado), tipos y lint en verde; en el navegador, los avisos del listado y las
firmas y botones al pie de la 1.1.

**Nota de datos de desarrollo:** los proyectos 1–9 (de los primeros sprints) tienen un catálogo viejo con una
sub-fase «5» y muestran 0/11. No es de V36; son datos de prueba anteriores.

### 2026-09-30 — Observaciones de auditoría, lote 5: versiones de los archivos adjuntos

Backend V38. Frontend: `VersionesArchivo.vue`, junto al botón de descargar en las dos listas de archivos
(`SubidaEvidencias` y `EvidenciasPorCiclo`), así funciona igual en todas las sub-fases.

- **Subir versión nueva**: cualquier miembro, aunque el archivo lo haya subido otro. Abre el mismo
  `DialogoSubirArchivo` (que ganó `titulo`, `descripcionInicial` y `aviso`), con la descripción de la versión
  anterior ya puesta y un aviso de qué pasa con ella.
- **Historial**: la etiqueta «vN» (solo desde la versión 2) abre las versiones, con quién y cuándo, y deja descargar
  cada una.
- **Borrar** sigue siendo de quien subió, y borra la versión vigente: la confirmación dice que vuelve la anterior
  (`mensajeBorrarEvidencia`).
- Queda registrado: bitácora (`EVIDENCIA_NUEVA_VERSION`, con etiqueta en `lib/auditoria`) y aviso a quien subió la
  anterior. La bitácora también ganó etiquetas para `FASE_REVISADA`, `REVISION_DESHECHA` y `RECORDATORIO_ENVIADO`.
- No aplica a la población del muestreo ni al MPA, que tienen su propio flujo (`admiteVersiones`).

Verificado: 894 tests, tipos y lint en verde; en el navegador (proyecto 233, 1.2), subir v1 y v2, la etiqueta «v2»,
el historial con las dos, y limpieza (borrar v2 devuelve v1).

**Pendiente de auditoría:** el muestreo (de dónde sale el tamaño de la muestra) y el formulario de 5.1. *(El muestreo se resolvió en el lote 6.)*

### 2026-09-30 — Observaciones de auditoría, lote 6: muestreo aleatorio simple con semilla (como IDEA)

**La respuesta de auditoría.** Mandaron los pasos de CaseWare IDEA para repetir un *Random Record Sampling*: mismo
número de registros, mismo número inicial aleatorio (semilla), registro inicial y final por defecto, «permitir
duplicados» sin marcar. Y lo confirmaron: *«Es lo que dices "Seed", la base de la reproducción de la misma muestra,
asumiendo que se carga el mismo universo. No hay cálculos por detrás. Es selección randómica. El haber insertado la
selección previa de "ítems específicos" es ideal, siempre que esos mismos "ítems" no vuelvan a ser tomados en cuenta
en la muestra.»* Con eso se **reemplazó la MUS de la NIA 530** (del 2026-09-22) por un muestreo aleatorio simple de
registros. Backend V39; contrato completo en `GUIA_FRONTEND.md`, sub-fase 4.2.

- **Varios muestreos por sub-fase**, uno por población. `MuestreoPanel` lista los muestreos como botones, crea
  («Nuevo muestreo», con nombre) y borra (con confirmación). Cada uno tiene sus tres pasos: Población / Sorteo /
  Resultado. Un muestreo con población abre en el paso 2.
- **Población** (`MuestreoPoblacion`): el mapeo de columnas ya no exige saldo (hace falta al menos una columna); los
  registros sin saldo se importan y pueden salir sorteados. Nueva columna «Reg.» (el número 1..N en el orden del
  Excel, sobre el que trabajan el rango y el sorteo). La tarjeta **Observaciones** reemplaza a la revisión aritmética:
  saldos sobre la materialidad de desempeño de 4.1, sin saldo, negativos, en cero y códigos repetidos, con
  **«Descargar detalle (.txt)»** (`descargarObservaciones`, por Blob con el header de autorización).
- **Sorteo** (`MuestreoConfiguracion`): nombre, tamaño, **semilla** (con botón «Generar», `crypto.getRandomValues`,
  hasta 2.147.483.647; vacía, la genera el backend al sortear y la guarda), registro desde/hasta (vacíos = todos),
  «Permitir duplicados» sin marcar, y la ficha de la prueba y la justificación como antes. Dice «Pueden salir N de M
  registros» (`registrosElegibles`: las partidas específicas no entran). Guardar un parámetro deja sin efecto el
  sorteo; guardar la ficha, no.
- **Resultado** (`MuestreoResultado`): arriba lo que se anota en el papel de trabajo para repetirlo (semilla, tamaño,
  rango, duplicados, fecha), abajo las partidas específicas y los sorteados. Ya no hay «Confirmar muestra»: la firma es
  la de la sub-fase.
- **Se fue**: todo el cálculo MUS (materialidad de ejecución, incorrección esperada, riesgo, factor, intervalo), la
  cascada de materialidad de 4.1 en 4.2, `SugerenciaRiesgoMuestreo.vue` y su riesgo sugerido desde 4.3, y la revisión
  aritmética (`MuestreoPoblacionRevision.spec.ts`).
- `api/muestreo.ts`, `lib/muestreo.ts`, `schemas/muestreo.ts` (`configuracionMuestreoSchema`, semilla hasta
  `MAX_SAFE_INTEGER` para no perder precisión) y `useMuestreo.ts` reescritos contra los endpoints `/muestreos/{id}`.
- `scripts/ensayo-ciclo.mjs`: crea el muestreo, importa las 60 filas, pide observaciones y el .txt, marca 2
  partidas específicas, fija tamaño 15 y semilla 20260930, **sortea dos veces y compara que salga lo mismo**, y crea
  un segundo muestreo. **135/135** contra el backend real.

**Decisiones que conviene conocer:**

- **La semilla reproduce dentro de SAD-UCB, no en IDEA.** El sorteo usa `java.util.Random(semilla)`, cuyo algoritmo
  fija la especificación de Java (el mismo en cualquier máquina). IDEA usa otro generador: la misma semilla allá da
  otra muestra. Lo que se pidió —repetir el sorteo con la misma población y la misma semilla— se cumple.
- **Las muestras MUS viejas se borraron** (no se pueden reproducir con el algoritmo nuevo). Las poblaciones y las
  partidas específicas marcadas se conservaron.
- **La materialidad de las observaciones** es la de desempeño de 4.1 (redondeada si la hay). Sin ella, esa regla no se
  aplica y la tarjeta lo dice.
- **Alcance**: solo planificación. Evaluar los resultados de la muestra es ejecución y queda fuera.

**Suite: 808 tests** (bajan de 894 porque se fueron las pruebas del modelo MUS: `MuestreoConfiguracion` 48 → 7,
`lib/muestreo` 32 → 11, la revisión aritmética 14 → 0; entran `MuestreoPoblacionObservaciones` y más casos en
`MuestreoPanel`). Tipos y lint en verde. Backend 455/455, IA 105/105. En el navegador (proyecto 233, con un muestreo
temporal que después se borró): «Pueden salir 60 de 60 registros»; sorteo con semilla 4242 y 12 registros, y el
resultado muestra esa semilla y 12 filas; en el paso 1, las observaciones con la materialidad 1.500.000,00 de 4.1 y
el botón de descarga.

**Pendiente de auditoría:** el formulario de 5.1 (Asuntos clave de auditoría).

### 2026-09-30 — Continuar con Google (OpenID Connect)

Pedido del autor, con dos decisiones: **no limitar a @ucb.edu.bo** (se quiere ofrecer el sistema a otro público) y
**preguntar antes de crear una cuenta**. Backend V40; contrato en `GUIA_FRONTEND.md`, «Continuar con Google».

- **Cómo funciona.** El botón oficial de Google (Google Identity Services, ventana emergente) devuelve un ID token; el
  frontend lo reenvía a `POST /auth/google` y el backend lo verifica (firma, emisor, audiencia, vencimiento, correo
  verificado) y entrega los tokens de siempre. El script de Google se carga **solo al montar un botón**, una vez, y GIS
  se inicializa una sola vez con un callback que reparte la credencial al botón montado (`lib/google.ts`).
- **Pantallas.** `AccesoGoogle` arriba del formulario en login y registro, con el separador «o con tu correo». Sin
  cuenta: `DialogoCuentaGoogle` muestra el correo de Google y el nombre (editable) antes de crear nada; «Usar otra
  cuenta de Google» cierra sin crear. Errores del servidor en el mismo recuadro que el formulario.
- **Perfil.** «Entras con: Contraseña / Google / Contraseña y Google». Una cuenta creada con Google no tiene
  contraseña: ve `DefinirPasswordGoogle` en vez de `CambiarPassword`, y el botón de Google hace de «Guardar» (confirmar
  con Google reemplaza a la contraseña actual).
- **Modo oscuro.** El iframe de Google salía con un **marco blanco**: con la página en esquema oscuro y el documento de
  Google en claro, Chromium le pone al iframe un fondo opaco. El contenedor declara `color-scheme: light` y el iframe
  queda transparente (comentado en `BotonGoogle.vue`). Tema del botón: `outline` en claro, `filled_black` en oscuro.
- **Configuración.** `VITE_GOOGLE_CLIENT_ID` en `.env` (y en `.env.example`): es público. Sin él, no hay botón. Las
  credenciales descargadas de la consola (con el *client secret*, que no se usa) viven **fuera del repo**, en
  `Documentos/SAD-UCB-credenciales/`, y `.gitignore` ignora `OAuth.json` y `client_secret*.json` en los dos repos.
- Bitácora: etiqueta para `USUARIO_GOOGLE_VINCULADO`, y `USUARIO_PASSWORD_DEFINIDA` dice cuándo fue en una cuenta de
  Google.
- **Aviso de cuenta sin contraseña** (pedido del autor): `AvisoPasswordGoogle`, en el layout, recuerda definirla con «Ir
  a mi perfil» / «Ahora no» (`sessionStorage`, vuelve en la próxima sesión). No sale en el perfil y desaparece solo al
  definirla. Se eligió un aviso y no una notificación: depende del estado (una notificación quedaría después de
  resuelta) y las notificaciones solo saben llevar a un proyecto o a una sub-fase. El texto del perfil sobre recuperar
  el acceso ahora depende de cómo entra la cuenta. Verificado en el navegador reescribiendo `/auth/me` por CDP (sin una
  cuenta de Google real no hay otra forma de tener una sesión sin contraseña).

**Pendiente:**
- **Probar el ingreso real con Google en el navegador**: los tests usan un Google falso y el navegador headless no
  puede iniciar sesión en Google. Con el público en **Interno**, solo entran cuentas de ucb.edu.bo; para abrirlo a
  cualquiera, pasarlo a **Externo** (y, en modo prueba, agregar usuarios de prueba).
- Al desplegar: agregar el dominio real a los orígenes del cliente en la consola de Google.

Verificado: 838 tests (30 nuevos), tipos y lint en verde; en el navegador headless, el botón dibujado en los dos temas
(capturas antes y después del arreglo del marco blanco) y el aviso en los dos temas.

### 2026-09-30 — Botones de estado arriba y abajo, estado «En proceso» y tres arreglos del muestreo

- **Botones de estado arriba y abajo** (pedido de los clientes): los mismos de siempre, ahora también en el encabezado
  de la sub-fase, además del pie. Es el mismo bloque dibujado dos veces en `EncabezadoFase` (un `v-for` sobre
  `arriba`/`abajo`; la copia de arriba deja el `Teleport` desactivado). Sin `destinoAcciones`, solo la de arriba.
- **Estado «En proceso»** (pedido del autor; backend V41): el primer guardado de contenido saca a la sub-fase de «Por
  iniciar». Etiqueta «En proceso», en azul como el «En proceso» del proyecto; **«Revisado» pasó a `contrast`** para no
  confundirse. Se prepara desde ahí; retirar de revisión sin observación vuelve a «En proceso». Una observada sigue
  observada al guardar. «Al llenar un campo» no alcanza: lo que no se guardó no existe para el resto del equipo, así que
  cambia **al guardar**. Como ningún composable de contenido se entera del cambio de estado (lo hace el backend dentro del
  guardado), `lib/query.ts` invalida `['fases']`, `['proyectos']` y `['dashboard']` después de cualquier mutación exitosa.
  La guía tenía la tabla de etiquetas vieja («En revisión» para `PREPARADO`): corregida.
- **Muestreo, sin referencia a IDEA en el aviso vacío**: «Crea un muestreo por cada población que vayas a examinar.»
- **Muestreo nuevo con el nombre vacío** (antes, el primero venía con «Cuentas por cobrar» escrito, y había un
  placeholder con lo mismo).
- **La carga del Excel ya no se pierde al cambiar de muestreo** (ni de paso ni de sub-fase): `lib/borradoresPoblacion`
  guarda en memoria, por muestreo, el archivo, la vista previa y el mapeo al desmontar el paso, y al volver se retoma con
  el aviso «Retomaste la carga de … que dejaste a medias» y un «Descartar esta carga». **No se importa sola**, aunque
  se pidió «guardado automático»: importar reemplaza la población, las partidas específicas y el sorteo, y hacerlo sin
  que la persona lo pida podía borrar un muestreo terminado por un mapeo a medio elegir. Dura mientras la página esté
  abierta (un `File` no se guarda en el almacenamiento del navegador) y se olvida al cerrar sesión.

Verificado: 849 tests, tipos y lint en verde; backend 483/483; ensayo 136/136 (con una comprobación nueva: guardar la
1.1 sin preparar la deja «En proceso», y su historial empieza ahí). En el navegador (proyecto 233): la 1.1 se ve «En
proceso» y con los botones arriba y abajo; en la 4.2, cargar el Excel en un muestreo, cambiar a otro y volver retoma la
carga con su aviso; el muestreo nuevo arranca sin nombre. Los dos muestreos de prueba se borraron.

### 2026-09-30 — El socio también revisa

Pedido del autor («más responsabilidad que los otros»). Backend sin migración. Frontend:

- `puedeRevisar` (`usePermisos`) = gerente, supervisor **o socio** (`puedeRevisarRol` en `types/domain`, espejo de
  `RolProyecto.puedeRevisar`). Con eso el socio ve habilitados «Revisado» y «Deshacer la revisión». Si revisa, la
  confirmación y el aviso le dicen que después puede aprobarla él mismo; las dos firmas quedan a su nombre, a la vista
  (mismo criterio que quien elabora y revisa).
- **Avisos del equipo**: sin gerente ni supervisor **pero con socio**, ya no dice «nadie puede revisar», sino «el socio
  tendrá que revisar y también aprobar sus sub-fases»; sin nadie, «No tiene gerente, supervisor ni socio…».
- **Selector de roles** (`motivoRolDejariaSinCobertura`): espeja la regla nueva del backend, que protege al último que
  **puede revisar**. Con un socio, el único gerente puede dejar de serlo; el socio, si queda como único, no.
- Textos que todavía decían «el revisor aprueba» (alta del proyecto y diálogo del equipo, viejos desde V37) y la
  bitácora («Un gerente, un supervisor o el socio la revisó»).
- `scripts/ensayo-ciclo.mjs`: «el socio NO revisa (403)» pasó a «el socio también revisa» y «deshace su revisión», y la
  5.1 la revisa y aprueba el socio. **138/138.**

Verificado: 852 tests, tipos y lint en verde; backend 486/486.

### 2026-09-30 — Resultado del muestreo descargable en Excel, y una descarga que estaba rota

- **«Descargar en Excel»** en el paso «Resultado» de cada muestreo (`descargarResultado` en `api/muestreo`). El archivo lo
  arma el backend (`GET /muestreos/{id}/resultado.xlsx`): hojas **Muestra** (parámetros que reproducen el sorteo, firmas
  de la 4.2, registros y total), **Ficha de la prueba** y **Población** (todos los registros, con los de la muestra
  resaltados y marcados). Saldos como números; semilla como texto (Excel guarda 15 cifras). Sin columnas de
  resultados de la prueba: eso es ejecución. Revisado a la vista exportándolo a PDF con Excel.
- **Defecto encontrado de paso: «Descargar detalle (.txt)» de las observaciones respondía 500 desde el botón.** El cliente
  HTTP manda `Accept: application/json` también al descargar, y el endpoint declaraba `produces = text/plain`. Andaba con
  curl y en el ensayo (que pedía sin `Accept`), así que nadie lo vio. Arreglado en los dos lados: el backend ya no
  restringe el tipo en el endpoint, y `descargarArchivo` pide `Accept: */*`. El ensayo ahora pide las descargas con el
  `Accept` del frontend.
- `descargarArchivo` también **lee el `ProblemDetail` cuando el error llega como Blob** (con `responseType: 'blob'`, axios
  entrega así también los errores): el aviso decía «Error» a secas en vez del motivo. Vale para todas las descargas.

Verificado: 857 tests, tipos y lint en verde; backend 492/492; ensayo 139/139. En el navegador (proyecto 233, con un
muestreo de prueba que después se borró): los dos botones de descarga responden 200, mirado en la red.

### 2026-09-30 — (HECHO el 2026-10-01, ver la entrada siguiente) compatibilidad de poblaciones en el muestreo

Probado con 12 planillas contra el backend real (scripts en el scratchpad de la sesión: `poblaciones/generar.py` y
`probar.py`). **Paso 1, defectos:** números largos en formato General se guardan como «1,23457E+12» (NIT, cuentas);
N° de registro de 11 cifras queda 2147483647 (cast a int); filas «TOTAL»/«Subtotal» con texto entran como registro y
duplican el total; «US$ 1,234.56», «USD» y «-» (cero contable) rechazan el archivo; descripción > 200 caracteres
rechaza el archivo; sin columna de monto, las observaciones marcan todo «sin saldo»; aviso engañoso con celdas
combinadas («suelen ser totales»); filas ocultas sin aviso; importar 50.000 filas tarda 52 s (inserts uno a uno).
**Paso 2, diseño:** guardar todas las columnas originales de cada registro y mostrarlas en la población y en el Excel
del resultado; usar los nombres de columna del Excel en vez de «Cliente»/«Saldo».

### 2026-10-01 — Muestreo: poblaciones de cualquier tipo (backend V42)

Hecho el plan de la entrada anterior, los dos pasos. Probado contra el backend real con las 12 planillas
(`poblaciones/generar.py` y `probar.py` en el scratchpad): **todas entran bien**. Inventario con fila TOTAL: 40
registros y total correcto (antes 41 y el doble); facturas con «US$», N° de 11 cifras y NIT de 13: completos (antes
rechazo o datos corruptos); activos fijos con descripciones largas: recortadas con aviso; contratos sin monto: sin
observaciones de ruido; reporte con subtotales, «-» y paréntesis: 6 cuentas y 4 subtotales avisados; celdas
combinadas: 15 de 15 (antes 5); filas ocultas: avisadas; 50.000 registros: 8 s (antes 52).

Frontend:
- `api/muestreo`: `ValorCelda`, `EtiquetasPoblacion`, `datos` en cada registro, `columnas`/`etiquetas` en la población y
  el resultado, y los cuatro avisos nuevos del resumen de importación.
- `lib/muestreo`: `columnasDeLaPoblacion` (las del Excel o, para poblaciones anteriores, las cuatro de siempre) y
  `formatearCelda` (importe como monto, enteros sin separador, «—» para un importe vacío).
- `MuestreoPoblacion` y `MuestreoResultado`: tablas con las columnas del Excel y sus nombres (con desplazamiento
  horizontal); el total se llama «Total de «<columna>»» y no se muestra sin importe; avisos de totales saltados, filas
  ocultas, celdas combinadas y valores recortados. El mapeo dice «descripción (cliente, artículo, nombre…)» e «importe
  (saldo, valor, monto…)».

Verificado: 864 tests, tipos y lint en verde; backend 505/505; ensayo 139/139; en el navegador, la población y la
muestra de un inventario con sus columnas (Código, Descripción, Unidad, Cantidad, Costo unitario, Valor total).

### 2026-10-01 — Muestreo: población desde un CSV

Pedido del autor («creo que puede servir lo de csv»): muchos sistemas contables exportan CSV y antes había que pasarlo
por Excel. El backend lo convierte en una hoja (`CsvComoExcel`), así que el contrato no cambia. Frontend:
`MuestreoPoblacion` acepta `.csv` (selector, validación de la extensión, nombre sugerido sin la extensión, mensaje de
error y botón «Cargar población (Excel o CSV)»); `MuestreoPoblacionCarga.spec` suma el CSV aceptado y el PDF rechazado.

Verificado: 866 tests, tipos y lint en verde; backend 512/512.


### 2026-10-01 — Auditorías automáticas otra vez, y 2.2 con los datos del proyecto

**Auditorías.** Las cuatro, sobre las 24 pantallas de hoy, quedaron en cero; resumen y lo corregido en la sección
«Calidad medida» de arriba. Los scripts ahora viven en `scripts/auditorias/`.

**Fecha de inicio de hoy en adelante** (pedido del autor). Al crear un proyecto, el inicio no puede ser anterior a hoy
(`proyectoSchema` y `:min-date="hoy()"`). Al editarlo, y en 2.2, sí se puede **conservar** una fecha anterior que ya
estaba fijada —la guardada, o la del proyecto—: si no, un encargo que ya empezó no se podría volver a guardar
(`minimoParaInicio` y `errorInicioAnterior` en `lib/fecha`). El backend no lo valida: depende de la fecha del día y los
datos de prueba y los tests del backend usan fechas pasadas. El diálogo de edición del proyecto no mostraba el error de
la fecha de inicio; ahora sí.

**2.2 trae lo del proyecto.** Si la sub-fase nunca se guardó (`version: null`), el inicio, el fin y la moneda salen de
los datos del encargo, con un aviso. Es una propuesta: no se guarda sola ni cuenta como cambio para el aviso al salir,
pero **sí se guarda antes de preparar**, para que lo firmado sea lo que se veía (`guardarAlPreparar`, opción nueva de
`useCambiosSinGuardar`). Las horas presupuestadas no se traen: 2.2 pide un presupuesto en dinero, no horas.

Tests: `RangosDeFecha.spec` (+7: hoy, fecha guardada en el pasado, inicio escrito a mano, los valores del proyecto y
cuándo no se traen) y `proyecto.spec` (+2). Verificado: 877 tests, tipos y lint en verde; en el navegador, 2.2 con las
fechas traídas y salir sin tocar nada no pide confirmación.

### 2026-10-01 — Revisión de entradas: casos que no deberían ser posibles

Pedido del autor. Se probaron ~90 casos contra el backend real (scripts `sondeo.mjs` y `sondeo2.mjs`, fuera del repo)
y después qué deja pasar cada pantalla. Lo más serio era de seguridad: **el nombre de un archivo subido se usaba tal
cual para armar la ruta en disco**, así que un `../../x.pdf` armado a mano escribía fuera de la carpeta (verificado:
terminó en `proyecto/256/etc/`). Corregido en el backend, con detalle en su `NEXT_STEPS`.

Alcanzables **desde la pantalla**, corregidos acá:
- Cuatro **500**: horas del proyecto ≥ 1.000.000, presupuesto de 2.2 ≥ 10.000 millones, saldo de una materialidad
  específica enorme y nombre de ciclo de más de 150. Topes nuevos en `schemas/limites` (`MAX_HORAS_PRESUPUESTADAS`,
  `MAX_PRESUPUESTO`, `MAX_SALDO_ESPECIFICO`, `MAX_NOMBRE_CICLO`), en los esquemas y en el campo del ciclo.
- **Evaluarse a sí mismo**: `PanelEvaluaciones` ya no lista a quien evalúa.

Decisiones que quedan para el autor (no se tocaron):
- Textos **sin tope en el backend**: descripción, estrategia y comentarios de un riesgo, y los cinco campos de un
  hallazgo aceptan 100.000 caracteres o más. El frontend los corta en 5000; el backend no (sí lo hace en las fases 1
  y 2 desde el 2026-09-21).
- Un hallazgo totalmente vacío se puede crear por API (la pantalla lo impide; está documentado como deliberado).
- 4.1 por API: rango PIE con el mínimo mayor que el máximo, y una materialidad de desempeño mayor que la global. La
  pantalla no deja armar ninguno de los dos.
- Fechas absurdas: un proyecto del año 0001 o que termina en 9999. Ni el backend ni el calendario ponen techo.
- Dos ciclos que solo difieren en mayúsculas o espacios («Compras» y «compras ») conviven; el mismo nombre exacto sí
  se rechaza.
- El contenido de un archivo no se compara con su tipo: un ejecutable declarado como PDF, o HTML declarado como PNG, se
  aceptan. El riesgo es bajo (las descargas llevan `X-Content-Type-Options: nosniff` y se bajan como Blob), pero se
  podría verificar la firma de los primeros bytes.
- La misma cuenta en dos materialidades específicas, el mismo competidor dos veces o la misma aserción repetida se
  aceptan.

Verificado: 881 tests, tipos y lint en verde (`limites.spec` +4); backend 530/530.

### 2026-10-01 — Revisión de entradas: decisiones del autor aplicadas

Decisiones del autor sobre la lista de pendientes de la revisión de entradas:
- **Tope de 5000 en el backend** para los textos libres que no lo tenían: descripción, estrategia y comentarios de un
  riesgo, los cinco campos de un hallazgo, el comentario de una evaluación y el de una observación (`@Size` con
  `Limites.MAX_TEXTO_LARGO`). El comentario de «Observado» tampoco tenía tope en la pantalla: ahora sí.
- **Fechas razonables** (`FechasRazonables` en el backend, `PISO_FECHAS`/`techoFechas`/`DURACION_MAXIMA_ANIOS` en
  `lib/fecha`): ninguna fecha antes del 01/01/2000 ni más de 10 años después de hoy, y un rango —el encargo, el
  trabajo de campo— dura como mucho 5 años. Se aplica al alta y la edición del proyecto y a las cinco fechas de 2.2.
  Los calendarios lo muestran (`topesDeRango`) y los esquemas lo validan. Los números son una propuesta, fáciles de
  cambiar: están en un solo lugar por lado.
- **Ciclos con el mismo nombre sin importar mayúsculas, tildes ni espacios** («Compras», «compras », «Cómpras»):
  `NombreComparable` en el backend (409 que nombra al ciclo existente, también al renombrar) y `nombreComparable` /
  `cicloConElMismoNombre` en `lib/ciclos`, que avisa antes de enviar. El nombre se guarda sin espacios de más.
  Renombrar un ciclo a una variante de sí mismo está permitido.
- **Valores fuera de los rangos PIE: se quedan como están**, a propósito: puede haber casos en que se prefiera otro
  criterio. Lo mismo la materialidad de desempeño respecto de la global.

Siguen abiertos de esa lista: el hallazgo vacío por API, el contenido de un archivo contra su tipo, y las repeticiones
(cuenta específica, competidor, aserción).

Tests: `RangosDeFecha.spec` (actualizado a los topes nuevos, +1), `fecha.spec` (+3), `ciclos.spec` (+3). Verificado:
891 tests, tipos y lint en verde; backend 536/536; contra el servidor real, el año 0001, el 9999, un encargo de 6 años,
« cómpras » junto a «Compras» y un hallazgo de 5001 caracteres responden 400/409.

### 2026-10-01 — B1 de las observaciones del Dr. Mendoza: cambios rápidos ✅

- **«Enfoque de la auditoría» en 2.1** (backend V43, `alcance_objetivo.enfoque_auditoria`): texto libre después del
  alcance, con su ayuda; va al borrador del MPA (sección 2) y al contexto de la IA.
- **4.3: «Estrategia de auditoría»** en vez de «de control», en el diálogo, en el texto de 5.3 y en el prompt de
  procedimientos. El campo de la API sigue siendo `estrategiaControl`.
- **4.3: justificación del nivel de riesgo** (V43, `riesgo.justificacion_nivel`): campo en el diálogo, justo debajo de
  impacto y probabilidad; el borrador del MPA la imprime bajo la matriz («Justificación de la valoración»). La **IA de
  riesgos también la propone** (`justificacion_nivel` en `sad-ucb-ia/app/sugerencias.py`), aparte de su
  `justificacion` de siempre (de dónde sale el riesgo); al aceptar la sugerencia se guarda con el riesgo.
- Tests: `ObservacionesMendoza.spec` (nuevo: rótulos y campos), `SugerenciasRiesgoIa.spec` y `riesgo.spec` (+1 cada
  uno). Verificado: 895 tests, tipos y lint en verde; backend 538/538; servicio de IA 100/100; ensayo 139/139; en el
  navegador, 2.1 y el diálogo de 4.3; y una consulta real a la IA devolvió la justificación del nivel en las cinco
  sugerencias.

**Ojo con la velocidad de la IA.** La consulta real tardó **180 s** (el tope del backend es 240 s): Ollama cargó el
modelo **75 % en la GPU y 25 % en el procesador** (`ollama ps`), porque la GPU de 6 GB no alcanzaba con Brave abierto
usando aceleración por hardware. Eso no es por el cambio. El campo nuevo sí cuesta: la salida pasa de ~600 a ~800
tokens, **unos 15–20 s más** con el modelo entero en la GPU (10–13 tokens por segundo, ver el README del servicio de
IA). Si el tiempo pesa más que la propuesta, se puede sacar `justificacion_nivel` del prompt y dejar el campo a mano. **Antes de una demostración:** cerrar el navegador pesado (o desactivarle la
aceleración por hardware) y reiniciar Ollama, y comprobar con `ollama ps` que diga 100 % GPU.

**Para B4:** el canvas de mockups original tenía una pantalla **«Gestión de preguntas CI» (Figura 28)**, retirada en su
momento porque no tenía backend (`GUIA_FRONTEND.md`). El pedido del cuestionario la revive: es el punto de partida del
diseño.

### 2026-10-02 — B2 de las observaciones del Dr. Mendoza: el estilo «Marcado» ✅

**Diagnóstico medido** (para no quedar en «está mal en algo»):
1. **Los campos de solo lectura casi no se leían.** En una sub-fase revisada o aprobada, o en la vista del
   administrador, PrimeVue los pinta como deshabilitados: texto #657789 sobre #D3DCE5 en claro y #8A9BAD sobre
   #374656 en oscuro, ~3,2:1. La auditoría de contraste no lo marcaba porque WCAG exime a los controles
   deshabilitados, pero un revisor —como el doctor— pasa la mayor parte del tiempo leyendo ahí. Lo más probable
   detrás de «las letras apenas se ven».
2. **Poca jerarquía («plano»):** tarjetas blancas sobre un fondo casi igual, bordes finos, títulos de tarjeta en
   peso normal, ayudas de 12 px y casi nada de color fuera de los botones.

**Cómo se eligió.** Dos variantes conmutables en vivo con un selector de desarrollo (A «Nítida», la misma cara más
pulida; B «Marcada», el cambio se nota), con capturas antes/A/B de tres pantallas y las auditorías de contraste,
visual y movimiento sobre cada una. El autor eligió **B, «de lejos»**, y pidió ampliarla. El selector y la variante A
se borraron.

**Qué quedó:**
- `assets/theme.ts`: campos **rellenos** (fondo gris 50, borde 300), **solo lectura legible** (gris 800 sobre 100 en
  claro, ~12:1; gris 100 sobre 900 en oscuro), texto de ejemplo un escalón más oscuro, naranja 800 en «Observado».
- `assets/main.css`: texto a **17 px de base** (`html { font-size: 106.25% }`), `text-xs` a 13 px y la utilidad
  **`texto-secundario`** (gris 700 / 300), que reemplazó al par `text-surface-600 dark:text-surface-400` en sus 200
  usos.
- `assets/estilo-marca.css` (nuevo, sin capa a propósito): velo azul arriba de la página (`.fondo-app`), tarjetas con
  filo superior azul y sombra, títulos de tarjeta y de sección en azul y negrita, encabezados de tabla en azul, halo
  al enfocar un campo y la etiqueta en el color de la marca, avisos y tarjetas que entran deslizándose (escalonadas),
  botones que se hunden, botón principal con volumen.
- `PageHeader`: título de página grande (26 px), en negrita y en azul; la barra amarilla más gruesa.
- **Ampliación** (pedido del autor): el encabezado de la sub-fase lleva el **filo en el color de su estado** (gris
  por iniciar, celeste en proceso, naranja preparado, rojo observado, azul revisado, verde aprobado); los **diálogos**
  tienen una banda azul en el encabezado; los **estados vacíos** muestran el ícono en un círculo de la marca; la
  barra de arriba tiene sombra.
- Dos observaciones del autor durante la revisión: el «SAD-» del inicio de sesión en claro **no se veía** (un `h1`
  global de la variante lo pintaba de azul sobre el degradado: el título ahora va en `PageHeader`, nunca en un
  selector de elemento), y en oscuro **el velo y la barra se leían como una pieza** (el mismo azul): la barra pasó a
  un azul casi negro (`.barra-app`) y el velo arranca más claro debajo.

**Verificado:** 895 tests, tipos y lint en verde; las **cuatro auditorías en cero** sobre las 24 pantallas
(contraste, visual a 390 y 1440 px en los dos temas, teclado y movimiento — este último marcó una vez un indicador de
4.2 a mitad de su transición de entrada; en la repetición, cero). Capturas antes/después en
`%TEMP%\sad-ucb-auditorias\b2\` (fuera del repo).

### 2026-10-02 — B2 ampliado: campos vivos, sin autocompletado y notificaciones con autor

Pedidos del autor tras ver el estilo «Marcado»: que resalten más las etiquetas de los campos, textareas «más
animados o vivos» (con libertad para proponer), que el navegador no recuerde lo escrito en los campos, bloques blancos
en notificaciones y ver quién hizo cada acción.

- **Etiquetas:** la utilidad `etiqueta-campo` (`main.css`) reemplazó a la clase repetida en los 20 formularios y 7
  etiquetas sueltas: un poco más grande, en negrita y en el azul de la marca, con un **marcador** a la izquierda que
  se vuelve amarillo y crece al entrar al campo (`estilo-marca.css`).
- **Campos vivos** (`estilo-marca.css`): un **subrayado** de la marca crece desde el centro al enfocar (imagen de
  fondo: un textarea no admite `::after`); el borde se tiñe al pasar por encima (token `hoverBorderColor`); el campo
  **vacío** conserva el fondo teñido y el **lleno** pasa a blanco (`p-filled`); un campo con error **tiembla** una vez
  y su halo es rojo; la casilla que se marca hace un leve rebote; el «+» de «Agregar» gira al pasar por encima.
- **Contador de caracteres** (`lib/contadorTextareas.ts`, instalado en `main.ts`): al escribir en un textarea aparece
  en su esquina «1.234 / 5.000»; naranja al 90 % y rojo al llegar. El tope sale del `maxlength` o, si no hay, de
  `MAX_TEXTO_LARGO`. Elemento propio, fijo y fuera del árbol de Vue; solo visual (`aria-hidden`).
- **Aviso de cambios sin guardar** (`BarraCambiosSinGuardar`, en `FaseView`): una píldora flotante abajo a la derecha
  aparece apenas se escribe algo en la sub-fase y guarda **todos** sus formularios con un clic, con el registro de
  `useCambiosSinGuardar` (que ahora es reactivo: `shallowReactive`).
- **Sin autocompletado del navegador** (`lib/sinAutocompletado.ts`): todo campo que no declare su `autocomplete` queda
  en `off` apenas aparece en la página, así el navegador no guarda ni sugiere razones sociales, montos, etc. Se
  respetan los que lo declaran (correo y contraseñas del inicio de sesión, registro y cambio de contraseña) y nunca se
  tocan los de tipo `password`. Lo que el navegador ya guardó se borra desde su configuración (en Edge: Privacidad →
  Borrar datos de exploración → Datos de autorrelleno de formularios).
- **Notificaciones:** cada una es un **bloque blanco** con sombra (la lista sin fondo se perdía sobre el velo), las no
  leídas con filo azul, y con **quién hizo la acción**: iniciales en un círculo y el nombre junto a la fecha, también
  en la tarjeta del panel y en la campana. Backend V44: `notificacion.actor_id`, que pone `NotificacionService` con el
  usuario de la sesión (sin tocar a quienes notifican); las anteriores muestran la campana, sin autor.
- `main.css`: transición `subir`; con `prefers-reduced-motion` también se anulan los retrasos de animación.

Tests: `contadorTextareas.spec` (7), `sinAutocompletado.spec` (4), `BarraCambiosSinGuardar.spec` (4),
`NotificacionesRecientes.spec` (2) y `inicialesDe` (+2). Verificado: 914 tests, tipos y lint en verde; backend
539/539; en el navegador, el contador, el aviso flotante (en claro y oscuro) y las notificaciones con autor.

### 2026-10-02 — «Maquillaje» antes de volver a mostrar el sistema

Pedido del autor: «que se vea lo más maquillado posible antes de que se lo tengamos que volver a mostrar, y evitar
casi en su totalidad la posibilidad de que diga lo mismo. Por muy cherrypicking que sea». Son detalles de
terminación: no cambian qué se puede hacer ni dónde está cada cosa. Los estilos nuevos van al final de
`estilo-marca.css`, con las mismas reglas (sin selectores de elemento sueltos, movimiento ≤ 300 ms, nada sin fin).

- **Marca propia** (`components/MarcaSad.vue`): un documento con un visto amarillo, en un vidrio translúcido sobre
  azul o en un cuadro azul (`solida`). Va en la barra de arriba, en el menú del celular, en el inicio de sesión y en
  la 404; la misma figura es el **ícono de la pestaña** (`public/favicon.svg`, antes un cuadro celeste con «SA»).
- **Inicio de sesión y registro** (`BlankLayout`): en pantallas anchas, dos mitades: a la izquierda la marca, una
  frase y tres puntos de lo que hace el sistema (cinco fases, tres firmas, IA con justificación); a la derecha el
  formulario, con filo amarillo, sombra profunda y dos aros concéntricos detrás. En un celular, como antes.
- **Panel:** saludo según la hora de Bolivia con el día («Buenas tardes, Ana · viernes, 2 de octubre»,
  `lib/saludo.ts`); **un indicador por estado** (número grande, ícono y el color de su etiqueta) que lleva a la lista
  ya filtrada (`/proyectos?estado=EN_REVISION`; la lista lee y mantiene ese parámetro); los proyectos recientes con
  entidad, período, avance y estado. `api/dashboard.ts` usa el `ProyectoListItem` completo, que es lo que el backend
  ya mandaba.
- **Firmas de la sub-fase como pasos** (`EncabezadoFase`): tres círculos unidos por una línea; la firma dada lleva un
  visto y pinta su tramo, y al aprobarse las tres pasan a verde. Fecha y hora en dos renglones (`formatearHora`, nuevo
  en `lib/fecha`): en uno, el «p. m.» se partía.
- **Lista de proyectos:** los avisos del equipo pasaron de una frase por renglón a **etiquetas cortas** («Sin socio»,
  «Sin revisor», «Sin gerente ni supervisor») con la frase entera al pasar el mouse y para el lector de pantalla
  (`avisosDelEquipoConRotulo` en `lib/proyectos`); el detalle del proyecto la sigue mostrando entera. Arreglo de paso:
  los dos filtros se veían **vacíos** (PrimeVue no muestra la opción de valor `null`): ahora dicen «Todos los períodos»
  y «Todos los estados».
- **Detalle del proyecto:** el número de cada fase en un cuadro, el código de cada sub-fase en una píldora, los datos
  del encargo con ícono y el valor más marcado, y un ícono en el título de las tarjetas principales (`titulo-icono`,
  también en el panel).
- **En todo el sistema:** tablas como bloques redondeados con sombra (y desplazamiento propio si no entran); avisos
  flotantes blancos con el filo y el ícono del color del aviso, debajo de la barra (tapaban la campana) y a lo ancho
  en un celular (se salían por la izquierda); fondo desenfocado detrás de los diálogos; etiquetas de estado con un filo
  de su color; barras de avance en degradado; botón principal con un brillo arriba; texto seleccionado en amarillo; un
  pie discreto con el nombre del sistema y de la universidad.
- **Perfil:** iniciales grandes en el círculo amarillo, nombre y correo arriba; el rol dice «Administrador» o
  «Usuario» en vez del valor crudo. **Diccionario:** el tipo de entrada en un cuadro de color y el número de cada
  sección en una píldora. **404:** con la marca, el fondo de la app y una frase que orienta.
- **Arreglo que encontró la auditoría visual:** en un celular, el texto de cada entrada del diccionario quedaba en una
  columna de una letra de ancho (los botones no le dejaban lugar). Ahora los botones bajan a su propio renglón.

Tests: `saludo.spec` (4), `formatearHora` (+2) y el rótulo corto de los avisos (+1). Verificado: 921 tests, tipos y
lint en verde; las **cuatro auditorías en cero** (contraste, visual a 390 y 1440 px en los dos temas, teclado y
movimiento) y el ensayo de punta a punta **139/139**. Capturas en `%TEMP%\sad-ucb-auditorias\maq\` (fuera del repo).

### 2026-10-02 (noche) — Diccionario como biblioteca, animaciones, búsqueda rápida y un arreglo de la CI

Pedidos del autor: «funciones/animaciones/alertas/transiciones/figuras que se vean llamativas […] aunque sean de otras
librerías de Vue, siempre que sean compatibles», y «el diccionario sí se podría ver mucho mejor, aun si tienes que
reestructurarlo por completo».

**Arreglo: la integración continua falló** en `fecha.spec` («No puede ser anterior al 31/12/1999» en vez de
«01/01/2000»). `formatearFecha` pasaba **todo** `Date` por la zona de Bolivia, como a un instante; pero los `Date` del
sistema son fechas de calendario (medianoche local: el `DatePicker`, `hoy()`, el piso y el techo de las fechas). La CI
corre en UTC, donde esa medianoche son las 20:00 del día anterior en La Paz; en la máquina del autor pasaba porque ya
está en hora boliviana. Ahora un `Date` se muestra con sus componentes locales; los instantes siguen llegando como texto
ISO y se siguen convirtiendo. El defecto afectaba a cualquier navegador al este de La Paz. **Para ver la suite como la
ve la CI: `TZ=UTC npx vitest run`** (se corrió así y con La Paz, Tokio y Los Ángeles).

- **Diccionario rediseñado** (`DiccionarioView`, `TarjetaDocumento`): bloque de búsqueda con filtros en píldoras con
  conteo (Todo · Documentos · Videos · Los usa la IA; los conteos siguen a la búsqueda), accesos «Ir a» cada sección y
  las entradas como **tarjetas en cuadrícula** (1/2/3 columnas) con ícono por tipo, lo buscado **resaltado** en
  amarillo (sin `v-html`: `partirPorCoincidencia`), acciones en un pie y, en los videos, una **portada** propia
  (degradado violeta→azul con el botón de reproducir y el sitio de origen; no se pide nada a YouTube). Ahora se trae el
  catálogo entero y se filtra en el cliente (`filtrarDiccionario`, `contarPorVista`, `usadoPorIa`,
  `proveedorDeVideo`).
- **Confeti al aprobar una sub-fase** (`lib/celebrar.ts`, librería `canvas-confetti`, cargada recién al usarse, con
  los colores de la UCB). Es la firma final y sin vuelta atrás: el único momento que se celebra.
- **Cambio de tema con revelado circular** (`useTema`): el tema nuevo se abre como un círculo desde el botón del sol y
  la luna (View Transitions API, 300 ms). Sin soporte o con `prefers-reduced-motion`, cambio directo.
- **La campana se sacude** cuando el contador del servidor sube respecto de su lectura anterior
  (`useAlLlegarNotificacion`); no en la primera carga ni al leer.
- **Números que cuentan** (`NumeroAnimado`, `lib/animacion.ts`) en los indicadores del panel y en el anillo del
  proyecto. El valor final va en texto oculto para el lector de pantalla.
- **Anillo de avance** del proyecto (`AnilloAvance`, arriba de las fases en el detalle): un tramo por estado de
  sub-fase en los colores del filo de cada una, el % aprobado en el centro y la leyenda en píldoras
  (`tramosDeAvance` en `lib/proyectos`).
- **Espera de la IA** (`EsperaIa`, en las dos ventanas de sugerencias): ícono de la IA, cronómetro en «42 s» / «1:05»
  (`formatearDuracion`) y lo que el sistema hace de verdad en cada consulta —enmascarar el contexto, buscar en las
  normas del diccionario, redactar—, sin un avance inventado.
- **Búsqueda rápida con Ctrl+K** (⌘K en Mac; también el botón «Buscar…» de la barra, o la lupa en un celular):
  `BusquedaRapida` salta a una página o a un proyecto (`GET /proyectos?q=`; sin texto, los recientes), con flechas,
  Enter y Escape. Es un combobox según WAI-ARIA (`aria-activedescendant`); la prueba de invariantes de formulario
  admite esa única excepción a «nada clicable fuera del teclado» (las opciones no llevan foco propio a propósito), y
  la auditoría de teclado ahora también revisa esta ventana.

**Excepciones al techo de 300 ms, a propósito y documentadas:** el confeti y los números que cuentan (700 ms). Los dos
son decorativos, no bloquean nada y no aparecen con `prefers-reduced-motion`.

`npm audit` (2 altas, avisadas al instalar la librería del confeti): `brace-expansion` (vía ESLint) y `undici` (vía
jsdom), solo de desarrollo, no llegan al build. Arregladas con `npm audit fix` dentro de los rangos permitidos.

Tests nuevos: `diccionarioVista.spec` (5), `animacion.spec` (2), `busquedaRapida.spec` (3), `tramosDeAvance` (+1),
`formatearDuracion` (+2), `formatearHora`/`formatearFecha` con `Date` (+1) y la campana que se sacude (+1).

### 2026-10-02 (noche, 2) — Población y muestra fáciles de recorrer, hallazgos en fichas, confirmaciones más angostas

Pedidos del autor: «mejorar la vista de la población seleccionada en el muestreo, que sea más fácil moverse en este,
agregando tal vez buscar por número de registro, y que se vea mejor»; «tunear un poquito la forma en que se presentan
los hallazgos ya guardados»; y que los «¿Seguro que quieres…?» no ocupen todo el ancho en computador.

- **Población del muestreo** (`MuestreoPoblacion`, paso 1 de 4.2): una barra con **búsqueda** (n.º de registro,
  código o descripción, con lo encontrado resaltado), **«Ir al registro N»** —salta a la página donde está, en su
  contexto, y trae la fila a la vista con un filo azul; la página sale de una cuenta porque el n.º va de 1 a N sin
  huecos (`paginaDelRegistro`)—, **solo partidas específicas** (con su conteo) y **orden por importe**. Lo hace el
  backend (nuevo: `buscar`, `soloPartidas`, `orden` en `GET /muestreos/{id}/poblacion`, y `partidasEspecificas` en
  la respuesta). La tabla: 20/50/100 por página, «1–20 de 40», encabezado fijo al desplazarse, filas alternadas, el
  n.º de registro en una píldora y las partidas específicas con un filo amarillo. Es parte de **B6** («filtros y orden
  en la población»); queda filtrar por cualquier columna del Excel, si se pide.
- **Resultado del sorteo** (`MuestreoResultado`, paso 3): los parámetros en fichas —la **semilla con un botón para
  copiarla** al papel de trabajo, el tamaño, el rango y el **importe de los registros seleccionados** (diseño de la
  muestra, no evaluación de resultados)—, búsqueda, filtro por tipo (toda la muestra / sorteados / partidas
  específicas, con conteos) y orden por n.º de registro o importe. En el navegador: la muestra ya está entera en
  memoria (`filtrarMuestra`, `sumaDeImporte`).
- **Hallazgos** (`PanelHallazgos`): cada uno es una ficha con su **número** (por orden de creación, estable al borrar
  otro), un **titular** (la primera línea de la condición), una barrita con cuántos de los **cinco atributos** tiene y
  cuáles faltan, y los atributos en pares con su ícono y color —condición y criterio («lo que es» frente a «lo que
  debería ser»), causa y efecto— y la recomendación destacada al final (`lib/hallazgos.ts`).
- **Confirmaciones** (`App.vue`): 30 rem de ancho en computador y 94 % en un celular. Antes un mensaje largo las
  estiraba hasta los bordes.
- La utilidad para resaltar coincidencias pasó a `lib/resaltado.ts` (la usan el diccionario y las dos tablas); la
  píldora de filtro con conteo pasó a llamarse `filtro-pildora`. En la barra del celular, «SAD-UCB» ya no se parte en
  dos con la lupa nueva.

Backend: `OrdenPoblacion`, `PoblacionElementoRepository.buscar` (sin parámetros nulos, que PostgreSQL no sabe tipar;
`LIKE` con `ESCAPE '!'`) y 5 tests nuevos en `MuestreoControllerTest`. Frontend: `MuestreoPoblacionNavegacion.spec`
(3), `MuestreoResultado.spec` (+3), `hallazgos.spec` (4), `paginaDelRegistro`, `filtrarMuestra` y `sumaDeImporte`.
Verificado: frontend 951 tests (en hora de La Paz y en UTC), tipos, lint y build; backend 544 tests.

### 2026-10-02 (noche, 3) — Orden y filtros por cualquier columna de la población (B6)

Pedido del autor: «el sorting y filtros en la población importada en muestreo». Es el resto del punto de B6 del Dr.
Mendoza («filtrar y ordenar la población»); la búsqueda y «Ir al registro» ya estaban.

- **Orden** (`MuestreoPoblacion`): clic en cualquier encabezado —el n.º de registro o cualquier columna del Excel—
  ordena en el servidor; el segundo invierte y el tercero vuelve al n.º de registro (`removable-sort`). Las columnas
  numéricas se ordenan como números y las de texto como texto; las celdas vacías van al final. El selector «Importe: de
  mayor a menor» de la tanda anterior se quitó: el encabezado lo cubre para todas las columnas.
- **Filtros por columna** (`EditorFiltrosPoblacion`, botón «Filtrar por columna»): una fila por condición —columna,
  condición, valor—, todas combinadas con Y, hasta 10. En una columna numérica, mayor o igual, menor o igual, igual,
  mayor o menor, con un número (dos sobre la misma columna arman un rango, el caso típico de un estrato de importes); en
  una de texto, contiene, empieza con, es igual o no contiene. Se aplican con «Aplicar» (o Enter), no tecla por tecla, y
  una fila a medio llenar se avisa en vez de aplicarse en silencio.
- **Lo aplicado, a la vista:** cada filtro y el orden en una etiqueta («Valor total ≥ 100.000», «Descripción contiene
  «artículo 3»», «Valor total, de mayor a menor») que se quita con un clic; «Limpiar» deshace todo, y «X de Y registros
  coinciden» cuenta lo filtrado. «Ir al registro» limpia los filtros antes de saltar.
- **Qué columnas son numéricas:** lo dice el backend (`columnasNumericas`, V45) y no la pantalla, que solo ve una
  página. `columnasDeLaPoblacion` lleva `numerica`; reglas de la pantalla en `lib/filtrosPoblacion.ts`.
- `getPoblacion` manda cada filtro como `filtro=columna:modo:valor` repetido y sin corchetes (`paramsSerializer:
  { indexes: null }`, solo cuando hay filtros): con los corchetes de axios, Spring no reconoce el parámetro.

Tests: `filtrosPoblacion.spec` (5), `EditorFiltrosPoblacion.spec` (5), `MuestreoPoblacionNavegacion.spec` (+2) y la
serialización en `api/muestreo.spec` (+1). Verificado en el navegador, manejado como un usuario (clics y teclado
reales): «Valor total ≥ 100.000» y «Descripción contiene «artículo 3»», ordenado por «Valor total» de mayor a menor,
dejan los registros 32, 31 y 30 de 40. Frontend 964 tests (en hora de La Paz y en UTC), tipos, lint y build; backend
553 tests.

### 2026-10-04 — Pantallas de archivos y cálculo de materialidad, más lindas

Pedidos del autor: «mejorar un poco el aspecto de todas las pantallas que involucran subida y gestión de archivos
cargados, como “documentos de respaldo” o “estados financieros”» y, si se podía, «la pantalla de cálculo de
materialidad más linda a la vista». Solo presentación: no cambia qué se puede hacer ni ningún cálculo.

**Archivos** — tres piezas nuevas en `components/archivos/`, usadas en todas las pantallas que cargan archivos:
- `IconoArchivo`: el ícono por tipo —rojo PDF, azul Word, verde Excel, violeta imagen— con la extensión en una
  etiqueta (`lib/archivos.ts`: `tipoDeArchivo` por la extensión o, si no, por el MIME).
- `ZonaSubida`: una zona para **arrastrar y soltar** o pulsar y elegir, que dice qué se acepta y cuánto puede pesar.
  Es un `<button>` (teclado como antes) y solo entrega el archivo: lo que se suelta pasa por la misma validación que lo
  que se elige, en cada pantalla (`recibirArchivo`).
- `ArchivoItem`: la fila de un archivo —ícono, nombre, descripción y «tamaño · quién · cuándo»— con las acciones en un
  slot.

Dónde: `SubidaEvidencias` (los documentos de respaldo de las 12 sub-fases, los estados financieros de 4.1, el análisis
de riesgo de 4.3 y los programas de 5.3; con el número de archivos y «2 archivos · 109 KB» en el título),
`EvidenciasPorCiclo` (3.1 y 3.2: una zona por ciclo y el filo del ciclo en el color de su estado),
`DialogoSubirArchivo` (el archivo elegido con su ícono grande y su tipo), `VersionesArchivo` (el historial como línea
de tiempo, la vigente en verde), `MpaPanel` (las versiones finales de 5.2), la carga de la población de 4.2 y el alta
del diccionario.

**Materialidad** (`MaterialidadForm`):
- Arriba, un **resumen en vivo** con las tres cifras que salen de la pantalla: la global (la redondeada si la hay, y
  si no la calculada, la misma regla de los cálculos), la de desempeño con qué parte de la global es y una barrita, y
  cuántas cuentas tienen materialidad específica.
- Los tres pasos **numerados**, como las fases del proyecto; «Empresa PIE» en un recuadro que se marca; las bases
  habituales en **píldoras**, con la que coincide con lo escrito marcada; en la tabla de rangos, la columna y la fila
  que aplican resaltadas.
- El **valor calculado** destacado, con su fórmula al lado y el **criterio mínimo–máximo como una barra** con la marca
  donde cae el redondeo (naranja y pegada al borde si queda fuera; `BarraCriterio`, `posicionEnCriterio` en
  `lib/materialidad`); el monto de cada cuenta específica en una píldora.

Tests: `archivos.spec` (4), `ZonaSubida.spec` (4) y `posicionEnCriterio` (+3). Verificado en el navegador en los dos
temas, también **soltando un archivo de verdad** en la zona (abre el diálogo de subida con el archivo). Frontend
977 tests (en hora de La Paz y en UTC), tipos, lint y build.

**Nuevo proyecto** (`ProyectoNuevoView`, pedido del autor: «que ocupe mejor el espacio libre en computadores»): era
una columna de 48 rem que dejaba vacía la mitad de la pantalla. En una pantalla ancha ahora son dos columnas: a la
izquierda los datos del encargo y el equipo; a la derecha, fijos al desplazarse, el período académico y **«Así
queda»**, un resumen en vivo del proyecto (nombre, entidad, período, fechas con su duración —`duracionEntre` en
`lib/fecha`, «9 meses», «1 año y 2 meses»—, horas, moneda, rol, equipo), la lista de lo obligatorio que falta y el
botón «Crear proyecto» siempre a la vista. En un celular, una columna como antes; el rótulo «Tu rol en este proyecto»
ya no se aprieta contra su ayuda.

**Arreglos que encontraron las auditorías** al medir estas pantallas con contenido (el proyecto de prueba ahora lleva
archivos, un ciclo, hallazgos y una materialidad completa): la columna que no aplica en la tabla de rangos de la
materialidad quedaba en 4,42:1 sobre el fondo nuevo (pasó a `texto-secundario`); la extensión del ícono de archivo
medía 9,4 px (ahora 11, el mínimo); y el enlace «Ver en 3.2 Flujogramas» de cada ciclo medía 21 px de alto —venía de
antes, pero el proyecto de prueba no tenía ciclos y nunca se había medido— (ahora 24 px de blanco de clic).

### 2026-10-04 (tarde) — Las fichas de texto de 1.1 a 2.2, por apartados

Pedido del autor: «que las pantallas que solo tienen campos de texto se vean más llamativas» —es donde el Dr. Mendoza
dijo que se veía «muy plano»—, la 2.2 con un toque más liviano. Antes eran una etiqueta, un cuadro y una ayuda debajo,
todos iguales y uno tras otro, a lo ancho de la pantalla.

- **Cada campo es un apartado** (`components/ficha/ApartadoFicha`): un recuadro con su ícono, el título (que sigue
  siendo el `<label>` del campo), la ayuda **antes** del cuadro y su estado. El ícono se rellena cuando el apartado
  tiene contenido; el filo izquierdo es gris, de la marca o amarillo (donde se está escribiendo).
- **Completo lo marca una persona, con un botón** («Marcar como completo» al pie de cada apartado). Hubo dos
  intentos antes, los dos rechazados por el autor: con la primera letra, y al salir del campo —«puede pasar que lo
  quieran cambiar luego, y se olviden porque el sistema lo marca como completado»—. Los estados son «Por completar»
  (vacío), **«En redacción»** (con texto y sin marcar; tres puntos que se mueven mientras el foco está adentro) y
  «Completo». La marca se guarda en el backend (**V46**, `/fases/{id}/apartados`) con **quién y cuándo** —el pie lo
  dice: «Marcado completo por Ana Quispe · 04/10/2026, 21:01»— y con una **huella del contenido** (`huellaDe` en
  `lib/ficha`): si alguien lo cambia después, vuelve solo a «En redacción», con el aviso «Cambió desde que Ana
  Quispe lo marcó completo» y el botón «Marcar de nuevo». «Reabrir» quita la marca. Marcar **guarda antes** el
  formulario si tiene cambios: lo marcado es lo guardado. Todo está en `useFichaPorApartados`.
- **Al marcarlo, lo celebra**: un destello verde alrededor, el ícono que salta, ocho chispas y la marca de «Completo»
  que se dibuja (600 ms, la misma excepción documentada que el confeti de aprobar). **Al marcar el último apartado,
  confeti desde el anillo del índice** (`celebrarDesde` en `lib/celebrar`, más chico que el de aprobar). Cargar una
  ficha ya completa no celebra nada.
- **Un índice al costado** en pantallas anchas (`IndiceFicha`): un anillo con «4 de 6 apartados completos» y la lista
  de apartados —elegir uno lleva a su campo con el foco puesto—, fijo al desplazarse. En un celular, una barra de
  avance por segmentos arriba del formulario.
- En una pantalla ancha, las **parejas lado a lado**: los dos marcos de 1.1 (los que se confunden), propiedad y
  clientes en 1.2, alcance y enfoque en 2.1. El **objetivo principal** de 2.1 va destacado; los objetivos, las
  sucursales y los competidores llevan su número en un círculo, y el equipo del encargo, las iniciales de cada uno.
- **2.2** (sin estados ni índice): presupuesto, fechas del encargo, trabajo de campo y reunión de cierre en
  apartados, cada rango con **su duración** («7 meses y 29 días»); un **cronograma** que dibuja el encargo y el
  trabajo de campo como barras y la reunión como una marca, sobre una regla de meses (`CronogramaEncargo`,
  `lib/cronograma`; solo muestra, no valida que encajen: decisión del 2026-09-22); los **entregables** como tarjetas
  que se marcan.
- **Ayudas más breves y sin ejemplos** (pedido del autor): una frase cada una. Los dos marcos de 1.1 siguen
  nombrándose entre sí, que es lo que evita confundirlos.

**Las rúbricas de 4.1 y 4.3, con flecha.** La de 4.1 había perdido el triángulo del navegador al pasar a `flex`; ahora
las dos llevan una flecha en un círculo que gira al abrir (`rubrica-plegable`, `chevron-desplegable`). La de 4.3
pasó al mismo recuadro, con los niveles Bajo / Moderado / Alto en píldoras de los colores de la matriz; en un
celular, sus tablas se desplazan dentro del recuadro. Las auditorías ahora **abren** las dos rúbricas
(`ABRIR_RUBRICAS` en `pantallas.mjs`): plegadas no se medían, y así salió el desborde de 51 px de la tabla de 4.3 en
un celular, ya arreglado.

**Un 500 del backend que salió de paso:** volver a guardar la 2.2 con los mismos entregables marcados fallaba (el
reemplazo de la lista chocaba con su restricción única; detalle en el `NEXT_STEPS.md` del backend). Cualquiera que
guardara la 2.2 dos veces lo habría visto. Arreglado con su test de regresión.

Tests nuevos: `ficha.spec` (7), `cronograma.spec` (5), `FichasPorApartados.spec` (16: escribir y salir no completa,
marcar guarda antes, la huella de lo escrito, cambiar lo vuelve a «En redacción» con el aviso, volver al texto
marcado lo completa otra vez, reabrir, bloqueada sin botones, la celebración que se va sola). Backend V46 con 9
tests y la regresión de la 2.2: **563**. Las auditorías corren con el proyecto de prueba lleno (el script
`fichas_prueba` de la carpeta temporal carga 2.1, 2.2 y tres marcas: dos vigentes y una que ya no coincide).
