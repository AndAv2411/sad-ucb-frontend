# Mockups del canvas — texto extraído

> Extracción **solo texto** del artifact "Mockups SAD-UCB" (canvas Claude Design):
> <https://claude.ai/artifact/GDADk4ydiNzeiSeGAv3rtY>
> 23 pantallas (Figuras 13–35) + 1 retirada (Figura 28), en 6 páginas. Cada artboard trae
> su título, estructura, campos, botones, nav y una **nota de backend**. El detalle
> pantalla→endpoint está en `GUIA_FRONTEND.md` (raíz). Para el diseño visual real, abrir el artifact.
> Generado el 2026-09-03; actualizado el 2026-09-28 (el segundo punto de la IA pasó de 4.2 a 5.1).
> Regenerar si el canvas cambia.



################ Login.dc.html ################
Figura 13
Pantalla de inicio de sesión
Moqups
www.moqups.com 
Sistema de Auditoría UCB
Iniciar Sesión
Correo electrónico
Placeholder
Contraseña
Placeholder
Iniciar sesión
Registrarse
POST /api/v1/auth/login con email + password. Devuelve un accessToken (30 min) y un refreshToken (7 días, con rotación: cada llamada a /refresh invalida el anterior y devuelve uno nuevo). No hay recuperación de contraseña implementada todavía — no existe endpoint "olvidé mi contraseña".


################ Registro.dc.html ################
Figura 14
Pantalla de registro
Moqups
www.moqups.com 
Sistema de Auditoría UCB
Registrarse
Nombre
Placeholder
Correo electrónico
Placeholder
Contraseña (8-100 caracteres) 
Placeholder
Confirmar contraseña
Placeholder
Registrarse
Iniciar sesión
POST /api/v1/auth/register — "Confirmar contraseña" es solo validación de frontend, el backend no recibe ese campo (solo nombre, email, password). Todo registro nuevo entra con rolSistema = USUARIO ; no hay forma de auto-registrarse como SUPERADMIN — ese rol solo lo asigna otro SUPERADMIN desde Gestión de usuarios (Figura 27).


################ Dashboard.dc.html ################
Figura 15
Dashboard
Moqups
www.moqups.com 
Bienvenido/a, Usuario
Dashboard Diccionario Perfil 
Proyectos recientes
Nombre
Estado
Proyecto 1 
Por iniciar
Proyecto 2 
En proceso
Proyecto 3 
En revisión
Ver todos los proyectos 
Estado de proyectos
Por iniciar
2 
En proceso
1 
En revisión
0 
Terminado
1 
Notificaciones
Usuario X aprobó la fase 2
María Rojas te invitó a "Proyecto 4" como SENIOR
Aceptar
Rechazar
Nuevo Proyecto
GET /api/v1/dashboard — siempre autoscoped al usuario del token (incluso SUPERADMIN ve solo lo suyo acá). Los contadores son sobre el total de proyectos del usuario, no solo los 3 recientes que se listan. La tarjeta de invitación (celeste) ya tiene backend real (módulo `invitacion`), pero no sale de `GET /notificaciones` — esa lista sigue siendo solo texto plano, sin botones de acción ni id de invitación asociado. Para pintar Aceptar/Rechazar acá, el frontend tiene que cruzar contra GET /invitaciones (propias, solo `PENDIENTE`) y usar ese `id` para POST /invitaciones/{id}/aceptar o `.../rechazar` — la notificación de texto y la invitación accionable son dos cosas separadas que hay que combinar en la UI.


################ DashboardSuperadmin.dc.html ################
Figura 20
Dashboard superadmin (actualizado)
Moqups
www.moqups.com 
Bienvenido/a, Usuario
Usuarios Dashboard Diccionario Perfil 
Mismo dashboard que un usuario normal (ver Figura 15) — la única diferencia es el nav.
— contenido igual a Figura 15 —
Se sacó "Cuestionarios" del nav (existía en el mockup original) — apuntaba a la gestión de preguntas de control interno (Figura 28), que no tiene ningún respaldo en el backend: no existe tabla de `Cuestionario`/`Pregunta`. Queda solo "Usuarios" , que sí es real (Figura 27, `/api/v1/usuarios`, SUPERADMIN-only). El dashboard en sí es idéntico al de cualquier usuario — autoscoped al propio SUPERADMIN, no muestra datos globales del sistema.


