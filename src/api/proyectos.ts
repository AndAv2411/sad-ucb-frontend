import { http } from '@/api/http'
import type { Page, PageQuery } from '@/types/api'
import type { EstadoProyecto, Moneda, RolProyecto } from '@/types/domain'

/**
 * Proyectos y su equipo (GUIA_FRONTEND.md §3, Figuras 16/17/19).
 * Shapes verificados contra /v3/api-docs el 2026-09-04.
 */

/** Fila de `GET /proyectos` y de `dashboard.proyectosRecientes`. */
export interface ProyectoListItem {
  id: number
  nombre: string
  razonSocial: string
  estado: EstadoProyecto
  /** Cohorte (`"2026-2"`). `null` en los proyectos creados antes de que el campo existiera. */
  periodo: string | null
  /**
   * Conteos de sub-fases (desde el 2026-09-16), para el progreso del listado.
   * Crudos a propósito: qué es "progreso" se decide en `lib/proyectos`.
   * `fasesIniciadas` incluye las aprobadas (todo lo que tiene estado).
   */
  fasesTotal: number
  fasesAprobadas: number
  fasesIniciadas: number
  /**
   * Avisos del equipo (2026-09-30): sin socio nadie puede aprobar, y sin gerente ni supervisor nadie
   * puede revisar. El listado los muestra en amarillo.
   */
  faltaSocio: boolean
  faltaRevisor: boolean
}

/** `ProyectoResponse` completo (`GET /proyectos/{id}`). */
export interface Proyecto {
  id: number
  nombre: string
  razonSocial: string
  /** "YYYY-MM-DD" (java.time.LocalDate, sin hora ni zona). */
  fechaInicio: string
  fechaFin: string
  horasPresupuestadas: number | null
  moneda: Moneda
  estado: EstadoProyecto
  periodo: string | null
  creadoPor: number
  /**
   * Instante ISO 8601 con zona (`TIMESTAMPTZ`), no un `LocalDate`: hay que
   * formatearlo con los helpers que convierten de zona, no partiendo el string.
   */
  creadoEn: string
}

/**
 * `miembros` va **siempre vacío**: el mecanismo de alta directa exige un
 * `usuarioId` que el frontend no tiene forma de resolver (`GET /usuarios` es
 * solo ADMINISTRADOR). El equipo se arma con invitaciones — ver api/invitaciones.
 */
export interface ProyectoCreate {
  nombre: string
  razonSocial: string
  fechaInicio: string
  fechaFin: string
  horasPresupuestadas?: number | null
  moneda: Moneda
  /** Obligatorio al crear, formato `AAAA-N` (ver `lib/periodo.ts`). */
  periodo: string
  rolCreador: RolProyecto
  miembros: never[]
}

/**
 * Cuerpo de `PUT /proyectos/{id}`.
 *
 * Del lado del **backend** `periodo` admite `null`, y está bien que así sea: un
 * proyecto anterior al campo no tiene cohorte y debe poder editarse sin
 * inventarle una. Del lado del **tipo**, en cambio, la clave es obligatoria —
 * ver el comentario del campo.
 */
export type ProyectoUpdate = Omit<ProyectoCreate, 'rolCreador' | 'miembros' | 'periodo'> & {
  /**
   * Obligatorio de escribir, pero admite `null` — **no es opcional a propósito**.
   *
   * `ProyectoService.actualizar` hace `setPeriodo(request.periodo())` sin
   * condición: un cuerpo sin `periodo` **borra** la cohorte en vez de dejarla
   * como estaba. Si el campo fuera `periodo?:`, TypeScript aceptaría omitirlo y
   * la pérdida de datos sería silenciosa. Así, quien llame tiene que decidir:
   * mandar el valor actual para conservarlo, o `null` para quitarlo — y esa
   * decisión queda visible en el código.
   */
  periodo: string | null
}

/** `MiembroResponse` de `GET /proyectos/{id}/miembros`. */
export interface Miembro {
  usuarioId: number
  nombre: string
  email: string
  rol: RolProyecto
  /**
   * La declaración de independencia (V71; NIA 220): cuándo la hizo (`null`, pendiente) y si informó una situación. El
   * texto de la situación solo llega al propio miembro, a la dirección del proyecto y al administrador.
   */
  independenciaDeclaradaEn?: string | null
  independenciaConSituacion?: boolean
  independenciaSituacion?: string | null
}

/** Lo que manda quien declara su independencia (V71). Con situación, el texto es obligatorio (400 sin él). */
export interface DeclaracionIndependencia {
  conSituacion: boolean
  situacion: string | null
}

export interface FiltrosProyectos extends PageQuery {
  /**
   * Texto libre: matchea **nombre o razón social**, parcial y sin distinguir
   * mayúsculas. **No ignora acentos**, igual que la búsqueda de usuarios — es
   * la misma decisión asumida del backend, a propósito, para que las dos
   * búsquedas del sistema se comporten igual.
   */
  q?: string
  /** `null`/ausente = todos los estados. */
  estado?: EstadoProyecto | null
  /**
   * Cohorte exacta (`"2026-2"`). La comparación es **exacta**, no parcial:
   * `periodo=2026` no trae nada.
   */
  periodo?: string | null
}

