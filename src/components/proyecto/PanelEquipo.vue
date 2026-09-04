<script setup lang="ts">
import { computed, ref, toRef } from 'vue'
import { useRouter } from 'vue-router'
import Card from 'primevue/card'
import Tag from 'primevue/tag'
import Button from 'primevue/button'
import Message from 'primevue/message'
import { useConfirm } from 'primevue/useconfirm'
import FormInvitacion from '@/components/proyecto/FormInvitacion.vue'
import { useMiembros, useQuitarMiembro } from '@/composables/useProyectos'
import { useInvitacionesProyecto, useInvitar } from '@/composables/useInvitaciones'
import { useAuthStore } from '@/stores/auth'
import { mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { formatearFecha } from '@/lib/fecha'
import { ETIQUETA_ROL_PROYECTO, esRevisor, type RolProyecto } from '@/types/domain'

/**
 * Equipo del proyecto: miembros actuales, invitaciones enviadas y el formulario
 * para sumar gente. Invitar lo puede hacer cualquier miembro (no solo revisores).
 */
const props = defineProps<{ proyectoId: number }>()

const auth = useAuthStore()
const router = useRouter()
const confirm = useConfirm()

const miembros = useMiembros(toRef(props, 'proyectoId'))
const invitaciones = useInvitacionesProyecto(toRef(props, 'proyectoId'))
const invitar = useInvitar(toRef(props, 'proyectoId'))
const quitar = useQuitarMiembro(toRef(props, 'proyectoId'))

const formulario = ref<InstanceType<typeof FormInvitacion> | null>(null)

/** Solo las que siguen esperando respuesta: las resueltas ya se ven en la lista de miembros. */
const pendientes = computed(
  () => invitaciones.data.value?.filter((i) => i.estado === 'PENDIENTE') ?? [],
)

const soyMiembro = computed(() =>
  miembros.data.value?.some((m) => m.usuarioId === auth.usuario?.id),
)

async function onInvitar(datos: { email: string; rol: RolProyecto }) {
  try {
    await invitar.mutateAsync(datos)
    formulario.value?.limpiar()
    toastExito(`Se envió la invitación a ${datos.email}.`, 'Invitación enviada')
  } catch (e) {
    mostrarError(e)
  }
}

function severidadRol(rol: RolProyecto) {
  return esRevisor(rol) ? 'info' : 'secondary'
}

/**
 * Salir es el mismo endpoint que sacar a otro, con el propio id. El backend
 * responde 409 si dejaría el proyecto sin miembros, o sin ningún revisor u
 * operativo — el `detail` explica cuál de los dos casos es.
 */
function onSalir() {
  const yo = auth.usuario?.id
  if (!yo) return
  confirm.require({
    header: 'Salir del proyecto',
    message: 'Vas a dejar de tener acceso a este proyecto. ¿Continuar?',
    icon: 'pi pi-exclamation-triangle',
    acceptLabel: 'Salir',
    rejectLabel: 'Cancelar',
    acceptProps: { severity: 'danger' },
    rejectProps: { text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await quitar.mutateAsync(yo)
        toastExito('Saliste del proyecto.')
        router.push({ name: 'proyectos' })
      } catch (e) {
        mostrarError(e)
      }
    },
  })
}
</script>

<template>
  <Card>
    <template #title>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span>Equipo</span>
        <Button
          v-if="soyMiembro"
          label="Salir del proyecto"
          icon="pi pi-sign-out"
          text
          size="small"
          severity="danger"
          :loading="quitar.isPending.value"
          @click="onSalir"
        />
      </div>
    </template>

    <template #content>
      <p v-if="miembros.isPending.value" class="text-sm text-surface-500">Cargando equipo…</p>

      <Message v-else-if="miembros.isError.value" severity="error" :closable="false">
        No se pudo cargar el equipo.
      </Message>

      <ul v-else class="flex flex-col divide-y divide-surface-200 dark:divide-surface-800">
        <li
          v-for="m in miembros.data.value"
          :key="m.usuarioId"
          class="flex items-center justify-between gap-3 py-2.5"
        >
          <div class="min-w-0">
            <p class="text-sm font-medium truncate">
              {{ m.nombre }}
              <span v-if="m.usuarioId === auth.usuario?.id" class="text-surface-500 font-normal">
                (tú)
              </span>
            </p>
            <p class="text-xs text-surface-500 truncate">{{ m.email }}</p>
          </div>
          <Tag :value="ETIQUETA_ROL_PROYECTO[m.rol]" :severity="severidadRol(m.rol)" />
        </li>
      </ul>

      <div class="mt-6 pt-5 border-t border-surface-200 dark:border-surface-800">
        <h3 class="text-sm font-semibold mb-3">Invitar a alguien más</h3>
        <FormInvitacion ref="formulario" :cargando="invitar.isPending.value" @invitar="onInvitar" />
      </div>

      <div v-if="pendientes.length" class="mt-5">
        <h3 class="text-sm font-semibold mb-2">Invitaciones pendientes</h3>
        <ul class="flex flex-col gap-1.5">
          <li
            v-for="i in pendientes"
            :key="i.id"
            class="flex items-center justify-between gap-3 text-sm"
          >
            <span class="truncate text-surface-600 dark:text-surface-300">
              {{ i.usuarioInvitadoEmail }}
            </span>
            <span class="flex items-center gap-2 shrink-0">
              <Tag
                :value="ETIQUETA_ROL_PROYECTO[i.rolPropuesto]"
                severity="secondary"
                class="text-xs"
              />
              <span class="text-xs text-surface-500">{{ formatearFecha(i.creadoEn) }}</span>
            </span>
          </li>
        </ul>
      </div>
    </template>
  </Card>
</template>