################ NuevoProyecto.dc.html ################
Figura 16
Nuevo proyecto (actualizado — invitación por email)
Moqups
www.moqups.com 
Usuario
Dashboard Diccionario Perfil 
Datos generales
Nombre de Proyecto
Placeholder
Razón Social
Placeholder
Fecha Inicio
05/19/2026
Fecha Fin
05/19/2026
Horas presupuestadas
12
Moneda
Bs. 
Mi rol en este proyecto
Senior 
Invitar al equipo
correo@ucb.edu.bo
Rol 
Invitar
Se manda una invitación — la persona queda como miembro recién si la acepta.
Invitaciones a enviar al crear el proyecto
Correo
Rol
Estado
juan.perez@ucb.edu.bo
Revisor
Pendiente 
Quitar 
martin.espinoza@ucb.edu.bo
Junior
Pendiente 
Quitar 
Atrás
Crear
POST /api/v1/proyectos ya crea el proyecto, siembra las 11 sub-fases y agrega al creador con el rol elegido, todo en una transacción — este paso sigue tal cual. Las invitaciones van aparte, después : el request de creación no acepta invitaciones en el mismo body, así que esta pantalla arma la lista en memoria y, ya con el proyecto creado, dispara un POST /proyectos/{id}/invitaciones (body: `email`, `rol`) por cada una — módulo `invitacion`, ya implementado. El email se resuelve a una cuenta existente sin exponer el listado completo de usuarios a nadie que no sea SUPERADMIN; si no existe cuenta con ese correo, 404. El endpoint viejo de agregar directo por `usuarioId` (`POST /proyectos/{id}/miembros`) sigue existiendo, pero la invitación es el camino recomendado.


################ PaginaProyecto.dc.html ################
Figura 17
Página principal del proyecto
Moqups
www.moqups.com 
Usuario
Dashboard Diccionario Perfil 
Proyecto 1
Nuevo Hallazgo
Salir del proyecto
1) Conocimiento y comprensión de la entidad 1.1) Entorno externo · 1.2) Naturaleza de la entidad
Progreso: 100%
Aprobado
2) Alcance y Objetivos 2.1) Alcance y objetivos · 2.2) Tiempo y recursos
Progreso: 100%
Aprobado
3) Análisis de control interno 3.1) Cuestionarios de control interno · 3.2) Flujogramas
Progreso: 100%
En revisión
4) Análisis de riesgos y materialidad 4.1) Materialidad · 4.2) Muestreo · 4.3) Riesgos
Progreso: 33%
Por iniciar
5) Elaboración de MPA 5.1) Programas de auditoría · 5.2) Elaboración del MPA
Progreso: 0%
Por iniciar
GET /api/v1/proyectos/{id}/fases devuelve las 11 sub-fases agrupadas por las 5 fases padre. El "Progreso: X%" que se ve acá es hoy un placeholder fijo — el cálculo real todavía no está implementado (deuda técnica conocida). El estado ("Aprobado" / "En revisión" / "Por iniciar") es por sub-fase (null/OBSERVADO → PREPARADO → APROBADO), no hay un campo de estado agregado por fase padre — lo que se ve acá es la sub-fase más avanzada del grupo, a criterio del frontend. "Salir del proyecto" usa DELETE /proyectos/{id}/miembros/{miPropioId} — mismo endpoint que sacar a otro miembro, y ya tiene el guard: si sos el último miembro del proyecto, devuelve 409 en vez de dejarlo huérfano.


################ ListaProyectos.dc.html ################
Figura 19
Lista de proyectos
Moqups
www.moqups.com 
Usuario
Dashboard Diccionario Perfil 
Proyectos
Nuevo proyecto
ID
Nombre Proyecto
Razón Social
Estado
1
Proyecto 1
Empresa 1
Terminado
2
Proyecto 2
Empresa 2
En proceso
3
Proyecto 3
Empresa 3
En proceso
GET /api/v1/proyectos (paginado) — un usuario normal ve solo los proyectos donde es miembro; SUPERADMIN ve todos, sin excepción.


################ Diccionario.dc.html ################
Figura 18
Diccionario
Moqups
www.moqups.com 
Usuario
Dashboard Diccionario Perfil 
Diccionario
Documentos (categoría DOCUMENTO) 
Plantilla1.docx — Plantilla base del MPA 
Normativa.pdf — NIA vigentes 2026 
Videos (categoría VIDEO, enlace externo) 
▶ Tutorial: cómo usar el sistema
GET /api/v1/diccionario — abierto a cualquier usuario autenticado, no hace falta ser miembro de ningún proyecto. Los VIDEO nunca suben archivo (siempre un link externo tipo YouTube/Drive); los DOCUMENTO sí suben el archivo real. Solo SUPERADMIN puede agregar o borrar entradas — por eso acá no hay botón "+", ese control vive únicamente en la vista de administración.


