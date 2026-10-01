# SAD-UCB Frontend

Este es el frontend del **Sistema de Auditoría Digital UCB (SAD-UCB)**, trabajo dirigido de Andrés Mauricio Avilés Camacho (Ingeniería de Sistemas, Universidad Católica Boliviana). El backend es un proyecto Spring Boot separado, ya implementado, en otro repositorio en esta misma máquina.

## Memoria del proyecto frontend entre sesiones

**Lee `NEXT_STEPS.md` (raíz de este repo) al retomar trabajo** — tiene el estado actual, el plan de trabajo en sprints (F0–F9) ordenado por dependencia, las decisiones ya tomadas y las preguntas abiertas. Es el equivalente del `NEXT_STEPS.md` del backend. Actualízalo al final de cada sesión. `README.md` documenta el stack y la estructura de carpetas.

Otros documentos de referencia:

- **`GUIA_FRONTEND.md`** (raíz) — mapa pantalla-por-pantalla (Figuras 13–34) a endpoints exactos: request, response, rol, errores. Generado del código real del backend el 2026-09-03. **Es la referencia principal al implementar cada vista.**
- **`docs/mockups-canvas.md`** — texto extraído del canvas de mockups (23 pantallas + notas). El diseño visual real está en el artifact: <https://claude.ai/artifact/GDADk4ydiNzeiSeGAv3rtY>

## Dónde está el backend

```
C:\Users\andre\OneDrive\Documentos\GitHub\sad-ucb-backend
```

**Antes de empezar a trabajar, lee estos dos archivos completos** (son la memoria del proyecto backend entre sesiones, no algo opcional):

- `C:\Users\andre\OneDrive\Documentos\GitHub\sad-ucb-backend\HANDOFF.md` — dominio completo: modelo de datos, reglas de negocio, máquina de estados de fases, RBAC, contrato de integración con IA, decisiones ya cerradas (marcadas `[RESUELTO]`/`[ACTUALIZACIÓN]`)
- `C:\Users\andre\OneDrive\Documentos\GitHub\sad-ucb-backend\NEXT_STEPS.md` — qué está implementado ahora mismo, qué falta, decisiones tomadas sesión por sesión con su motivo. **Revisa la sección "Estado actual" al principio del archivo cada vez que retomes trabajo** — cambia con cada sesión del lado del backend.

No asumas nada del backend sin haber leído estos dos archivos primero — evita repetir decisiones de diseño que ya se tomaron y quedaron documentadas ahí, o construir contra un contrato de API que no es el real.

## Cómo levantar el backend en local

```bash
cd C:\Users\andre\OneDrive\Documentos\GitHub\sad-ucb-backend
docker compose up -d                                    # Postgres 18 + pgvector
mvn spring-boot:run -Dspring-boot.run.profiles=dev       # arranca en :8080
```

Confirmar que levantó: `GET http://localhost:8080/actuator/health` → `{"status":"UP"}`.

Usuario ADMINISTRADOR de arranque (solo perfil `dev`, sembrado automático si no hay ninguno): `admin@ucb.edu.bo` / `admin123`.

## Contrato de la API

- **Base URL local:** `http://localhost:8080`
- **Documentación viva** (fuente de verdad real, generada del código — más confiable que cualquier resumen escrito a mano): `http://localhost:8080/swagger-ui.html` (interactiva) o `http://localhost:8080/v3/api-docs` (OpenAPI JSON crudo, para generar un cliente tipado si hace falta) Solo en el perfil `dev`: fuera de él están apagados a propósito y responden 404.
- **Auth** (`/api/v1/auth`, sin token): `POST /register`, `POST /login`, `POST /refresh`, `POST /logout`, `GET /me` (con token). Desde el 2026-09-30 (V40) también **Continuar con Google**: `POST /google` y `POST /google/registro` (con el ID token de Google), y `POST /definir-password` (con token) para las cuentas creadas con Google, que no tienen contraseña. Sin límite de dominio a propósito. Contrato en `GUIA_FRONTEND.md`.
- **Todo el resto de endpoints** requiere header `Authorization: Bearer <accessToken>`
- **Vida de los tokens:** access token 30 min, refresh token 7 días, con **rotación** — cada llamada a `/refresh` invalida el refresh token usado y devuelve uno nuevo (no reusar un refresh token ya canjeado, falla) El **logout revoca el par completo** desde el 2026-09-21 (access + el refresh de ese mismo par), sin que el cliente tenga que mandar nada: cierra la sesión de ese dispositivo, no las de los demás.
- **Errores:** siempre `ProblemDetail` (RFC 7807) — `{"status": ..., "title": "...", "detail": "..."}`, nunca un formato de error propio o inconsistente entre endpoints
- **Subidas de archivo:** `multipart/form-data` (nunca JSON con base64)
- **Descargas de archivo** (evidencias, diccionario, borrador del MPA, observaciones y resultado del muestreo): requieren el header `Authorization`, así que **no se pueden usar como `<a href="...">` directo** — el navegador no manda el header en un link simple. Hay que hacer `fetch`/`axios` con el header, recibir la respuesta como `Blob`, y disparar la descarga desde ahí (`URL.createObjectURL` + link invisible clickeado programáticamente, o el equivalente del framework que uses)
- **CORS:** ya configurado en el backend, permite por defecto `http://localhost:5173`, `http://localhost:3000` y `http://localhost:4200` (Vite/CRA/Angular). Si tu servidor de desarrollo corre en otro puerto, hay que agregarlo a la variable de entorno `SAD_UCB_CORS_ALLOWED_ORIGINS` del backend (o correr el frontend en uno de esos tres puertos, más simple)

