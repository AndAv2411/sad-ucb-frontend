# Guion de demostración — SAD-UCB

Recorrido completo del sistema, en el orden en que se usa de verdad: un docente crea un encargo de
auditoría, arma el equipo, los estudiantes trabajan las 11 sub-fases y el docente revisa, observa,
aprueba y califica. Al final, la administración del sistema.

- **Versión completa:** unos 50 minutos, actos 1 a 10.
- **Versión corta (25 min):** actos 1, 2, 3, 6 (solo 4.1 y 4.3), 8, 9 y 10. El resto se muestra ya
  resuelto en el proyecto 99.

Ensayado de punta a punta contra el backend real el **22 de septiembre de 2026**: 125 comprobaciones
en verde (ver "Resultado del ensayo" al final).

---

## Antes de empezar (15 minutos antes)

1. **Docker Desktop abierto.** Después, en `sad-ucb-backend`:

   ```bash
   docker compose up -d
   mvn spring-boot:run -Dspring-boot.run.profiles=dev
   ```

   Esperar a `Started BackendApplication` y comprobar <http://localhost:8080/actuator/health> →
   `{"status":"UP"}`.

2. En `sad-ucb-frontend`: `npm run dev` → <http://localhost:5173>.

3. **Dos ventanas lado a lado**, porque cada una guarda su propia sesión:
   - **Ventana normal de Edge → el docente.**
   - **Ventana InPrivate (Ctrl+Shift+N) → el estudiante.**

   Al cambiar de una a otra, la pantalla se actualiza sola. Si algo no aparece, **F5**.

4. Tener abierta la carpeta de archivos (abajo) para arrastrarlos o elegirlos rápido.

### Usuarios

| Papel en la demo   | Correo                       | Contraseña | Rol                                                          |
| ------------------ | ---------------------------- | ---------- | ------------------------------------------------------------ |
| Docente            | `docente.demo@ucb.edu.bo`    | `Demo2026` | Supervisor en el proyecto 99; Gerente en el que crea en vivo |
| Estudiante         | `estudiante.demo@ucb.edu.bo` | `Demo2026` | Junior                                                       |
| Segundo estudiante | `companero.demo@ucb.edu.bo`  | `Demo2026` | Para mostrar invitaciones y roles                            |
| Administrador      | `admin@ucb.edu.bo`           | `admin123` | ADMINISTRADOR del sistema                                       |

> **Usar los usuarios demo y no el admin para el recorrido.** La base de desarrollo tiene decenas de
> proyectos y usuarios de pruebas automáticas. Un usuario normal solo ve sus proyectos, así que con
> los usuarios demo todo se ve limpio. El admin ve todo, incluida esa basura: úsalo solo en el acto 10.

### Archivos

Carpeta: `C:\Users\andre\OneDrive\Documentos\SAD-UCB-demo\archivos`

| Archivo                                 | Dónde se sube                                                     |
| --------------------------------------- | ----------------------------------------------------------------- |
| `respaldo-general.pdf`                  | Documentos de respaldo de cualquier sub-fase                      |
| `1.2-analisis-riesgo-entidad.pdf`       | 1.2 · Documentos de respaldo, con una descripción                 |
| `3.1-cuestionario-ci-ventas.pdf`        | 3.1 · con el ciclo "Ventas"                                       |
| `3.2-flujograma-ventas.pdf`             | 3.2 · con el ciclo "Ventas"                                       |
| `4.1-estados-financieros-2025.pdf`      | 4.1 · Estados financieros                                         |
| `4.2-poblacion-cuentas-por-cobrar.xlsx` | 4.2 · Cargar población                                            |
| `4.3-analisis-riesgo-matriz.pdf`        | 4.3 · Análisis de riesgo                                          |
| `5.1-programa-auditoria-cxc.pdf`        | 5.1 · Programas de auditoría                                      |
| `5.2-mpa-version-final.docx`            | 5.2 · Subir versión final (o el borrador que se descarga en vivo) |

---

## Acto 1 — Acceso (3 min)

**Qué se muestra:** registro abierto con política de contraseña, inicio de sesión y tema oscuro.

- [ ] En la ventana del estudiante, **Registro** con un correo nuevo (p. ej. `invitado@ucb.edu.bo`).
      Probar primero una contraseña **sin número** → el error aparece junto al campo y el formulario
      no se envía. _Punto a mencionar:_ 8 a 72 caracteres, al menos una letra y un número (criterio NIST
      800-63B: sin obligar mayúsculas ni símbolos).
