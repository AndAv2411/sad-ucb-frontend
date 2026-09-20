import { http } from '@/api/http'
import type { Page, PageQuery } from '@/types/api'

/**
 * Bitácora del sistema — exclusiva de `ADMINISTRADOR` (`@PreAuthorize` sobre
 * todo el controlador; cualquier otro rol recibe 403).
 *
 * Es **solo lectura**: no hay alta, edición ni borrado, y no por falta de
 * endpoints sino a propósito — una bitácora que se puede editar desde la propia
 * aplicación no prueba nada. Las entradas las escribe el backend.
 */

export interface EntradaBitacora {
  id: number
  /**
   * Quién hizo la acción. Puede venir en `null` si la acción no tuvo usuario
   * autenticado (por ejemplo el rescate de arranque).
   */
  usuarioId: number | null
  /**
   * Correo resuelto por el backend. `null` si esa cuenta ya no existe: la fila
   * de la bitácora sobrevive a lo que describe, y el id queda como rastro.
   */
  usuarioEmail: string | null
  /** Solo en acciones de proyecto o fase. `null` en la administración de usuarios. */
  proyectoId: number | null
  /** `FASE_APROBADA`, `USUARIO_ROL_CAMBIADO`, … */
  accion: string
  /** JSON tal como lo devuelve la columna `JSONB`: el detalle varía según la acción. */
  detalle: string | null
  creadoEn: string
}

export interface FiltrosBitacora extends PageQuery {
  usuarioId?: number | null
  /**
   * Texto parcial sobre el **nombre o el correo de quien hizo la acción**, sin
   * distinguir mayúsculas. No busca dentro del detalle.
   */
  q?: string | null
  /**
   * Solo acciones de quienes **hoy** tienen el rol de administración.
   *
   * La bitácora guarda el id del autor, no el rol que tenía al ejecutar la
   * acción, así que el filtro se resuelve contra el rol actual: si a alguien se
   * le dio el rol después, sus acciones anteriores aparecen igual, y si se le
   * quitó, dejan de aparecer. Guardar el rol histórico en cada fila sería lo
   * exacto, pero es otra migración y solo serviría hacia adelante.
   */
  soloAdministradores?: boolean
  accion?: string | null
  proyectoId?: number | null
  /** ISO-8601 con zona (`2026-09-20T00:00:00-04:00`). */
  desde?: string | null
  hasta?: string | null
}

export function listarBitacora({
  page,
  size,
  usuarioId,
  q,
  soloAdministradores,
  accion,
  proyectoId,
  desde,
  hasta,
}: FiltrosBitacora = {}) {
  const texto = q?.trim()
  return http
    .get<Page<EntradaBitacora>>('/auditoria', {
      params: {
        ...(page != null ? { page } : {}),
        ...(size != null ? { size } : {}),
        // Los filtros ausentes no viajan: mandarlos vacíos ensuciaría la clave
        // de caché y el backend los trata igual.
        ...(usuarioId != null ? { usuarioId } : {}),
        ...(texto ? { q: texto } : {}),
        // Solo cuando está activo: `soloAdministradores=false` es el default del
        // backend y mandarlo no aportaría nada.
        ...(soloAdministradores ? { soloAdministradores: true } : {}),
        ...(accion ? { accion } : {}),
        ...(proyectoId != null ? { proyectoId } : {}),
        ...(desde ? { desde } : {}),
        ...(hasta ? { hasta } : {}),
      },
    })
    .then((r) => r.data)
}

/**
 * Las acciones que hoy existen en la tabla. Se piden en vez de escribirlas en
 * el cliente para que el filtro no quede corto cuando el backend registre algo
 * nuevo.
 */
export function listarAccionesBitacora() {
  return http.get<string[]>('/auditoria/acciones').then((r) => r.data)
}