################ EntornoExterno.dc.html ################
Figura 21
Entorno externo
Moqups
www.moqups.com 
Usuario
Dashboard Diccionario Perfil 
Proyecto 1
1) Conocimiento y comprensión de la entidad
1.1) Entorno externo
1.2) Naturaleza de la entidad
2) Alcance y Objetivos
3) Análisis de control interno
4) Análisis de riesgos y materialidad
5) Elaboración de MPA
Preparado 
Revisado 
1.1) Entorno externo
Sector económico
Type here
Principales competidores
Razón social
Marco regulatorio específico
Type here
Factores económicos actuales
Type here
PUT /api/v1/fases/{id}/entorno-externo — reemplazo completo en cada guardado: la lista de competidores se borra e inserta de nuevo dentro de la misma transacción, no hay endpoints CRUD individuales por competidor. Los 3 campos de texto son opcionales (sin `@NotBlank` en el backend). Se bloquea la edición si la fase ya está Aprobada (409) — hay que "Observar" primero para reabrirla.


################ NaturalezaEntidad.dc.html ################
Figura 22
Naturaleza de la entidad
Moqups
www.moqups.com 
Usuario
Dashboard Diccionario Perfil 
Proyecto 1
1) Conocimiento y comprensión de la entidad
1.1) Entorno externo
1.2) Naturaleza de la entidad
2) Alcance y Objetivos
3) Análisis de control interno
4) Análisis de riesgos y materialidad
5) Elaboración de MPA
Preparado 
Revisado 
1.2) Naturaleza de la entidad
Actividad principal (Core Business)
Type here
Principales clientes
Type here
Estructura de Propiedad/Gobernanza
Type here 
PUT /api/v1/fases/{id}/naturaleza-entidad — los 3 campos (actividadPrincipal, estructuraPropiedad, principalesClientes) son texto libre; "Estructura de Propiedad/Gobernanza" se ve como dropdown pero en el backend es un String sin restricción — el frontend decide qué opciones sugerir (S.A., S.R.L., unipersonal, etc.), no hay un enum que las valide.


################ AlcanceObjetivos.dc.html ################
Figura 23
Alcance y objetivos (actualizado)
Moqups
www.moqups.com 
Usuario
Dashboard Diccionario Perfil 
Proyecto 1
1) Conocimiento y comprensión de la entidad
2) Alcance y Objetivos
2.1) Alcance y objetivos
2.2) Tiempo y recursos
3) Análisis de control interno
4) Análisis de riesgos y materialidad
5) Elaboración de MPA
Preparado 
Revisado 
2.1) Alcance y objetivos
Objetivo Principal
Type here
Objetivos específicos
Type here
Alcance del trabajo
Type here
Equipo del encargo
Nombre
Cargo
Responsabilidad
Corrección sobre el mockup original: "Alcances" era una tabla de varias filas — el backend (`AlcanceObjetivoRequest.alcanceTrabajo`) es un solo campo de texto , no una lista. El "Equipo del encargo" sí es una lista real (`equipo`, texto libre por fila, no vinculada a `usuarioId`) — este mismo equipo se reutiliza tal cual en el borrador del MPA (sección 3).


################ TiempoRecursos.dc.html ################
Figura 24
Tiempo y recursos (actualizado)
Moqups
www.moqups.com 
Usuario
Dashboard Diccionario Perfil 
Proyecto 1
1) Conocimiento y comprensión de la entidad
2) Alcance y Objetivos
2.1) Alcance y objetivos
2.2) Tiempo y recursos
3) Análisis de control interno
4) Análisis de riesgos y materialidad
5) Elaboración de MPA
Preparado 
Revisado 
2.2) Tiempo y recursos
Presupuesto
0
Bs.
Fecha inicio
05/19/2026
Fecha fin
05/19/2026
Trabajo de campo — inicio
05/19/2026
Trabajo de campo — fin
05/19/2026
Reunión de cierre con gerencia
05/19/2026
Sucursales a visitar
Sucursal
Sucursal 1
Sucursal 2
Entregables finales
Dictamen 
Carta de control interno 
Informe fiscal 
Corrección sobre el mockup original: "Entregables finales" no es una lista libre — el backend (`TipoEntregable`) es un enum fijo de 3 valores (Dictamen, Carta de control interno, Informe fiscal), así que en la UI van como checkboxes fijos, no como filas editables. Sucursales sí es una lista libre de texto.


################ Main.dc.html ################
Figura 25
Cuestionarios de control interno (actualizado)
Moqups 
www.moqups.com 
Usuario
Dashboard 
Diccionario 
Perfil 
Proyecto 1
1) Conocimiento y comprensión de la entidad
2) Alcance y Objetivos
3) Análisis de control interno
3.1) Cuestionarios de control interno
3.2) Flujogramas
4) Análisis de riesgos y materialidad
5) Elaboración de MPA
Preparado 
Revisado 
3.1) Cuestionarios de control interno
Ciclo de negocio: 
Ventas 
+ Nuevo ciclo
Subir cuestionario
PDF, PNG, JPG, DOC, XLS — máx. 25MB 
Archivo
Ciclo
Subido por
Fecha
Acciones
cuestionario-ventas.pdf
Ventas
Juan Pérez
01/09/2026
Descargar   ·   Eliminar 
cuestionario-compras.pdf
Compras
María Rojas
28/08/2026
Descargar   ·   Eliminar 
Estado de ciclos
Ventas — Flujograma 
Compras — Flujograma pendiente