- [ ] Cerrar sesión e **Entrar** como `estudiante.demo`.
- [ ] En la ventana del docente, **Entrar** como `docente.demo`.
- [ ] Botón de luna/sol en la barra: **modo oscuro** y vuelta al claro.

## Acto 2 — Proyecto y equipo (5 min)

**Qué se muestra:** el docente abre el encargo y arma el equipo por invitación.

- [ ] **Docente → Nuevo proyecto.** Nombre, razón social, fechas, horas, moneda y **período**
      (2026 · II semestre). Rol propio: **Gerente**.
- [ ] En la tabla de invitaciones del alta: `estudiante.demo` como **Junior** y `companero.demo` como
      **Senior**. **Crear proyecto.**
- [ ] _Punto a mencionar:_ el proyecto nace con sus **11 sub-fases** en 5 fases, todas "Por iniciar".
- [ ] **Estudiante → Panel:** aparece la invitación pendiente → **Aceptar**.
- [ ] En la pantalla del proyecto (docente), panel de equipo: el estudiante ya es miembro y la
      invitación figura como **aceptada**. La de `companero.demo` sigue pendiente → se puede
      **cancelar** con la ✕ de su fila.
- [ ] _Opcional:_ **Editar** los datos del proyecto.

> ⚠️ **Cambiar el rol a alguien tarda hasta 1 minuto en surtir efecto** (caché de permisos del
> backend, ver "Hallazgos"). Si se muestra el cambio de rol, no pedirle al usuario que actúe con el
> rol nuevo enseguida.

## Acto 3 — El ciclo de revisión, en la sub-fase 1.1 (7 min)

**Es el corazón del sistema: mostrarlo con calma.** Preparar → observar → corregir → aprobar.

- [ ] **Estudiante → proyecto → 1.1 Entorno externo.** Sector, **marco regulatorio** (Ley 393,
      ASFI), factores económicos y objetivos del negocio — **dejar el marco normativo vacío a
      propósito**, es lo que va a observar el docente. **Agregar** dos competidores; quitar uno del
      medio (las filas no "saltan"). **Guardar.**
- [ ] Subir `respaldo-general.pdf` en documentos de respaldo.
- [ ] **Marcar preparada.** El estado pasa a **En revisión**.
- [ ] **Docente:** la **campana** muestra el contador → clic → lista de notificaciones → clic en la
      notificación: la marca como leída y lleva directo a la sub-fase. (En el panel también aparecen
      las tres más recientes.) Estando en la lista, pulsar otra vez la campana vuelve al panel.
- [ ] **Observar** → intentar sin comentario (no deja) → escribir _"Falta el marco normativo: no dice
      bajo qué normas se preparan los estados financieros"_ → **Observar**.
- [ ] **Estudiante:** notificación, la sub-fase en **Observado** y el comentario del docente a la
      vista. Completar el **marco normativo** (_NIIF para las PYMES; auditoría bajo NIA_) →
      **Guardar** → **Marcar preparada**.
- [ ] **Docente → Aprobar.** El estado cambia con un resaltado breve.
- [ ] **Ver historial:** las cuatro transiciones con quién, cuándo y el comentario.
- [ ] **Estudiante:** la sub-fase aprobada queda **en solo lectura**: sin guardar, sin agregar filas,
      sin eliminar archivos.

> _Punto a mencionar:_ **Aprobado es terminal**, no tiene vuelta atrás. Solo un revisor (Gerente o
> Supervisor) aprueba u observa, y solo un operativo (Senior o Junior) prepara. El backend lo exige,
> no solo la pantalla.

## Acto 4 — Resto de las fases 1 y 2 (4 min)

- [ ] **1.2 Naturaleza de la entidad:** tres campos y `1.2-analisis-riesgo-entidad.pdf`.
- [ ] **2.1 Alcance y objetivos:** **Traer del equipo del proyecto** copia los miembros como punto
      de partida editable. _Punto a mencionar:_ es el equipo del papel de trabajo, no los permisos.
- [ ] **2.2 Tiempo y recursos:** presupuesto, las cinco fechas, sucursales y entregables (casillas,
      no se pueden repetir).
- [ ] Para avanzar rápido: marcarlas preparadas y aprobarlas desde el docente.

## Acto 5 — Control interno, 3.1 y 3.2 (3 min)

- [ ] **3.1:** **Nuevo ciclo** → "Ventas". Subir `3.1-cuestionario-ci-ventas.pdf` con ese ciclo.
- [ ] **3.2:** el ciclo "Ventas" ya aparece en el desplegable. Subir `3.2-flujograma-ventas.pdf`.
- [ ] _Punto a mencionar:_ cuestionario y flujograma quedan **emparejados por ciclo**, y la columna
      "Ciclo" lo muestra.

