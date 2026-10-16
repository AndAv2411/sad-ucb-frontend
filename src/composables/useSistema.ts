import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { getEstadoSistema, listarRegistros, type OrigenRegistro } from '@/api/sistema'

export const CLAVE_SISTEMA = ['sistema'] as const

/** Cada cuánto se refresca la salud de los servicios mientras la pantalla está abierta. */
export const REFRESCO_ESTADO_MS = 30_000

/** La salud de backend, base e IA: se refresca sola cada 30 s (y al volver a la pestaña). */
export function useEstadoSistema() {
  return useQuery({
    queryKey: [...CLAVE_SISTEMA, 'estado'],
    queryFn: getEstadoSistema,
    refetchInterval: REFRESCO_ESTADO_MS,
  })
}

export interface FiltrosRegistrosUI {
  origen: OrigenRegistro | null
  /** Texto en el mensaje o la ruta, o la referencia exacta que dio el usuario. */
  q: string
  desde: Date | null
  hasta: Date | null
}

/** Los errores recientes, paginados del lado del servidor como la bitácora. */
export function useRegistrosSistema(
  pagina: MaybeRefOrGetter<number>,
  filtros: MaybeRefOrGetter<FiltrosRegistrosUI>,
  size = 15,
) {
  return useQuery({
    queryKey: computed(() => {
      const f = toValue(filtros)
      return [...CLAVE_SISTEMA, 'registros', toValue(pagina), size, f.origen, f.q.trim(), iso(f.desde), iso(f.hasta)]
    }),
    queryFn: () => {
      const f = toValue(filtros)
      return listarRegistros({
        page: toValue(pagina),
        size,
        origen: f.origen,
        q: f.q,
        desde: iso(f.desde),
        // El selector de fecha da medianoche: sin esto, elegir el mismo día en «desde» y «hasta» no traería nada.
        hasta: iso(finDelDia(f.hasta)),
      })
    },
    placeholderData: keepPreviousData,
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
