import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { listarAccionesBitacora, listarBitacora } from '@/api/auditoria'

export const CLAVE_BITACORA = ['auditoria'] as const

/** Filtros de la pantalla. Cadena vacía o `null` = sin filtro. */
export interface FiltrosBitacoraUI {
  /** Texto libre sobre el nombre o el correo de quien hizo la acción. */
  q: string
  /** Solo acciones de quienes hoy son administradores (ver `api/auditoria`). */
  soloAdministradores: boolean
  accion: string | null
  desde: Date | null
  hasta: Date | null
}

const SIN_FILTROS: FiltrosBitacoraUI = {
  q: '',
  soloAdministradores: false,
  accion: null,
  desde: null,
  hasta: null,
}

/**
 * Listado paginado de la bitácora. No hay mutaciones: la tabla es de solo
 * lectura, así que este archivo tampoco expone ninguna.
 *
 * El filtrado y la paginación son del servidor. Acá importa más que en otras
 * pantallas: la bitácora crece sin techo, y recortar del lado del cliente
 * mostraría "las últimas 10 que se descargaron" haciéndolas pasar por "las
 * últimas 10 que hay".
 */
export function useBitacora(
  pagina: MaybeRefOrGetter<number>,
  filtros: MaybeRefOrGetter<FiltrosBitacoraUI> = SIN_FILTROS,
  size = 15,
) {
  return useQuery({
    queryKey: computed(() => {
      const f = toValue(filtros)
      return [
        ...CLAVE_BITACORA,
        'lista',
        toValue(pagina),
        size,
        f.q.trim(),
        f.soloAdministradores,
        f.accion,
        iso(f.desde),
        iso(f.hasta),
      ]
    }),
    queryFn: () => {
      const f = toValue(filtros)
      return listarBitacora({
        page: toValue(pagina),
        size,
        q: f.q,
        soloAdministradores: f.soloAdministradores,
        accion: f.accion,
        desde: iso(f.desde),
        // El selector de fecha da medianoche: sin esto, elegir el mismo día en
        // "desde" y "hasta" no devolvería nada de ese día.
        hasta: iso(finDelDia(f.hasta)),
      })
    },
    placeholderData: keepPreviousData,
  })
}

/** Catálogo para el desplegable de acciones. Cambia muy de vez en cuando. */
export function useAccionesBitacora() {
  return useQuery({
    queryKey: [...CLAVE_BITACORA, 'acciones'],
    queryFn: listarAccionesBitacora,
    staleTime: 5 * 60 * 1000,
  })
}

function iso(fecha: Date | null | undefined) {
  return fecha ? fecha.toISOString() : null
}

function finDelDia(fecha: Date | null) {
  if (!fecha) return null
  const fin = new Date(fecha)
  fin.setHours(23, 59, 59, 999)
  return fin
}
