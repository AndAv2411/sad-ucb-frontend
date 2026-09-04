import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import {
  keepPreviousData,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/vue-query'
import {
  crearProyecto,
  getProyecto,
  listarMiembros,
  listarProyectos,
  quitarMiembro,
  type ProyectoCreate,
} from '@/api/proyectos'
import { useAuthStore } from '@/stores/auth'
import type { EstadoProyecto, RolProyecto } from '@/types/domain'

export const CLAVE_PROYECTOS = ['proyectos'] as const

/** Filtros del buscador de proyectos, tal como los maneja la pantalla. */
export interface FiltrosProyectosUI {
  /** Texto libre (nombre o razón social). Cadena vacía = sin filtro. */
  q: string
  /** `null` = todos los estados. */
  estado: EstadoProyecto | null
}

const SIN_FILTROS: FiltrosProyectosUI = { q: '', estado: null }

/**
 * Listado paginado. `GET /proyectos` es autoscoped: SUPERADMIN ve todos.
 *
 * El filtrado lo hace el servidor. Recortar en el cliente afectaría solo a la
 * página descargada y el paginador seguiría contando el total sin filtrar.
 */
export function useProyectos(
  pagina: MaybeRefOrGetter<number>,
  filtros: MaybeRefOrGetter<FiltrosProyectosUI> = SIN_FILTROS,
  size = 10,
) {
  return useQuery({
    queryKey: computed(() => {
      const f = toValue(filtros)
      return [...CLAVE_PROYECTOS, 'lista', toValue(pagina), size, f.q.trim(), f.estado]
    }),
    queryFn: () => {
      const f = toValue(filtros)
      return listarProyectos({ page: toValue(pagina), size, q: f.q, estado: f.estado })
    },
    // Evita el parpadeo a spinner al cambiar de página o al teclear en el buscador.
    placeholderData: keepPreviousData,
  })
}

function idValido(id: MaybeRefOrGetter<number>) {
  return computed(() => Number.isInteger(toValue(id)) && toValue(id) > 0)
}

export function useProyecto(id: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_PROYECTOS, toValue(id)]),
    queryFn: () => getProyecto(toValue(id)),
    enabled: idValido(id),
  })
}

/**
 * Resuelve varios `proyectoId` a sus nombres de una vez.
 *
 * Lo necesitan las notificaciones: el backend arma el texto sin el proyecto
 * ("La fase 1.1 — Entorno externo fue preparada…"), pero sí manda el
 * `proyectoId`, así que el nombre se completa acá.
 *
 * Usa la misma `queryKey` que `useProyecto`, de modo que si el proyecto ya se
 * abrió, el nombre sale de la caché sin pedir nada. Los ids se deduplican: diez
 * notificaciones del mismo proyecto son una sola petición.
 *
 * Un proyecto que ya no se puede leer (por ejemplo si el usuario salió) queda
 * fuera del mapa en vez de romper: quien llama decide el texto de reemplazo.
 */
export function useNombresDeProyecto(ids: MaybeRefOrGetter<(number | null | undefined)[]>) {
  const queries = computed(() =>
    [...new Set(toValue(ids).filter((id): id is number => Number.isInteger(id) && id! > 0))].map(
      (id) => ({
        queryKey: [...CLAVE_PROYECTOS, id],
        queryFn: () => getProyecto(id),
        // El nombre de un proyecto no cambia seguido; no vale la pena revalidarlo
        // cada vez que se abre la lista de notificaciones.
        staleTime: 5 * 60_000,
      }),
    ),
  )

  const resultados = useQueries({ queries })

  return computed(() => {
    const porId = new Map<number, string>()
    for (const r of resultados.value) {
      if (r.data) porId.set(r.data.id, r.data.nombre)
    }
    return porId
  })
}

export function useMiembros(proyectoId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_PROYECTOS, toValue(proyectoId), 'miembros']),
    queryFn: () => listarMiembros(toValue(proyectoId)),
    enabled: idValido(proyectoId),
  })
}

/**
 * Rol del usuario actual **en este proyecto** — el RBAC es dinámico, no global:
 * la misma persona puede ser GERENTE en un proyecto y JUNIOR en otro.
 * Devuelve `null` mientras carga o si no es miembro (caso SUPERADMIN mirando
 * un proyecto ajeno, que igual tiene bypass — ver `usePermisos`).
 */
export function useRolEnProyecto(proyectoId: MaybeRefOrGetter<number>) {
  const auth = useAuthStore()
  const miembros = useMiembros(proyectoId)
  const rol = computed<RolProyecto | null>(() => {
    const yo = auth.usuario?.id
    if (!yo) return null
    return miembros.data.value?.find((m) => m.usuarioId === yo)?.rol ?? null
  })
  return { rol, miembros }
}

export function useCrearProyecto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Omit<ProyectoCreate, 'miembros'>) => crearProyecto(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CLAVE_PROYECTOS })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

/** Sacar a un miembro; con el propio id es "Salir del proyecto". */
export function useQuitarMiembro(proyectoId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (usuarioId: number) => quitarMiembro(toValue(proyectoId), usuarioId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CLAVE_PROYECTOS })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}
