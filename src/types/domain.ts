/**
 * Enums y tipos del dominio SAD-UCB.
 *
 * Fuente de verdad: el backend (Spring Boot) en
 * C:\Users\andre\OneDrive\Documentos\GitHub\sad-ucb-backend
 * Confirmar cualquier cambio contra http://localhost:8080/v3/api-docs
 * y contra HANDOFF.md / FaseCatalogo.java.
 */

// --- Roles ------------------------------------------------------------------

/** Nivel sistema: usuario.rol_sistema */
export type RolSistema = 'ADMINISTRADOR' | 'USUARIO'

/**
 * Nivel proyecto: proyecto_miembro.rol. El SOCIO existe desde el 2026-09-30 (backend V37): hay tres
 * firmas por sub-fase — cualquier miembro elabora, el gerente o el supervisor revisan, el socio aprueba.
 */
export type RolProyecto = 'SOCIO' | 'GERENTE' | 'SUPERVISOR' | 'SENIOR' | 'JUNIOR'

export const ROLES_REVISOR: RolProyecto[] = ['GERENTE', 'SUPERVISOR']
export const ROLES_OPERATIVO: RolProyecto[] = ['SENIOR', 'JUNIOR']

/**
 * Gerente o supervisor: los revisores **de oficio**. No es la única forma de revisar: desde el 2026-09-30 el socio
 * también puede (`puedeRevisarRol`).
 */
export function esRevisor(rol: RolProyecto | null | undefined): boolean {
  return !!rol && ROLES_REVISOR.includes(rol)
}

/** Aprueba lo revisado. */
export function esSocio(rol: RolProyecto | null | undefined): boolean {
  return rol === 'SOCIO'
}

/**
 * Quienes conducen el encargo: revisores y socio. Observan, recuerdan pendientes, evalúan, reparten
 * roles y pueden borrar el proyecto (espejo de `RolProyecto.esDireccion` del backend).
 */
export function esDireccion(rol: RolProyecto | null | undefined): boolean {
  return esRevisor(rol) || esSocio(rol)
}

/**
 * Revisar y deshacer la revisión: gerente, supervisor o socio (espejo de `RolProyecto.puedeRevisar` del backend). El
 * socio, pedido del autor del 2026-09-30: responde por todo el encargo.
 */
export function puedeRevisarRol(rol: RolProyecto | null | undefined): boolean {
  return esRevisor(rol) || esSocio(rol)
}

export function esOperativo(rol: RolProyecto | null | undefined): boolean {
  return !!rol && ROLES_OPERATIVO.includes(rol)
}

// --- Estados --------------------------------------------------------------

/**
 * Estado de una sub-fase. `null` = "Por iniciar" (ausencia de estado, no un
 * valor más). APROBADO es terminal: no hay transicion de salida. REVISADO
 * existe desde el 2026-09-30: lo revisó un gerente, un supervisor o el socio, y espera la aprobación del socio.
 */
/**
 * `null` es "Por iniciar". `EN_PROCESO` (2026-09-30, V41): ya tiene algo guardado y todavía no se preparó; lo pone
 * el backend en el primer guardado de contenido, y es adonde vuelve al retirarla de revisión sin observación.
 */
export type EstadoFase = 'EN_PROCESO' | 'PREPARADO' | 'REVISADO' | 'APROBADO' | 'OBSERVADO' | null

/** En pasado, como los botones (pedido de auditoría, 2026-09-30). */
export const ETIQUETA_ESTADO_FASE: Record<string, string> = {
  NULL: 'Por iniciar',
  EN_PROCESO: 'En proceso',
  PREPARADO: 'Preparado',
  REVISADO: 'Revisado',
  APROBADO: 'Aprobado',
  OBSERVADO: 'Observado',
}

export function etiquetaEstadoFase(estado: EstadoFase): string {
  return ETIQUETA_ESTADO_FASE[estado ?? 'NULL'] ?? 'Por iniciar'
}

/**
 * Severidad del `<Tag>` de PrimeVue por estado de sub-fase. "En proceso" va en azul, como el "En proceso" del
 * proyecto; "Revisado" pasó a `contrast` para no confundirse con él (2026-09-30).
 */
export const SEVERIDAD_ESTADO_FASE: Record<string, string> = {
  NULL: 'secondary',
  EN_PROCESO: 'info',
  PREPARADO: 'warn',
  REVISADO: 'contrast',
  APROBADO: 'success',
  OBSERVADO: 'danger',
}

