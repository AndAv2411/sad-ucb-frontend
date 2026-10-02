<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import DialogoInvitacion from '@/components/DialogoInvitacion.vue'
import { useNotificaciones, useAbrirNotificacion } from '@/composables/useNotificaciones'
import { useNombresDeProyecto } from '@/composables/useProyectos'
import { formatearFechaHora } from '@/lib/fecha'
import type { Notificacion } from '@/api/notificaciones'

/**
 * Las notificaciones sin leer más recientes, para el panel.
 *
 * **El listado del backend no se puede filtrar por no leídas**
 * (`findByUsuarioIdOrderByCreadoEnDesc`, sin más criterios), así que se pide
 * una página y se recortan acá. Eso abre un caso que hay que tratar con
 * cuidado: si las más recientes están todas leídas, el recorte puede quedar
 * vacío **aunque sí haya pendientes** más abajo.
 *
 * Por eso el componente nunca dice "no hay nada" por su cuenta: se apoya en el
 * contador del panel —que sí es exacto, lo calcula el servidor— y, cuando no
 * alcanza a mostrarlas todas, ofrece ir al listado completo. Así la tarjeta no
 * puede contradecir al número que tiene al lado.
 */
const props = defineProps<{
  /** Contador exacto del backend (`dashboard.notificacionesNoLeidas`). */
  totalNoLeidas: number
  /** Cuántas mostrar como vista previa. */
  maximo?: number
}>()

const router = useRouter()
const { abrir, invitacionDe, invitacionAbierta } = useAbrirNotificacion()

// Se pide más de lo que se muestra: entre las últimas 20 suele haber alguna sin
// leer aunque las primeras estén leídas.
const query = useNotificaciones({ size: 20 })

const noLeidas = computed(() =>
  (query.data.value?.content ?? []).filter((n) => !n.leido).slice(0, props.maximo ?? 3),
)

const nombresProyecto = useNombresDeProyecto(() => noLeidas.value.map((n) => n.proyectoId))

function nombreProyecto(n: Notificacion): string | null {
  if (!n.proyectoId) return null
  return (
    nombresProyecto.value.get(n.proyectoId) ??
    invitacionDe(n)?.proyectoNombre ??
    `Proyecto #${n.proyectoId}`
  )
}

/** Cuántas quedan sin mostrar, según el contador exacto del servidor. */
const restantes = computed(() => Math.max(0, props.totalNoLeidas - noLeidas.value.length))
</script>

<template>
  <p v-if="!totalNoLeidas" class="flex items-center gap-2 text-sm texto-secundario">
    <i class="pi pi-check-circle text-green-700 dark:text-green-400" aria-hidden="true" />Nada pendiente.
  </p>

  <div v-else class="flex flex-col gap-2">
    <ul class="flex flex-col divide-y divide-surface-200 dark:divide-surface-800 -my-1">
      <li v-for="n in noLeidas" :key="n.id">
        <!--
          Un `<button>` y no un `<li>` con `@click`: abrir una notificación no es
          navegación pura —además la marca como leída, y las que no tienen
          proyecto no llevan a ninguna parte—, así que el control honesto es un
          botón. De paso lo alcanza el teclado, que con el `<li>` no pasaba.
        -->
        <button
          type="button"
          class="w-full text-left py-2 -mx-2 px-2 rounded transition-colors duration-150 hover:bg-surface-100 dark:hover:bg-surface-800/50"
          @click="abrir(n)"
        >
          <p
            v-if="nombreProyecto(n)"
            class="text-xs text-primary-600 dark:text-primary-400 font-medium truncate flex items-center gap-1.5"
          >
            <i class="pi pi-folder text-[0.7rem]" />
            {{ nombreProyecto(n) }}
          </p>
          <p class="text-sm font-medium">{{ n.mensaje }}</p>
          <p class="text-xs texto-secundario mt-0.5">
            <!-- Quién hizo la acción (V44, 2026-10-02); las anteriores no lo traen. -->
            <span v-if="n.actorNombre" class="font-semibold" data-testid="autor">{{ n.actorNombre }} · </span>
            {{ formatearFechaHora(n.creadoEn) }}
          </p>
        </button>
      </li>
    </ul>

    <!--
      Si el recorte no alcanzó a mostrar todas, se dice cuántas faltan usando el
      contador del servidor. Cubre también el caso raro en que la vista previa
      quedó vacía porque las no leídas están fuera de la primera página.
    -->
    <Button
      v-if="restantes > 0"
      :label="
        noLeidas.length ? `Ver las otras ${restantes} sin leer` : `Tienes ${restantes} sin leer`
      "
      icon="pi pi-arrow-right"
      icon-pos="right"
      text
      size="small"
      class="self-start"
      @click="router.push({ name: 'notificaciones' })"
    />
  </div>

  <DialogoInvitacion v-model:invitacion="invitacionAbierta" />
</template>
