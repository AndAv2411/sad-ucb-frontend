<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Dialog from 'primevue/dialog'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Tag from 'primevue/tag'
import Textarea from 'primevue/textarea'
import ZonaSubida from '@/components/archivos/ZonaSubida.vue'
import { useCargarEnBanco } from '@/composables/useBancoPreguntas'
import {
  MAX_BYTES_CARGA,
  MAX_FILAS_CARGA,
  PLANTILLA_CSV,
  PLANTILLA_TXT,
  TEXTO_ESTADO,
  agruparPorCategoria,
  decodificar,
  leerCsv,
  leerTxt,
  preguntasMarcadas,
  sePuedeMarcar,
  vistaPrevia,
  type EntradaCarga,
  type EstadoFila,
  type FilaCarga,
} from '@/lib/bancoPreguntas'
import { blobABytes } from '@/lib/drawio'
import { mostrarError } from '@/lib/errores'
import { toastExito, toastInfo } from '@/lib/toast'
import { MAX_CATEGORIA_BANCO } from '@/schemas/limites'
import type { BancoPregunta } from '@/api/bancoPreguntas'

/**
 * Cargar varias preguntas al banco de una vez (V57): de un .txt, de un .csv o pegadas. El formato esperado está a la
 * vista, con una plantilla de cada uno para descargar, y **nada se guarda sin pasar por la vista previa**: cada fila dice
 * si es nueva, si ya está en el banco, si se repite o qué le falta, y se puede desmarcar. El archivo se lee en el
 * navegador; al backend solo llegan las preguntas marcadas.
 */
const props = defineProps<{ banco: BancoPregunta[] }>()
const visible = defineModel<boolean>('visible', { required: true })

const cargar = useCargarEnBanco()

const paso = ref<'elegir' | 'revisar'>('elegir')
const categoria = ref('')
const pegado = ref('')
const error = ref('')
const leyendo = ref(false)
const origen = ref('')
const filas = ref<FilaCarga[]>([])

const categorias = computed(() => agruparPorCategoria(props.banco).map((c) => c.categoria))
const marcadas = computed(() => preguntasMarcadas(filas.value).length)

watch(visible, (abierto) => {
  if (!abierto) return
  paso.value = 'elegir'
  filas.value = []
  error.value = ''
  pegado.value = ''
})

function categoriaElegida(): string | null {
  const c = categoria.value.replace(/\s+/g, ' ').trim()
  if (!c) {
    error.value = 'Escribe primero la categoría de estas preguntas: en un .txt o en el texto pegado no va en cada línea.'
    return null
  }
  return c
}

async function alElegir(archivo: File) {
  error.value = ''
  const extension = archivo.name.toLowerCase().split('.').pop()
  if (extension !== 'txt' && extension !== 'csv') {
    error.value = 'Solo se aceptan archivos .txt o .csv.'
    return
  }
  if (archivo.size > MAX_BYTES_CARGA) {
    error.value = 'El archivo pesa más de 1 MB: no parece una lista de preguntas.'
    return
  }
  let entradas: EntradaCarga[]
  leyendo.value = true
  try {
    const texto = decodificar(await blobABytes(archivo))
    if (extension === 'txt') {
      const c = categoriaElegida()
      if (!c) return
      entradas = leerTxt(texto, c)
    } else {
      const lectura = leerCsv(texto)
      if (lectura.error) {
        error.value = lectura.error
        return
      }
      entradas = lectura.entradas
    }
  } catch {
    error.value = 'No se pudo leer el archivo.'
    return
  } finally {
    leyendo.value = false
  }
  revisar(entradas, archivo.name)
}

function revisarPegado() {
  error.value = ''
  const c = categoriaElegida()
  if (c) revisar(leerTxt(pegado.value, c), 'el texto pegado')
}

function revisar(entradas: EntradaCarga[], de: string) {
  if (!entradas.length) {
    error.value = `No se encontró ninguna pregunta en ${de}.`
    return
  }
  if (entradas.length > MAX_FILAS_CARGA) {
    error.value = `Tiene ${entradas.length} preguntas y el máximo por carga es ${MAX_FILAS_CARGA}: divídelo en partes.`
    return
  }
  origen.value = de
  filas.value = vistaPrevia(entradas, props.banco)
  paso.value = 'revisar'
}

const SEVERIDAD: Record<EstadoFila, string> = {
  nueva: 'success',
  opcion: 'warn',
  'en-banco': 'secondary',
  repetida: 'secondary',
  'sin-categoria': 'danger',
  'sin-texto': 'danger',
  larga: 'danger',
}

async function guardar() {
  const preguntas = preguntasMarcadas(filas.value)
  if (!preguntas.length) return
  try {
    const r = await cargar.mutateAsync(preguntas)
    const n = r.creadas.length
    toastExito(`Se ${n === 1 ? 'agregó 1 pregunta' : `agregaron ${n} preguntas`} al banco.`, 'Banco de preguntas')
    if (r.omitidas) {
      toastInfo(
        `${r.omitidas === 1 ? '1 ya estaba' : `${r.omitidas} ya estaban`} en el banco y no se repitió.`,
        'Banco de preguntas',
      )
    }
    visible.value = false
  } catch (e) {
    mostrarError(e)
  }
}

