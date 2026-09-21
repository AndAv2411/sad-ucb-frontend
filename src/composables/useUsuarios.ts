import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  actualizarUsuario,
  crearUsuario,
  desactivarUsuario,
  listarUsuarios,
  resetearPassword,
  type UsuarioCreate,
  type UsuarioUpdate,
} from '@/api/usuarios'
import { useAuthStore } from '@/stores/auth'

export const CLAVE_USUARIOS = ['usuarios'] as const

/** Filtros del buscador, tal como los maneja la pantalla. */
export interface FiltrosUsuariosUI {
  /** Texto libre (nombre o email). Cadena vacía = sin filtro. */
  q: string
  /** `null` = todos; `true` solo activos; `false` solo inactivos. */
  activo: boolean | null
}

const SIN_FILTROS: FiltrosUsuariosUI = { q: '', activo: null }

/**
 * Listado paginado del lado del servidor (`Pageable` de Spring), con búsqueda
 * y filtro por estado.
 *
 * El filtrado lo hace el backend, no el cliente: recortar acá solo afectaría a
 * la página ya descargada, y el paginador seguiría mostrando el total sin
 * filtrar — un buscador que aparenta funcionar y esconde resultados.
 */
export function useUsuarios(
  pagina: MaybeRefOrGetter<number>,
  filtros: MaybeRefOrGetter<FiltrosUsuariosUI> = SIN_FILTROS,
  size = 10,
) {
  return useQuery({
    queryKey: computed(() => {
      const f = toValue(filtros)
      return [...CLAVE_USUARIOS, 'lista', toValue(pagina), size, f.q.trim(), f.activo]
    }),
    queryFn: () => {
      const f = toValue(filtros)
      return listarUsuarios({ page: toValue(pagina), size, q: f.q, activo: f.activo })
    },
    // Evita el parpadeo a spinner al cambiar de página o al teclear en el buscador.
    placeholderData: keepPreviousData,
  })
}

function useInvalidarUsuarios() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: CLAVE_USUARIOS })
}

export function useCrearUsuario() {
  const invalidar = useInvalidarUsuarios()
  return useMutation({
    mutationFn: (body: UsuarioCreate) => crearUsuario(body),
    onSuccess: invalidar,
  })
}

/**
 * Sirve para editar y también para **reactivar** (no hay endpoint aparte: es un
 * `PUT` con `activo: true`).
 *
 * Si el usuario editado es uno mismo, se refresca el perfil de la sesión: el
 * nombre que muestra la barra superior saldría desactualizado hasta recargar.
 */
export function useActualizarUsuario() {
  const invalidar = useInvalidarUsuarios()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: UsuarioUpdate }) => actualizarUsuario(id, body),
    onSuccess: async (usuario) => {
      await invalidar()
      if (usuario.id === auth.usuario?.id) await auth.refrescarPerfil()
    },
  })
}

/** Borrado lógico (`activo = false`). Ver `api/usuarios.ts`. */
export function useDesactivarUsuario() {
  const invalidar = useInvalidarUsuarios()
  return useMutation({
    mutationFn: (id: number) => desactivarUsuario(id),
    onSuccess: invalidar,
  })
}

/**
 * Restablece la contraseña de otro usuario y devuelve la generada, en claro y
 * por única vez. Ver `api/usuarios.ts` para los efectos.
 *
 * Se invalida el listado porque la fila cambia: esa cuenta pasa a tener
 * `passwordTemporal: true` y la tabla lo muestra.
 */
export function useResetearPassword() {
  const invalidar = useInvalidarUsuarios()
  return useMutation({
    mutationFn: (id: number) => resetearPassword(id),
    onSuccess: invalidar,
  })
}
