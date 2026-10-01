<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import Tag from 'primevue/tag'
import EsqueletoTabla from '@/components/esqueleto/EsqueletoTabla.vue'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import { useResultadoMuestreo } from '@/composables/useMuestreo'
import { formatearFechaHora } from '@/lib/fecha'
import { formatearMonto } from '@/lib/formato'
import { mostrarError } from '@/lib/errores'
import { descargarResultado } from '@/api/muestreo'

/**
 * Paso 3 de un muestreo (4.2): la muestra, **con los parámetros que la reproducen**.
 *
 * Arriba va lo que hay que anotar en el papel de trabajo para repetir el sorteo —semilla, tamaño,
 * rango y duplicados— y abajo los registros: las partidas específicas (elegidas por el auditor) y los
 * sorteados, separados, porque son dos criterios distintos que se justifican por separado.
 *
 * La muestra no manda la sub-fase a revisión: eso es "Preparado", al pie de la sub-fase.
 *
 * Se descarga en Excel (2026-09-30) como papel de trabajo: la muestra con sus parámetros y las firmas de la 4.2, la
 * ficha de la prueba y la población con lo que salió marcado. Lo arma el backend al vuelo, siempre del sorteo vigente.
 */
const props = defineProps<{ muestreoId: number; nombre?: string }>()

const query = useResultadoMuestreo(() => props.muestreoId)
const resultado = computed(() => query.data.value)
const elementos = computed(() => resultado.value?.elementos ?? [])

const descargando = ref(false)

async function descargar() {
  descargando.value = true
  try {
    await descargarResultado(props.muestreoId, props.nombre ?? 'resultado')
  } catch (e) {
    mostrarError(e, 'No se pudo descargar el resultado')
  } finally {
    descargando.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <EsqueletoTabla v-if="query.isPending.value" :filas="4" />

    <ErrorDeCarga v-else-if="query.isError.value" :consulta="query" mensaje="No se pudo cargar el resultado." />

    <p v-else-if="!resultado?.ejecutadoEn" class="text-sm text-surface-600 dark:text-surface-400 py-2">
      Todavía no hay un sorteo vigente para este muestreo. Se hace en el paso anterior; cambiar la población, las
      partidas específicas o un parámetro deja sin efecto el anterior.
    </p>

    <template v-else>
      <div class="flex justify-end">
        <Button
          label="Descargar en Excel"
          icon="pi pi-file-excel"
          size="small"
          severity="secondary"
          outlined
          :loading="descargando"
          data-testid="descargar-resultado"
          @click="descargar"
        />
      </div>

      <div
        class="rounded-lg bg-surface-100 dark:bg-surface-800 p-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3"
        data-testid="parametros-resultado"
      >
        <div>
          <span class="block text-xs text-surface-600 dark:text-surface-400">Semilla</span>
          <strong class="tabular-nums" data-testid="semilla">{{ resultado.semilla }}</strong>
        </div>
        <div>
          <span class="block text-xs text-surface-600 dark:text-surface-400">Tamaño</span>
          <strong class="tabular-nums">{{ resultado.tamanoMuestra }}</strong>
          <span class="text-xs text-surface-600 dark:text-surface-400">
            · {{ resultado.permitirDuplicados ? 'con duplicados' : 'sin duplicados' }}
          </span>
        </div>
        <div>
          <span class="block text-xs text-surface-600 dark:text-surface-400">Registros</span>
          <strong class="tabular-nums">del {{ resultado.registroDesde }} al {{ resultado.registroHasta }}</strong>
        </div>
        <p class="sm:col-span-3 text-xs text-surface-600 dark:text-surface-400">
          Sorteado el {{ formatearFechaHora(resultado.ejecutadoEn) }}: {{ resultado.sorteados }} por sorteo{{
            resultado.partidasEspecificas ? ` y ${resultado.partidasEspecificas} partidas específicas` : ''
          }}. Con la misma población, las mismas partidas específicas y estos parámetros, el sorteo da exactamente
          estos registros.
        </p>
      </div>

      <DataTable :value="elementos" size="small" class="text-sm" data-key="id">
        <Column header="Tipo" class="w-44">
          <template #body="{ data }">
            <Tag
              :value="data.tipo === 'PARTIDA_ESPECIFICA' ? 'Partida específica' : 'Sorteado'"
              :severity="data.tipo === 'PARTIDA_ESPECIFICA' ? 'warn' : 'info'"
            />
          </template>
        </Column>
        <Column field="posicion" header="Reg." class="w-16" />
        <Column field="numeroRegistro" header="N°" class="w-20" />
        <Column field="codigo" header="Código" class="w-32" />
        <Column field="cliente" header="Cliente" />
        <Column header="Saldo" class="w-40">
          <template #body="{ data }">
            <span v-if="data.saldo != null" class="tabular-nums">{{ formatearMonto(data.saldo) }}</span>
            <span v-else class="text-xs text-surface-600 dark:text-surface-400">sin saldo</span>
          </template>
        </Column>
      </DataTable>
    </template>
  </div>
</template>