export function severidadEstadoFase(estado: EstadoFase): string {
  return SEVERIDAD_ESTADO_FASE[estado ?? 'NULL'] ?? 'secondary'
}

/** Estado agregado del proyecto (proyecto.estado). */
export type EstadoProyecto = 'POR_INICIAR' | 'EN_PROCESO' | 'EN_REVISION' | 'TERMINADO'

export const ETIQUETA_ESTADO_PROYECTO: Record<EstadoProyecto, string> = {
  POR_INICIAR: 'Por iniciar',
  EN_PROCESO: 'En proceso',
  EN_REVISION: 'En revisión',
  TERMINADO: 'Terminado',
}

export const SEVERIDAD_ESTADO_PROYECTO: Record<EstadoProyecto, string> = {
  POR_INICIAR: 'secondary',
  EN_PROCESO: 'info',
  EN_REVISION: 'warn',
  TERMINADO: 'success',
}

/** Etiqueta corta del rol de proyecto, para tags y selects. */
export const ETIQUETA_ROL_PROYECTO: Record<RolProyecto, string> = {
  SOCIO: 'Socio',
  GERENTE: 'Gerente',
  SUPERVISOR: 'Supervisor',
  SENIOR: 'Senior',
  JUNIOR: 'Junior',
}

// --- Evidencias ----------------------------------------------------------

/**
 * evidencia.contexto. La API (DTOs) usa MAYÚSCULAS aunque el CHECK de la BD
 * esté en minúsculas — un AttributeConverter del backend traduce. Ver GUIA_FRONTEND.md §5.
 */
export type ContextoEvidencia =
  | 'CUESTIONARIO_CI'
  | 'FLUJOGRAMA'
  | 'ANALISIS_RIESGO'
  | 'ESTADOS_FINANCIEROS'
  | 'POBLACION_MUESTREO'
  | 'MATERIALIDAD'
  | 'MPA_BORRADOR'
  | 'MPA_FINAL'
  | 'PROGRAMA_AUDITORIA'
  | 'OTRO'
  /** Subido a un hallazgo (V65, P6): sin sub-fase ni versiones. */
  | 'HALLAZGO'

/** MIME aceptados al subir una evidencia (whitelist del backend, 25 MB máx). */
export const MIME_EVIDENCIA = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
] as const

/**
 * MIME aceptados al subir un documento al diccionario.
 *
 * **No es la misma whitelist que la de evidencias**: acá no entran imágenes
 * (`image/png` responde 400, verificado el 2026-09-08). Tiene sentido —
 * el diccionario guarda plantillas y normativa, no capturas.
 */
export const MIME_DICCIONARIO = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
] as const

/**
 * Tope de subida. Es el límite global de multipart de Spring
 * (`spring.servlet.multipart.max-file-size: 25MB`), así que rige para
 * evidencias, diccionario y la versión final del MPA por igual.
 */
export const MAX_EVIDENCIA_BYTES = 25 * 1024 * 1024

// --- Enums varios del dominio (ver GUIA_FRONTEND.md) ---------------------

export type Moneda = 'BOB' | 'USD'
export const ETIQUETA_MONEDA: Record<Moneda, string> = { BOB: 'Bs.', USD: 'US$' }

/** tiempo_recurso.entregables — enum fijo de 3 valores (checkboxes en la UI). */
export type TipoEntregable = 'DICTAMEN' | 'CARTA_CONTROL_INTERNO' | 'INFORME_FISCAL'
export const ETIQUETA_ENTREGABLE: Record<TipoEntregable, string> = {
  DICTAMEN: 'Dictamen',
  CARTA_CONTROL_INTERNO: 'Carta de control interno',
  INFORME_FISCAL: 'Informe fiscal',
}

/** riesgo.manejoRiesgo */
export type ManejoRiesgo = 'MITIGAR' | 'ACEPTAR' | 'TRANSFERIR' | 'EVITAR'
export const ETIQUETA_MANEJO_RIESGO: Record<ManejoRiesgo, string> = {
  MITIGAR: 'Mitigar',
  ACEPTAR: 'Aceptar',
  TRANSFERIR: 'Transferir',
  EVITAR: 'Evitar',
}

/**
 * Nivel de riesgo, con el mismo vocabulario en las dos sub-fases que lo usan:
 * `muestreo.riesgoIncorreccionMaterial` (4.2) y los componentes del modelo de riesgo de auditoría
 * de la matriz (4.3) — inherente, de control, de incorrección material y de detección.
 */
