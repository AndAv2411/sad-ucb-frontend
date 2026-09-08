<script setup lang="ts">
import Message from 'primevue/message'
import Button from 'primevue/button'

/**
 * Aviso de conflicto de edición (409) al guardar un formulario de fase.
 *
 * Se muestra en vez de un toast porque la acción a tomar no es "aceptar" sino
 * **recargar y volver a escribir**: un toast desaparece solo y el usuario
 * seguiría con datos viejos en pantalla creyendo que guardó.
 *
 * No ofrece "reintentar": reintentar el mismo cuerpo pisaría lo que escribió la
 * otra persona, que es justo lo que el conflicto está avisando.
 */
defineProps<{ cargando?: boolean }>()

const emit = defineEmits<{ recargar: [] }>()
</script>

<template>
  <Message severity="warn" :closable="false" class="mb-3">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <span class="text-sm">
        Otra persona guardó esta fase al mismo tiempo y tu cambio no se aplicó. Recarga para ver lo
        que quedó guardado y vuelve a aplicarlo.
      </span>
      <Button
        label="Recargar"
        icon="pi pi-refresh"
        size="small"
        severity="warn"
        :loading="cargando"
        @click="emit('recargar')"
      />
    </div>
  </Message>
</template>
