import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import {
  keepPreviousData,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/vue-query'
import {
  actualizarProyecto,
  borrarProyecto,
  cambiarRolMiembro,
  crearProyecto,
  declararIndependencia,
  getProyecto,
  listarMiembros,
  listarPeriodos,
  listarProyectos,
  quitarMiembro,
  type DeclaracionIndependencia,
  type ProyectoCreate,
  type ProyectoUpdate,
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
  /** `null` = todos los períodos. */
  periodo: string | null
}

const SIN_FILTROS: FiltrosProyectosUI = { q: '', estado: null, periodo: null }

/**
 * Listado paginado. `GET /proyectos` es autoscoped: ADMINISTRADOR ve todos.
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
      return [...CLAVE_PROYECTOS, 'lista', toValue(pagina), size, f.q.trim(), f.estado, f.periodo]
    }),
    queryFn: () => {
      const f = toValue(filtros)
      return listarProyectos({
        page: toValue(pagina),
        size,
        q: f.q,
        estado: f.estado,
        periodo: f.periodo,
      })
    },
    // Evita el parpadeo a spinner al cambiar de página o al teclear en el buscador.
    placeholderData: keepPreviousData,
  })
}

/**
 * Períodos existentes, para poblar el desplegable del filtro.
 *
 * Cambian solo cuando se crea un proyecto de una cohorte nueva —es decir, una
 * vez por semestre—, así que se cachean largo en vez de revalidarse cada vez
 * que se abre la lista.
 */
export function usePeriodos() {
  return useQuery({
    queryKey: [...CLAVE_PROYECTOS, 'periodos'],
    queryFn: listarPeriodos,
    staleTime: 5 * 60_000,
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
 * Devuelve `null` mientras carga o si no es miembro (caso ADMINISTRADOR mirando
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

/**
 * Edita los datos generales. Puede hacerlo **cualquier miembro** del proyecto.
 *
 * Ojo: el `PUT` reemplaza todos los campos, incluido `periodo` — mandar el
 * cuerpo sin él **borra** la cohorte en vez de dejarla como estaba.
 */
export function useActualizarProyecto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: ProyectoUpdate }) =>
      actualizarProyecto(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CLAVE_PROYECTOS })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

/**
 * Borrado **físico y en cascada** del proyecto. Ver `lib/proyectos.ts` para
 * quién puede hacerlo y por qué la UI es más estricta que el backend.
 *
 * El backend responde **409** si el proyecto tiene alguna fase `APROBADO`; ese
 * error se muestra tal cual, porque explica la regla mejor que cualquier texto
 * que pusiéramos acá.
 */
export function useBorrarProyecto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => borrarProyecto(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CLAVE_PROYECTOS })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

/**
 * Cambia el rol de un miembro. Quién puede hacerlo lo decide
 * `motivoBloqueoCambiarRol` (`lib/proyectos`), no el backend — ver la nota de
 * `api/proyectos`.
 */
export function useCambiarRolMiembro(proyectoId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ usuarioId, rol }: { usuarioId: number; rol: RolProyecto }) =>
      cambiarRolMiembro(toValue(proyectoId), usuarioId, rol),
    onSuccess: () => {
      // Por prefijo: alcanza a la lista de miembros y al detalle del proyecto.
      qc.invalidateQueries({ queryKey: CLAVE_PROYECTOS })
    },
  })
}

/** Declarar la propia independencia (V71): después se vuelven a pedir el equipo y la bitácora. */
export function useDeclararIndependencia(proyectoId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: DeclaracionIndependencia) => declararIndependencia(toValue(proyectoId), body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...CLAVE_PROYECTOS, toValue(proyectoId), 'miembros'] })
      qc.invalidateQueries({ queryKey: ['actividad'] })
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
