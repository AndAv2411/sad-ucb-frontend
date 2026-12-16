<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import Tag from 'primevue/tag'
import InputText from 'primevue/inputtext'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import EsqueletoTabla from '@/components/esqueleto/EsqueletoTabla.vue'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import { useMuestreo, useResultadoMuestreo } from '@/composables/useMuestreo'
import BarrasApiladas from '@/components/graficos/BarrasApiladas.vue'
import SorteoDePrueba from '@/components/fase/SorteoDePrueba.vue'
import HistorialSorteos from '@/components/fase/HistorialSorteos.vue'
import { coberturaDeLaMuestra, SERIES_COBERTURA_MUESTRA } from '@/lib/indicadores'
import { formatearFechaHora } from '@/lib/fecha'
import {
  columnasDeLaPoblacion,
  filtrarMuestra,
  formatearCelda,
  sumaDeImporte,
  type FiltroMuestra,
} from '@/lib/muestreo'
import { partirPorCoincidencia } from '@/lib/resaltado'
import { formatearMonto } from '@/lib/formato'
import { mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { descargarResultado, type ElementoMuestra } from '@/api/muestreo'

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
 *
 * Desde el 2026-10-02 (pedido del autor: «que sea más fácil moverse y que se vea mejor») los parámetros van en fichas,
 * la semilla se copia con un clic, y la tabla se busca por número de registro, código o descripción, se filtra por
 * tipo y se ordena por columna. Todo en el navegador: la muestra entera ya está en memoria. El importe que se muestra
 * es el **de los registros seleccionados**, un dato del diseño de la muestra (no se evalúa ningún resultado).
 */
const props = defineProps<{ muestreoId: number; nombre?: string; bloqueado?: boolean }>()

const query = useResultadoMuestreo(() => props.muestreoId)
const resultado = computed(() => query.data.value)
const elementos = computed(() => resultado.value?.elementos ?? [])
const columnasTabla = computed(() =>
  columnasDeLaPoblacion(resultado.value?.columnas, resultado.value?.etiquetas),
)
const columnaImporte = computed(() => columnasTabla.value.find((c) => c.esImporte) ?? null)

// --- Buscar y filtrar -----------------------------------------------------------------------------------------------

const buscar = ref('')
const filtro = ref<FiltroMuestra>('TODOS')

/** Las columnas donde se busca (código y descripción): solo ahí se resalta lo encontrado. */
const columnasBuscables = computed(() => {
  const etiquetas = resultado.value?.etiquetas
  return columnasTabla.value.filter((c) =>
    etiquetas ? c.titulo === etiquetas.codigo || c.titulo === etiquetas.descripcion : c.clave === 'codigo' || c.clave === 'cliente',
  )
})
function textoBuscable(e: ElementoMuestra): string {
  return columnasBuscables.value.map((c) => formatearCelda(c.valor(e), false)).join(' ')
}

const visibles = computed(() => filtrarMuestra(elementos.value, filtro.value, buscar.value, textoBuscable))

/** Cada fila lleva su importe como número aparte, para ordenar por él (el de la columna puede ser texto). */
const filas = computed(() =>
  visibles.value.map((e) => {
    const v = columnaImporte.value?.valor(e)
    return { ...e, importeOrden: typeof v === 'number' ? v : null }
  }),
)

const FILTROS: { valor: FiltroMuestra; etiqueta: string; icono: string }[] = [
  { valor: 'TODOS', etiqueta: 'Toda la muestra', icono: 'pi pi-list' },
  { valor: 'ALEATORIO', etiqueta: 'Sorteados', icono: 'pi pi-sync' },
  { valor: 'PARTIDA_ESPECIFICA', etiqueta: 'Partidas específicas', icono: 'pi pi-star' },
]
const conteos = computed<Record<FiltroMuestra, number>>(() => ({
  TODOS: elementos.value.length,
  ALEATORIO: elementos.value.filter((e) => e.tipo === 'ALEATORIO').length,
  PARTIDA_ESPECIFICA: elementos.value.filter((e) => e.tipo === 'PARTIDA_ESPECIFICA').length,
}))

const importeDeLaMuestra = computed(() => {
  const col = columnaImporte.value
  return col ? sumaDeImporte(elementos.value, col.valor) : null
})

/*
 * Cuánto de la población cubre la muestra (B3, 2026-10-05): en monto y en registros, con lo que aporta cada tipo. Es el
 * diseño de la muestra, no la evaluación de sus resultados. Los totales de la población vienen del muestreo.
 */
const muestreo = useMuestreo(() => props.muestreoId)
const cobertura = computed(() => {
  const col = columnaImporte.value
  const deTipo = (tipo: ElementoMuestra['tipo']) => elementos.value.filter((e) => e.tipo === tipo)
  const aporte = (tipo: ElementoMuestra['tipo']) => ({
    monto: col ? sumaDeImporte(deTipo(tipo), col.valor) : 0,
    registros: new Set(deTipo(tipo).map((e) => e.posicion)).size,
  })
  return coberturaDeLaMuestra(
    { especificas: aporte('PARTIDA_ESPECIFICA'), sorteados: aporte('ALEATORIO') },
    col ? (muestreo.data.value?.totalMontoPoblacion ?? null) : null,
    muestreo.data.value?.totalRegistrosPoblacion ?? null,
  )
})
/** Los números de registro sorteados en la muestra, para marcar los que coinciden con la prueba (B6). */
const posicionesSorteadas = computed(() =>
  elementos.value.filter((e) => e.tipo === 'ALEATORIO').map((e) => e.posicion ?? -1),
)
const filasCobertura = computed(() => [cobertura.value.monto, cobertura.value.registros].filter((f) => f != null))
const enPorcentaje = (p: number | null) => (p == null ? '' : `${Math.round(p * 1000) / 10} %`.replace('.', ','))

function esBuscable(clave: string): boolean {
  return columnasBuscables.value.some((c) => c.clave === clave)
}

// --- Acciones -------------------------------------------------------------------------------------------------------

/** La semilla va al papel de trabajo: se copia con un clic en vez de transcribirla. */
async function copiarSemilla() {
  const semilla = resultado.value?.semilla
  if (semilla == null) return
  try {
    await navigator.clipboard.writeText(String(semilla))
    toastExito(`Semilla ${semilla} copiada.`, 'Copiada')
  } catch (e) {
    mostrarError(e, 'No se pudo copiar la semilla')
  }
}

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

    <template v-else-if="!resultado?.ejecutadoEn">
      <p class="text-sm texto-secundario py-2">
        Todavía no hay un sorteo vigente para este muestreo. Se hace en el paso anterior; cambiar la población, las
        partidas específicas o un parámetro deja sin efecto el anterior.
      </p>
      <!-- La prueba no depende de la muestra: se puede probar antes de sortear (B6). -->
      <SorteoDePrueba :muestreo-id="muestreoId" :posiciones-muestra="[]" :solo-lectura="bloqueado" />
      <!-- Todos los sorteos, para el revisor (V75): también cuando un cambio de parámetros dejó sin efecto la muestra. -->
      <HistorialSorteos :muestreo-id="muestreoId" />
    </template>

    <template v-else>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="text-sm texto-secundario">
          Sorteado el <strong class="text-surface-900 dark:text-surface-0">{{ formatearFechaHora(resultado.ejecutadoEn) }}</strong>
        </p>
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

      <!-- Lo que reproduce el sorteo, en fichas: es lo que va al papel de trabajo. -->
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="parametros-resultado">
        <div class="ficha-resultado ficha-semilla">
          <span class="ficha-titulo"><i class="pi pi-key" aria-hidden="true" />Semilla</span>
          <span class="flex items-center gap-1">
            <strong class="ficha-valor" data-testid="semilla">{{ resultado.semilla }}</strong>
            <Button
              icon="pi pi-copy"
              text
              rounded
              size="small"
              severity="secondary"
              aria-label="Copiar la semilla"
              v-tooltip.top="'Copiar'"
              data-testid="copiar-semilla"
              @click="copiarSemilla"
            />
          </span>
        </div>
        <div class="ficha-resultado">
          <span class="ficha-titulo"><i class="pi pi-sliders-h" aria-hidden="true" />Tamaño</span>
          <strong class="ficha-valor">{{ resultado.tamanoMuestra }}</strong>
          <span class="text-xs texto-secundario">
            {{ resultado.permitirDuplicados ? 'con duplicados' : 'sin duplicados' }}
          </span>
        </div>
        <div class="ficha-resultado">
          <span class="ficha-titulo"><i class="pi pi-arrows-h" aria-hidden="true" />Registros</span>
          <strong class="ficha-valor">del {{ resultado.registroDesde }} al {{ resultado.registroHasta }}</strong>
        </div>
        <div v-if="importeDeLaMuestra != null" class="ficha-resultado" data-testid="importe-muestra">
          <span class="ficha-titulo"><i class="pi pi-wallet" aria-hidden="true" />Importe seleccionado</span>
          <strong class="ficha-valor">{{ formatearMonto(importeDeLaMuestra) }}</strong>
          <span class="text-xs texto-secundario">de «{{ columnaImporte?.titulo }}»</span>
        </div>
      </div>
      <p class="text-xs texto-secundario">
        {{ resultado.sorteados }} por sorteo{{
          resultado.partidasEspecificas ? ` y ${resultado.partidasEspecificas} partidas específicas` : ''
        }}. Con la misma población, las mismas partidas específicas y estos parámetros, el sorteo da exactamente estos
        registros.
      </p>

      <section v-if="filasCobertura.length" class="cobertura-muestra" aria-labelledby="titulo-cobertura" data-testid="cobertura-muestra">
        <h3 id="titulo-cobertura" class="text-sm font-bold">Cobertura de la población</h3>
        <p class="mb-3 text-xs texto-secundario">
          <template v-if="cobertura.proporcionMonto != null">
            La muestra cubre el <strong>{{ enPorcentaje(cobertura.proporcionMonto) }}</strong> del monto de la población
          </template>
          <template v-if="cobertura.proporcionMonto != null && cobertura.proporcionRegistros != null"> y </template>
          <template v-if="cobertura.proporcionRegistros != null">
            {{ cobertura.proporcionMonto == null ? 'La muestra cubre ' : '' }}el
            <strong>{{ enPorcentaje(cobertura.proporcionRegistros) }}</strong> de sus registros</template
          >. Es el diseño de la muestra: cuánto se va a examinar.
        </p>
        <div class="flex flex-col gap-4">
          <BarrasApiladas
            v-if="cobertura.monto"
            titulo="Monto de la población cubierto por la muestra"
            :series="SERIES_COBERTURA_MUESTRA"
            :filas="[cobertura.monto]"
            :unidad="['de monto', 'de monto']"
            :formato="formatearMonto"
            porcentaje
            leyenda-completa
          />
          <BarrasApiladas
            v-if="cobertura.registros"
            titulo="Registros de la población cubiertos por la muestra"
            :series="SERIES_COBERTURA_MUESTRA"
            :filas="[cobertura.registros]"
            :unidad="['registro', 'registros']"
            porcentaje
            :leyenda-completa="!cobertura.monto"
          />
        </div>
      </section>

      <!-- Moverse por la muestra: buscar y ver un tipo a la vez. -->
      <div class="barra-poblacion">
        <IconField>
          <InputIcon class="pi pi-search" />
          <InputText
            v-model="buscar"
            placeholder="Buscar por N° de registro, código o descripción"
            fluid
            aria-label="Buscar en la muestra"
            data-testid="buscar-muestra"
          />
        </IconField>
        <div class="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Mostrar">
          <button
            v-for="f in FILTROS"
            :key="f.valor"
            type="button"
            class="filtro-pildora"
            :aria-pressed="filtro === f.valor"
            data-testid="filtro-muestra"
            @click="filtro = f.valor"
          >
            <i :class="f.icono" aria-hidden="true" />
            {{ f.etiqueta }}
            <span class="filtro-conteo">{{ conteos[f.valor] }}</span>
          </button>
          <span class="ml-auto text-sm texto-secundario tabular-nums" data-testid="resumen-muestra">
            {{ visibles.length }} de {{ elementos.length }} registros
          </span>
        </div>
      </div>

      <DataTable
        :value="filas"
        size="small"
        class="tabla-poblacion text-sm"
        data-key="id"
        striped-rows
        scrollable
        scroll-height="32rem"
        :row-class="(e: ElementoMuestra) => ({ 'fila-partida': e.tipo === 'PARTIDA_ESPECIFICA' })"
        removable-sort
      >
        <template #empty>
          <div class="py-6 text-center text-sm texto-secundario">Ningún registro de la muestra coincide.</div>
        </template>
        <Column header="Tipo" class="w-44">
          <template #body="{ data }">
            <Tag
              :value="data.tipo === 'PARTIDA_ESPECIFICA' ? 'Partida específica' : 'Sorteado'"
              :severity="data.tipo === 'PARTIDA_ESPECIFICA' ? 'warn' : 'info'"
              :icon="data.tipo === 'PARTIDA_ESPECIFICA' ? 'pi pi-star' : 'pi pi-sync'"
            />
          </template>
        </Column>
        <Column field="posicion" header="Reg." class="w-20" sortable>
          <template #body="{ data }">
            <span class="registro-pildora">{{ data.posicion }}</span>
          </template>
        </Column>
        <!-- Las columnas del Excel de la población, con sus nombres (V42); en una anterior, las cuatro de siempre. -->
        <Column
          v-for="col in columnasTabla"
          :key="col.clave"
          :header="col.titulo"
          :sortable="col.esImporte"
          :sort-field="col.esImporte ? 'importeOrden' : undefined"
          :header-class="col.esImporte ? 'whitespace-nowrap text-right' : 'whitespace-nowrap'"
          :body-class="col.esImporte ? 'text-right tabular-nums whitespace-nowrap font-semibold' : ''"
        >
          <template #body="{ data }">
            <template v-if="buscar.trim() && esBuscable(col.clave)">
              <!-- clave-por-posicion: los tramos son de solo lectura y se recalculan enteros con cada búsqueda. -->
              <template
                v-for="(t, i) in partirPorCoincidencia(formatearCelda(col.valor(data), false), buscar)"
                :key="i"
              >
                <mark v-if="t.coincide" class="resaltado">{{ t.texto }}</mark>
                <template v-else>{{ t.texto }}</template>
              </template>
            </template>
            <template v-else>{{ formatearCelda(col.valor(data), col.esImporte) }}</template>
          </template>
        </Column>
      </DataTable>

      <!-- El sorteo de prueba (B6): debajo de la muestra (pedido del autor), aparte, con su rótulo y su propia tabla. -->
      <SorteoDePrueba :muestreo-id="muestreoId" :posiciones-muestra="posicionesSorteadas" :solo-lectura="bloqueado" />
      <!-- Todos los sorteos, para el revisor (V75, sugerencia del tribunal). -->
      <HistorialSorteos :muestreo-id="muestreoId" />
    </template>
  </div>
</template>
