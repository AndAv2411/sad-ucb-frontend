<script setup lang="ts">
import { ref } from 'vue'
import Button from 'primevue/button'
import Select from 'primevue/select'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import CampoNumero from '@/components/CampoNumero.vue'
import { MAX_FILTROS, modosDeFiltro, type ColumnaFiltrable } from '@/lib/filtrosPoblacion'
import type { FiltroColumna, ModoFiltro } from '@/api/muestreo'

/**
 * El editor de los filtros por columna de la población (2026-10-02, B6 del Dr. Mendoza: «filtrar y ordenar la
 * población»). Una fila por condición —columna, condición y valor—, todas combinadas con Y: dos sobre la misma columna
 * arman un rango («Valor total» ≥ 10.000 y ≤ 50.000).
 *
 * Se edita un borrador y se aplica con «Aplicar» (o Enter en un valor de texto): así no se pide una página al servidor
 * por cada tecla, y una fila a medio llenar no deja la tabla vacía. Las condiciones dependen del tipo de la columna:
 * en una numérica, comparaciones con un número; en una de texto, contiene, empieza con, es igual o no contiene.
 */
const props = defineProps<{
  columnas: ColumnaFiltrable[]
  /** Los filtros aplicados: el borrador arranca de ellos. */
  filtros: FiltroColumna[]
}>()

const emit = defineEmits<{
  aplicar: [filtros: FiltroColumna[]]
  cerrar: []
}>()

interface Fila {
  id: number
  columna: string | null
  modo: ModoFiltro | null
  texto: string
  numero: number | null
}

let siguienteId = 0
function nuevaFila(f?: FiltroColumna): Fila {
  const numerica = esNumerica(f?.columna ?? null)
  return {
    id: ++siguienteId,
    columna: f?.columna ?? null,
    modo: f?.modo ?? null,
    texto: f && !numerica ? f.valor : '',
    numero: f && numerica && f.valor !== '' && Number.isFinite(Number(f.valor)) ? Number(f.valor) : null,
  }
}

function esNumerica(clave: string | null): boolean {
  return props.columnas.find((c) => c.clave === clave)?.numerica ?? false
}

const filas = ref<Fila[]>(props.filtros.length ? props.filtros.map((f) => nuevaFila(f)) : [nuevaFila()])
const error = ref('')

/** Al cambiar de columna, la condición vuelve a la primera de su tipo si la que había no le corresponde. */
function alCambiarColumna(fila: Fila) {
  const modos = modosDeFiltro(esNumerica(fila.columna)).map((m) => m.modo)
  if (!fila.modo || !modos.includes(fila.modo)) fila.modo = modos[0] ?? null
  fila.texto = ''
  fila.numero = null
}

function agregarFila() {
  if (filas.value.length < MAX_FILTROS) filas.value.push(nuevaFila())
}

function quitarFila(id: number) {
  filas.value = filas.value.filter((f) => f.id !== id)
}

function vacia(f: Fila): boolean {
  return !f.columna && f.texto.trim() === '' && f.numero == null
}

/** Aplica las filas completas; una a medio llenar no se aplica en silencio: se avisa. Las vacías se ignoran. */
function aplicar() {
  const usadas = filas.value.filter((f) => !vacia(f))
  const aplicados: FiltroColumna[] = []
  for (const f of usadas) {
    const numerica = esNumerica(f.columna)
    const valor = numerica ? (f.numero == null ? '' : String(f.numero)) : f.texto.trim()
    if (!f.columna || !f.modo || valor === '') {
      error.value = 'Completa la columna, la condición y el valor de cada fila, o quítala.'
      return
    }
    aplicados.push({ columna: f.columna, modo: f.modo, valor })
  }
  error.value = ''
  emit('aplicar', aplicados)
}
</script>

<template>
  <div class="panel-filtros" data-testid="editor-filtros">
    <p class="text-xs texto-secundario">
      Se cumplen todas a la vez: dos condiciones sobre la misma columna arman un rango, por ejemplo un importe mayor o
      igual a 10.000 y menor o igual a 50.000.
    </p>

    <TransitionGroup tag="ul" name="lista" class="relative mt-3 flex flex-col gap-2">
      <li v-for="fila in filas" :key="fila.id" class="flex flex-wrap items-center gap-2" data-testid="fila-filtro">
        <Select
          v-model="fila.columna"
          :options="columnas"
          option-label="titulo"
          option-value="clave"
          placeholder="Columna"
          aria-label="Columna"
          class="w-full sm:w-52"
          @change="alCambiarColumna(fila)"
        />
        <Select
          v-model="fila.modo"
          :options="modosDeFiltro(esNumerica(fila.columna))"
          option-label="etiqueta"
          option-value="modo"
          placeholder="Condición"
          aria-label="Condición"
          :disabled="!fila.columna"
          class="w-full sm:w-60"
        />
        <div class="min-w-0 flex-1 basis-40">
          <CampoNumero
            v-if="esNumerica(fila.columna)"
            v-model="fila.numero"
            permitir-negativos
            :max-fraction-digits="6"
            placeholder="Valor"
            aria-label="Valor"
          />
          <InputText
            v-else
            v-model="fila.texto"
            placeholder="Valor"
            aria-label="Valor"
            fluid
            :disabled="!fila.columna"
            @keydown.enter.prevent="aplicar"
          />
        </div>
        <Button
          icon="pi pi-trash"
          text
          rounded
          severity="danger"
          aria-label="Quitar esta condición"
          v-tooltip.top="'Quitar'"
          @click="quitarFila(fila.id)"
        />
      </li>
    </TransitionGroup>

    <Message v-if="error" severity="error" size="small" variant="simple" class="mt-2" data-testid="error-filtros">
      {{ error }}
    </Message>

    <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
      <Button
        label="Agregar condición"
        icon="pi pi-plus"
        text
        size="small"
        :disabled="filas.length >= MAX_FILTROS"
        data-testid="agregar-condicion"
        @click="agregarFila"
      />
      <div class="flex gap-2">
        <Button label="Cancelar" text severity="secondary" size="small" @click="emit('cerrar')" />
        <Button label="Aplicar" icon="pi pi-check" size="small" data-testid="aplicar-filtros" @click="aplicar" />
      </div>
    </div>
  </div>
</template>
