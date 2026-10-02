<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import type { RegistroFormularios } from '@/composables/useCambiosSinGuardar'
import { toastAdvertencia, toastExito } from '@/lib/toast'

/**
 * Aviso flotante de cambios sin guardar en la sub-fase (B2 ampliado, 2026-10-02).
 *
 * Aparece apenas se escribe algo y se va al guardar. Con «Guardar» guarda **todos** los formularios de la sub-fase
 * que tengan cambios, con el mismo registro que ya usaban el aviso al salir y el guardado previo a «Preparado»
 * (`useCambiosSinGuardar`). Es la misma idea que los botones de estado arriba y abajo (pedido de los clientes,
 * 2026-09-30): en un formulario largo, guardar no debería obligar a bajar hasta el botón.
 *
 * Si algo no se pudo guardar, el formulario muestra su propio error al lado del campo; acá solo se avisa que hay que
 * mirarlo.
 */
const props = defineProps<{ registro: RegistroFormularios }>()

const hayCambios = computed(() => props.registro.hayCambios())
const guardando = ref(false)

async function guardar() {
  guardando.value = true
  try {
    const resultado = await props.registro.guardarPendientes()
    if (resultado === 'guardado') toastExito('Se guardaron los cambios.', 'Guardado')
    else if (resultado === 'fallo')
      toastAdvertencia('Revisa los campos marcados en rojo y vuelve a guardar.', 'No se pudo guardar')
  } finally {
    guardando.value = false
  }
}
</script>

<template>
  <Transition name="subir">
    <div
      v-if="hayCambios"
      class="fixed bottom-5 right-5 z-40 flex items-center gap-3 rounded-full border border-surface-200 bg-surface-0 py-1.5 pl-4 pr-1.5 shadow-xl dark:border-surface-700 dark:bg-surface-900"
      role="status"
      data-testid="barra-cambios"
    >
      <span class="size-2.5 rounded-full bg-amarillo-400 ring-4 ring-amarillo-400/25" aria-hidden="true" />
      <span class="text-sm font-semibold text-surface-900 dark:text-surface-0">Cambios sin guardar</span>
      <Button
        label="Guardar"
        icon="pi pi-save"
        size="small"
        rounded
        :loading="guardando"
        data-testid="guardar-cambios"
        @click="guardar"
      />
    </div>
  </Transition>
</template>