################ Flujogramas.dc.html ################
Figura 26
Flujogramas
Moqups 
www.moqups.com 
Usuario
Dashboard 
Diccionario 
Perfil 
Proyecto 1
1) Conocimiento y comprensión de la entidad
2) Alcance y Objetivos
3) Análisis de control interno
3.1) Cuestionarios de control interno
3.2) Flujogramas
4) Análisis de riesgos y materialidad
5) Elaboración de MPA
Preparado 
Revisado 
3.2) Flujogramas
Ciclo de negocio: 
Ventas 
+ Nuevo ciclo
Subir flujograma
PDF, PNG, JPG, DOC, XLS — máx. 25MB 
Archivo
Ciclo
Subido por
Fecha
Acciones
flujograma-ventas.png
Ventas
Juan Pérez
01/09/2026
Descargar   ·   Eliminar 
flujograma-compras.pdf
Compras
María Rojas
28/08/2026
Descargar   ·   Eliminar 
Estado de ciclos
Ventas — Cuestionario 
Compras — Cuestionario pendiente


################ Materialidad.dc.html ################
Figura 29
Cálculo de materialidad (actualizado)
Moqups
www.moqups.com 
Usuario
Dashboard Diccionario Perfil 
Proyecto 1
1) Conocimiento y comprensión de la entidad
2) Alcance y Objetivos
3) Análisis de control interno
4) Análisis de riesgos y materialidad
4.1) Cálculo de materialidad
4.2) Muestreo de auditoría
4.3) Evaluación de riesgos
5) Elaboración de MPA
Preparado 
Revisado 
4.1) Cálculo de materialidad
Subir estados financieros 
Empresa PIE o listada en bolsa 
Punto de referencia
Utilidad antes de impuestos
Valor base ($)
296,260
Rango PIE % (min–max)
3
10
% seleccionado
5
Materialidad global
Criterio min–max ($)
Valor calculado ($)
Redondeo ($)
8,888 – 29,626 (calculado) 
14,813 (calculado) 
15,000
Materialidad de desempeño
% desempeño
Valor calculado ($)
Redondeo ($)
65
9,750 (calculado) 
10,000
Corrección sobre el mockup original: faltaba la tabla de "Materialidad de desempeño" (`porcentajeDesempeno`/`valorDesempenoCalculado`/`valorDesempenoRedondeado`) — el backend la calcula como un segundo paso, no está en el mockup viejo. Los campos con fondo celeste (redondeos, % desempeño) los escribe el usuario en PUT /fases/{id}/materialidad ; los que dicen "(calculado)" los devuelve el servidor en la respuesta y no se pueden editar directo — son de solo lectura. "Subir estados financieros" es una evidencia aparte (`contexto=ESTADOS_FINANCIEROS`), no un campo de este formulario.


################ Riesgos.dc.html ################
Figura 30
Evaluación de riesgos (actualizado — con mapa de calor)
Moqups
www.moqups.com 
Usuario
Dashboard Diccionario Perfil 
Proyecto 1
1) Conocimiento y comprensión de la entidad
2) Alcance y Objetivos
3) Análisis de control interno
4) Análisis de riesgos y materialidad
4.1) Cálculo de materialidad
4.2) Muestreo de auditoría
4.3) Evaluación de riesgos
5) Elaboración de MPA
Preparado 
Revisado 
4.3) Evaluación de riesgos
Sugerencias de riesgos IA
Próximamente — Sprint de IA 
Matriz de riesgos
Descripción
Categoría
Manejo
Impacto
Probabilidad
Puntuación
Estrategia de control
Sobrevaloración de inventario
Financiero
Mitigar
4
3
12 (calc.) 
Revisión periódica
Mapa de calor (impacto × probabilidad) 
1
Alto
Moderado
Bajo
GET /fases/{id}/riesgos/mapa-calor devuelve la grilla 5×5 con conteos por celda — el backend no define las bandas de color (Alto/Moderado/Bajo), eso lo decide el frontend a partir de `puntuacion`. "Puntuación" en la tabla se calcula sola (`impacto × probabilidad`), no se manda al crear el riesgo. "Sugerencias de riesgos IA" **funciona desde el 2026-09-28** (`POST /fases/{id}/riesgos/sugerencias-ia`): lee el perfil de 1.1 y 1.2 y los cuestionarios de 3.1, los enmascara, y abre un diálogo donde cada sugerencia se acepta, se edita antes de aceptarla o se descarta. Nada se guarda sin aceptar; lo aceptado lleva la marca «IA».


