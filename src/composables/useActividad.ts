import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { listarActividad, type GrupoActividad } from '@/api/actividad'
import { finDelDiaEnBolivia, inicioDelDiaEnBolivia } from '@/lib/fecha'

export const CLAVE_ACTIVIDAD = ['actividad'] as const

function idValido(id: MaybeRefOrGetter<number>) {
  return computed(() => Number.isInteger(toValue(id)) && toValue(id) > 0)
}

/** Filtros de la pantalla de la bitácora del proyecto. `null` = sin filtro. */
export interface FiltrosActividadUI {
  faseId: number | null
  usuarioId: number | null
  grupo: GrupoActividad | null
  desde: Date | null
  hasta: Date | null
}

export const SIN_FILTROS_ACTIVIDAD: FiltrosActividadUI = {
  faseId: null,
  usuarioId: null,
  grupo: null,
  desde: null,
  hasta: null,
}

/**
 * Una página de la bitácora del proyecto, filtrada y paginada en el servidor. `staleTime: 0` (el general es de 30 s):
 * lo que pasa en el proyecto lo hacen las demás pantallas (o los compañeros), así que se vuelve a pedir cada vez que se
 * monta, al volver al proyecto o a la bitácora, en vez de invalidarla desde cada mutación del sistema.
 */
export function useActividadProyecto(
  proyectoId: MaybeRefOrGetter<number>,
  pagina: MaybeRefOrGetter<number> = 0,
  filtros: MaybeRefOrGetter<FiltrosActividadUI> = SIN_FILTROS_ACTIVIDAD,
  size = 25,
) {
  return useQuery({
    queryKey: computed(() => {
      const f = toValue(filtros)
      return [
        ...CLAVE_ACTIVIDAD,
        toValue(proyectoId),
        toValue(pagina),
        size,
        f.faseId,
        f.usuarioId,
        f.grupo,
        inicioDelDiaEnBolivia(f.desde),
        finDelDiaEnBolivia(f.hasta),
      ]
    }),
    queryFn: () => {
      const f = toValue(filtros)
      return listarActividad(toValue(proyectoId), {
        page: toValue(pagina),
        size,
        faseId: f.faseId,
        usuarioId: f.usuarioId,
        grupo: f.grupo,
        // Días de Bolivia, no del navegador: «hasta el 8» incluye todo el 8 en La Paz.
        desde: inicioDelDiaEnBolivia(f.desde),
        hasta: finDelDiaEnBolivia(f.hasta),
      })
    },
    enabled: idValido(proyectoId),
    staleTime: 0,
    placeholderData: keepPreviousData,
  })
}
