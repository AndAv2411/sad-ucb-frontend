import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { esRevisor, esOperativo, type RolProyecto } from '@/types/domain'

/**
 * Helper de RBAC dinamico: el rol NO es global, depende del proyecto abierto
 * (proyecto_miembro.rol). Un usuario puede ser SENIOR en un proyecto y GERENTE
 * en otro. Ver HANDOFF.md §5 y dominio-sad-ucb-fases-rbac.
 *
 * Pasar el rol del usuario actual EN ESE proyecto (viene de GET /proyectos/{id}
 * o de la lista de miembros).
 *
 * **El ADMINISTRADOR entra a todo, pero solo a mirar** (2026-09-20). Espeja lo
 * que hace el backend en `ProyectoSecurity`: su pase libre vale para peticiones
 * GET y nada más, así que acá solo habilita `esMiembro` —ver el proyecto— y
 * `puedeBorrarProyecto`, la única escritura que conserva. Si además es miembro
 * de verdad, manda su rol de proyecto como cualquiera.
 *
 * Que el frontend lo espeje no es cosmético: si siguiera ofreciendo "Marcar
 * preparada" a un administrador no miembro, el botón existiría solo para
 * terminar en un 403.
 */
export function usePermisos(rolEnProyecto: MaybeRefOrGetter<RolProyecto | null | undefined>) {
  const auth = useAuthStore()

  const rol = computed(() => toValue(rolEnProyecto) ?? null)
  const esMiembroReal = computed(() => rol.value !== null)

  return {
    rol,
    /** Puede abrir el proyecto y ver su contenido. */
    esMiembro: computed(() => auth.esAdministrador || esMiembroReal.value),
    /**
     * Ve el proyecto por ser administrador del sistema, sin pertenecer al
     * equipo: todo lo que muestre la pantalla es de solo lectura.
     */
    soloLecturaPorAdministracion: computed(() => auth.esAdministrador && !esMiembroReal.value),
    /** Grupo revisor: aprueba / observa fases. */
    puedeRevisar: computed(() => esRevisor(rol.value)),
    /** Grupo operativo: prepara fases (marca "Preparado"). */
    puedePreparar: computed(() => esOperativo(rol.value)),
    /** Borrar el proyecto: revisores del proyecto, o el administrador del sistema. */
    puedeBorrarProyecto: computed(() => auth.esAdministrador || esRevisor(rol.value)),
  }
}