function descargar(nombre: string, contenido: string, tipo: string) {
  // Con BOM: así Excel abre el .csv con las tildes bien.
  const url = URL.createObjectURL(new Blob(['﻿' + contenido], { type: `${tipo};charset=utf-8` }))
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  document.body.appendChild(enlace)
  enlace.click()
  setTimeout(() => {
    enlace.remove()
    URL.revokeObjectURL(url)
  }, 1000)
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="Cargar preguntas al banco"
    class="w-[min(52rem,96vw)]"
    data-testid="dialogo-carga"
  >
    <div v-if="paso === 'elegir'" class="flex flex-col gap-4">
      <section aria-labelledby="formato-carga" class="flex flex-col gap-2" data-testid="formato">
        <h3 id="formato-carga" class="text-sm font-semibold">Formato esperado</h3>
        <div class="grid gap-3 md:grid-cols-2">
          <div class="formato-carga">
            <p class="text-sm"><span class="font-semibold">.txt</span> — una pregunta por línea; la numeración del
              comienzo se quita sola.</p>
            <pre class="formato-ejemplo" data-testid="ejemplo-txt">{{ PLANTILLA_TXT }}</pre>
            <Button
              label="Descargar plantilla .txt"
              icon="pi pi-download"
              size="small"
              text
              data-testid="plantilla-txt"
              @click="descargar('plantilla-preguntas.txt', PLANTILLA_TXT, 'text/plain')"
            />
          </div>
          <div class="formato-carga">
            <p class="text-sm"><span class="font-semibold">.csv</span> — con encabezado y las columnas «categoria» y
              «pregunta», separadas por punto y coma o coma, como lo guarda Excel.</p>
            <pre class="formato-ejemplo" data-testid="ejemplo-csv">{{ PLANTILLA_CSV }}</pre>
            <Button
              label="Descargar plantilla .csv"
              icon="pi pi-download"
              size="small"
              text
              data-testid="plantilla-csv"
              @click="descargar('plantilla-preguntas.csv', PLANTILLA_CSV, 'text/csv')"
            />
          </div>
        </div>
      </section>

      <div class="flex flex-col gap-1.5">
        <label for="carga-categoria" class="etiqueta-campo">Categoría (para un .txt o el texto pegado)</label>
        <InputText
          id="carga-categoria"
          v-model="categoria"
          list="categorias-banco"
          autocomplete="off"
          fluid
          :maxlength="MAX_CATEGORIA_BANCO"
        />
        <datalist id="categorias-banco">
          <option v-for="c in categorias" :key="c" :value="c" />
        </datalist>
        <small class="text-xs texto-secundario">En un .csv, cada pregunta trae su categoría en la columna.</small>
      </div>

      <ZonaSubida
        accept=".txt,.csv,text/plain,text/csv"
        texto="Arrastra un .txt o un .csv acá"
        :detalle="`Hasta ${MAX_FILAS_CARGA} preguntas por carga.`"
        :cargando="leyendo"
        @elegir="alElegir"
      />

      <details class="text-sm">
        <summary class="cursor-pointer font-medium">O pega el texto</summary>
        <div class="mt-2 flex flex-col gap-2">
          <label for="carga-pegado" class="sr-only">Preguntas pegadas, una por línea</label>
          <Textarea id="carga-pegado" v-model="pegado" rows="6" fluid data-testid="carga-pegado" />
          <div>
            <Button
              label="Revisar"
              icon="pi pi-eye"
              size="small"
              outlined
              :disabled="!pegado.trim()"
              data-testid="revisar-pegado"
              @click="revisarPegado"
            />
          </div>
        </div>
      </details>

      <Message v-if="error" severity="error" size="small" data-testid="error-carga">{{ error }}</Message>
    </div>

    <div v-else class="flex flex-col gap-3">
      <p class="text-sm" data-testid="resumen-carga">
        Desde {{ origen }}: <span class="font-semibold">{{ marcadas }} de {{ filas.length }}</span> marcadas para
        agregar. Desmarca las que no sean preguntas.
      </p>
      <ul class="max-h-[55vh] overflow-y-auto pr-1 flex flex-col gap-1">
        <li
          v-for="f in filas"
          :key="f.linea"
          class="flex items-start gap-2 rounded-md px-2 py-1.5"
          data-testid="fila-carga"
        >
          <Checkbox
            v-model="f.marcada"
            :input-id="`fila-carga-${f.linea}`"
            binary
            :disabled="!sePuedeMarcar(f.estado)"
            class="mt-0.5"
          />
          <label :for="`fila-carga-${f.linea}`" class="min-w-0 flex-1 text-sm leading-snug">
            <span class="break-words">{{ f.texto || '(sin texto)' }}</span>
            <span class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs texto-secundario">
              <span>Línea {{ f.linea }}</span>
              <span v-if="f.categoria">· {{ f.categoria }}</span>
              <Tag :value="TEXTO_ESTADO[f.estado]" :severity="SEVERIDAD[f.estado]" class="text-xs" />
            </span>
          </label>
        </li>
      </ul>
    </div>

    <template #footer>
      <template v-if="paso === 'revisar'">
        <Button label="Volver" text severity="secondary" icon="pi pi-arrow-left" @click="paso = 'elegir'" />
        <Button
          :label="`Agregar (${marcadas})`"
          icon="pi pi-check"
          :disabled="!marcadas"
          :loading="cargar.isPending.value"
          data-testid="confirmar-carga"
          @click="guardar"
        />
      </template>
      <Button v-else label="Cerrar" text severity="secondary" @click="visible = false" />
    </template>
  </Dialog>
</template>