################ MuestreoCarga.dc.html ################
Figura 32
Muestreo de auditoría: carga de población — vista previa y mapeo de columnas (actualizado)
Moqups
www.moqups.com 
Usuario
Dashboard Diccionario Perfil 
Proyecto 1
1) Conocimiento y comprensión de la entidad
2) Alcance y Objetivos
3) Análisis de control interno
4) Análisis de riesgos y materialidad
4.1) Cálculo de materialidad
4.2) Muestreo de auditoría
4.3) Evaluación de riesgos
5) Elaboración de MPA
Preparado 
Revisado 
4.2) Muestreo de auditoría
Paso 1 de 2 — vista previa y mapeo de columnas
Subir Excel de población 
Vista previa cruda (primeras filas, sin ningún mapeo aplicado) 
Fila
Col. A
Col. B
Col. C
Col. D
Col. E
1
Auditoría Cuentas x Cobrar
2
Nro
Código
Cliente
Saldo
3
1
12312
002 Comité
120.97
Indicá qué es cada cosa:
Fila de encabezado
2
Columna Nro. fila
A
Columna Código
B
Columna Cliente
C
Columna Saldo
D
Importar población
Corrección importante sobre el mockup original: el mockup viejo mostraba una tabla ya limpia (Nro/Código/Cliente/Saldo) directo tras subir el Excel. En la práctica, los archivos reales de población no tienen un layout fijo (filas de metadata antes del encabezado, columnas no contiguas — visto en Excels reales de la cátedra) — por eso el backend expone POST .../poblacion/vista-previa (sin persistir nada, solo las primeras ~15 filas crudas) para que el usuario indique la fila de encabezado y qué columna es cada campo, y recién con eso POST .../poblacion hace la importación real.


################ MuestreoPoblacionImportada.dc.html ################
Figura 32b
Muestreo de auditoría: población importada
Moqups
www.moqups.com 
Usuario
Dashboard Diccionario Perfil 
Proyecto 1
1) Conocimiento y comprensión de la entidad
2) Alcance y Objetivos
3) Análisis de control interno
4) Análisis de riesgos y materialidad
4.1) Cálculo de materialidad
4.2) Muestreo de auditoría
4.3) Evaluación de riesgos
5) Elaboración de MPA
Preparado 
Revisado 
4.2) Muestreo de auditoría
Paso 2 de 2 — población importada
Población: Cuentas por cobrar 
Total registros: 247 
Total población: Bs. 4,009,500.29 
Nro
Código
Cliente
Saldo
Partida específica
1
12312
002 Comité
120.97
47
43241
A24
72,796.91
GET .../poblacion (paginado). La columna "Partida específica" se marca a mano — POST .../partidas-especificas reemplaza el conjunto completo de ids seleccionados en cada llamada (no es un toggle individual). Acá ya no hay IA (2026-09-24): el botón "Identificar candidatos con IA" se retiró y el segundo punto de la IA se mudó a Programas de auditoría, 5.1 (Figura 35), donde el RAG aporta más. En su lugar, GET .../muestreo/revision señala qué conviene revisar antes de sortear con reglas aritméticas deterministas —saldo mayor al intervalo o a la materialidad, negativos, ceros y códigos repetidos—, cada una con su motivo y sin decidir nada por el auditor.


################ MuestreoConfiguracion.dc.html ################
Figura 33
Muestreo de auditoría: configuración del muestreo
Moqups
www.moqups.com 
Usuario
Dashboard Diccionario Perfil 
Proyecto 1
1) Conocimiento y comprensión de la entidad
2) Alcance y Objetivos
3) Análisis de control interno
4) Análisis de riesgos y materialidad
4.1) Cálculo de materialidad
4.2) Muestreo de auditoría
4.3) Evaluación de riesgos
5) Elaboración de MPA
Preparado 
Revisado 
4.2) Muestreo de auditoría
Configuración
Valor monetario de la población
4,009,500.29 (desde 4.2.1) 
Materialidad de ejecución
10,000.00 (desde 4.1) 
Factor de confianza
95% - 3.0
Texto libre — el backend no valida un formato numérico específico
Justificación del factor de confianza
Type here
Desviaciones esperadas en la muestra
Ninguna
Riesgo de incorrección material
Alto 
Reducción por pruebas de controles
Placeholder
Reducción por otros procedimientos
Placeholder
Intervalo de muestreo calculado
685,388
Tamaño de la muestra
6
Ejecutar muestreo aleatorio
PUT .../muestreo guarda esta configuración. Intervalo = materialidad de ejecución ÷ factor de confianza numérico; tamaño de muestra = CEILING((valor de la población − Σ partidas específicas) ÷ intervalo) — ambos los calcula y devuelve el servidor, no se editan a mano. Las partidas específicas se marcan en la pantalla anterior (Figura 32b), acá solo se usan como referencia del cálculo. POST .../ejecutar corre la selección sistemática y te lleva al resultado (Figura 34).


