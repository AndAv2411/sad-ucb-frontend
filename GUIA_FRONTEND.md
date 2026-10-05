# Guía de endpoints para el frontend — SAD-UCB

> **Para qué sirve este documento.** Mapea cada pantalla del [canvas de mockups](https://claude.ai/code/artifact/7b2bafde-03d7-4a13-a6b7-8e58d14eec11) (22 pantallas, corregidas y anotadas contra el backend real) a los endpoints exactos que necesita: cuándo se llaman, con qué datos, qué devuelven, qué rol hace falta, y qué errores hay que manejar. Es un complemento de `HANDOFF.md` (contexto de dominio completo) y `PARA_FRONTEND_CLAUDE.md` (bootstrap del repo) — este archivo va al detalle pantalla por pantalla.
>
> **Fuente de verdad real:** siempre `GET /v3/api-docs` (OpenAPI generado del código) o `/swagger-ui.html` con la app corriendo **en el perfil `dev`** (fuera de dev están apagados desde el 2026-09-22 y dan 404). Este documento se armó leyendo los DTOs, controllers y validaciones reales, última vez actualizado el 2026-09-07 — si algo no calza, el código manda.
>
> Las pantallas están numeradas como en el canvas (Figura 13 a Figura 34, más la adenda de invitaciones). La Figura 26 (Flujogramas) no tenía número en el documento de tesis original; la Figura 28 (Gestión de preguntas CI) quedó retirada — no tiene backend.
>
> **Este archivo es una copia sincronizada de `GUIA_ENDPOINTS_FRONTEND.md` en el repo del backend** (`sad-ucb-backend`) — cuando el backend cambia un contrato, ese es el archivo que se actualiza primero; este se vuelve a copiar completo, no se parchea a mano.

---

## 1. Convenciones generales

### Base URL y versión
Local: `http://localhost:8080`. Todo bajo `/api/v1/...` salvo los endpoints públicos de auth, que también van bajo `/api/v1/auth/...`.

### Autenticación
- Todos los endpoints salvo `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh` requieren el header `Authorization: Bearer <accessToken>`.
- **Access token:** 30 minutos. **Refresh token:** 7 días, **con rotación** — cada `POST /auth/refresh` invalida el refresh token que se mandó y devuelve un par nuevo. Reusar un refresh token ya canjeado responde 401. Guardar siempre el par nuevo, descartar el viejo.
- `POST /auth/logout` revoca el access token actual **y el refresh token de su mismo par** (requiere el header). Los dos responden 401 después de esto. **[2026-09-21]** Hasta esa fecha revocaba solo el access, y el refresh seguía canjeable durante sus siete días — cerrar sesión no cerraba la sesión. **El frontend no cambió**: no hay que mandar el refresh token, el servidor sabe cuál es el de ese par. Ojo con el alcance: cierra solo la sesión de **ese** dispositivo, no las que la persona tenga abiertas en otros.
- No hay endpoint de "olvidé mi contraseña" **autogestionado** — el sistema no manda correos. Lo que hay desde el 2026-09-20 es que un ADMINISTRADOR restablezca la de otra persona (`POST /usuarios/{id}/resetear-password`, Figura 27).
- **⚠️ Contraseña temporal: afecta a TODA la API, no solo a una pantalla.** Cuando a alguien le restablecen la contraseña, su cuenta queda marcada y el backend le responde **403 a todo** salvo `GET /auth/me`, `POST /auth/cambiar-password` y `POST /auth/logout`, hasta que defina una propia. Ese 403 llega con `title: "Contraseña temporal"`, a propósito **distinto** del 403 de permisos (`title: "Acceso denegado"`), y hay que distinguirlos porque significan lo contrario: "no tienes permiso" es un callejón, este es un desvío con salida y la sesión es **válida** (hace falta que lo sea para poder definir la contraseña). Si se tratara como sesión inválida, el candado expulsaría al usuario en vez de mandarlo a definirla — por eso `lib/errores.ts` tiene `esContrasenaTemporalPendiente()` y `sesionRechazada()` lo excluye. En la práctica el frontend no llega a comerse ese 403: `GET /auth/me` trae `passwordTemporal: boolean` y el guard del router redirige a `/definir-password` antes.

### Formato de errores
Siempre [RFC 7807](https://www.rfc-editor.org/rfc/rfc7807) `ProblemDetail`, nunca un shape de error propio:
```json
{ "status": 409, "title": "Miembro duplicado", "detail": "El usuario 27 ya es miembro del proyecto 18", "instance": "/api/v1/proyectos/18/miembros" }
```
Mostrar `detail` al usuario suele ser suficiente — ya viene en español y explica el caso puntual. **[2026-09-21]** Eso vale también para los errores de validación (`title: "Error de validación"`), que los genera Bean Validation: hasta esa fecha su idioma lo elegía el header `Accept-Language` de quien llamaba, así que un navegador en inglés recibía "size must be between 0 and 200". Ahora está fijado en español del lado del servidor.

Y desde la misma fecha, **pasarse del largo de una columna en las fases 1 y 2 devuelve 400 y no 500**: a esos DTO del backend les faltaba `@Size`. El `detail` nombra el campo. Los topes de `src/schemas/limites.ts` siguen haciendo falta —avisan mientras se escribe, no después de pulsar Guardar— pero ya no son la única defensa.

**[2026-10-01] Revisión de entradas.** Se probaron ~90 casos que por contexto no deberían ser posibles. Ahora
responden **400 nombrando el campo** (antes se aceptaban o daban 500):
- Montos con el tope de su columna: `horasPresupuestadas` ≤ 999.999,99 (proyecto), `presupuesto` de 2.2 entre 0 y
  9.999.999.999,99, `saldo` de una materialidad específica ≤ 99.999.999.999.999,99. Nombre de un ciclo ≤ 150 y su
  descripción ≤ 5000.
- Un muestreo solo se crea en la 4.2 y un riesgo solo en la 4.3 (el programa ya exigía la 5.3).
- `filaHeader` de la población empieza en 1.
- El alta de un proyecto con el mismo miembro dos veces (antes 500).
- Evaluaciones: solo a miembros del proyecto, y nadie se pone nota a sí mismo (la pantalla ya no se ofrece a sí misma).
- `POST /evidencias` no acepta los contextos con flujo propio: `POBLACION_MUESTREO`, `MPA_BORRADOR` y `MPA_FINAL`.
- El nombre de un archivo subido se guarda **solo con su último segmento** (sin carpetas) y recortado a 200
  caracteres conservando la extensión: un `../../x.pdf` armado a mano escribía fuera de la carpeta de la sub-fase.

**[2026-10-01] Fechas, textos y ciclos.** Las fechas del proyecto y de 2.2 van del 01/01/2000 a diez años desde hoy,
y un rango no dura más de cinco años: si no, 400 `title: "Fechas inválidas"` con el motivo en `detail`. Los textos
libres de riesgos, hallazgos, evaluaciones y observaciones tienen tope de 5000 (400 nombrando el campo). Un ciclo cuyo
nombre solo difiere de otro del proyecto en mayúsculas, tildes o espacios da 409 nombrando al existente; el nombre se
guarda sin espacios de más.

### Subida de archivos
Siempre `multipart/form-data`, nunca JSON con base64. Los campos que no son el archivo van como partes de texto del mismo multipart (no query string), salvo que se indique lo contrario.

### Descarga de archivos
Los endpoints de descarga (`/evidencias/{id}/download`, `/diccionario/{id}/download`) requieren el header `Authorization` — **no se pueden usar como `<a href="...">` directo**, el navegador no manda el header en un link simple. Hay que hacer `fetch`/`axios` con el header, recibir la respuesta como `Blob`, y disparar la descarga desde ahí (`URL.createObjectURL` + link invisible clickeado programáticamente). Con GCS activo (`sad-ucb.storage.tipo=gcs`, todavía no configurado en ningún ambiente real) el endpoint responde `302` con un `Location` a una signed URL en vez del archivo — el mismo código de `fetch` debe seguir la redirección (el comportamiento por defecto de `fetch`/`axios` ya lo hace).

### Paginación
Los endpoints paginados (`GET /usuarios`, `GET /proyectos`, `GET /notificaciones`, `GET /muestreos/{id}/poblacion`) usan `Pageable` de Spring — query params `?page=0&size=20&sort=campo,asc`. La respuesta trae `content` (el array) y un objeto `page` con `size`, `number`, `totalElements`, `totalPages` (`PagedModel` de Spring Data, no HATEOAS).

### CORS
Ya configurado — orígenes por defecto `http://localhost:5173` (Vite), `http://localhost:3000` (CRA), `http://localhost:4200` (Angular). Si el dev server corre en otro puerto, hay que agregarlo a la variable de entorno `SAD_UCB_CORS_ALLOWED_ORIGINS` del backend.

### Roles
- **Rol de sistema** (`Usuario.rolSistema`): `ADMINISTRADOR` | `USUARIO`. Gestiona usuarios, diccionario y bitácora. **[ACTUALIZACIÓN — 2026-09-20]** Se llamaba `SUPERADMIN` y tenía bypass total sobre cualquier proyecto; ahora su bypass es **de solo lectura**: entra a ver cualquier proyecto sin ser miembro, y recibe **403 en toda escritura** (preparar, aprobar, observar, editar formularios, subir o borrar evidencias, invitar, cambiar roles del equipo). Única excepción: `DELETE /proyectos/{id}`, que conserva. Si tiene que trabajar en un proyecto, hay que invitarlo como miembro. **La UI espeja esta regla** (`usePermisos`, `AvisoSoloLectura`): si no, se dibujan botones que el servidor va a rechazar. **El sistema opera con un único ADMINISTRADOR** — ver la nota de auto-bloqueo en la Figura 27, más abajo.
- **Rol de proyecto** (`ProyectoMiembro.rol`): `GERENTE`, `SUPERVISOR` (**revisores**) | `SENIOR`, `JUNIOR` (**operativos**). Un operativo prepara contenido/fases; un revisor aprueba u observa. Es por-proyecto: la misma persona puede ser GERENTE en un proyecto y JUNIOR en otro. **[ACTUALIZACIÓN 2026-09-30, V37]** Se suma `SOCIO` (aprobador) y hay **tres firmas**: cualquier miembro elabora (`preparar`), `GERENTE`/`SUPERVISOR` revisan (`revisar`) y el `SOCIO` aprueba (`aprobar`). Observan revisores y socio. Quien elaboró puede revisar; cada firma queda con nombre y fecha en `FaseResponse` (`preparadoPorNombre`, `revisadoPorNombre`, `aprobadoPorNombre`, `observadoPorNombre` y sus `…En`).
- Casi todos los endpoints de contenido de un proyecto piden **ser miembro** (cualquier rol) para leer/escribir — solo `preparar` (operativo), `aprobar`/`observar` (revisor), y borrar el proyecto (revisor) piden un rol específico. El detalle está en cada sección de abajo.

### El encabezado repetido: Preparado / Revisado / Aprobado
Aparece en **todas** las pantallas de contenido de fase (Figuras 21-25, 26, 29, 30, 31, y las 4 de muestreo). Es siempre el mismo mecanismo, documentado acá una sola vez. **Los botones van dos veces, arriba en el encabezado y al pie de la sub-fase** (pedido de los clientes, 2026-09-30: no tener que desplazarse en ningún sentido); es el mismo bloque dibujado dos veces (`EncabezadoFase`, prop `destinoAcciones`).

| Acción en la UI | Endpoint | Rol | Body |
|---|---|---|---|
| Botón "Preparado" (elaborar) | `POST /fases/{id}/preparar` | **cualquier miembro** (desde V37; antes SENIOR/JUNIOR) | ninguno |
| Retirar de revisión (desde el 2026-09-22) | `POST /fases/{id}/retirar` | cualquier miembro, solo desde `PREPARADO` | ninguno |
| Botón "Revisado" (V37) | `POST /fases/{id}/revisar` | GERENTE, SUPERVISOR o **SOCIO** (el socio, desde el 2026-09-30), desde `PREPARADO`. Bloquea el contenido (409 en todo PUT/POST/DELETE de contenido). El socio que revisa puede después aprobar: las dos firmas quedan a su nombre | ninguno |
| Deshacer la revisión (V37) | `POST /fases/{id}/deshacer-revision` | quien puede revisar (gerente, supervisor o socio), desde `REVISADO` → vuelve a `PREPARADO`; historial con `retirada=true` | ninguno |
| Botón "Aprobado" | `POST /fases/{id}/aprobar` | **SOCIO**, desde `REVISADO` (antes: revisor desde `PREPARADO`). Terminal | ninguno |
| Botón "Observado" (con comentario) | `POST /fases/{id}/observar` | revisor o socio, desde `PREPARADO` o `REVISADO` | `{"comentario": "texto obligatorio"}` |
| Ver por qué se observó / historial de cambios | `GET /fases/{id}/historial` | miembro | — |
| Cargar el estado actual de la fase (para pintar los checkboxes) | `GET /fases/{id}` | miembro | — |

`GET /fases/{id}` devuelve `FaseResponse`: `id, proyectoId, fasePadre, codigo, nombre, orden, estado, preparadoPor, preparadoEn, revisadoPor, revisadoEn, comentarioObservacion`. `estado` es uno de `null | EN_PROCESO | PREPARADO | REVISADO | APROBADO | OBSERVADO`.

**Mapeo estado → etiqueta de UI** (`ETIQUETA_ESTADO_FASE` en `types/domain.ts`; en pasado, como los botones, desde el 2026-09-30):

| `estado` | Etiqueta | Color del Tag |
|---|---|---|
| `null` | "Por iniciar" | gris (`secondary`) |
| `EN_PROCESO` | "En proceso" | azul (`info`), como el "En proceso" del proyecto |
| `PREPARADO` | "Preparado" | ámbar (`warn`) |
| `REVISADO` | "Revisado" | `contrast` (era `info` hasta que llegó "En proceso") |
| `APROBADO` | "Aprobado" | verde (`success`) |
| `OBSERVADO` | "Observado" | rojo (`danger`) |

**[2026-09-30, V41] "En proceso".** Antes una sub-fase seguía "Por iniciar" aunque tuviera el formulario guardado a
medias. Ahora **el primer guardado de contenido** (cualquier PUT/POST/DELETE de contenido: formularios, riesgos,
muestreos, procedimientos, archivos) la pasa de `null` a `EN_PROCESO`, y queda en el historial quién la empezó. No hay
endpoint propio: lo hace el backend dentro del mismo guardado (si el guardado falla, no cambia). Una `OBSERVADO` sigue
`OBSERVADO` al guardar (la observación queda a la vista hasta que se vuelva a preparar). Desde `EN_PROCESO` se prepara
igual que desde `null`, y **retirar de revisión sin observación vuelve a `EN_PROCESO`**, no a "Por iniciar". El
recordatorio cuenta las `EN_PROCESO` como pendientes. Lo que solo consulta sin guardar (las sugerencias de IA) no la
cambia. Las sub-fases que ya tenían contenido al aplicar V41 pasaron a `EN_PROCESO`. **En el frontend**, como ningún
composable de contenido se entera del cambio, `lib/query.ts` invalida `['fases']`, `['proyectos']` y `['dashboard']`
después de **cualquier** mutación exitosa.

**[2026-09-30] El socio también revisa** (pedido del autor: responde por todo el encargo). Consecuencias: el aviso
«espera tu revisión» les llega a gerentes y supervisores, y **al socio si el proyecto no tiene ninguno**; la regla que
no deja quitar ni degradar al último revisor protege ahora al último que **puede revisar** (gerente, supervisor o socio),
así que con un socio en el equipo el único gerente se puede ir, y el socio pasa a estar protegido si queda como único
(`motivoRolDejariaSinCobertura` lo espeja en el selector de roles); y el aviso amarillo de `faltaRevisor` con socio dice
«el socio tendrá que revisar y también aprobar sus sub-fases» en vez de «nadie puede revisar».

**Reglas importantes:**
- No hay desbloqueo secuencial — cualquier operativo puede preparar cualquier sub-fase en cualquier momento, sin importar el estado de las anteriores (decisión deliberada, contradice a propósito el diseño original documentado en `HANDOFF.md` §6 regla 5).
- `APROBADO` es **terminal** — no existe endpoint para desaprobar. Si hace falta corregir algo después de aprobado, no hay vuelta atrás por API.
- Mientras una fase está `APROBADO`, **todos** sus endpoints de contenido (PUT del formulario, subir/borrar evidencia) responden 409 — hay que bloquear la edición en la UI cuando `estado === "APROBADO"`, no solo confiar en que el botón de guardar falle.
- ~~Una vez `PREPARADO`, no hay endpoint para "despreparar": si el operativo se equivoca, tiene que pedirle al revisor que observe.~~ **[ACTUALIZACIÓN 2026-09-22]** Ahora sí: `POST /fases/{id}/retirar` (operativo, solo desde `PREPARADO`) la devuelve a `OBSERVADO` si venía de una observación, o a `NULL` si no. 409 desde cualquier otro estado, incluido `APROBADO`. `FaseHistorialResponse` trae `retirada: boolean`: sin esa marca, retirar una sub-fase observada (`PREPARADO → OBSERVADO`) se leería igual que una observación del revisor. `estadoNuevo` puede venir `null` (volvió a "Por iniciar").

---

## 2. Autenticación y cuenta

### Figura 13 — Inicio de sesión
| Campo / acción | Endpoint | Notas |
|---|---|---|
| Formulario (correo, contraseña) → "Iniciar sesión" | `POST /auth/login` — body `{email, password}` | Devuelve `TokenResponse {accessToken, refreshToken, tokenType: "Bearer"}`. 401 si las credenciales son inválidas o el usuario está desactivado (`activo=false`) — mismo mensaje para ambos casos, no reveles cuál fue. |
| Botón "Registrarse" | navega a Figura 14 | — |

Guardar `accessToken`/`refreshToken` en el cliente (localStorage/memoria+cookie httpOnly según la estrategia del frontend — no está impuesto por el backend). Programar el refresh antes de que expire el access token (30 min) usando `POST /auth/refresh`.

### Figura 14 — Registro
| Campo / acción | Endpoint | Notas |
|---|---|---|
| Formulario (nombre, correo, contraseña, confirmar contraseña) → "Registrarse" | `POST /auth/register` — body `{nombre, email, password}` | **"Confirmar contraseña" es solo validación de frontend** — el backend no recibe ese campo, valídalo antes de mandar el request. `password`: **8 a 72 caracteres, con al menos una letra y al menos un número** (`@PasswordSegura`, real en el backend, no solo en el navegador) — sin mayúsculas ni símbolos obligatorios. El máximo de 72 se mide en **bytes UTF-8**, no en caracteres — una contraseña con muchas tildes/ñ puede tener menos de 72 caracteres pero más de 72 bytes y aun así ser rechazada (400); no hace falta que el frontend replique ese cálculo, el backend ya lo valida bien, es solo para que el mensaje de error tenga sentido si aparece en ese caso raro. Si no cumple, 400 con `detail` en formato `"password: La contraseña debe tener entre 8 y 72 caracteres e incluir al menos una letra y un número."` (mismo formato `campo: mensaje` de siempre, asociable al campo). `email` debe ser un email válido y no estar ya registrado (409 `EmailYaRegistradoException` si ya existe). Devuelve `UsuarioResponse` (sin loguear automáticamente — después de registrar, hacé login vos mismo si querés dejarlo logueado directo). |
| Botón "Iniciar sesión" | navega a Figura 13 | — |

Todo registro público entra con `rolSistema = USUARIO`, fijo — no hay forma de auto-registrarse como ADMINISTRADOR.

### Continuar con Google (2026-09-30, V40) — en las Figuras 13 y 14

**Qué es.** "Iniciar sesión con Google" es OpenID Connect: el botón de Google (Google Identity Services, en ventana
emergente) le entrega al navegador un **ID token** (`credential`), un JWT firmado por Google que dice quién es la
persona. El frontend no lo abre ni lo valida: lo reenvía al backend, que comprueba firma (claves públicas de Google),
emisor, **audiencia = nuestro Client ID**, vencimiento y correo verificado, y devuelve **el mismo par de tokens que
`/auth/login`**. Desde ahí todo sigue igual (refresh con rotación, logout, RBAC). No se pide acceso a nada de Google en
nombre del usuario y el *client secret* no se usa.

**Configuración.** El Client ID es público. Va en `VITE_GOOGLE_CLIENT_ID` (frontend, para dibujar el botón) y en
`SAD_UCB_GOOGLE_CLIENT_ID` (backend, para comprobar la audiencia; en el perfil `dev` ya viene puesto). Sin él, el botón
no aparece y los endpoints responden 503. **No se limita el dominio** (decisión del 2026-09-30: el sistema se quiere
ofrecer también fuera de la UCB); si algún día hace falta, `SAD_UCB_GOOGLE_DOMINIOS_PERMITIDOS=ucb.edu.bo` (403 fuera de
la lista). En la consola de Google (Google Auth Platform → Clients, tipo «Aplicación web») los orígenes son
`http://localhost` y `http://localhost:5173`; al desplegar se agrega el dominio real. Con el público en **Interno**, solo
entran cuentas de la organización del proyecto de Google (hoy, ucb.edu.bo): para abrirlo hay que pasarlo a **Externo**.

| Elemento | Endpoint | Notas |
|---|---|---|
| Botón «Iniciar sesión con Google» (login) / «Registrarse con Google» (registro) | `POST /auth/google` — body `{credential}` | 200 `TokenResponse`. **404 `title: "Cuenta no registrada"`** con `email` y `nombre` en el cuerpo cuando no hay cuenta: no es un fallo, es la señal para preguntar. **409 «Cuenta existente»**: hay una cuenta con ese correo que no se vincula sola (correo que no es de Google, o la cuenta ya está vinculada a otra cuenta de Google). **401** token inválido o cuenta desactivada; **403** dominio no admitido; **503** sin Client ID o Google sin respuesta. Va por `httpAuth`: un 401 acá no es una sesión vencida. |
| Diálogo «Crear tu cuenta» (correo de Google + nombre editable) → «Crear mi cuenta» | `POST /auth/google/registro` — body `{credential, nombre}` | 201 `TokenResponse` (ya deja la sesión iniciada). Se reenvía **el mismo** `credential` (dura una hora): no hay que guardar nada entre las dos llamadas. `nombre` vacío = el de Google. Si la cuenta ya existe (doble clic), entra a ella. «Usar otra cuenta de Google» cierra sin crear nada. |

**Cómo se reconoce la cuenta.** Por la cuenta de Google (`sub`), no por el correo. Si todavía no está vinculada pero hay
una cuenta con ese correo, se vincula sola **solo si Google es el dueño del correo**: Gmail o Google Workspace (las de la
UCB lo son). Una cuenta de Google creada con un correo de otro proveedor (un Hotmail) recibe 409 y entra con su
contraseña. La vinculación queda en la bitácora (`USUARIO_GOOGLE_VINCULADO`).

**Por qué se pregunta antes de crear la cuenta.** A los proyectos se entra por invitación al correo. Crear la cuenta en
silencio dejaba un riesgo concreto: entrar sin querer con el Gmail personal en vez del institucional, quedar con una
cuenta vacía y no ver nunca la invitación del docente. El diálogo muestra el correo con el que va a quedar.

**Perfil.** `UsuarioResponse` (y `/auth/me`) suman `tienePassword` y `vinculadoConGoogle`. Una cuenta creada con Google
**no tiene contraseña**: el login con contraseña le responde 401 como a una equivocada, y `POST /auth/cambiar-password`
409 «Cuenta sin contraseña». En el perfil, en vez de «Cambiar contraseña», ve **«Definir contraseña»**. Mientras no la
tenga, un **aviso amarillo** en el layout (en todas las pantallas menos el perfil, `AvisoPasswordGoogle`) se lo recuerda,
con «Ir a mi perfil» y «Ahora no» (oculto hasta cerrar la pestaña); desaparece solo cuando `tienePassword` pasa a
`true`. Es un aviso y no una notificación porque depende del estado y porque las notificaciones solo llevan a un proyecto
o a una sub-fase:

| Elemento | Endpoint | Notas |
|---|---|---|
| Contraseña + repetirla → botón de Google (hace de «Guardar») | `POST /auth/definir-password` — body `{credential, passwordNueva}` | Con sesión. En vez de la contraseña actual, que no existe, pide un `credential` **recién emitido (hasta 10 minutos) y de la misma cuenta de Google vinculada**: estar logueado no alcanza, porque con una sesión robada se podría fijar una contraseña y quedarse con la cuenta. 204; **no** cierra las demás sesiones (se agregó una credencial, no se cambió). 401 si la confirmación es de otra cuenta o vieja; 409 «Contraseña ya definida» si ya tiene. |

---

## 3. Dashboard y proyecto

### Figura 15 — Dashboard
| Elemento | Endpoint | Notas |
|---|---|---|
| Toda la pantalla, al cargar | `GET /dashboard` | `DashboardResponse {proyectosRecientes: ProyectoListItemResponse[], contadoresPorEstado: {"POR_INICIAR": n, "EN_PROCESO": n, "EN_REVISION": n, "TERMINADO": n}, notificacionesNoLeidas: number}`. **Siempre autoscoped al usuario del token** — incluso ADMINISTRADOR ve solo lo suyo acá, no hay vista "global" de todo el sistema. Los contadores son sobre el **total** de proyectos del usuario, no solo los recientes que se listan. |
| Panel "Proyectos recientes" | mismo `proyectosRecientes` de arriba | `ProyectoListItemResponse {id, nombre, razonSocial, estado, periodo}` — click en un proyecto navega a Figura 17. |
| Link "Ver todos los proyectos" | navega a Figura 19 | — |
| Panel "Notificaciones" | `GET /notificaciones?page=0&size=N` (paginado) | `NotificacionResponse {id, mensaje, leido, proyectoId, faseId, creadoEn, actorId, actorNombre}`. **[2026-10-02, V44]** `actorId`/`actorNombre`: quién hizo la acción que se avisa (el usuario de la sesión cuando se generó); `null` en las anteriores a esa fecha y en las del propio sistema. Click en una notificación no leída → `PATCH /notificaciones/{id}/leer` (sin body) para marcarla. |
| Tarjeta de invitación (celeste, con Aceptar/Rechazar) | ver más abajo | **No sale de `GET /notificaciones` directo** — ver nota. |
| Botón "Nuevo Proyecto" | navega a Figura 16 | — |

**Nota importante sobre invitaciones en el dashboard:** el sistema de invitaciones (`módulo invitacion`, ver §3.2 de este documento) sí tiene backend real, pero `GET /notificaciones` sigue siendo **solo texto plano** (sin id de invitación asociado, sin botones de acción). Para pintar la tarjeta celeste con Aceptar/Rechazar hay que cruzar contra `GET /invitaciones` (propias, solo `PENDIENTE`) y usar el `id` de ahí para `POST /invitaciones/{id}/aceptar` o `.../rechazar`. La notificación de texto y la invitación accionable son dos fuentes separadas — combinalas en la UI (por ejemplo: pedí ambas al cargar el dashboard, y para cada notificación cuyo `mensaje` contenga "te invitó", buscá si hay una invitación pendiente al mismo `proyectoId`).

### Figura 20 — Dashboard del administrador
Mismo endpoint (`GET /dashboard`) y mismo contenido que la Figura 15 — la única diferencia es el nav. (En el canvas el mockup se llama `DashboardSuperadmin`, del nombre que el rol tenía hasta el 2026-09-20.)

| Nav item | Va a | Requiere |
|---|---|---|
| "Usuarios" | Figura 27 (Gestión de usuarios) | rol de sistema ADMINISTRADOR |
| "Bitácora" | Pantalla nueva (2026-09-20), sin figura en el canvas | rol de sistema ADMINISTRADOR |
| "Dashboard" | Figura 20 (esta misma pantalla) | — |

No existe ningún endpoint "global" de estadísticas del sistema completo — si más adelante hace falta un panel así, es trabajo nuevo, no está en el contrato actual.

### Figura 16 — Nuevo proyecto
| Campo / acción | Endpoint | Notas |
|---|---|---|
| Campo "Período" (ej. selector año + radio 1°/2° semestre, o texto libre validado) | — | **Obligatorio, formato `AAAA-N`** (`N` = `1` o `2`, ej. `"2026-1"`) — cualquier otro formato rechaza con 400. No lo calcules a partir de `fechaInicio`: es un dato explícito que el usuario elige, justamente porque el semestre académico no coincide con la mitad del calendario. |
| Datos generales → "Crear" | `POST /proyectos` — body `{nombre, razonSocial, fechaInicio, fechaFin, horasPresupuestadas, moneda, periodo, rolCreador, miembros: []}` | Manda **siempre** `miembros: []` — ver nota abajo sobre por qué. `fechaInicio`/`fechaFin` en formato `YYYY-MM-DD`. `moneda`: `"BOB"` \| `"USD"`. `horasPresupuestadas` ≥ 0. `periodo`: string `"AAAA-N"`, obligatorio (ver fila de arriba). `rolCreador`: el rol que el creador va a tener en **este** proyecto (`GERENTE`\|`SUPERVISOR`\|`SENIOR`\|`JUNIOR`) — es independiente de su rol en otros proyectos. Si `fechaFin < fechaInicio` → 400. Devuelve `ProyectoResponse {id, nombre, razonSocial, fechaInicio, fechaFin, horasPresupuestadas, moneda, estado, periodo, creadoPor, creadoEn}`. **[2026-09-24]** `creadoEn` es un **instante** (`TIMESTAMPTZ`, ISO 8601 con zona), no un `LocalDate` como `fechaInicio`/`fechaFin`: hay que convertirlo a la zona local antes de mostrarlo, o la fecha se corre un día; también siembra automáticamente las 11 sub-fases del proyecto, en la misma transacción. |
| Campo "Invitar al equipo" (email + rol) → botón "Invitar" | agrega a una lista **local** en memoria, no llama a la API todavía | — |
| Tabla "Invitaciones a enviar al crear el proyecto" | — | Solo estado local hasta que se confirma la creación. |
| Al confirmar "Crear" (ver arriba) | **después** de que `POST /proyectos` responda con el `id` real, un `POST /proyectos/{id}/invitaciones` por cada fila de la tabla | Body de cada uno: `{email, rol}`. Ver detalle completo del módulo de invitaciones en §3.2 más abajo. Si alguna invitación falla (email inexistente, ya es miembro), no deshagas la creación del proyecto — mostrale al usuario cuáles fallaron y por qué, dejá el proyecto creado. |

**Por qué "siempre `miembros: []`" y las invitaciones van aparte:** el request de creación técnicamente **sí** acepta una lista de `MiembroRequest {usuarioId, rol}` para agregar gente directo (sin invitación, sin consentimiento) en el mismo paso — es el mecanismo viejo, previo al módulo de invitaciones, y sigue existiendo por compatibilidad. Pero como el frontend no tiene forma de conocer el `usuarioId` de un colega (ver §3.2), no lo uses: dejá `miembros` vacío siempre y armá el equipo con invitaciones después de crear.

#### §3.2 — Módulo de invitaciones (usado desde varias pantallas)

Reemplaza el agregado directo como forma recomendada de sumar gente a un proyecto **ya existente**. Se armó porque `GET /usuarios` (la única forma de resolver un `usuarioId` a partir de un nombre/email) es exclusivo de ADMINISTRADOR — un miembro normal no tenía cómo buscar a un colega.

| Acción | Endpoint | Rol | Body / notas |
|---|---|---|---|
| Invitar a alguien por email | `POST /proyectos/{id}/invitaciones` | cualquier miembro del proyecto | `{email, rol}`. El backend resuelve el email a una cuenta existente **sin exponer el listado completo de usuarios**. Si no existe cuenta con ese email → 404 (no se manda invitación a alguien sin cuenta, el registro sigue cerrado). Si ya es miembro → 409. Si ya hay una invitación `PENDIENTE` para ese mismo usuario+proyecto → 409 (no se puede duplicar). Dispara una `Notificacion` normal al invitado. |
| Ver las invitaciones (todas, cualquier estado) de un proyecto | `GET /proyectos/{id}/invitaciones` | cualquier miembro | Útil para un panel de "invitaciones enviadas" en la página del proyecto, con su estado (`PENDIENTE`\|`ACEPTADA`\|`RECHAZADA`). |
| Ver mis invitaciones pendientes | `GET /invitaciones` | autoscoped al token, sin roles especiales | Solo trae las `PENDIENTE` propias — para el widget del dashboard. |
| Aceptar una invitación | `POST /invitaciones/{id}/aceptar` | solo el invitado (dueño de esa invitación) | Sin body. Crea el `ProyectoMiembro` con el `rol` que se propuso al invitar — **no** se puede cambiar el rol en este paso; si el rol propuesto está mal, hay que rechazar y volver a invitar. |
| Rechazar una invitación | `POST /invitaciones/{id}/rechazar` | solo el invitado | Sin body. No crea membresía. |

`InvitacionResponse`: `{id, proyectoId, proyectoNombre, invitadoPorNombre, usuarioInvitadoId, usuarioInvitadoNombre, usuarioInvitadoEmail, rolPropuesto, estado, creadoEn, respondidoEn}` — trae los nombres ya resueltos, no hace falta un round-trip extra a `/usuarios` para mostrar quién invitó a quién.

### Figura 17 — Página principal del proyecto
| Elemento | Endpoint | Notas |
|---|---|---|
| Título, datos del proyecto | `GET /proyectos/{id}` | `ProyectoResponse`, ver Figura 16 para el shape. |
| Índice de fases (las 12 sub-fases agrupadas en 5 padres, con progreso; 11 hasta V36) | `GET /proyectos/{id}/fases` | `FaseIndiceResponse[] = [{fasePadre, nombreFasePadre, progresoPorcentaje, fases: FaseResumenResponse[]}]`, siempre 5 elementos en ese orden fijo. `FaseResumenResponse {id, codigo, nombre, fasePadre, orden, estado}`. Click en una sub-fase navega a su pantalla correspondiente (ver secciones 4-7). |
| Recordar pendientes (solo revisor) | `POST /proyectos/{id}/recordatorio` | Sin body. `{proyectoId, fasesPendientes: string[], avisados}`: notifica a los operativos las sub-fases por iniciar y observadas. Sin pendientes, `fasesPendientes` vacío y no avisa a nadie. 403 si no es revisor. |
| "Progreso: X%" por fase padre | mismo `progresoPorcentaje` de arriba | Mide **contenido cargado**, no aprobación: `% de sub-fases con estado != null` (es decir que ya pasaron por `PREPARADO` al menos una vez, sin importar si después quedaron `OBSERVADO` o llegaron a `APROBADO`). Un padre puede estar 100% y "En revisión" al mismo tiempo — eso es correcto, no un bug. |
| Estado por fila (Aprobado / En revisión / Por iniciar / Observado) | mismo `estado` por sub-fase, mapeado con la tabla de la sección 1 | No hay un campo de estado agregado por fase padre — si necesitás mostrar un solo estado por grupo, es criterio del frontend cómo resumir las 2-3 sub-fases (por ejemplo: "la más avanzada", o "Observado" si alguna lo está). |
| Botón "Nuevo Hallazgo" | `POST /proyectos/{id}/hallazgos` | body `HallazgoRequest {condicion, criterio, causa, efecto, recomendacion}` (todos opcionales como texto libre — sin validación `@NotBlank` en el backend, decisión de dejarlo abierto). Cualquier miembro puede crear/editar/borrar hallazgos (`esMiembro`, no se restringe a revisor). `GET /proyectos/{id}/hallazgos` para listarlos, `PUT /hallazgos/{id}` para editar, `DELETE /hallazgos/{id}` para borrar — no hay pantalla propia en el mockup para listarlos/editarlos, pero el endpoint está listo si hace falta agregar una. |
| Botón "Salir del proyecto" | `DELETE /proyectos/{id}/miembros/{miPropioUsuarioId}` | Mismo endpoint que sacar a otro miembro (ver Figura 27/gestión de miembros más abajo), llamado con tu propio id. Dos guards: (1) 409 si sos el **último miembro** del proyecto (lo dejaría huérfano); (2) 409 si el proyecto ya tenía un revisor y un operativo, y tu salida dejaría **cero** de alguno de los dos roles (nadie podría preparar/aprobar fases). El mensaje de error (`detail` del `ProblemDetail`) explica cuál de los dos casos es. |

### Figura 19 — Lista de proyectos
| Elemento | Endpoint | Notas |
|---|---|---|
| Tabla (paginada) | `GET /proyectos?page=0&size=N` | Un usuario normal ve solo los proyectos donde es miembro; ADMINISTRADOR ve todos, sin excepción — ese scoping no cambia con los filtros de abajo, ni siquiera combinado con `q`/`periodo`. Filas: `ProyectoListItemResponse {id, nombre, razonSocial, estado, periodo}`, mismo shape que en el dashboard. |
| Buscador (texto libre) | `GET /proyectos?q=texto` | Matchea parcial, sin distinguir mayúsculas, contra `nombre` **o** `razonSocial` — mismo parámetro y semántica que `q` en `GET /usuarios` (Figura 27), a propósito, para no tener dos convenciones de búsqueda distintas. Opcional — ausente o vacío trae el listado completo. **No resuelve acentos** (mismo criterio que en usuarios). Combina con `estado` y `periodo` (AND). |
| Filtro por estado | `GET /proyectos?estado=EN_PROCESO` (`POR_INICIAR`\|`EN_PROCESO`\|`EN_REVISION`\|`TERMINADO`) | Opcional, ausente trae todos los estados. |
| Desplegable "Período" | `GET /proyectos/periodos` para poblar las opciones (array de strings, ej. `["2026-2","2026-1"]`, descendente, sin nulos) → `GET /proyectos?periodo=2026-1` para filtrar | Cada semestre entra una cohorte nueva; este filtro es "mostrar lo de este semestre" sin tener que descargar todo el acumulado. Comparación **exacta**, no parcial (a diferencia de `q`) — `periodo=2026` no matchea `"2026-1"`. `GET /proyectos/periodos` tiene el mismo autoscoping que la tabla: un usuario normal solo ve los períodos de sus propios proyectos. Agregá a mano una opción fija "Sin período asignado" al desplegable (no viene de `/periodos`, que solo lista valores reales) — mandala como `?periodo=SIN_PERIODO`, un valor reservado que trae los proyectos con `periodo IS NULL` (los creados antes de que existiera el campo). Útil para que ADMINISTRADOR los encuentre y les asigne una cohorte cuando exista la edición de proyecto. |
| Botón "Nuevo proyecto" | navega a Figura 16 | — |

### Figura 18 — Diccionario
| Elemento | Endpoint | Notas |
|---|---|---|
| Toda la pantalla, al cargar | `GET /diccionario` (opcional `?categoria=DOCUMENTO` o `?categoria=VIDEO` para filtrar) | Abierto a **cualquier** usuario autenticado — no hace falta ser miembro de ningún proyecto, el diccionario no pertenece a un proyecto específico. `DiccionarioDocumentoResponse {id, categoria, nombre, descripcion, url, subidoPor, subidoEn, admiteIa, estadoIa, fragmentosIa}` (los tres últimos, desde el 2026-09-11: el lugar del documento en la base de conocimiento de la IA — `admiteIa` es `true` solo para PDF o Word `.docx`; `estadoIa` es `null` \| `"INDEXANDO"` \| `"INDEXADO"` \| `"ERROR"`; `fragmentosIa` es un número o `null`) — `categoria` es `"DOCUMENTO"` \| `"VIDEO"`. Para `VIDEO`, `url` es el link externo tal cual se guardó (YouTube/Drive/Vimeo); para `DOCUMENTO`, `url` es el endpoint de descarga (`/diccionario/{id}/download`), no un link directo. |
| Click en un documento | `GET /diccionario/{id}/download` (blob + header Authorization, igual que evidencias) | Solo válido para `categoria=DOCUMENTO` — sobre un `VIDEO` este endpoint responde 400 (usar la `url` del listado, que ya es el link externo). |
| Reproductor de video | `<video src={url}>` o embed según la plataforma, usando directo el `url` del listado | Sin autenticación de por medio, es un link externo público. |
| Botón "+" para agregar (solo visible a ADMINISTRADOR) | `POST /diccionario` (multipart) | Campos: `categoria` (`DOCUMENTO`\|`VIDEO`), `nombre`, `descripcion` (opcional; **es la sección** que agrupa el listado, máx. 80), `detalle` (opcional, **2026-09-28**: la descripción de texto libre, máx. 5.000; el frontend la manda en el **cuerpo** multipart y no en la URL, porque el backend rechaza con 400 una URL de más de ~8 KB y 5.000 caracteres con muchas tildes llegan a 30 KB), y **o bien** `archivo` (si `categoria=DOCUMENTO`) **o bien** `url` (si `categoria=VIDEO`) — nunca ambos. Solo ADMINISTRADOR (`hasRole('ADMINISTRADOR')`), 403 para cualquier otro. **Whitelist de MIME distinta a la de evidencias** — para diccionario solo `application/pdf`, `application/msword`, `.docx`, `application/vnd.ms-excel`, `.xlsx` — **no acepta imágenes** (`image/png`/`image/jpeg` sí están permitidas en evidencias, pero no acá). |
| Lápiz de cada entrada (solo ADMINISTRADOR) · **2026-09-28** | `PUT /diccionario/{id}` (JSON) | `{nombre, descripcion, detalle, url}`: reemplazo completo, lo que llega en `null` queda vacío. `url` solo en un `VIDEO` (obligatoria, http/https); en un `DOCUMENTO` tiene que ir `null` o responde 400 diciendo cómo cambiar el archivo. **No** cambia la categoría ni el archivo —para subir otra versión se elimina y se agrega—, y por eso tampoco el estado en la base de la IA: un documento indexado sigue indexado con los mismos fragmentos. Largos: 400 `Error de validación` nombrando el campo. |
| Botón "Eliminar" (solo ADMINISTRADOR) | `DELETE /diccionario/{id}` | Solo ADMINISTRADOR. |
| "Usar en la IA" / "Reintentar" (solo ADMINISTRADOR, documentos con `admiteIa`) | `POST /diccionario/{id}/ia` (sin cuerpo) | Agregado 2026-09-11. Envía el archivo al servicio de IA y **responde recién cuando terminó de indexar**: puede tardar minutos, así que el frontend usa `TIMEOUT_IA_MS` (6 min, uno más que el tope del backend). Devuelve el documento actualizado (`estadoIa="INDEXADO"`, `fragmentosIa`). Si ya estaba incorporado, lo reindexa. Errores: 400 "Archivo inválido" (formato no admitido) o "Documento no procesable" (el servicio rechazó el archivo; el motivo viene en `detail`), y 503 "Servicio de IA no disponible" — **hoy siempre, hasta que exista el servicio Python**. En los dos casos el documento queda en `ERROR`. |
| "Quitar de la IA" (solo ADMINISTRADOR) | `DELETE /diccionario/{id}/ia` | Borra sus fragmentos en el servicio de IA; el documento sigue en el diccionario. Devuelve el documento con `estadoIa=null`. Sobre uno que no estaba incorporado, o cuya única indexación falló, no llama al servicio (así un `ERROR` se limpia aunque la IA esté caída). 503 si el servicio no puede borrar; el estado no cambia. Eliminar el documento del diccionario también borra sus fragmentos. |

---

## 4. Fase 1-2: Conocimiento y alcance

Todas estas pantallas comparten el encabezado Preparado/Revisado de la sección 1 — no se repite acá.

**[2026-10-04, V46] Marcas de «Completo» de los apartados (1.1, 1.2 y 2.1).** Cada campo y cada lista de estas tres
fichas es un «apartado» que una persona marca como completo con un botón; la pantalla no lo deduce.

| Acción | Endpoint | Notas |
|---|---|---|
| Al cargar la ficha | `GET /fases/{id}/apartados` | `MarcaApartado[] {clave, huella, marcadoPor, marcadoPorNombre, marcadoEn}`. Lista vacía si no hay marcas. |
| «Marcar como completo» / «Marcar de nuevo» | `PUT /fases/{id}/apartados/{clave}` | Body `{huella}`: hexadecimal de hasta 64, la calcula el frontend (`huellaDe(contenidoDe(partes))` en `lib/ficha`, FNV-1a de 8 caracteres). Reemplaza la marca si ya había. `clave` es el nombre del campo del DTO (`sectorEconomico`, `competidores`, `objetivosEspecificos`, `equipo`…; lista en `ApartadosDeFicha` del backend): otra da 400. 409 si la sub-fase está revisada o aprobada. Pasa una sub-fase «Por iniciar» a «En proceso». El frontend guarda el formulario antes, si tiene cambios: lo marcado es lo guardado. |
| «Reabrir» | `DELETE /fases/{id}/apartados/{clave}` | 204, también si no estaba marcado. |

Un apartado está **completo** si tiene contenido y una marca cuya `huella` coincide con la del contenido actual; si no
coincide, está «En redacción» y la pantalla avisa «Cambió desde que X lo marcó completo».

### Figura 21 — Entorno externo (1.1)
| Campo | Endpoint | Notas |
|---|---|---|
| Toda la pantalla, al cargar | `GET /fases/{id}/entorno-externo` | `EntornoExternoResponse {sectorEconomico, marcoRegulatorio, marcoNormativo, factoresEconomicosActuales, objetivosEstrategias, competidores: CompetidorDto[]}`. 200 con campos en `null`/lista vacía si todavía no se llenó — nunca 404. |
| Sector económico, Marco regulatorio, Marco normativo, Factores económicos actuales, Objetivos/estrategias/riesgos del negocio, tabla de Competidores → "Guardar" | `PUT /fases/{id}/entorno-externo` | Body `EntornoExternoRequest` mismo shape que la respuesta. Los 5 campos de texto son opcionales (sin `@NotBlank`). **[ACTUALIZACIÓN — 2026-09-19]** `marcoRegulatorioEspecifico` se partió en dos: `marcoRegulatorio` (leyes, entes reguladores y obligaciones del sector que rigen a la entidad) y `marcoNormativo` (normas contables con las que se preparan los estados financieros y normas de auditoría del encargo). Se sumó `objetivosEstrategias`. Migración `V20`: la columna vieja se renombró, así que el dato ya cargado se conserva bajo `marcoRegulatorio`. **La tabla de competidores es reemplazo completo** — mandá siempre la lista entera (no hay endpoints CRUD por competidor individual), el backend borra e inserta de nuevo dentro de la misma transacción. `CompetidorDto {razonSocial, orden}` — `razonSocial` es obligatorio (`@NotBlank`) si el competidor está en la lista. |

### Figura 22 — Naturaleza de la entidad (1.2)
| Campo | Endpoint | Notas |
|---|---|---|
| Toda la pantalla, al cargar | `GET /fases/{id}/naturaleza-entidad` | `NaturalezaEntidadResponse {actividadPrincipal, estructuraPropiedad, principalesClientes}` — 200 con `null` si no se llenó. |
| Actividad principal, Estructura de Propiedad/Gobernanza, Principales clientes → "Guardar" | `PUT /fases/{id}/naturaleza-entidad` | Los 3 campos son `String` libre, opcionales. **"Estructura de Propiedad/Gobernanza" se ve como dropdown en el mockup pero en el backend es texto libre sin enum** — el frontend decide qué opciones sugerir (S.A., S.R.L., unipersonal...), no hay validación de valores permitidos. |

### Figura 23 — Alcance y objetivos (2.1)
| Campo | Endpoint | Notas |
|---|---|---|
| Toda la pantalla, al cargar | `GET /fases/{id}/alcance-objetivo` | `AlcanceObjetivoResponse {objetivoPrincipal, objetivosEspecificos, alcanceTrabajo, enfoqueAuditoria, equipo: MiembroEquipoDto[]}`. **[2026-10-01, V43]** `enfoqueAuditoria`: «Enfoque de la auditoría» (pedido del Dr. Mendoza), texto libre con tope de 5000, igual que los otros tres. Va también al borrador del MPA (sección 2) y al contexto de la IA. |
| Objetivo Principal, Objetivos específicos, Alcance del trabajo, tabla "Equipo del encargo" → "Guardar" | `PUT /fases/{id}/alcance-objetivo` | `objetivosEspecificos` es **un objetivo por línea** (desde el 2026-09-22): sigue siendo un solo `String`, pero el frontend lo edita como lista y lo une con `\n`, y el borrador del MPA lo imprime numerado, uno por renglón. Al leerlo se quita la numeración escrita a mano ("1. ", "- "), solo si la sigue un espacio (`ObjetivosEspecificos.partir` / `lib/objetivos.ts`). `alcanceTrabajo` es **un solo campo de texto**, no una lista de "alcances" (el mockup original mostraba una tabla ahí, no corresponde al backend real). "Equipo del encargo" **sí es una lista real** — reemplazo completo igual que competidores. `MiembroEquipoDto {nombre (@NotBlank), cargo, responsabilidad, orden}` — texto libre, **no está vinculado a `usuarioId`** de ningún `ProyectoMiembro` real, es solo texto para el documento. Este mismo equipo se reutiliza tal cual en la sección 3 del borrador del MPA (Figura 31). |

### Figura 24 — Tiempo y recursos (2.2)
| Campo | Endpoint | Notas |
|---|---|---|
| Toda la pantalla, al cargar | `GET /fases/{id}/tiempo-recurso` | `TiempoRecursoResponse {presupuesto, moneda, fechaInicio, fechaFin, fechaTrabajoCampoInicio, fechaTrabajoCampoFin, fechaReunionCierreGerencia, sucursales: SucursalDto[], entregables: TipoEntregable[]}`. |
| Presupuesto + Moneda, 4 fechas, tabla "Sucursales a visitar", checkboxes "Entregables finales" → "Guardar" | `PUT /fases/{id}/tiempo-recurso` | `sucursales` es lista libre de texto (`SucursalDto {nombreSucursal (@NotBlank), orden}`), reemplazo completo. **`entregables` NO es texto libre — es un enum fijo de 3 valores**: `DICTAMEN`, `CARTA_CONTROL_INTERNO`, `INFORME_FISCAL`. En la UI van como checkboxes fijos (el mockup original los mostraba como filas editables, no corresponde). Mandá la lista de los que estén marcados, ej. `["DICTAMEN", "CARTA_CONTROL_INTERNO"]`. |

---

## 5. Fase 3: Control interno

Mismo layout para las dos — comparten catálogo de ciclos y el mismo mecanismo de subida de archivos (`evidencia`), solo cambia el `contexto`.

### El catálogo de ciclos (compartido entre 3.1 y 3.2, y usado en más lugares)
| Acción | Endpoint | Rol | Notas |
|---|---|---|---|
| Listar ciclos del proyecto | `GET /proyectos/{id}/ciclos` | miembro | `CicloAuditoriaResponse {id, proyectoId, nombre, descripcion, creadoEn}[]`. |
| Crear un ciclo nuevo | `POST /proyectos/{id}/ciclos` | miembro | Body `{nombre (@NotBlank), descripcion}`. 409 si ya existe un ciclo con ese `nombre` en el proyecto (`UNIQUE (proyecto_id, nombre)`). |
| Editar un ciclo | `PUT /ciclos/{id}` | miembro del proyecto dueño del ciclo | Mismo body que crear. |
| Borrar un ciclo | `DELETE /ciclos/{id}` | miembro del proyecto dueño del ciclo | **No borra la evidencia asociada** — solo la desetiqueta (`evidencia.ciclo_id` queda `null` por el `ON DELETE SET NULL`). |

**Es un catálogo único por proyecto, no uno por pantalla** — un ciclo creado desde Cuestionarios tiene que aparecer igual en Flujogramas.

**[ACTUALIZACIÓN — 2026-09-17] Las dos pantallas se organizan por ciclo, no por archivo** (`EvidenciasPorCiclo.vue`). El selector de ciclo se eliminó: hacía de filtro y de etiqueta a la vez y confundía (reporte del usuario). Cada ciclo es un bloque con sus archivos, su botón de subir y el estado del emparejamiento; renombrar y eliminar ciclos se hace desde ahí. Los archivos sin ciclo se muestran aparte: **no hay endpoint para reasignarles uno**, así que la UI dice que hay que volver a subirlos dentro de un ciclo.

### Figura 25 — Cuestionarios de control interno (3.1)
| Elemento | Endpoint | Notas |
|---|---|---|
| Lista de ciclos, cada uno con sus archivos | `GET /proyectos/{id}/ciclos` (ver arriba) | La pantalla se arma por ciclo. Ya no hay selector: el `cicloId` de la subida sale del bloque desde el que se pulsó el botón. |
| Zona de subida → "Subir cuestionario" | `POST /evidencias` (multipart) | Campos: `archivo`, `faseId` (el id de la sub-fase 3.1), `contexto="CUESTIONARIO_CI"`, `cicloId` (opcional, el id del ciclo seleccionado), `descripcion` (opcional desde el 2026-09-22, hasta 500 caracteres; en blanco se guarda `null`, pasarse da 400 `"descripcion: ..."`). Whitelist de MIME (la de evidencias, no la de diccionario): PDF, PNG, JPEG, DOC, DOCX, XLS, XLSX — **máx. 25 MB**. `EvidenciaResponse {id, proyectoId, faseId, cicloId, contexto, nombreArchivo, descripcion, tipoMime, tamanoBytes, subidoPor, subidoEn}`. |
| Listado de cuestionarios subidos | `GET /proyectos/{id}/evidencias?contexto=CUESTIONARIO_CI` (agregá `&cicloId=N` si además filtrás por ciclo, y/o `&faseId=N` para traer solo las de una sub-fase puntual — los tres filtros son independientes y opcionales) | Array de `EvidenciaResponse`. `subidoPor` es solo el **id numérico** del usuario — para mostrar el nombre, cruzalo contra `GET /proyectos/{id}/miembros`. `faseId` es útil sobre todo para el bloque "Documentos de respaldo" (`contexto=OTRO`, presente en las 11 sub-fases): sin `faseId` el listado por proyecto trae mezclados los `OTRO` de todas las sub-fases; con `?faseId={id}&contexto=OTRO` trae solo los de esta pantalla, sin recortar en el cliente. |
| Botón "Descargar" por fila | `GET /evidencias/{id}/download` (blob + header Authorization) | Cualquier miembro del proyecto puede descargar cualquier evidencia, sin importar quién la subió. |
| Botón "Eliminar" por fila | `DELETE /evidencias/{id}` | Mismo criterio — cualquier miembro puede borrar, no solo quien subió. 409 si la fase ya está `APROBADO`. |
| Botón "Subir versión nueva" por fila (2026-09-30, V38) | `POST /evidencias/{id}/versiones` (multipart: `archivo`, `descripcion` opcional) | **Cualquier miembro**, aunque el archivo sea de otro. Hereda sub-fase, contexto y ciclo; sin descripción conserva la anterior. La nueva (`version` +1, `anteriorId`) reemplaza a la vigente en el listado; la anterior queda con `reemplazadaEn` y se descarga desde el historial. 409 «Versión no disponible» si ya fue reemplazada o el contexto no admite versiones (`POBLACION_MUESTREO`, `MPA_*`). Avisa a quien subió la anterior; bitácora `EVIDENCIA_NUEVA_VERSION`. Borrar (solo el autor) borra la vigente y la anterior vuelve a serlo; borrar una ya reemplazada da 409. |
| Etiqueta «vN» → historial | `GET /evidencias/{id}/versiones` | De la vigente a la original, sin las borradas. Miembro de la evidencia. |
| Estado de cada ciclo ("Completo" / "Falta el flujograma") | Cruce manual: por cada ciclo, ¿hay alguna evidencia con `contexto=FLUJOGRAMA` y ese mismo `cicloId`? | Se pide `GET /proyectos/{id}/evidencias?contexto=FLUJOGRAMA` **una sola vez y sin `faseId`** (ese contexto solo existe en 3.2) y se agrupa por `cicloId` en el cliente: `armarCiclosConEmparejamiento` en `src/lib/ciclos.ts`. |

### Figura 26 — Flujogramas (3.2)
Idéntico a la Figura 25, dos únicos cambios:
- `contexto="FLUJOGRAMA"` en vez de `"CUESTIONARIO_CI"` al subir y al listar.
- El emparejamiento se invierte: cruza contra `contexto=CUESTIONARIO_CI` para mostrar "Completo" / "Falta el cuestionario".

### Figura 28 (retirada) — Gestión de preguntas CI
**No implementar.** No existe ninguna tabla `Cuestionario`/`Pregunta` en el backend — 3.1 es subida de archivos genérica, igual que 3.2, nunca se construyó el diseño estructurado Sí/No/N-A del mockup original. Si esta pantalla sigue en algún documento de referencia, es un diseño descartado.

---

## 6. Fase 4: Riesgos, materialidad y muestreo

### Figura 29 — Cálculo de materialidad (4.1)
| Campo | Endpoint | Notas |
|---|---|---|
| Toda la pantalla, al cargar | `GET /fases/{id}/materialidad` | `MaterialidadResponse {empresaPie, puntoReferencia, valorBase, rangoPieMin, rangoPieMax, porcentajeSeleccionado, materialidadCriterioMin, materialidadCriterioMax, valorCalculado, valorRedondeado, rangoDesempenoMin, rangoDesempenoMax, porcentajeDesempeno, valorDesempenoCalculado, valorDesempenoRedondeado}`. 200 con todo en `null`/`false` si no se llenó (`MaterialidadResponse.vacio()`). |
| Checkbox "Empresa PIE o listada en bolsa", Punto de referencia, Valor base, Rango PIE % (min-max), % seleccionado, tabla "Materialidad global" (celda Redondeo), tabla "Materialidad de desempeño" (% desempeño, celda Redondeo) → "Guardar" | `PUT /fases/{id}/materialidad` | Body `MaterialidadRequest {empresaPie, puntoReferencia (máx 60 char, texto libre — el dropdown "Utilidad antes de impuestos" es solo sugerencia del frontend, no un enum), valorBase, rangoPieMin, rangoPieMax, porcentajeSeleccionado, valorRedondeado, porcentajeDesempeno, valorDesempenoRedondeado}`. **Importante:** `materialidadCriterioMin/Max`, `valorCalculado` y `valorDesempenoCalculado` son **de solo lectura, calculados por el servidor** — no van en el request, no se pueden editar a mano, se recalculan solos a partir de `valorBase`+`rangoPieMin/Max`+`porcentajeSeleccionado`/`porcentajeDesempeno`. Los campos "Redondeo" (`valorRedondeado`, `valorDesempenoRedondeado`) sí los escribe el usuario — es el criterio del auditor, no una fórmula. **[2026-09-23]** La materialidad de desempeño también tiene un **rango** (`rangoDesempenoMin`/`Max`, en puntos porcentuales, opcional): se elige primero y `porcentajeDesempeno` tiene que caer dentro (400 `"porcentajeDesempeno: ..."` si no). Lo mismo vale para `porcentajeSeleccionado` y el rango PIE (desde el 2026-09-22). Los bordes cuentan como dentro, y sin rango no se compara: que se elija antes lo exige la pantalla, no el API. Además, los siete campos numéricos rechazan negativos y pasarse de la columna (400). **[2026-09-23]** `valorDesempenoCalculado` sale de `valorRedondeado` y, **si viene en `null`, de `valorCalculado`** (hay prácticas de la cátedra que no redondean: 1.965.925,82 × 75 % = 1.474.444,37). El rango por base lo sugiere el frontend desde una tabla confirmada por dos casos (ingresos y total activo 0,5–1 % PIE / 0,5–3 % no PIE; utilidad antes de impuestos 3–5 % / 3–10 %; patrimonio 0,5–2 % / 1–5 %), y `empresaPie` decide la columna; el API no impone ninguna de las dos cosas. **[2026-09-30, V35]** `resultadoNormalizado` y `resultadoNormalizadoDesempeno` (en el cuerpo y en la respuesta), y `resultadoNormalizado` en cada elemento de `materialidadesEspecificas`: un dato que escribe el auditor, puede ser negativo y no entra en ningún cálculo. |
| Link "Subir estados financieros" | `POST /evidencias` con `contexto="ESTADOS_FINANCIEROS"`, `faseId` de 4.1 | Evidencia aparte, no es parte del formulario de materialidad — mismo mecanismo genérico que las demás subidas de archivo (ver Figura 25). |

### Figura 30 — Evaluación de riesgos (4.3)
| Elemento | Endpoint | Notas |
|---|---|---|
| Botón "Sugerencias de riesgos IA" | — | **Atenuado/deshabilitado con nota "Próximamente"** — diseñado (`HANDOFF.md` §7) pero bloqueado hasta el sprint de IA. No hay ningún endpoint detrás todavía. |
| Tabla "Matriz de riesgos", al cargar | `GET /fases/{id}/riesgos` | `RiesgoResponse[] {id, faseId, descripcion, cicloId, cicloNombre, manejoRiesgo, impacto, probabilidad, puntuacion, riesgoInherente, riesgoControl, riesgoIncorreccionMaterial, riesgoDeteccion, estrategiaControl, comentarios, justificacionNivel, sugeridoPorIa, referenciaNia, creadoEn, version}`. **[2026-10-01, V43]** `justificacionNivel`: por qué ese impacto y esa probabilidad (Dr. Mendoza), texto libre ≤ 5000; el borrador del MPA la imprime bajo la matriz. Y `estrategiaControl` se muestra como **«Estrategia de auditoría»**: el nombre del campo de la API no cambió. **[ACTUALIZACIÓN — 2026-09-17]** `puntuacion`, `riesgoInherente` y `riesgoIncorreccionMaterial` los calcula el servidor: se muestran, nunca se envían. |
| Fila nueva → "Guardar" | `POST /fases/{id}/riesgos` | Body `RiesgoRequest {descripcion (@NotBlank), cicloId (un ciclo del mismo proyecto, si no 400 `cicloId: …`; **[2026-09-30, V35]** reemplaza a `categoria`), manejoRiesgo, impacto, probabilidad, estrategiaControl, comentarios, justificacionNivel, referenciaNia (máx 50), riesgoControl, riesgoDeteccion}`. **Modelo de riesgo de auditoría (2026-09-17):** los dos últimos son `ALTO`\|`MODERADO`\|`BAJO` y opcionales. El **riesgo inherente** es la banda de `puntuacion` (1–5 bajo · 6–12 moderado · 15–25 alto, `lib/riesgo.ts`), y el de **incorrección material** sale de inherente × control; los dos son de solo lectura. El de detección lo sugiere el sistema como inverso del de incorrección material, pero se guarda lo que elija el auditor. `manejoRiesgo`: `"MITIGAR"`\|`"ACEPTAR"`\|`"TRANSFERIR"`\|`"EVITAR"`. `impacto`/`probabilidad`: enteros **1 a 5**. |
| Editar una fila | `PUT /riesgos/{id}` | Mismo body que crear. |
| Borrar una fila | `DELETE /riesgos/{id}` | — |
| Mapa de calor (grilla 5×5 debajo de la tabla) | `GET /fases/{id}/riesgos/mapa-calor` (opcional `?cicloId=` para contar solo los riesgos de un ciclo, **2026-09-30**) | `CeldaMapaCalor[] {impacto, probabilidad, puntuacion, cantidadRiesgos}` — una celda por cada combinación impacto×probabilidad que tenga al menos un riesgo (no vienen las 25 combinaciones si algunas están en cero, chequealo). **[ACTUALIZACIÓN — 2026-09-17]** El mapa no cambió, pero su banda ya no es solo color: **es el riesgo inherente**, y por eso el backend ahora también la calcula (la necesita para el documento del MPA), con los mismos cortes. El Excel de referencia (`0105_Risk-Assessment-Spreadsheet.xlsm`, hoja "Heat Map") tiene un ejemplo de esquema de colores, pero es solo inspiración visual. |
| Botón "Sugerencias IA" → diálogo con Aceptar / Editar y aceptar / Descartar | `POST /fases/{id}/riesgos/sugerencias-ia` (sin cuerpo) | **[2026-09-28]** Punto 1 del candado. Responde `{sugerencias: [{descripcion, cicloId, cicloNombre (el ciclo del proyecto que eligió la IA, o `null`), impacto, probabilidad, referenciaNia, justificacion, justificacionNivel}], cuestionariosLeidos, cuestionariosOmitidos: [{nombreArchivo, motivo}], normasConsultadas, contextoRecortado, modelo}` **sin guardar nada**. Aceptar = `POST /fases/{id}/riesgos` con `sugeridoPorIa: true` (solo al crear; al editar se ignora y la marca queda). **[2026-10-01]** `justificacion` dice de dónde sale el riesgo (se muestra, no se guarda); `justificacionNivel` dice por qué ese impacto y esa probabilidad, y al aceptar se manda en el alta. Tarda ~1 minuto con el modelo local: timeout largo. **409 «Consulta en curso»** si ya hay una consulta a la IA para esa sub-fase (desde el 2026-09-29: una a la vez, ver `ConsultasIaEnCurso`); **409** "Base de conocimientos vacía", **503** IA no disponible, **400** fuera de 4.3. Solo miembros (el administrador no miembro recibe 403, como en toda escritura). |
| Botón "Descargar como imagen" (recomendado, no en el mockup original) | Exportar el mapa de calor renderizado a PNG del lado del cliente, luego `POST /evidencias` con `contexto="ANALISIS_RIESGO"` | `ANALISIS_RIESGO` está reservado en el enum desde el baseline, sin usar hasta ahora. Subir esa imagen la deja disponible para el anexo del borrador del MPA (ver Figura 31). |

### Sub-fase 4.2 — Muestreo aleatorio simple (V39, 2026-09-30)

**Cambio de contrato completo: reemplaza a la MUS de la NIA 530 que había desde el 2026-09-22.** Auditoría pidió
reproducir el muestreo como lo hace CaseWare IDEA (*Random Record Sampling*): el auditor fija **cuántos registros** y un
**número inicial aleatorio (semilla)**, opcionalmente un rango de registros y si se permiten duplicados, y con la
misma población, las mismas partidas específicas y esos parámetros el sorteo da **exactamente los mismos registros**.
Sus palabras: *"No hay cálculos por detrás. Es selección randómica."* Las partidas específicas marcadas antes **no
vuelven a entrar al sorteo**. Se fue todo lo de la MUS: materialidad de ejecución, incorrección esperada, riesgo,
factor de confiabilidad, intervalo, arranque aleatorio, `calculo`, `ejecucion` y `POST /confirmar`.

Tres cambios de forma:

- **Varios muestreos por sub-fase** (uno por población: cuentas por cobrar, inventarios…). Los endpoints de un
  muestreo cuelgan de `/muestreos/{id}`, no de la fase. El permiso es el mismo, miembro del proyecto
  (`esMiembroDeMuestreo`): el administrador que no es miembro solo lee.
- **Los registros se numeran 1..N en el orden del Excel** (`posicion`, la columna «Reg.» de la pantalla). Sobre esa
  numeración trabajan el rango y el sorteo, igual que el número de registro de IDEA. `numeroFila` sigue siendo el
  número que trae la planilla, si se mapeó.
- **El saldo es opcional al importar**: no todas las poblaciones tienen un importe por registro. Hace falta al menos
  una columna. Un registro sin saldo **se importa y puede salir sorteado**; antes se omitía.

El sorteo usa `java.util.Random(semilla)`, cuyo algoritmo fija la especificación de Java: el mismo en cualquier
máquina y versión. Sin duplicados es un Fisher–Yates parcial; con duplicados, extracciones independientes. La
semilla **reproduce dentro de SAD-UCB, no en IDEA**: la misma semilla en IDEA da otra muestra, porque su generador
es otro. Lo que se anota en el papel de trabajo es la semilla, el tamaño, el rango y los duplicados.

**[2026-10-01] CSV.** `vista-previa` y `poblacion` aceptan también un **CSV** (separador `;`, `,` o tabulación,
detectado; UTF-8 con o sin BOM, o Windows-1252; comillas RFC 4180). El backend lo convierte en un libro de una sola hoja
llamada «CSV», así que el contrato (hojas, filas, mapeo, resumen) no cambia. Los montos se guardan como número; un código
con ceros adelante («0012»), uno de cuenta («1.1.01») o uno de más de 15 cifras, como texto. La evidencia guarda el CSV
original (`text/csv`). Un binario que no es Excel ni CSV: 400 «El archivo no es un Excel (.xlsx o .xlsm) ni un CSV.». En
la pantalla, el selector ofrece `.xlsx,.xlsm,.csv` y el botón dice «Cargar población (Excel o CSV)».

**[2026-10-01, V42] Poblaciones de cualquier tipo.** Se probó el muestreo con inventarios, facturas, activos fijos,
nóminas, contratos y reportes contables. Cambios de contrato:

- `PoblacionPaginadaResponse` y `ResultadoMuestreoResponse` suman `columnas` (los nombres del encabezado del Excel) y
  `etiquetas {numero, codigo, descripcion, importe, indiceImporte}` (el nombre de la columna que cumple cada papel, y
  cuál es el importe). Cada `PoblacionElementoResponse` y `MuestreoElementoResponse` suma `datos`: **la fila completa**
  del Excel, un valor por columna (número, o texto tal como se ve; `null` si estaba vacía). Las tres cosas vienen en
  `null` para las poblaciones importadas antes de V42: la pantalla usa entonces las columnas de siempre.
- La tabla de población y la de la muestra muestran las columnas del Excel con sus nombres (`columnasDeLaPoblacion` en
  `lib/muestreo`), el importe como monto y los enteros sin separador de miles (un NIT, un código).
- `PoblacionResumenResponse` suma `filasTotales` (filas que dicen «total»/«subtotal» donde iría la identificación: se
  saltan), `filasOcultas` (se importan igual), `valoresRecortados` (código o descripción más largos que 50/200, se
  recortan en vez de rechazar el archivo) y `celdasCompletadas` (celdas combinadas hacia abajo, completadas salvo en el
  importe). `sinSaldo` es 0 si no se eligió columna de importe.
- El número de registro admite hasta 18 cifras (`numeroFila` y `numeroRegistro`, BIGINT): un N° de factura de 11 se
  guardaba como 2147483647. Con decimales se rechaza diciendo que se elija como código.
- Montos: además de «Bs» y «$», «US$», «USD», «$us» y «BOB»; un «-» solo es cero. Un entero largo en formato General
  se lee completo (antes «1,23457E+12»).
- Observaciones: los títulos usan el nombre de la columna del importe («Registros sin «Valor total»», ««Valor total» en
  cero»); sin columna de importe, las reglas de monto no se aplican. El `.txt` y el Excel del resultado, igual.
- Importar 50.000 registros: de 52 s a unos 8 (inserción por lotes).

### Figura 32 — Lista de muestreos y carga de población (4.2, paso 1)
| Elemento | Endpoint | Notas |
|---|---|---|
| Botones con los muestreos de la sub-fase, al cargar | `GET /fases/{id}/muestreos` | `MuestreoResumenResponse[] {id, nombre, poblacionNombre, totalRegistrosPoblacion, totalMontoPoblacion, tamanoMuestra, ejecutadoEn}`, en orden de creación. `ejecutadoEn` en `null` = sin sorteo vigente. Lista vacía si no hay ninguno. |
| "Nuevo muestreo" | `POST /fases/{id}/muestreos` | Body `{nombre}` (obligatorio, máx 150). 201 con `MuestreoConfiguracionResponse` (ver Figura 33). 400 fuera de la 4.2. |
| "Borrar muestreo" | `DELETE /muestreos/{id}` | 204. Se lleva su población y su muestra. La pantalla pide confirmación. |
| Botón "Subir Excel de población" | `POST /fases/{id}/muestreos/vista-previa` (multipart, campo `archivo`, opcionales `hoja` y `desdeFila`) | **No persiste nada** y cuelga de la fase, no de un muestreo. `PoblacionVistaPreviaResponse {hojas: HojaExcelDto[], hoja, filas: FilaPreviewDto[], desdeFila, hastaFila, totalFilas}` sin cambios: hojas **visibles** (`HojaExcelDto {indice, nombre}`, `indice` = posición real en el libro), tandas de 30 filas (`FilaPreviewDto {numeroFilaExcel (1-based), celdas: string[]}`) que el cliente acumula, `totalFilas` contando contenido y no renglones creados. `.xlsx` y `.xlsm` por firma ZIP; un `.xls` da 400 con instrucciones. |
| Campos "Fila de encabezado" y columnas | el usuario los completa mirando la vista previa | **Índices 0-based.** `filaHeader` es la **primera fila de datos**. Columnas `colNumeroFila`, `colCodigo`, `colCliente`, `colSaldo`: **las cuatro opcionales, al menos una** (si no, 400 «Indica al menos una columna…»). |
| Botón "Importar población" | `POST /muestreos/{id}/poblacion` (multipart) | Campos `archivo`, `nombrePoblacion` (opcional, si no el nombre del archivo), `hoja`, `filaHeader`, y las columnas. 201 con `PoblacionResumenResponse {poblacionNombre, totalRegistrosPoblacion, totalMontoPoblacion, sinSaldo, filasNoDatos: number[], saldosNegativos, saldosEnCero}`. `sinSaldo` son registros **importados** sin importe (ya no hay `omitidasSinSaldo`); `filasNoDatos` son las filas de totales o vacías que se saltaron. **Reemplazo completo**: borra la población anterior, las partidas específicas, el sorteo y el rango (el de otra población no tiene por qué valer). Guarda el Excel como evidencia `POBLACION_MUESTREO`. |

### Figura 32b — Población importada, observaciones y partidas específicas (4.2, paso 1)
| Elemento | Endpoint | Notas |
|---|---|---|
| Tabla de la población | `GET /muestreos/{id}/poblacion?page=0&size=N[&buscar=][&soloPartidas=true][&ordenarPor=&direccion=][&filtro=…]` | **[2026-10-02, B6, V45]** `buscar`: en el código y la descripción, sin mayúsculas, y si es un número también el registro con esa `posicion` (los `%` y `_` se buscan literales). `soloPartidas=true`: solo las partidas específicas **guardadas**. `ordenarPor`: la clave de una columna —`posicion`, `numero`, `codigo`, `cliente`, `saldo`, o `c0`, `c1`… las del Excel— y `direccion` `ASC` (por defecto) o `DESC`; las celdas vacías van al final en los dos sentidos. `filtro` (repetible, **sin corchetes**: `filtro=a&filtro=b`): `columna:modo:valor`, con modo `CONTIENE`, `EMPIEZA`, `NO_CONTIENE` o `IGUAL` en cualquier columna (texto, sin mayúsculas) y `MAYOR`, `MAYOR_O_IGUAL`, `MENOR` o `MENOR_O_IGUAL` en las numéricas; se combinan con Y (dos sobre la misma columna arman un rango), hasta 10. Una columna o un modo que no corresponden, un número que no es número o un `direccion` desconocido: 400 con el motivo. Solo cambian la vista: el sorteo siempre usa la `posicion`. `PoblacionPaginadaResponse {elementos, pagina, totalPaginas, totalElementos, poblacionNombre, totalRegistrosPoblacion, totalMontoPoblacion, columnas, etiquetas, partidasEspecificas, columnasNumericas}` — `totalElementos` es el de lo filtrado, `totalRegistrosPoblacion` el de toda la población, `partidasEspecificas` cuántas hay guardadas, `columnasNumericas` cuáles de `columnas` son numéricas (al menos un número y ningún texto; `null` antes de V42). `PoblacionElementoResponse {id, posicion, numeroFila, codigo, cliente, saldo (puede ser null), seleccionado, datos}`. |
| Tarjeta "Observaciones" | `GET /muestreos/{id}/observaciones` | Reemplaza a `/muestreo/revision`. `ObservacionesResponse {materialidadEjecucion, registros, grupos: [{clave, titulo, sugerencia, cantidad, yaEspecificas}], importesSinCentavos}`. Claves: `SOBRE_MATERIALIDAD` (saldo ≥ la materialidad de **desempeño de 4.1**, redondeada si la hay o si no la calculada; el grupo no aparece si 4.1 no la tiene y `materialidadEjecucion` viene `null`), `SIN_SALDO`, `NEGATIVO`, `CERO`, `CODIGO_REPETIDO`. Vienen todos los grupos aplicables, también con `cantidad` 0 (la pantalla muestra solo los que tienen algo); `yaEspecificas` cuenta los que ya están marcados. `importesSinCentavos` es un recuento, no un grupo. **Señala, no marca.** |
| Botón "Descargar detalle (.txt)" | `GET /muestreos/{id}/observaciones.txt` | `text/plain; charset=UTF-8`, `Content-Disposition: attachment`: el mismo resumen **con cada registro listado** (reg., código, cliente, saldo en «Bs 1.234,56» o «US$» según la moneda del proyecto). Con `Authorization`, así que se descarga como Blob. Pedido de auditoría: *observaciones como documento descargable*. |
| Checkbox "Partida específica" por fila → guardar | `POST /muestreos/{id}/partidas-especificas` | Body `{poblacionElementoIds: [...]}`, **reemplazo completo del conjunto**. 204. Deja sin efecto el sorteo vigente: cambia qué registros pueden salir. |

### Figura 33 — Parámetros del sorteo y ficha de la prueba (4.2, paso 2)
| Campo | Endpoint | Notas |
|---|---|---|
| Toda la pantalla, al cargar | `GET /muestreos/{id}` | `MuestreoConfiguracionResponse {id, faseId, nombre, poblacionNombre, totalRegistrosPoblacion, totalMontoPoblacion, partidasEspecificas, finalidadPrueba, cuentaExaminada, objetivoPrueba, poblacionProbada, unidadMuestreo, procedimiento, definicionError, justificacion, tamanoMuestra, semilla, registroDesde, registroHasta, permitirDuplicados, registrosElegibles, ejecutadoEn, elementosSorteados, version}`. `registrosElegibles` = los del rango que no son partida específica: lo que dice «Pueden salir N de M registros». `registroDesde`/`registroHasta` en `null` = del 1 al último. |
| Nombre, ficha (ocho textos), tamaño, semilla, desde/hasta, duplicados → "Guardar" | `PUT /muestreos/{id}` | Body `MuestreoConfiguracionRequest {nombre (obligatorio, máx 150), finalidadPrueba, cuentaExaminada, objetivoPrueba, poblacionProbada, unidadMuestreo, procedimiento, definicionError, justificacion (máx 5000 cada uno), tamanoMuestra (>0), semilla (0 a 2^53−1), registroDesde, registroHasta (>0), permitirDuplicados, version}`. 400 si `registroDesde > registroHasta`. 409 «Conflicto de edición» con `version` vieja. **Solo cambiar un parámetro del sorteo lo deja sin efecto**; editar la ficha o el nombre no toca la muestra. La semilla **se conserva** siempre: es un parámetro, no el resultado. La semilla la puede generar el cliente (el botón «Generar», `crypto.getRandomValues`, hasta 2.147.483.647) o dejarse vacía: el backend genera una al sortear y la guarda. |
| Botón "Sortear" | `POST /muestreos/{id}/ejecutar` | Sin body. Devuelve `ResultadoMuestreoResponse` (Figura 34). **400 «Configuración de muestreo inválida»** si no hay población, falta el tamaño, `registroHasta` pasa del último registro, o sin duplicados se piden más registros de los que hay en el rango (el mensaje dice cuántos pueden salir y qué cambiar). Volver a sortear sin cambiar nada da la misma muestra. |

### Figura 34 — Resultado de la muestra (4.2, paso 3)
| Elemento | Endpoint | Notas |
|---|---|---|
| Parámetros + tabla, al cargar | `GET /muestreos/{id}/resultado` | `ResultadoMuestreoResponse {ejecutadoEn, semilla, tamanoMuestra, registroDesde, registroHasta, permitirDuplicados, partidasEspecificas, sorteados, elementos}`. `ejecutadoEn` en `null` = no hay sorteo vigente (y `elementos` vacío). `MuestreoElementoResponse {id, tipo ("PARTIDA_ESPECIFICA" \| "ALEATORIO"), posicion, numeroRegistro, codigo, cliente, saldo}`: primero las partidas específicas, después los sorteados por `posicion`. Con duplicados, un registro puede aparecer más de una vez. |
| Botón "Descargar en Excel" (2026-09-30) | `GET /muestreos/{id}/resultado.xlsx` | Papel de trabajo generado al vuelo, siempre del sorteo vigente, con tres hojas: **Muestra** (proyecto, entidad y gestión; población, método, tamaño, semilla, rango, fecha del sorteo, cuántas específicas y sorteados, la nota de reproducción y las tres firmas de la 4.2; la tabla N°, Tipo, Reg., N° de registro, Código, Cliente, Saldo y el total), **Ficha de la prueba** y **Población** (todos los registros, con los de la muestra resaltados y marcados «Partida específica», «Sorteado» o «Sorteado (n veces)»). Los saldos van como **números** con formato de miles; los totales, como fórmulas con su valor ya calculado; la **semilla como texto**, porque Excel guarda 15 cifras y una semilla de 16 se redondearía. Nombre: «Muestreo - <nombre>.xlsx». **409 «Sin sorteo»** si todavía no se sorteó (la pantalla solo ofrece el botón con un sorteo vigente). Sin columnas para el resultado de la prueba: evaluar la muestra es ejecución, fuera del alcance. |
| Preparado / Revisado / Aprobado | igual que la sección 1 | El resultado **no** manda la sub-fase a revisión, y ya no hay "Confirmar muestra": la firma es la de la sub-fase. |

**Alcance (acordado con los tutores):** solo planificación. El sistema diseña y sortea la muestra; evaluar sus
resultados (proyectar errores, NIA 530 párrafos 14–15) es ejecución y queda fuera.

---

## 7. Fase 5 y administración

### Figura 31 — Elaboración del Memorándum de Planificación de Auditoría (5.2)
| Elemento | Endpoint | Notas |
|---|---|---|
| Link "Descargar borrador (.docx)" | `GET /fases/{id}/mpa/borrador` | Devuelve el archivo directo (`Content-Type: application/vnd.openxmlformats-officedocument.wordprocessingml.document`, `Content-Disposition: attachment`) — **no es JSON**, tratalo como blob igual que una descarga de evidencia, pero **sin** necesitar `Authorization` especial más allá del header normal (no pasa por el mecanismo de `evidencia`, se genera al vuelo). Compila datos ya cargados de fases anteriores (antecedentes, objetivos, equipo, materialidad con sus cuentas, riesgos y, desde el 2026-09-29, el **programa de auditoría de 5.1** como sección 7, con la marca «IA» y la justificación de lo aceptado de la IA; formato con la identidad visual de la U.C.B.) y dos anexos con checklist para pegar a mano: flujogramas (3.2, por ciclo) y la imagen del mapa de calor (4.3, `contexto=ANALISIS_RIESGO`) si se subieron. Las secciones sin datos cargados quedan como placeholder `(pendiente)` en vez de fallar — se puede descargar en cualquier momento, incluso con el proyecto recién creado. **Se genera al vuelo en cada llamada, no se persiste como evidencia.** |
| Botón "Subir versión final" | `POST /fases/{id}/mpa/final` (multipart, campo `archivo`) | **[ACTUALIZACIÓN 2026-09-16] Ya no bloquea al subir** (decisión del usuario: un documento equivocado tiene que poder corregirse). Se pueden subir y borrar versiones hasta preparar la sub-fase. Con la sub-fase `PREPARADO`, subir o borrar una evidencia `MPA_FINAL` (por este endpoint o por `/evidencias`) responde 409 `title: "MPA bloqueado"`; `APROBADO` sigue en 409 por `validarNoAprobada`. |
| Estado del MPA | `GET /fases/{id}/mpa` | `MpaResponse {bloqueado, fechaBloqueo}` — **se deriva del estado de la sub-fase**: `bloqueado=true` con `PREPARADO` o `APROBADO`, y `fechaBloqueo` es cuándo se preparó. Una observación lo desbloquea. Nunca 404. "Marcar preparada" en la 5.2 pide confirmación antes (`lib/mpa`). |
| Botón "Revisión IA" | — | Atenuado/"Próximamente" — sin backend, mismo criterio que las demás integraciones de IA. |
| Checkboxes Preparado/Revisado/Aprobado del encabezado | igual que la sección 1 | No son un estado propio del MPA — son el mecanismo genérico de la fase. |

### Sub-fase 5.1 — Asuntos clave de auditoría — nueva desde el 2026-09-30 (V36)
Todavía **sin formulario propio** (auditoría dijo que será parecido a los hallazgos). La pantalla muestra el aviso de
"sin implementar", el encabezado de estado y los documentos de respaldo (`contexto=OTRO`), que sí funcionan.

### Sub-fase 5.3 — Planificación detallada: programa de auditoría (Figura 35) — era la 5.1 hasta el 2026-09-30
Antes era "solo subida de archivos"; ahora es un CRUD de procedimientos como la matriz de 4.3, **y la subida sigue** (`POST /evidencias`, `contexto="PROGRAMA_AUDITORIA"`) para el programa en su formato original.

| Acción | Endpoint | Detalle |
|---|---|---|
| Listar | `GET /fases/{id}/procedimientos` | Solo 5.3 (400 en otra, también en la 5.1 nueva). `ProcedimientoResponse[] {id, faseId, riesgoId, riesgoDescripcion, cicloId, cicloNombre, procedimiento, aserciones (lista, en el orden del catálogo; **2026-09-30**: puede haber más de una), responsable, referenciaPapelTrabajo, referenciaNia, sugeridoPorIa, justificacionAceptacion, creadoEn, version}`, en el orden en que se cargaron. Los nombres ya vienen resueltos; si el riesgo se borró, `riesgoId` y `riesgoDescripcion` llegan `null` (ON DELETE SET NULL). |
| Agregar | `POST /fases/{id}/procedimientos` | Body `{procedimiento (obligatorio, ≤5000), riesgoId, cicloId, aserciones (lista), responsable (texto, ≤260), referenciaPapelTrabajo (≤20), referenciaNia (≤50), sugeridoPorIa, justificacionAceptacion}`. `riesgoId` tiene que ser un riesgo de la 4.3 **del mismo proyecto**, `cicloId` un ciclo del proyecto: si no, 400 `campo: motivo`. `responsable` es texto libre desde V34 (2026-09-29): la pantalla ofrece primero el equipo del encargo de 2.1 («Nombre · Cargo», puede no tener cuenta) y después los miembros («Nombre · Rol»); el backend no lo valida contra ninguna lista. `asercion`: `EXISTENCIA`, `OCURRENCIA`, `INTEGRIDAD`, `EXACTITUD`, `VALORACION`, `CORTE`, `CLASIFICACION`, `DERECHOS_OBLIGACIONES`, `PRESENTACION`. |
| Editar / borrar | `PUT` / `DELETE /procedimientos/{id}` | `version` para el bloqueo optimista (409). Uno ajeno o inexistente: 403. |
| "Sugerir procedimientos con IA" | `POST /fases/{id}/procedimientos/sugerencias-ia` | Punto 2 del candado. **No guarda nada.** `{sugerencias: [{riesgoId, riesgoDescripcion, cicloId (el del riesgo), procedimiento, aserciones, referenciaNia, justificacion}], riesgosConsultados: [{id, descripcion}], riesgosSinConsultar, normasConsultadas, modelo}`. Consulta hasta 4 riesgos por vez —primero los que no tienen procedimientos, luego por puntuación— y hasta 4 sugerencias. ~1–2 min con el modelo local. **409 «Consulta en curso»** si ya hay una consulta a la IA para esa sub-fase (desde el 2026-09-29: una a la vez, ver `ConsultasIaEnCurso`); **409** "Sin riesgos evaluados" (matriz de 4.3 vacía) o "Base de conocimientos vacía"; **503** IA no disponible. Aceptar = `POST /fases/{id}/procedimientos` con `sugeridoPorIa: true` y `justificacionAceptacion`. |

**Justificación de la aceptación (2026-09-28, 4.3 y 5.1):** crear con `sugeridoPorIa: true` exige `justificacionAceptacion` (al menos 10 caracteres, máx. 2000) → si no, 400 `justificacionAceptacion: …`. En un elemento cargado a mano se ignora. Al editar uno de la IA, si viene la reemplaza y si no viene queda la que tenía. Se devuelve en `RiesgoResponse` y `ProcedimientoResponse`.

### Bitácora del sistema (solo ADMINISTRADOR) — pantalla nueva, 2026-09-20

No estaba en los mockups: se agregó junto con la separación de funciones. La tabla `auditoria_log`
existía desde el primer sprint y **no había forma de leerla** sin entrar a la base.

| Campo | Endpoint | Notas |
|---|---|---|
| Tabla (paginada), al cargar | `GET /auditoria?page=0&size=N` | Solo `ADMINISTRADOR` (403 para el resto). `AuditoriaLogResponse {id, usuarioId, usuarioEmail, proyectoId, accion, detalle, creadoEn}`, con forma `PagedModel`. **Viene del más reciente al más antiguo** por defecto (orden por `id` descendente); sin ese default, Postgres pagina sin `ORDER BY` y la primera página trae lo más viejo. `usuarioEmail` puede venir `null` si esa cuenta ya no existe — la fila sobrevive a lo que describe y el id queda como rastro. |
| Filtros | mismos parámetros opcionales en `GET /auditoria`: `q`, `soloAdministradores`, `accion`, `usuarioId`, `proyectoId`, `desde`, `hasta` | Se combinan con AND; los ausentes no filtran. `desde`/`hasta` van en ISO-8601 **con zona** (`2026-09-20T00:00:00-04:00`); ojo con el selector de fecha, que da medianoche: para que "hasta hoy" incluya hoy hay que mandar el fin del día. `q` busca texto parcial, sin distinguir mayúsculas, en el **nombre o el correo de quien hizo la acción** — no busca dentro del detalle. `usuarioId` es la versión exacta del mismo filtro, útil para enlazar a "todo lo de esta persona". `soloAdministradores=true` deja solo las acciones de quienes tienen hoy ese rol. |
| Nota sobre `soloAdministradores` | — | **Filtra por el rol actual, no por el que la persona tenía al ejecutar la acción**: la bitácora guarda el id del autor, no su rol de entonces. Si a alguien se le dio el rol después, sus acciones anteriores aparecen igual; si se le quitó, dejan de aparecer. Guardar el rol histórico en cada fila sería lo exacto, pero es otra migración y solo serviría hacia adelante. **Decilo en la pantalla** cuando el filtro esté activo: un resultado que se lee mal es peor que no filtrar. Los dos filtros por autor (`q` y `soloAdministradores`) excluyen las filas sin autor. |
| Desplegable de acciones | `GET /auditoria/acciones` | Array de strings con los valores que **hoy** existen en la tabla, ordenados. Se pide en vez de escribir la lista en el cliente, para que el filtro no quede corto cuando el backend registre algo nuevo. |
| Columna "Detalle" | (del mismo `AuditoriaLogResponse`) | `detalle` es el JSON crudo de la columna `JSONB` y **cambia según la acción**: `USUARIO_ROL_CAMBIADO` trae `{usuarioId, email, de, a}`; `USUARIO_CREADO`, `{usuarioId, email, rol}`; las de fase, lo que el aspecto sacó de los parámetros. Hay que traducirlo antes de mostrarlo (en el frontend, `lib/auditoria.ts`) y **no romperse con una acción desconocida**: mostrar el nombre crudo legible es mejor que esconder la fila. |

**Acciones registradas hoy:** `FASE_PREPARADA`, `FASE_APROBADA`, `FASE_OBSERVADA`, `PROYECTO_ELIMINADO`,
`USUARIO_CREADO`, `USUARIO_ROL_CAMBIADO`, `USUARIO_DESACTIVADO`, `USUARIO_REACTIVADO`.

**La bitácora es solo lectura**: no hay POST, PUT ni DELETE, a propósito. Las entradas las escribe el
backend; ningún cliente puede agregar, editar ni borrar una.

**Notificación del sistema (nueva forma):** cuando se crea, suspende, reactiva o cambia de rol a un
**administrador**, los demás administradores activos reciben una notificación con `proyectoId` y
`faseId` en `null`. Es la primera que no cuelga de un proyecto: al abrirla no hay a dónde navegar,
solo se marca como leída.

### Figura 27 — Gestión de usuarios (solo ADMINISTRADOR)
| Elemento | Endpoint | Notas |
|---|---|---|
| Tabla (paginada), al cargar | `GET /usuarios?page=0&size=N` | Exclusivo ADMINISTRADOR (gateado a nivel de `SecurityConfig`, no por `@PreAuthorize` puntual — 403 para cualquier otro rol). `UsuarioResponse {id, nombre, email, rolSistema, activo}`. Respuesta con forma `{content: [...], page: {size, number, totalElements, totalPages}}` (`PagedModel` de Spring Data, no HATEOAS). |
| Buscador (texto libre) | `GET /usuarios?q=texto` | Matchea parcial, sin distinguir mayúsculas, contra `nombre` **o** `email` (un solo campo de búsqueda, no dos). Opcional — ausente o vacío ("" o solo espacios) trae el listado completo, igual que hoy. **No resuelve acentos**: buscar "perez" no encuentra a "Pérez" — asumido a propósito. Combina con `activo` (AND, no OR): `?q=ana&activo=true` trae solo activos que además matcheen "ana". |
| Toggle "Mostrar inactivos" | `GET /usuarios?activo=false` (o `activo=true` para solo activos; ausente trae ambos) | Ya estaba previsto en el diseño original de esta pantalla. |
| Botón "Nuevo usuario" | `POST /usuarios` | Body `UsuarioCreateRequest {nombre, email, password, rolSistema}`. `password` tiene la misma regla `@PasswordSegura` que el registro (Figura 14): 8-72 caracteres (medidos en bytes UTF-8 para el máximo), letra + número. **Única forma de crear alguien directo con rol `ADMINISTRADOR`** — el registro público (Figura 14) siempre da `USUARIO`. |
| "Editar" por fila | `PUT /usuarios/{id}` | Body `UsuarioUpdateRequest {nombre, email, rolSistema, activo}` — actualiza los 4 campos juntos (no hay PATCH parcial). **409 si el ADMINISTRADOR logueado se edita a sí mismo** con `activo:false` o con `rolSistema` distinto de `ADMINISTRADOR` (`title: "Auto-bloqueo"`) — perdería el acceso en el acto. Sobre cualquier otra fila (incluido otro ADMINISTRADOR) funciona normal: el sistema **admite varios administradores** y uno puede suspender o degradar a otro. Cuando el afectado es administrador, la acción queda en la bitácora y **los demás administradores reciben una notificación**; la UI lo confirma nombrando esa consecuencia. |
| "Desactivar" / "Reactivar" por fila | `DELETE /usuarios/{id}` para desactivar; `PUT /usuarios/{id}` con `activo:true` para reactivar | `DELETE` es **borrado lógico** (`activo=false`), no elimina la fila. El "Estado" de la tabla es literalmente `activo: true/false` → "Activo"/"Inactivo", **no** un estado de proceso. Un usuario desactivado no puede loguearse; sus tokens vigentes dejan de servir en el siguiente request. **⚠️ Nuevo: 409 si el ADMINISTRADOR logueado intenta desactivarse a sí mismo** (`title: "Auto-bloqueo"`) — deshabilitá o escondé el botón "Desactivar" en la fila del propio usuario logueado para no ofrecer una acción que siempre va a rechazar. |
| "Restablecer contraseña" por fila (botón de la llave) | `POST /usuarios/{id}/resetear-password` | **[2026-09-20]** Devuelve `{password}` **en claro, una sola vez**: el backend la genera (forma dictable `xxxx-xxxx-xxxx`, sin caracteres que se confundan), la marca como temporal y no la vuelve a mostrar — de la base solo sale el hash. Se muestra en `DialogoPasswordTemporal.vue`, que **no se cierra por accidente** (`closable`, `closeOnEscape` y `dismissableMask` en false, las tres hacen falta) y avisa que si se pierde hay que generar otra. Existe porque no hay correo: el administrador se la entrega a la persona por fuera del sistema. Efectos: cierra las sesiones abiertas del afectado, queda en la bitácora (sin la contraseña) y le llega una notificación; si el afectado es administrador, se avisa a los demás. **409 (`title: "Auto-bloqueo"`) sobre la propia cuenta.** El botón se deshabilita con `motivoBloqueoResetear` en dos casos: cuenta propia y cuenta inactiva (esta última es criterio de la UI — el backend dejaría, pero la contraseña nacería inútil porque un inactivo no puede entrar). `UsuarioResponse` trae `passwordTemporal: boolean`, que la tabla muestra como etiqueta. |

---

## 8. Lo que todavía no existe (no construir la UI asumiendo que sí)

| Función | Dónde aparecería en los mockups | Estado |
|---|---|---|
| Identificar candidatos de muestreo por IA | Figura 32b | **Descartado (2026-09-30).** Su lugar lo ocupan las observaciones de la población (`GET /muestreos/{id}/observaciones`), que son reglas fijas y no un modelo. Las sugerencias de riesgos (4.3) y de procedimientos (5.3) por IA sí existen desde el 2026-09-28/29. |
| Revisión del MPA por IA | Figura 31 | Diseñado (`HANDOFF.md` §7), sin implementar. |
| Notificación de invitación con botones de acción integrados | Figura 15 | La invitación en sí existe (§3.2); lo que falta es que `Notificacion` traiga un id de invitación estructurado — hoy hay que cruzar dos endpoints a mano en el frontend. |
| Despliegue real a GCS (`sad-ucb.storage.tipo=gcs`) | — | El código existe (`GcsStorageService`) pero nunca se probó contra un bucket real — no hay cuenta de GCP todavía. Todo el almacenamiento hoy es local (`sad-ucb.storage.tipo=local`, por defecto). |
| Notificaciones por correo (solo in-app hoy) | — | No decidido si hace falta — implicaría proveedor SMTP. |
| Edición de proyecto con campo período editable en la UI | Figura 17 (no en el mockup original) | El backend ya soporta editar `periodo` vía `PUT /proyectos/{id}` (opcional en el body); falta la pantalla/campo en el frontend. Útil sobre todo para corregir proyectos que quedaron con `periodo=SIN_PERIODO`. |

---

## 9. Referencia rápida — todos los endpoints

| Método | Path | Pantalla(s) | Rol |
|---|---|---|---|
| POST | `/auth/register` | 14 | público |
| POST | `/auth/login` | 13 | público |
| POST | `/auth/refresh` | — | público (requiere refresh token válido) |
| POST | `/auth/logout` | — | autenticado |
| POST | `/auth/google` | 13, 14 | público (requiere un ID token de Google) |
| POST | `/auth/google/registro` | 13, 14 | público (requiere un ID token de Google) |
| POST | `/auth/definir-password` | perfil | autenticado, cuenta sin contraseña |
| GET | `/auth/me` | — | autenticado |
| GET | `/usuarios?q=&activo=` (ambos opcionales) | 27 | ADMINISTRADOR |
| POST | `/usuarios` | 27 | ADMINISTRADOR |
| PUT | `/usuarios/{id}` | 27 | ADMINISTRADOR. 409 auto-bloqueo sobre la propia cuenta |
| DELETE | `/usuarios/{id}` | 27 | ADMINISTRADOR. 409 auto-bloqueo sobre la propia cuenta |
| POST | `/usuarios/{id}/resetear-password` | 27 | ADMINISTRADOR. 409 sobre la propia cuenta |
| GET | `/dashboard` | 15, 20 | autenticado |
| GET | `/proyectos?q=&estado=&periodo=` (los tres opcionales, `periodo=SIN_PERIODO` para los sin cohorte) | 19 | autenticado (autoscoped) |
| GET | `/proyectos/periodos` | 19 | autenticado (autoscoped) |
| POST | `/proyectos` | 16 | autenticado |
| GET | `/proyectos/{id}` | 17 | miembro |
| PUT | `/proyectos/{id}` | — | miembro |
| DELETE | `/proyectos/{id}` | — | revisor. Borrado físico, sin pantalla propia en los mockups todavía. **409 si el proyecto tiene alguna fase `APROBADO`** (`title: "Proyecto con fases aprobadas"`) — es trabajo terminado y calificado, no se borra; el borrado queda para proyectos creados por error o de prueba. |
| GET | `/proyectos/{id}/fases` | 17 | miembro |
| GET | `/proyectos/{id}/miembros` | 27-símil | miembro |
| POST | `/proyectos/{id}/miembros` | — | miembro |
| PUT | `/proyectos/{id}/miembros/{usuarioId}` | — | miembro |
| DELETE | `/proyectos/{id}/miembros/{usuarioId}` | 17 ("Salir") | miembro |
| POST | `/proyectos/{id}/invitaciones` | 16 | miembro |
| GET | `/proyectos/{id}/invitaciones` | — | miembro |
| GET | `/invitaciones` | 15 | autenticado (autoscoped) |
| POST | `/invitaciones/{id}/aceptar` | 15 | el invitado |
| POST | `/invitaciones/{id}/rechazar` | 15 | el invitado |
| GET | `/notificaciones` | 15 | autenticado (autoscoped) |
| PATCH | `/notificaciones/{id}/leer` | 15 | dueño de la notificación |
| GET | `/fases/{id}` | todas las de fase | miembro de la fase |
| GET | `/fases/{id}/historial` | todas las de fase | miembro de la fase |
| POST | `/fases/{id}/preparar` | todas las de fase | miembro de la fase |
| POST | `/fases/{id}/retirar` | todas las de fase | miembro de la fase |
| POST | `/fases/{id}/revisar` | todas las de fase | gerente, supervisor o socio de la fase |
| POST | `/fases/{id}/deshacer-revision` | todas las de fase | gerente, supervisor o socio de la fase |
| POST | `/fases/{id}/aprobar` | todas las de fase | socio de la fase |
| POST | `/fases/{id}/observar` | todas las de fase | revisor o socio de la fase |
| GET/PUT | `/fases/{id}/entorno-externo` | 21 | miembro de la fase |
| GET/PUT | `/fases/{id}/naturaleza-entidad` | 22 | miembro de la fase |
| GET/PUT | `/fases/{id}/alcance-objetivo` | 23 | miembro de la fase |
| GET/PUT | `/fases/{id}/tiempo-recurso` | 24 | miembro de la fase |
| GET/PUT | `/fases/{id}/materialidad` | 29 | miembro de la fase |
| GET/POST | `/fases/{id}/riesgos` | 30 | miembro de la fase |
| PUT/DELETE | `/riesgos/{id}` | 30 | miembro de la fase |
| GET | `/fases/{id}/riesgos/mapa-calor` | 30 | miembro de la fase |
| POST | `/fases/{id}/riesgos/sugerencias-ia` | 30 | miembro de la fase |
| GET/POST/PUT | `/proyectos/{id}/ciclos`, `/ciclos/{id}` | 25, 26 | miembro |
| DELETE | `/ciclos/{id}` | 25, 26 | miembro |
| POST | `/evidencias` | 25, 26, 29, 30 | miembro de la fase |
| GET | `/proyectos/{id}/evidencias?contexto=&cicloId=&faseId=` (los tres opcionales) | 25, 26 | miembro |
| GET | `/evidencias/{id}/download` | 25, 26 | miembro de la evidencia |
| POST | `/evidencias/{id}/versiones` | 25, 26 | miembro de la evidencia |
| GET | `/evidencias/{id}/versiones` | 25, 26 | miembro de la evidencia |
| DELETE | `/evidencias/{id}` | 25, 26 | miembro de la evidencia |
| GET/POST | `/fases/{id}/muestreos` | 32 | miembro de la fase |
| POST | `/fases/{id}/muestreos/vista-previa` | 32 | miembro de la fase |
| GET/PUT/DELETE | `/muestreos/{id}` | 32, 33 | miembro del proyecto del muestreo |
| POST/GET | `/muestreos/{id}/poblacion` | 32, 32b | miembro del proyecto del muestreo |
| POST | `/muestreos/{id}/partidas-especificas` | 32b | miembro del proyecto del muestreo |
| GET | `/muestreos/{id}/observaciones`, `/muestreos/{id}/observaciones.txt` | 32b | miembro del proyecto del muestreo |
| POST | `/muestreos/{id}/ejecutar` | 33, 34 | miembro del proyecto del muestreo |
| GET | `/muestreos/{id}/resultado` | 34 | miembro del proyecto del muestreo |
| GET | `/muestreos/{id}/resultado.xlsx` | 34 | miembro del proyecto del muestreo |
| GET | `/fases/{id}/mpa` | 31 | miembro de la fase |
| GET | `/fases/{id}/mpa/borrador` | 31 | miembro de la fase |
| POST | `/fases/{id}/mpa/final` | 31 | miembro de la fase |
| GET/POST | `/proyectos/{id}/hallazgos` | 17 (botón) | miembro |
| PUT/DELETE | `/hallazgos/{id}` | — | miembro |
| GET/POST | `/proyectos/{id}/evaluaciones` | — (sin pantalla en el mockup) | miembro (GET) / revisor (POST) |
| GET | `/diccionario` | 18 | autenticado |
| POST/DELETE | `/diccionario`, `/diccionario/{id}` | 18 | ADMINISTRADOR |
| GET | `/diccionario/{id}/download` | 18 | autenticado |
| POST/DELETE | `/diccionario/{id}/ia` | 18 | ADMINISTRADOR |

---

## 10. Códigos de error nuevos a manejar (sesión 2026-09-07)

Además del formato general de errores de la sección 1, estos dos `title` son nuevos — vale la pena manejarlos explícitamente en el cliente HTTP (interceptor/wrapper) si el frontend ya centraliza el manejo de errores por `title`/`status`:

| `status` | `title` | Cuándo aparece | Qué hacer en la UI |
|---|---|---|---|
| 409 | `Auto-bloqueo` | ADMINISTRADOR editando/desactivando/eliminando su propia cuenta (Figura 27) | Mostrar `detail` tal cual; idealmente, deshabilitar la acción antes de que el usuario la intente (ver Figura 27 arriba). |
| 409 | `Proyecto con fases aprobadas` | Intentando `DELETE /proyectos/{id}` sobre un proyecto con alguna fase `APROBADO` | Mostrar `detail`; no hay forma de forzar el borrado, es una regla de negocio fija. |

---

*Copia sincronizada del `GUIA_ENDPOINTS_FRONTEND.md` del repo `sad-ucb-backend`, actualizada el 2026-09-07 a partir del código real (DTOs, controllers, validaciones) tras el lote de 5 correcciones de esa sesión (auto-bloqueo de ADMINISTRADOR, borrado de proyectos con FK arregladas + guard de fases aprobadas, contraseña medida en bytes UTF-8, filtro `periodo=SIN_PERIODO`, bootstrap de rescate — este último sin impacto en el frontend). Ante cualquier duda de contrato, `GET /v3/api-docs` con la app corriendo es la fuente de verdad — este documento puede quedar desactualizado si el backend cambia después de esta fecha.*