## Acto 6 — Riesgos, materialidad y muestreo (10 min)

### 4.1 Cálculo de materialidad

- [ ] Punto de referencia _Utilidad antes de impuestos_, valor base **12.500.000**, rango 3–5 %,
      porcentaje **5 %**. La materialidad calculada aparece en vivo: **625.000**.
- [ ] Redondeo manual **630.000**.
- [ ] Materialidad de desempeño: primero el **rango de desempeño 70–80 %** (mientras no esté completo, el
      campo del % está deshabilitado: _se elige el umbral antes del %_), y después **75 %** →
      calculado **472.500**; redondeo **470.000**. Probar 60 % para mostrar que queda fuera del rango.
- [ ] Subir `4.1-estados-financieros-2025.pdf` y **Guardar**.

### 4.3 Evaluación de riesgos (antes que el muestreo, es más visual)

- [ ] **Agregar riesgo**, tres veces:

  | Descripción                        | Impacto | Probabilidad | Banda        |
  | ---------------------------------- | ------- | ------------ | ------------ |
  | Notas de crédito sin autorización  | 5       | 4            | Alto (20)    |
  | Incobrabilidad de clientes grandes | 4       | 2            | Moderado (8) |
  | Error de corte de ventas           | 2       | 3            | Moderado (6) |

- [ ] El **mapa de calor** se va llenando celda por celda. _Punto a mencionar:_ la puntuación la
      calcula el backend. Las bandas son 1–5 bajo, 6–12 moderado y 15–25 alto; 13 y 14 no existen
      como producto de dos números del 1 al 5, por eso el corte está en 15.
- [ ] Botón **Sugerencias IA** deshabilitado: ver "Qué decir sobre la IA".

### 4.2 Muestreo de auditoría (tres pasos)

- [ ] **Población → Cargar población (.xlsx)** → `4.2-poblacion-cuentas-por-cobrar.xlsx`.
- [ ] _Punto a mencionar:_ el Excel tiene membrete, una fila vacía y la cabecera en la **fila 3**,
      como los reales. Se indica la fila de la cabecera y qué columna es cada dato: **N° de registro
      = "N°"**, **código = "Código"**, **cliente = "Cliente"**, **saldo = "Saldo (Bs)"**. Ponerle
      nombre a la población → **Importar población** → **60 registros**.
- [ ] Marcar como **partidas específicas** los registros **17** (Bs 842.500, primera página) y **43**
      (Bs 615.300, tercera página: la tabla muestra 20 por página), los dos saldos anómalos →
      **Guardar selección**.
- [ ] **Configuración.** Materialidad de ejecución **50.000** (se sugiere la global calculada de 4.1; aquí se
      cambia), riesgo **Moderado**, sin otros procedimientos → **Guardar**. _Punto a mencionar:_ **el factor ya no
      se escribe**: debajo aparece «Cómo se calcula la muestra» con el riesgo de aceptación en porcentaje
      (**8,33 %**), la confianza que se busca (**91,67 %**), el factor calculado (**2,49**), el intervalo y el
      tamaño. Marcar «otros procedimientos sustantivos» → **Guardar** y ver cómo el riesgo sube a **16,67 %** →
      **Ejecutar muestreo**.
- [ ] **Resultado:** intervalo, tamaño de muestra y la lista con las dos partidas específicas más
      las seleccionadas por sistema → **Confirmar muestra**.
- [ ] _Punto a mencionar:_ confirmar la muestra **no** manda la fase a revisión; eso sigue siendo
      "Marcar preparada".

## Acto 7 — Memorándum de planificación (4 min)

- [ ] **5.1:** subir `5.1-programa-auditoria-cxc.pdf`.
- [ ] **5.2 → Descargar borrador (.docx)** y abrirlo en Word. _Punto a mencionar:_ el sistema **arma
      el MPA con lo cargado en las fases anteriores**; lo que falta sale como "(pendiente)".
- [ ] **Subir versión final** → la fase queda con fecha de bloqueo.

## Acto 8 — Cierre del encargo (4 min)

- [ ] **Estudiante → pantalla del proyecto → Nuevo hallazgo:** condición, criterio, causa, efecto y
      recomendación.
- [ ] **Docente:** aprobar lo que quede en revisión. El **progreso por fase** llega a 100 %.
- [ ] **Docente → evaluación del equipo → Poner nota** al estudiante: **87,5**. _Punto a mencionar:_
      la nota se guarda con decimales, sin redondear.
