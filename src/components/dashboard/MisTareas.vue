<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import Button from 'primevue/button'
import Card from 'primevue/card'
import EsqueletoLista from '@/components/esqueleto/EsqueletoLista.vue'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import { useMarcarNotaLista, useMisTareas } from '@/composables/useNotas'
import { useHoy } from '@/composables/useHoy'
import { mostrarError } from '@/lib/errores'
import { devolucionVigente, vencimiento } from '@/lib/notas'
import { toastExito } from '@/lib/toast'
import type { Nota } from '@/api/notas'

/**
 * «Mis tareas» en el panel (B5 del Dr. Mendoza, backend V49): las notas abiertas que me dejaron, o me dejé, en todos
 * mis proyectos, primero las que vencen antes. Cada una lleva a su sub-fase y se puede marcar como lista desde acá.
 */
const props = withDefaults(defineProps<{ maximo?: number }>(), { maximo: 6 })

const tareas = useMisTareas()
const marcar = useMarcarNotaLista()
const hoyLocal = useHoy()
const verTodas = ref(false)

const lista = computed(() => tareas.data.value ?? [])
const visibles = computed(() => (verTodas.value ? lista.value : lista.value.slice(0, props.maximo)))
const vencidas = computed(() => lista.value.filter((t) => vencimiento(t, hoyLocal.value)?.estado === 'vencida').length)

async function marcarLista(t: Nota) {
  try {
    await marcar.mutateAsync({ id: t.id, lista: true })
    toastExito('Pendiente marcado como listo.')
  } catch (e) {
    mostrarError(e)
  }
}
</script>

<template>
  <Card class="min-w-0">
    <template #title>
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <span><i class="titulo-icono pi pi-check-square" aria-hidden="true" />Mis pendientes</span>
        <span v-if="lista.length" class="text-sm font-normal texto-secundario" data-testid="resumen-tareas">
          {{ lista.length === 1 ? '1 pendiente' : `${lista.length} pendientes` }}<template v-if="vencidas">
            · <span class="tarea-vencidas">{{ vencidas === 1 ? '1 vencido' : `${vencidas} vencidos` }}</span></template>
        </span>
      </div>
    </template>
    <template #content>
      <EsqueletoLista v-if="tareas.isPending.value" :filas="3" :con-avatar="false" />
      <ErrorDeCarga v-else-if="tareas.isError.value" :consulta="tareas" mensaje="No se pudieron cargar tus pendientes." />
      <EstadoVacio
        v-else-if="!lista.length"
        icono="pi pi-check-circle"
        titulo="No tienes pendientes"
        detalle="Las notas que te dejen en una sub-fase aparecen acá hasta que las marques como listas."
        compacto
      />
      <template v-else>
        <ul class="flex flex-col gap-2">
          <li
            v-for="t in visibles"
            :key="t.id"
            class="tarea"
            :class="`nota-${vencimiento(t, hoyLocal)?.estado ?? 'sin-fecha'}`"
            :data-testid="`tarea-${t.id}`"
          >
            <div class="min-w-0 flex-1">
              <RouterLink
                :to="{ name: 'fase', params: { id: t.proyectoId, faseId: t.faseId } }"
                class="tarea-enlace"
              >
                <span class="tarea-texto">{{ t.texto }}</span>
              </RouterLink>
              <p class="mt-0.5 text-xs texto-secundario">
                {{ t.proyectoNombre }} · {{ t.faseCodigo }} {{ t.faseNombre
                }}<template v-if="!t.escritaPorMi"> · de {{ t.autorNombre }}</template>
              </p>
              <p v-if="devolucionVigente(t)" class="nota-devuelta mt-1 text-xs" data-testid="devuelta">
                <span class="font-semibold"><i class="pi pi-undo mr-1 text-[0.7rem]" aria-hidden="true" />Devuelta:</span> <span class="nota-motivo">{{ devolucionVigente(t)!.motivo }}</span>
              </p>
              <p v-if="vencimiento(t, hoyLocal)" class="nota-vence mt-1" data-testid="vence">
                <i class="pi pi-calendar mr-1 text-[0.7rem]" aria-hidden="true" />{{ vencimiento(t, hoyLocal)!.texto }}
              </p>
            </div>
            <Button
              icon="pi pi-check"
              text
              rounded
              size="small"
              severity="success"
              :aria-label="`Marcar como lista: ${t.texto}`"
              v-tooltip.top="'Marcar como lista'"
              :loading="marcar.isPending.value && marcar.variables.value?.id === t.id"
              data-testid="tarea-lista"
              @click="marcarLista(t)"
            />
          </li>
        </ul>
        <Button
          v-if="lista.length > maximo"
          :label="verTodas ? 'Ver menos' : `Ver las ${lista.length - maximo} restantes`"
          text
          size="small"
          class="mt-2"
          :aria-expanded="verTodas"
          @click="verTodas = !verTodas"
        />
      </template>
    </template>
  </Card>
</template>