################ MuestreoResultado.dc.html ################
Figura 34
Muestreo de auditoría: resultado de la muestra
Moqups
www.moqups.com 
Usuario
Dashboard Diccionario Perfil 
Proyecto 1
1) Conocimiento y comprensión de la entidad
2) Alcance y Objetivos
3) Análisis de control interno
4) Análisis de riesgos y materialidad
4.1) Cálculo de materialidad
4.2) Muestreo de auditoría
4.3) Evaluación de riesgos
5) Elaboración de MPA
Preparado 
Revisado 
4.2) Muestreo de auditoría
Resultado de la muestra
Puntos de partida específicos
Nro. registro
Cliente
Saldo
47
Cliente 1
75,000.00
Selección aleatoria
Nro. registro
Cliente
Saldo
4
Cliente 4
3,400.00
8
Cliente 8
13,000.00
Total muestra: 3 elementos (1 partida específica + 2 aleatorios)
Volver a generar
Confirmar muestra
GET .../resultado — cada fila es un `MuestreoElementoResponse` con `tipo` (PARTIDA_ESPECIFICA o ALEATORIO), separados acá en dos tablas por eso mismo. "Volver a generar" vuelve a llamar POST .../ejecutar (nueva selección aleatoria). POST .../confirmar solo valida que ya se ejecutó — deliberadamente no cambia el estado de la fase (queda para dejar la puerta abierta a que la IA pueda ajustar las partidas específicas más adelante, sin invalidar un "aprobado" previo).


################ ProgramasAuditoria.dc.html ################
Figura 35
Programas de auditoría (5.1) — con sugerencias de IA basadas en RAG
Moqups
www.moqups.com 
Usuario
Dashboard Diccionario Perfil 
Proyecto 1
1) Conocimiento y comprensión de la entidad
2) Alcance y Objetivos
3) Análisis de control interno
4) Análisis de riesgos y materialidad
5) Elaboración de MPA
5.1) Programas de auditoría
5.2) Elaboración del MPA
Preparado 
Revisado 
5.1) Programas de auditoría
Cada procedimiento responde a un riesgo evaluado en 4.3. El programa es la respuesta del auditor a esos riesgos (NIA 330).
Ciclo: Ventas y cuentas por cobrar
Riesgo (de 4.3) / Procedimiento / Aserción / Responsable / Ref. P/T
Ventas registradas sin documento de respaldo — Confirmación externa de saldos a la fecha de corte — Existencia — Junior — C-1
Corte de operaciones cercano al cierre — Prueba de corte sobre las facturas de los últimos 5 días — Ocurrencia — Senior — C-2
Agregar procedimiento
Sugerir procedimientos con IA
Próximamente — Sprint de IA 
Segundo punto de la IA (2026-09-24): "Sugerir procedimientos con IA" es el punto que antes estaba en el muestreo (4.2). Acá el RAG aporta más: recupera de la base de conocimientos los procedimientos que las NIA asocian a cada tipo de riesgo y los propone contra los riesgos ya evaluados en 4.3, con su referencia normativa. Sigue el mismo candado pedagógico que las sugerencias de riesgos: ninguna se guarda sin la confirmación del usuario, que puede editarla o descartarla, y cada consulta se registra ya enmascarada. **Implementado el 2026-09-29** (`ProgramaAuditoria.vue`, `/fases/{id}/procedimientos`): la tabla agrupada por ciclo, el alta y edición con riesgo, ciclo, aserción, responsable y Ref. P/T, y las sugerencias de la IA; aceptar una exige escribir por qué. La subida de archivos de 5.1 sigue debajo.


################ Mpa.dc.html ################
Figura 31
Elaboración del Memorándum de Planificación de Auditoría (actualizado)
Moqups
www.moqups.com 
Usuario
Dashboard Diccionario Perfil 
Proyecto 1
1) Conocimiento y comprensión de la entidad
2) Alcance y Objetivos
3) Análisis de control interno
4) Análisis de riesgos y materialidad
5) Elaboración de MPA
5.1) Programas de auditoría
5.2) Elaboración del MPA
Preparado 
Revisado 
5.2) Elaboración del MPA
Descargar borrador generado
Descargar borrador (.docx) 
Subir versión final
Elegir archivo (.docx) 
Subir versión final
Revisión IA
Próximamente 
Corrección sobre el mockup original: no existe un paso separado de "enviar para revisión" — POST /fases/{id}/mpa/final marca `bloqueado=true` automáticamente al subir el archivo. "Revisión IA" no tiene backend todavía (bloqueado hasta el sprint de IA). Las casillas Preparado/Revisado de arriba son el mecanismo genérico de la fase (igual que en todas las demás pantallas) — no un estado propio del MPA. El borrador se genera al vuelo en cada descarga con los datos ya cargados (antecedentes, equipo, materialidad, riesgos), e incluye anexos con checklist para pegar a mano los flujogramas (3.2) y el mapa de calor (4.3) exportados como imagen — no se persiste como evidencia hasta que subís la versión final.