## Forma general del dominio (resumen — el detalle real está en HANDOFF.md)

- Un **proyecto** de auditoría tiene 12 sub-fases fijas (11 hasta el 2026-09-30: la fase 5 se reordenó en 5.1 Asuntos clave de auditoría, 5.2 MPA y 5.3 Planificación detallada, que es el programa de auditoría que antes era la 5.1), agrupadas en 5 fases padre (conocimiento de la entidad → alcance y objetivos → control interno → riesgos y materialidad → elaboración del MPA). El catálogo exacto (códigos, nombres, orden) está en `FaseCatalogo.java` del backend.
- Cada sub-fase tiene su propio estado: `NULL`/`OBSERVADO` → `PREPARADO` → `APROBADO` (terminal, sin vuelta atrás). Desde el 2026-09-30 (V41) hay además `EN_PROCESO`: el primer guardado de contenido saca a una sub-fase de "Por iniciar" (`NULL`), y retirar de revisión sin observación vuelve ahí. Un operativo la prepara, un revisor la aprueba o la observa (con comentario obligatorio). Desde el 2026-09-22 el operativo también puede **retirarla de revisión** (`POST /fases/{id}/retirar`) mientras esté `PREPARADO`, para deshacer un "preparar" por error: vuelve a `OBSERVADO` si venía de una observación, o a `NULL` si no.
- Roles a nivel proyecto: `SOCIO`, `GERENTE`, `SUPERVISOR`, `SENIOR`, `JUNIOR`. Desde el 2026-09-30 (V37) hay **tres firmas por sub-fase**: cualquier miembro elabora (Preparado), `GERENTE`/`SUPERVISOR` revisan —y el `SOCIO` también, desde el mismo 2026-09-30— (Revisado; bloquea el contenido) y el `SOCIO` aprueba (Aprobado, terminal). Observan revisores y socio. Quien elaboró puede revisar; cada firma se ve con nombre y fecha. La distinción exacta está en `RolProyecto` del backend. A nivel sistema: `ADMINISTRADOR`/`USUARIO`.
- El `ADMINISTRADOR` gestiona usuarios, el diccionario y la bitácora del sistema, y **ve** todos los proyectos, pero **no escribe** en los que no es miembro: desde el 2026-09-20 su pase libre vale solo para peticiones GET (403 en preparar, aprobar, editar contenido, subir evidencias o tocar el equipo). La única excepción es borrar un proyecto. Hay separación de funciones a propósito — el detalle y el motivo están en `HANDOFF.md` §5.
- **Contraseña temporal** (2026-09-20). No hay ni puede haber "olvidé mi contraseña" mientras no haya correo, así que un `ADMINISTRADOR` restablece la de otra persona (`POST /usuarios/{id}/resetear-password`): el backend genera una al azar, la devuelve **en claro una sola vez** para que se la entregue a mano, y marca la cuenta. Mientras esa marca esté puesta, **toda la API le responde 403** salvo `GET /auth/me`, `POST /auth/cambiar-password` y `POST /auth/logout`. Afecta a cualquier pantalla, no solo a la de usuarios: ese 403 llega con `title: "Contraseña temporal"` y **no** hay que confundirlo con el de permisos ni tratarlo como sesión inválida — la sesión es válida, y cerrarla expulsaría a quien está haciendo lo correcto. `GET /auth/me` trae `passwordTemporal: boolean`.
- Según la sub-fase, el contenido es un formulario propio, una subida de archivos genérica (`evidencia`), o ambos.
- **La IA, hoy** (2026-09-28): el servicio Python existe en el repo hermano `C:/Users/andre/OneDrive/Documentos/GitHub/sad-ucb-ia` y la base de conocimiento desde el diccionario (`POST/DELETE /diccionario/{id}/ia`) **funciona** si el backend arranca con `SAD_UCB_IA_URL=http://localhost:8000`; sin esa variable responde 503. El modelo de lenguaje es local (**Ollama**, `llama3.1:8b`) para la demostración, intercambiable por Gemini sin tocar el backend. **El punto 1, sugerencia de riesgos en 4.3, funciona desde el 2026-09-28** (`POST /fases/{id}/riesgos/sugerencias-ia`, botón «Sugerencias IA» de la matriz): no guarda nada, y lo que el usuario acepta entra por el alta normal con `sugeridoPorIa: true`; tarda ~1 minuto con el modelo local. **El punto 2, sugerencia de procedimientos en el programa de auditoría (hoy 5.3, era 5.1), funciona desde el 2026-09-29**, junto con el formulario del programa de auditoría (`/fases/{id}/procedimientos`, Figura 35). **Aceptar cualquier sugerencia exige una justificación escrita** (`justificacionAceptacion`, al menos 10 caracteres), que queda guardada y se ve en la tabla. El backend todavía no está desplegado a ningún entorno real (todo es local, Cloud Run pendiente de que exista la cuenta de GCP).

## Convenciones a mantener del lado del frontend

- El backend está en español (nombres de campos, mensajes de error) — mantené esa consistencia en el frontend en vez de mezclar idiomas en la UI/nombres de variables que reflejen el dominio.
- Cuando algo del contrato de la API no esté claro, confirmalo contra `/v3/api-docs` o preguntá — no lo inventes ni asumas un shape distinto al real.
