import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { esRevisor, esOperativo, type RolProyecto } from '@/types/domain'

/**
 * Helper de RBAC dinamico: el rol NO es global, depende del proyecto abierto
 * (proyecto_miembro.rol). Un usuario puede ser SENIOR en un proyecto y GERENTE
 * en otro. Ver HANDOFF.md §5 y dominio-sad-ucb-fases-rbac.
 *
 * Pasar el rol del usuario actual EN ESE proyecto (viene de GET /proyectos/{id}
 * o de la lista de miembros). SUPERADMIN puede todo.
 */
export function usePermisos(rolEnProyecto: MaybeRefOrGetter<RolProyecto | null | undefined>) {
  const auth = useAuthStore()

  const rol = computed(() => toValue(rolEnProyecto) ?? null)
  const bypass = computed(() => auth.esSuperadmin)

  return {
    rol,
    /** Es miembro del proyecto (cualquier rol). Puede ver y editar contenido. */
    esMiembro: computed(() => bypass.value || rol.value !== null),
    /** Grupo revisor: aprueba / observa fases. */
    puedeRevisar: computed(() => bypass.value || esRevisor(rol.value)),
    /** Grupo operativo: prepara fases (marca "Preparado"). */
    puedePreparar: computed(() => bypass.value || esOperativo(rol.value)),
    /** Borrar el proyecto: solo revisores. */
    puedeBorrarProyecto: computed(() => bypass.value || esRevisor(rol.value)),
  }
}