################ GestionUsuarios.dc.html ################
Figura 27
Gestión de usuarios (actualizado)
Moqups
www.moqups.com 
Bienvenido/a, Usuario
Usuarios Dashboard Diccionario Perfil 
Gestión de usuarios
Nuevo usuario
ID
Nombre
Email
Rol
Estado
1
Persona 1
persona1@ucb.edu.bo
SUPERADMIN
Activo
Editar · Desactivar 
2
Persona 2
persona2@ucb.edu.bo
USUARIO
Activo
Editar · Desactivar 
3
Persona 3
persona3@ucb.edu.bo
USUARIO
Inactivo
Editar · Reactivar 
Corrección sobre el mockup original: "Estado" no es un proceso (En proceso/Terminado) — es literalmente Activo/Inactivo (`activo: boolean`, borrado lógico). "Desactivar" (`DELETE /api/v1/usuarios/{id}`) no borra al usuario: lo deja sin poder loguearse y sus tokens vigentes dejan de servir en el siguiente request. "Nuevo usuario" (`POST /usuarios`) es la única forma de crear alguien ya con rol SUPERADMIN — el registro público (Figura 14) siempre da rol USUARIO.


################ PreguntasRetirada.dc.html ################
Figura 28 — retirada
Gestión de preguntas CI
Esta pantalla no tiene equivalente en el backend actual. 
La sub-fase 3.1 (Cuestionarios de control interno) terminó implementada como subida de archivos — igual que Flujogramas (ver Figura 25) — y no como un cuestionario estructurado con preguntas Sí/No/N-A. No existe ninguna tabla `Cuestionario` ni `Pregunta` en la base de datos, así que no hay nada que un SUPERADMIN pueda "gestionar" acá.
Recomendación: sacar esta figura del documento (y renumerar las siguientes si corresponde), o dejarla marcada como diseño descartado — decisión tuya, no la corté yo del documento.


################ canvas.json ################
{
"artboards": [
{
"file": "Login.dc.html",
"x": 0,
"y": 0,
"w": 760,
"h": 560,
"page": "page-1"
},
{
"file": "Registro.dc.html",
"x": 860,
"y": 0,
"w": 760,
"h": 560,
"page": "page-1"
},
{
"file": "Dashboard.dc.html",
"x": 0,
"y": 0,
"w": 900,
"h": 780,
"page": "page-2"
},
{
"file": "DashboardSuperadmin.dc.html",
"x": 1000,
"y": 0,
"w": 900,
"h": 560,
"page": "page-2"
},
{
"file": "NuevoProyecto.dc.html",
"x": 2000,
"y": 0,
"w": 900,
"h": 780,
"page": "page-2"
},
{
"file": "PaginaProyecto.dc.html",
"x": 0,
"y": 920,
"w": 900,
"h": 700,
"page": "page-2"
},
{
"file": "ListaProyectos.dc.html",
"x": 1000,
"y": 920,
"w": 900,
"h": 620,
"page": "page-2"
},
{
"file": "Diccionario.dc.html",
"x": 2000,
"y": 920,
"w": 900,
"h": 620,
"page": "page-2"
},
{
"file": "EntornoExterno.dc.html",
"x": 0,
"y": 0,
"w": 900,
"h": 780,
"page": "page-3"
},
{
"file": "NaturalezaEntidad.dc.html",
"x": 1000,
"y": 0,
"w": 900,
"h": 700,
"page": "page-3"
},
{
"file": "AlcanceObjetivos.dc.html",
"x": 2000,
"y": 0,
"w": 900,
"h": 780,
"page": "page-3"
},
{
"file": "TiempoRecursos.dc.html",
"x": 3000,
"y": 0,
"w": 900,
"h": 800,
"page": "page-3"
},
{
"file": "Main.dc.html",
"x": 0,
"y": 0,
"w": 900,
"h": 800,
"page": "page-4"
},
{
"file": "Flujogramas.dc.html",
"x": 1000,
"y": 0,
"w": 900,
"h": 800,
"page": "page-4"
},
{
"file": "Materialidad.dc.html",
"x": 0,
"y": 0,
"w": 900,
"h": 900,
"page": "page-5"
},
{
"file": "Riesgos.dc.html",
"x": 1000,
"y": 0,
"w": 960,
"h": 880,
"page": "page-5"
},
{
"file": "MuestreoCarga.dc.html",
"x": 2060,
"y": 0,
"w": 960,
"h": 900,
"page": "page-5"
},
{
"file": "MuestreoPoblacionImportada.dc.html",
"x": 0,
"y": 1020,
"w": 960,
"h": 740,
"page": "page-5"
},
{
"file": "MuestreoConfiguracion.dc.html",
"x": 1060,
"y": 1020,
"w": 960,
"h": 820,
"page": "page-5"
},
{
"file": "MuestreoResultado.dc.html",
"x": 2120,
"y": 1020,
"w": 900,
"h": 820,
"page": "page-5"
},
{
"file": "Mpa.dc.html",
"x": 0,
"y": 0,
"w": 900,
"h": 740,
"page": "page-6"
},
{
"file": "GestionUsuarios.dc.html",
"x": 1000,
"y": 0,
"w": 900,
"h": 620,
"page": "page-6"
},
{
"file": "PreguntasRetirada.dc.html",
"x": 2000,
"y": 0,
"w": 640,
"h": 420,
"page": "page-6"
}
],
"launch": {
"view": "canvas",
"page": "page-1"
},
"pages": [
{
"id": "page-1",
"name": "Autenticación"
},
{
"id": "page-2",
"name": "Dashboard y proyecto"
},
{
"id": "page-3",
"name": "Fase 1-2"
},
{
"id": "page-4",
"name": "Fase 3: Control interno"
},
{
"id": "page-5",
"name": "Fase 4: Riesgos y muestreo"
},
{
"id": "page-6",
"name": "Fase 5 y administración"
}
]
}

