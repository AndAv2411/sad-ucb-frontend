<script setup lang="ts">
import Button from 'primevue/button'
import type { UsoConsultasIa } from '@/api/fases'

/**
 * La confirmación antes de consultar a la IA (pedido del autor, 2026-11-30): cada consulta gasta una de las que tiene el
 * proyecto, y antes se gastaba con solo abrir el diálogo. Dice qué va a hacer la IA y cuántas consultas quedan, y
 * consulta recién con «Consultar a la IA». La usan los cuatro diálogos de sugerencias (4.3, 5.1, 5.3 y 3.1), al
 * abrirse y antes de volver a consultar o de reintentar.
 */
const props = defineProps<{
  /** Lo que hará la IA, en una frase que sigue a «La IA va a…». */
  tarea: string
  uso?: UsoConsultasIa
  agotadas: boolean
  /** Ya hay sugerencias: consultar de nuevo las reemplaza, y se puede cancelar. */
  nueva?: boolean
}>()
const emit = defineEmits<{ consultar: []; cancelar: [] }>()

function plural(n: number) {
  return n === 1 ? '1 consulta' : `${n} consultas`
}
</script>

<template>
  <div
    class="flex flex-col gap-3 rounded-lg border border-surface-200 p-3 dark:border-surface-700"
    data-testid="confirmar-consulta-ia"
  >
    <p class="text-sm text-surface-800 dark:text-surface-100">
      <i class="pi pi-sparkles mr-1 text-[0.8rem]" aria-hidden="true" />La IA va a {{ tarea }}.
      <template v-if="nueva">Las sugerencias que todavía no decidiste se reemplazan por las nuevas.</template>
    </p>
    <p v-if="agotadas && props.uso" class="text-sm font-medium text-surface-800 dark:text-surface-100" data-testid="sin-consultas">
      Este proyecto ya usó sus {{ plural(props.uso.limite) }} a la IA. Puedes seguir trabajando a mano.
    </p>
    <p v-else-if="props.uso && props.uso.limite > 0" class="text-sm texto-secundario" data-testid="costo-consulta">
      <template v-if="props.uso.restantes === 1">
        Es la última consulta que le queda a este proyecto (de {{ props.uso.limite }}).
      </template>
      <template v-else>
        Esta consulta usa 1 de las {{ plural(props.uso.restantes) }} que le quedan a este proyecto (de
        {{ props.uso.limite }}).
      </template>
      Si falla, no se descuenta.
    </p>
    <p v-else-if="props.uso" class="text-sm texto-secundario" data-testid="costo-consulta">
      Este proyecto no tiene un límite de consultas a la IA.
    </p>
    <div class="flex flex-wrap justify-end gap-2">
      <Button
        v-if="nueva"
        label="Cancelar"
        size="small"
        text
        severity="secondary"
        data-testid="cancelar-consulta"
        @click="emit('cancelar')"
      />
      <Button
        label="Consultar a la IA"
        icon="pi pi-sparkles"
        size="small"
        :disabled="agotadas"
        data-testid="confirmar-consulta"
        @click="emit('consultar')"
      />
    </div>
  </div>
</template>
