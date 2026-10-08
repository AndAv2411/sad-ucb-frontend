<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import Message from 'primevue/message'
import { useQueryClient } from '@tanstack/vue-query'
import { CLAVE_DICCIONARIO, useEstadoBaseIa } from '@/composables/useDiccionario'
import { incorporarAIa, type DocumentoDiccionario } from '@/api/diccionario'
import { tieneFragmentosIa } from '@/lib/diccionario'
import { mensajeError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'

/**
 * La base de conocimientos de la IA, para el ADMINISTRADOR (2026-10-08): cuántos documentos y fragmentos usa, y dos
 * avisos que antes no se veían en ninguna parte.
 *
 * - **Vacía**: la IA sugiere igual, con los datos del proyecto y sin citar normas.
 * - **Fragmentos de otro modelo de embeddings**: la búsqueda los ignora (sus vectores no se comparan con los del
 *   modelo actual). Pasa si se cambia de modelo, por ejemplo al desplegar.
 *
 * «Reindexar toda la base» vuelve a incorporar, de a uno, los documentos que tienen fragmentos, con el endpoint de
 * siempre: sirve para lo segundo y, al desplegar, para rehacer la base desde los archivos guardados. Sigue aunque
 * uno falle, y dice cuáles fallaron y por qué.
 */
const props = defineProps<{ documentos: readonly DocumentoDiccionario[] }>()

const qc = useQueryClient()
const estado = useEstadoBaseIa(true)

const conFragmentos = computed(() => props.documentos.filter(tieneFragmentosIa))

const reindexando = ref(false)
const progreso = ref<{ hechos: number; total: number; actual: string } | null>(null)
const fallidos = ref<{ nombre: string; motivo: string }[]>([])

async function reindexarTodo() {
  const documentos = [...conFragmentos.value]
  reindexando.value = true
  fallidos.value = []
  try {
    for (const [i, doc] of documentos.entries()) {
      progreso.value = { hechos: i, total: documentos.length, actual: doc.nombre }
      try {
        await incorporarAIa(doc.id)
      } catch (e) {
        fallidos.value.push({ nombre: doc.nombre, motivo: mensajeError(e) })
      }
    }
  } finally {
    reindexando.value = false
    progreso.value = null
    await qc.invalidateQueries({ queryKey: CLAVE_DICCIONARIO })
  }
  const bien = documentos.length - fallidos.value.length
  if (bien) toastExito(bien === 1 ? 'Se reindexó 1 documento.' : `Se reindexaron ${bien} documentos.`, 'Base de la IA')
}
</script>

<template>
  <section class="panel-diccionario flex flex-col gap-3" aria-labelledby="titulo-base-ia" data-testid="estado-base-ia">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 id="titulo-base-ia" class="flex items-center gap-2 text-base font-semibold">
        <i class="pi pi-sparkles" aria-hidden="true" />Base de conocimientos de la IA
      </h2>
      <Button
        v-if="conFragmentos.length"
        label="Reindexar toda la base"
        icon="pi pi-refresh"
        size="small"
        outlined
        :loading="reindexando"
        data-testid="reindexar-base"
        @click="reindexarTodo"
      />
    </div>

    <p v-if="estado.isPending.value" class="text-sm texto-secundario">Consultando el estado de la base…</p>
    <p v-else-if="estado.isError.value" class="text-sm texto-secundario" data-testid="base-sin-estado">
      No se pudo consultar el estado de la base: el servicio de IA no está disponible.
    </p>
    <template v-else-if="estado.data.value">
      <p class="text-sm" data-testid="resumen-base">
        {{ estado.data.value.documentos === 1 ? '1 documento' : `${estado.data.value.documentos} documentos` }} ·
        {{ estado.data.value.fragmentos === 1 ? '1 fragmento' : `${estado.data.value.fragmentos} fragmentos` }}
      </p>
      <Message v-if="!estado.data.value.fragmentos" severity="warn" size="small" data-testid="base-vacia">
        La base está vacía: la IA sugiere igual, con los datos del proyecto, pero sin citar normas. Incorpora
        documentos desde sus tarjetas.
      </Message>
      <Message v-if="estado.data.value.desactualizados" severity="warn" size="small" data-testid="base-desactualizada">
        {{ estado.data.value.desactualizados === 1 ? 'Hay 1 fragmento' : `Hay ${estado.data.value.desactualizados} fragmentos` }}
        de otro modelo de embeddings, que la búsqueda no usa. Reindexa la base para volver a usarlos.
      </Message>
    </template>

    <p v-if="progreso" class="text-sm" role="status" data-testid="progreso-reindexado">
      Reindexando {{ progreso.hechos + 1 }} de {{ progreso.total }}: {{ progreso.actual }}…
    </p>
    <Message v-if="fallidos.length" severity="error" size="small" data-testid="reindexado-fallidos">
      {{ fallidos.length === 1 ? 'No se pudo reindexar un documento:' : `No se pudieron reindexar ${fallidos.length} documentos:` }}
      <ul class="mt-1 list-disc pl-5">
        <li v-for="f in fallidos" :key="f.nombre">{{ f.nombre }}: {{ f.motivo }}</li>
      </ul>
    </Message>
  </section>
</template>