---

## Nota de rediseño — 17 de septiembre de 2026

Dos pantallas ya no se parecen al mockup, por pedido del usuario después de probar el sistema:

- **Figuras 25 y 26 (3.1 cuestionarios y 3.2 flujogramas).** El mockup tenía un selector "Ciclo de
  negocio", una tabla de archivos y un panel "Estado de ciclos" al final. La pantalla ahora se
  organiza **por ciclo**: cada ciclo es un bloque con sus archivos, su botón de subir y su estado de
  emparejamiento, sin selector suelto. El panel "Estado de ciclos" del mockup dejó de tener sentido
  porque el estado está en cada bloque.
- **Figura 30 (4.3 evaluación de riesgos).** Además de impacto y probabilidad, se valora el
  **riesgo de control**, y el sistema deriva el de **incorrección material** y sugiere el de
  **detección** (modelo de riesgo de auditoría de las NIA). El mapa de calor no cambió: su banda
  pasó a leerse como el **riesgo inherente**, que es lo que ya medía.

---

## Nota de rediseño — 19 de septiembre de 2026

- **Figura 21 (1.1 entorno externo).** El mockup tenía un solo campo "Marco regulatorio específico".
  Por pedido de la cátedra se partió en dos, porque mezclaba cosas distintas: **Marco regulatorio**
  (las leyes y entes que rigen a la entidad: ASFI, Ley 393, el SIN) y **Marco normativo** (las
  normas con las que se preparan los estados financieros —NIIF— y las que rigen la auditoría —NIA—).
  Se sumó además **Objetivos, estrategias y riesgos del negocio**, que alimenta el MPA y la matriz
  de riesgos de la 4.3. La pantalla pasó de tres campos de texto a cinco, cada uno con su ayuda
  debajo en vez del `placeholder` que tenía antes.
- **Figura 22 (1.2 naturaleza de la entidad).** La etiqueta vuelve a decir **"Estructura de
  propiedad y gobierno"**: el mockup decía "Estructura de Propiedad/Gobernanza" y la implementación
  se había quedado solo con la propiedad.
- **Figura 30 (4.3).** El campo "Referencia NIA" del diálogo pasa a llamarse **"Referencia
  normativa"**: un riesgo también se identifica con COSO o con normativa sectorial, no solo con una
  NIA. Es solo la etiqueta; el campo sigue siendo `referenciaNia` en la API.

---

## Nota de rediseño — 20 de septiembre de 2026

- **Pantalla nueva: "Bitácora"**, en el menú superior junto a "Usuarios" y solo para el rol de
  administración. No estaba en el canvas. La tabla `auditoria_log` existía desde el primer sprint y
  no había forma de leerla sin entrar a la base de datos. Es una tabla paginada (cuándo · quién ·
  acción · detalle) con filtro por acción y por rango de fechas, **sin ninguna acción sobre las
  filas**: una bitácora que se puede editar desde la aplicación no prueba nada.
- **El rol `SUPERADMIN` pasó a llamarse `ADMINISTRADOR`** ("Administrador" en la etiqueta de la
  Figura 27), y su alcance cambió: entra a **ver** cualquier proyecto, pero en los que no es miembro
  la pantalla es de **solo lectura**, con un cartel que lo explica. Los formularios salen
  deshabilitados y las acciones de la máquina de estados no se pueden pulsar. Conserva el borrado de
  proyectos.
- **Aviso entre administradores:** la campana recibe notificaciones que **no cuelgan de ningún
  proyecto** cuando alguien crea, suspende, reactiva o cambia el rol de un administrador. Al abrirlas
  no se navega a ningún lado, solo se marcan como leídas.