/**
 * `GET /proyectos` es **autoscoped**: un usuario ve solo donde es miembro y un
 * ADMINISTRADOR ve todos. Los filtros no cambian eso — el backend usa dos
 * consultas distintas y el recorte por membresía es incondicional, verificado
 * el 2026-09-04 (un no-miembro que busca un proyecto ajeno por su nombre exacto
 * recibe `[]`).
 */
export function listarProyectos(query: FiltrosProyectos = {}) {
  const texto = query.q?.trim()
  return http
    .get<Page<ProyectoListItem>>('/proyectos', {
      params: {
        page: query.page ?? 0,
        size: query.size ?? 10,
        sort: query.sort,
        ...(texto ? { q: texto } : {}),
        ...(query.estado ? { estado: query.estado } : {}),
        ...(query.periodo ? { periodo: query.periodo } : {}),
      },
    })
    .then((r) => r.data)
}

/**
 * Períodos que tienen al menos un proyecto, del más reciente al más antiguo.
 * Sin él habría que descargar todos los proyectos solo para poblar el
 * desplegable. Viene con el **mismo autoscoping** que el listado: un usuario
 * normal ve solo los períodos de sus propios proyectos (verificado el
 * 2026-09-04). No incluye los proyectos sin período.
 */
export function listarPeriodos() {
  return http.get<string[]>('/proyectos/periodos').then((r) => r.data)
}

export function getProyecto(id: number) {
  return http.get<Proyecto>(`/proyectos/${id}`).then((r) => r.data)
}

export function crearProyecto(body: Omit<ProyectoCreate, 'miembros'>) {
  return http.post<Proyecto>('/proyectos', { ...body, miembros: [] }).then((r) => r.data)
}

export function actualizarProyecto(id: number, body: ProyectoUpdate) {
  return http.put<Proyecto>(`/proyectos/${id}`, body).then((r) => r.data)
}

/** Revisores (GERENTE/SUPERVISOR) o socio del proyecto. */
export function borrarProyecto(id: number) {
  return http.delete(`/proyectos/${id}`).then(() => undefined)
}

export function listarMiembros(proyectoId: number) {
  return http.get<Miembro[]>(`/proyectos/${proyectoId}/miembros`).then((r) => r.data)
}

/** Declara la independencia de quien llama (V71). Se puede volver a declarar; queda la última. */
export function declararIndependencia(proyectoId: number, body: DeclaracionIndependencia) {
  return http.put<Miembro>(`/proyectos/${proyectoId}/independencia`, body).then((r) => r.data)
}

/**
 * Cambia el rol de un miembro que ya está en el proyecto.
 *
 * 409 si el cambio dejaría al proyecto **sin ningún revisor** o **sin ningún
 * operativo** (`validarBalanceMinimo` del backend): sin uno de los dos, nadie
 * salvo un ADMINISTRADOR podría preparar o aprobar fases. El `detail` dice cuál de
 * los dos grupos quedaría vacío.
 *
 * ⚠️ **El backend solo exige ser miembro para llamar a esto.** No pide rol
 * revisor ni impide que alguien se cambie el rol a sí mismo: un JUNIOR puede
 * ascenderse a GERENTE y pasar a aprobar su propio trabajo. En un sistema donde
 * los roles de proyecto los tienen estudiantes, eso vacía la supervisión
 * docente. Quien decide si la acción se ofrece es `lib/proyectos` →
 * `motivoBloqueoCambiarRol`, y **es una guarda de UI, no una protección**:
 * cualquiera con la sesión abierta puede saltearla llamando a la API. Está
 * reportado al backend.
 */
export function cambiarRolMiembro(proyectoId: number, usuarioId: number, rol: RolProyecto) {
  return http
    .put<Miembro>(`/proyectos/${proyectoId}/miembros/${usuarioId}`, { rol })
    .then((r) => r.data)
}

/**
 * Quita a un miembro. Llamado con el propio `usuarioId` es "Salir del proyecto".
 * 409 si dejaría el proyecto sin miembros, o sin ningún revisor / operativo.
 */
export function quitarMiembro(proyectoId: number, usuarioId: number) {
  return http.delete(`/proyectos/${proyectoId}/miembros/${usuarioId}`).then(() => undefined)
}

export interface Recordatorio {
  proyectoId: number
  /** Códigos de las sub-fases por iniciar u observadas. Vacío: no había nada pendiente y no se avisó a nadie. */
  fasesPendientes: string[]
  avisados: number
}

/** Un revisor le recuerda al equipo operativo lo que falta preparar (2026-09-30). 403 si no es revisor. */
export function recordarPendientes(proyectoId: number) {
  return http.post<Recordatorio>(`/proyectos/${proyectoId}/recordatorio`).then((r) => r.data)
}