- [ ] **Estudiante:** no ve el panel de notas. Es solo para revisores, y el backend también lo exige.

## Acto 9 — Un proyecto avanzado (2 min)

- [ ] **Docente → Proyectos → "Auditoría Industrias Altiplano S.A."** (proyecto 99), con estados
      mezclados: aprobadas, en revisión, una observada y sin iniciar. Muestra cómo se ve un encargo a
      mitad de camino, con datos realistas en todas las pantallas.
- [ ] Filtros de la lista: búsqueda, **período** y estado.

> ⚠️ En el 99 **no aprobar nada durante los ensayos**: aprobar no tiene vuelta atrás y ese proyecto
> es la base para las capturas del manual. Practicar en el proyecto creado en vivo.

## Acto 10 — Administración (5 min)

Cerrar sesión del docente y **Entrar** como `admin@ucb.edu.bo` en esa ventana.

- [ ] **Usuarios:** buscar `demo` (la lista completa tiene usuarios de pruebas). **Nuevo usuario**;
      **Desactivar** uno (ya no puede entrar) y **Reactivar**. En la propia fila del admin, el botón
      de desactivar está bloqueado, con el motivo: nadie puede dejarse a sí mismo sin acceso.
- [ ] **Restablecer una contraseña.** En la fila de un usuario demo, el botón de la **llave**. Leer
      en voz alta el diálogo de confirmación —nombra las cuatro consecuencias antes del clic— y
      confirmar. **Anotar la contraseña** que aparece: se muestra una sola vez, y el diálogo no se
      cierra con Escape ni haciendo clic al costado a propósito. La fila queda etiquetada
      "Contraseña temporal".
      Después, en una ventana InPrivate, entrar con esa contraseña: cae directo en "Define tu
      contraseña", **sin barra de navegación**, y escribir `/proyectos` a mano no lleva a ningún
      lado. Al definir una propia, entra al panel con normalidad.
      _Puntos a mencionar:_ (1) el sistema **no manda correos**, así que un "olvidé mi contraseña"
      autogestionado no puede existir; esto es su reemplazo y es deliberadamente manual; (2) la
      contraseña es **temporal por diseño** — si no, el administrador quedaría conociendo una
      credencial válida de otra persona, y eso vacía la autoría que el sistema entero existe para
      registrar (NIST SP 800-63B lo pide para todo secreto generado por el sistema y entregado por
      un tercero); (3) la obligación **la aplica el servidor**, no la pantalla: con esa marca puesta
      la API responde 403 a todo salvo ver el perfil, cambiar la contraseña y cerrar sesión.
      _Si se hace sobre `docente.demo`, al definir la contraseña nueva poner otra vez `Demo2026`_
      para no romper el resto del guion.
- [ ] **Bitácora** (menú superior, solo administración). Se ve arriba lo que se acaba de hacer en
      Usuarios: quién, cuándo, y el detalle en palabras ("de Usuario a Administrador"), no el JSON.
      Filtrar por acción, por rango de fechas y **por quién lo hizo**: escribir un correo en el
      buscador, o elegir **"Solo administradores"** para separar la actividad administrativa de las
      transiciones de fase de los estudiantes, que son la mayor parte del registro. Ese filtro avisa
      en pantalla que mira el rol **de hoy**, no el que la persona tenía en ese momento.
      _Puntos a mencionar:_ (1) es **solo lectura** — no hay forma de editarla ni borrarla desde la
      aplicación; (2) **no hay jerarquía entre administradores**: cualquiera puede suspender a otro,
      porque lo que exigen las normas de gestión de accesos (ISO/IEC 27001 A.8.2, NIST SP 800-53
      AC-2) no es una jerarquía sino que la acción sea reversible, quede registrada y **los demás se
      enteren** — al suspender a un administrador, al resto le llega una notificación; (3) la
      limitación asumida: la escribe la propia aplicación, así que quien tenga acceso al motor de
      base de datos podría alterarla (AU-9 pediría un registro inalterable).
- [ ] **Separación de funciones:** abrir desde el admin el proyecto del docente. Se ve **todo** —el
      índice, el contenido, el historial— pero con el cartel de solo lectura: los formularios salen
      deshabilitados y "Marcar preparada"/"Aprobar" no se pueden pulsar.
      _Punto a mencionar:_ el sistema le exige a sus usuarios que quien prepara no apruebe; sería
      incoherente que el administrador se saltee esa regla en todos los proyectos a la vez. Para
      trabajar en uno, hay que invitarlo al equipo.