export type NivelRiesgo = 'ALTO' | 'MODERADO' | 'BAJO'

export const ETIQUETA_NIVEL_RIESGO: Record<NivelRiesgo, string> = {
  ALTO: 'Alto',
  MODERADO: 'Moderado',
  BAJO: 'Bajo',
}

/** Opciones para los desplegables de nivel, de mayor a menor. */
export const NIVELES_RIESGO_OPCIONES: { valor: NivelRiesgo; etiqueta: string }[] = (
  ['ALTO', 'MODERADO', 'BAJO'] as NivelRiesgo[]
).map((valor) => ({ valor, etiqueta: ETIQUETA_NIVEL_RIESGO[valor] }))

/** muestreo_elemento.tipo */
export type TipoElementoMuestra = 'PARTIDA_ESPECIFICA' | 'ALEATORIO'

/** diccionario_documento.categoria — tipo de render, no clasificación de contenido. */
export type CategoriaDiccionario = 'DOCUMENTO' | 'VIDEO'

/**
 * diccionario_documento.estado_ia. `null` —no un cuarto valor— es "no forma
 * parte de la base de la IA", igual que en `fase.estado` es "Por iniciar".
 */
export type EstadoIndexacionIa = 'INDEXANDO' | 'INDEXADO' | 'ERROR'

/** invitacion.estado */
export type EstadoInvitacion = 'PENDIENTE' | 'ACEPTADA' | 'RECHAZADA'

export const ETIQUETA_ESTADO_INVITACION: Record<EstadoInvitacion, string> = {
  PENDIENTE: 'Pendiente',
  ACEPTADA: 'Aceptada',
  RECHAZADA: 'Rechazada',
}

/**
 * Una invitación rechazada no es un error del sistema: el invitado ejerció su
 * derecho a decir que no. Va en gris, no en rojo.
 */
export const SEVERIDAD_ESTADO_INVITACION: Record<EstadoInvitacion, 'warn' | 'success' | 'secondary'> =
  {
    PENDIENTE: 'warn',
    ACEPTADA: 'success',
    RECHAZADA: 'secondary',
  }

// --- Catalogo de fases -------------------------------------------------

/**
 * Las 12 sub-fases fijas, agrupadas en 5 fases padre (eran 11 hasta el 2026-09-30, cuando la
 * fase 5 se reordenó a pedido de auditoría: backend V36).
 * Espejo de FaseCatalogo.java. El backend siembra estas filas al crear
 * un proyecto; `orden` es solo para presentacion (no hay desbloqueo secuencial).
 */
export interface SubFaseCatalogo {
  codigo: string
  nombre: string
  fasePadre: number
  orden: number
}

export const FASES_PADRE: Record<number, string> = {
  1: 'Conocimiento y comprensión de la entidad',
  2: 'Alcance y objetivos',
  3: 'Análisis de control interno',
  4: 'Análisis de riesgos y materialidad',
  5: 'Elaboración del MPA',
}

export const CATALOGO_SUBFASES: SubFaseCatalogo[] = [
  { codigo: '1.1', nombre: 'Entorno externo', fasePadre: 1, orden: 1 },
  { codigo: '1.2', nombre: 'Naturaleza de la entidad', fasePadre: 1, orden: 2 },
  { codigo: '2.1', nombre: 'Alcance y objetivos', fasePadre: 2, orden: 3 },
  { codigo: '2.2', nombre: 'Tiempo y recursos', fasePadre: 2, orden: 4 },
  { codigo: '3.1', nombre: 'Cuestionarios de control interno', fasePadre: 3, orden: 5 },
  { codigo: '3.2', nombre: 'Flujogramas', fasePadre: 3, orden: 6 },
  { codigo: '4.1', nombre: 'Cálculo de materialidad', fasePadre: 4, orden: 7 },
  { codigo: '4.2', nombre: 'Muestreo de auditoría', fasePadre: 4, orden: 8 },
  { codigo: '4.3', nombre: 'Evaluación de riesgos', fasePadre: 4, orden: 9 },
  { codigo: '5.1', nombre: 'Asuntos clave de auditoría', fasePadre: 5, orden: 10 },
  {
    codigo: '5.2',
    nombre: 'Memorando de Planificación de Auditoría General (MPA)',
    fasePadre: 5,
    orden: 11,
  },
  { codigo: '5.3', nombre: 'Planificación detallada', fasePadre: 5, orden: 12 },
]
