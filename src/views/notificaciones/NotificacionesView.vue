<script setup lang="ts">
import Button from 'primevue/button'
import PageHeader from '@/components/PageHeader.vue'
import QueryState from '@/components/QueryState.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import DialogoInvitacion from '@/components/DialogoInvitacion.vue'
import { useNotificaciones, useAbrirNotificacion } from '@/composables/useNotificaciones'
import { useNombresDeProyecto } from '@/composables/useProyectos'
import { formatearFechaHora } from '@/lib/fecha'
import { destinoNotificacion as destino } from '@/lib/notificaciones'
import type { Notificacion } from '@/api/notificaciones'

const query = useNotificaciones({ size: 50 })
const { abrir, invitacionDe, invitacionAbierta, marcar } = useAbrirNotificacion()

/**
 * El backend arma el mensaje sin decir de qué proyecto viene ("La fase 1.1 —
 * Entorno externo fue preparada y espera tu revisión"), lo cual es ambiguo para
 * quien participa en varios proyectos a la vez. Sí manda el `proyectoId`, así
 * que el nombre se resuelve acá.
 */
const nombresProyecto = useNombresDeProyecto(
  () => query.data.value?.content.map((n) => n.proyectoId) ?? [],
)

function nombreProyecto(n: Notificacion): string | null {
  if (!n.proyectoId) return null
  // Sin ser miembro el proyecto no se puede leer: si hay una invitación
  // pendiente, el nombre sale de ella. Si no, se muestra el id, que es
  // preferible a no decir nada.
  return (
    nombresProyecto.value.get(n.proyectoId) ??
    invitacionDe(n)?.proyectoNombre ??
    `Proyecto #${n.proyectoId}`
  )
}
</script>

<template>
  <PageHeader titulo="Notificaciones" />

  <QueryState :query="query" :vacio="(d) => d.content.length === 0">
    <template #empty>
      <EstadoVacio
        icono="pi pi-bell"
        titulo="No tienes notificaciones"
        detalle="Acá aparecen los avisos de fases preparadas, revisadas e invitaciones a proyectos."
      />
    </template>
    <template #default="{ data }">
      <ul class="flex flex-col divide-y divide-surface-200 dark:divide-surface-800">
        <!--
          Las leídas **no se atenúan**. Se intentó con `opacity`, y atenuar la
          fila entera atenúa también el nombre del proyecto y la fecha, que
          caían a 3,5:1 y 4,4:1 — por debajo del mínimo legible. Y no hacía
          falta: que esté sin leer ya se ve en el mensaje en negrita y en el
          botón "Marcar leída", que solo aparece en esas. La opacidad era un
          tercer indicio que costaba legibilidad sin agregar información.
        -->
        <li
          v-for="n in data.content"
          :key="n.id"
          class="flex items-start justify-between gap-4 py-3 -mx-2 px-2 rounded"
        >
          <!--
            Lo clicable es el texto, no la fila entera: la fila ya contiene el
            botón "Marcar leída", y un botón dentro de otro botón no es marcado
            válido ni funciona con teclado. Así cada acción es un control propio
            y el tabulador llega a las dos.

            Queda deshabilitado en el único caso en que no haría nada: una
            notificación ya leída y sin proyecto al que ir. Hoy el backend
            siempre manda `proyectoId`, pero `destino()` admite el nulo y el
            control no debería mentir si algún día llega uno.
          -->
          <button
            type="button"
            class="min-w-0 text-left rounded transition-colors duration-150"
            :class="
              destino(n) || !n.leido ? 'hover:bg-surface-100 dark:hover:bg-surface-800/50' : ''
            "
            :disabled="!destino(n) && n.leido"
            @click="abrir(n)"
          >
            <p
              v-if="nombreProyecto(n)"
              class="text-xs text-primary-600 dark:text-primary-400 font-medium truncate flex items-center gap-1.5"
            >
              <i class="pi pi-folder text-[0.7rem]" />
              {{ nombreProyecto(n) }}
            </p>
            <p class="text-sm mt-0.5" :class="{ 'font-medium': !n.leido }">{{ n.mensaje }}</p>
            <p class="text-xs text-surface-600 dark:text-surface-400 mt-0.5">{{ formatearFechaHora(n.creadoEn) }}</p>
          </button>
          <Button
            v-if="!n.leido"
            size="small"
            text
            label="Marcar leída"
            :loading="marcar.isPending.value"
            @click="marcar.mutate(n.id)"
          />
        </li>
      </ul>
    </template>
  </QueryState>

  <DialogoInvitacion v-model:invitacion="invitacionAbierta" />
</template>