- [ ] **Diccionario:** buscar, filtrar por tipo, ver un **video** en el diálogo y **descargar** un
      documento. **Agregar** uno nuevo.
- [ ] **Usar en la IA** sobre un PDF → "El servicio de IA no está disponible…" y la tarjeta queda en
      "No se pudo indexar". **Quitar de la IA** la deja como estaba. Ver "Qué decir sobre la IA".
- [ ] **Borrar proyecto** (solo el admin): en el proyecto creado en vivo el botón está deshabilitado,
      porque tiene fases aprobadas y eso es trabajo calificado. Con un proyecto de prueba sin
      aprobaciones, el diálogo exige escribir el nombre exacto.
- [ ] **Perfil → Cambiar contraseña:** con la actual equivocada, el error sale sobre ese campo.
      ⚠️ **No completar el cambio con el admin** (dejaría de ser `admin123`). Si se quiere mostrar un
      cambio exitoso, hacerlo con `companero.demo` y anotar la contraseña nueva.

---

## Qué decir sobre la IA y el despliegue

- **IA:** está diseñada y el frontend está preparado. Los botones **Sugerencias IA** (4.3) y
  **Candidatos IA** (4.2) existen deshabilitados, y la base de conocimiento se gestiona desde el
  diccionario. El servicio de IA está **bloqueado por el método de pago de Gemini**; mientras tanto el
  backend responde "no disponible", que es exactamente lo que se ve.
- **Despliegue:** todo corre en local. Cloud Run está pendiente de que exista la cuenta de GCP.

## Si algo sale mal en vivo

| Síntoma                                            | Qué hacer                                                            |
| -------------------------------------------------- | -------------------------------------------------------------------- |
| Lo que hizo el otro usuario no aparece             | F5 en esa ventana                                                    |
| Tras cambiar un rol, "No tienes permisos"          | Esperar un minuto (caché del backend)                                |
| "Falta definir el valor monetario de la población" | Escribirlo en Configuración (4.2)                                    |
| Pantalla en blanco al navegar                      | Detener Vite, borrar `node_modules/.vite` y volver a `npm run dev`   |
| Todo falla con "no se pudo conectar"               | El backend se cayó: revisar la consola de `mvn` y `/actuator/health` |

---

## Resultado del ensayo automático (16/09/2026)

Script `scripts/ensayo-ciclo.mjs` contra el backend real, con usuarios propios. Para repetirlo el
día de la demo, con el backend arriba: `node scripts/ensayo-ciclo.mjs` (unos 2 minutos; cada corrida
deja un proyecto "Ensayo ciclo completo …" que no se puede borrar, pero los usuarios demo no lo ven).
Resultado: **125 de 125 comprobaciones
en verde**. Cubre registro y política de contraseña, rotación del refresh token, proyecto,
invitaciones, autoscoping, las 11 sub-fases con relectura de lo guardado, conflicto de edición (409),
ciclos, materialidad (625.000 / 472.500), muestreo completo con Excel real, matriz y mapa de calor,
MPA (borrador `.docx` y final), descarga de evidencias, la máquina de estados completa con sus
permisos, solo lectura tras aprobar, hallazgos, evaluación (87,5 sin redondeo), notificaciones,
diccionario, IA (503 esperado), usuarios, cambio de contraseña y borrado de proyectos.

### Hallazgos del ensayo

1. **Corregido en el frontend: cerrar sesión no revocaba nada en el servidor.** Se mandaba el refresh
   token en el cuerpo, pero `POST /auth/logout` lee el access token del header `Authorization`.
   Respondía 401 siempre y el error se descartaba en silencio. Ahora manda el header (con test).
2. **Backend, a reportar: el logout no revoca el refresh token.** Aun con el header correcto, el
   refresh token sigue canjeable hasta 7 días después de cerrar sesión.
3. **Backend, a reportar: la caché de permisos no se invalida.** `ProyectoMembresiaCache` guarda
   60 segundos el rol de cada usuario en cada proyecto, y nada la limpia al cambiar un rol o quitar a
   un miembro. Verificado: un Junior ascendido a Supervisor sigue sin poder aprobar hasta que pasa el
   minuto. Además guarda el "no es miembro": quien consultó un proyecto antes de aceptar la invitación
   tarda un minuto en entrar. El flujo normal (aceptar y después entrar) no se ve afectado.
4. **Detalle de uso:** en 4.2 el valor monetario de la población no se precarga con el total
   importado; hay que escribirlo.
