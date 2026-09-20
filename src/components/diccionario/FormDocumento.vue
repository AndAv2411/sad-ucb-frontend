<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import SelectButton from 'primevue/selectbutton'
import { useCrearDocumento } from '@/composables/useDiccionario'
import { documentoDiccionarioSchema } from '@/schemas/diccionario'
import { mensajeError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { formatearBytes } from '@/lib/formato'
import { MAX_EVIDENCIA_BYTES, MIME_DICCIONARIO, type CategoriaDiccionario } from '@/types/domain'

/**
 * Alta de una entrada del diccionario. Solo ADMINISTRADOR (el backend responde 403
 * a cualquier otro).
 *
 * El formulario cambia de forma según la categoría porque los dos casos son
 * excluyentes: `DOCUMENTO` pide archivo y `VIDEO` pide enlace, nunca los dos.
 *
 * Ojo con la whitelist: acá **no** se aceptan imágenes, a diferencia de las
 * evidencias de un proyecto (`image/png` responde 400). Ver `MIME_DICCIONARIO`.
 */
const abierto = defineModel<boolean>('visible', { required: true })

const crear = useCrearDocumento()

const CATEGORIAS: { valor: CategoriaDiccionario; etiqueta: string }[] = [
  { valor: 'DOCUMENTO', etiqueta: 'Documento' },
  { valor: 'VIDEO', etiqueta: 'Video' },
]

const form = reactive({
  categoria: 'DOCUMENTO' as CategoriaDiccionario,
  nombre: '',
  descripcion: '',
  url: '',
})
const archivo = ref<File | null>(null)
const inputArchivo = ref<HTMLInputElement | null>(null)
const errores = ref<Record<string, string>>({})
const errorServidor = ref('')

const esVideo = computed(() => form.categoria === 'VIDEO')
const accept = MIME_DICCIONARIO.join(',')

watch(abierto, (v) => {
  if (!v) return
  form.categoria = 'DOCUMENTO'
  form.nombre = ''
  form.descripcion = ''
  form.url = ''
  archivo.value = null
  errores.value = {}
  errorServidor.value = ''
})

// Cambiar de categoría descarta lo que no aplica: mandar los dos campos a la
// vez es justamente lo que el backend rechaza.
watch(esVideo, (video) => {
  if (video) archivo.value = null
  else form.url = ''
  delete errores.value.archivo
  delete errores.value.url
})

function onArchivoElegido(evento: Event) {
  const input = evento.target as HTMLInputElement
  const elegido = input.files?.[0] ?? null
  input.value = ''
  if (!elegido) return

  delete errores.value.archivo
  if (elegido.size > MAX_EVIDENCIA_BYTES) {
    errores.value.archivo = `El archivo pesa ${formatearBytes(elegido.size)}. El máximo es 25 MB.`
    return
  }
  if (
    elegido.type &&
    !MIME_DICCIONARIO.includes(elegido.type as (typeof MIME_DICCIONARIO)[number])
  ) {
    errores.value.archivo = 'Formato no permitido. Se aceptan PDF, Word y Excel.'
    return
  }
  archivo.value = elegido
}

async function guardar() {
  errores.value = {}
  errorServidor.value = ''

  const r = documentoDiccionarioSchema.safeParse({
    categoria: form.categoria,
    nombre: form.nombre,
    descripcion: form.descripcion,
    url: form.url,
  })
  if (!r.success) {
    for (const issue of r.error.issues) errores.value[String(issue.path[0])] = issue.message
  }
  // El archivo no está en el esquema (ahí solo va texto): se valida aparte,
  // pero el mensaje se junta con el resto para no mostrar los errores en dos
  // tandas.
  if (!esVideo.value && !archivo.value) {
    errores.value.archivo = 'Elige el archivo que se va a subir.'
  }
  if (!r.success || Object.keys(errores.value).length) return

  try {
    await crear.mutateAsync({ ...r.data, archivo: archivo.value })
    abierto.value = false
    toastExito(`Se agregó "${r.data.nombre}" al diccionario.`, 'Diccionario')
  } catch (e) {
    errorServidor.value = mensajeError(e)
  }
}

const claseLabel = 'text-sm font-medium text-surface-900 dark:text-surface-100'
</script>

<template>
  <Dialog
    v-model:visible="abierto"
    modal
    header="Agregar al diccionario"
    class="w-[min(32rem,94vw)]"
  >
    <form class="flex flex-col gap-4 pt-1" @submit.prevent="guardar">
      <Message v-if="errorServidor" severity="error" size="small">{{ errorServidor }}</Message>

      <div class="flex flex-col gap-1.5">
        <span :class="claseLabel">Tipo</span>
        <SelectButton
          v-model="form.categoria"
          :options="CATEGORIAS"
          option-label="etiqueta"
          option-value="valor"
          :allow-empty="false"
          aria-label="Tipo de entrada"
        />
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="dicNombre" :class="claseLabel">Nombre</label>
        <InputText
          id="dicNombre"
          v-model="form.nombre"
          fluid
          :invalid="!!errores.nombre"
          placeholder="Ej. Plantilla de memorándum de planificación"
        />
        <Message v-if="errores.nombre" severity="error" size="small" variant="simple">
          {{ errores.nombre }}
        </Message>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="dicDescripcion" :class="claseLabel">Sección</label>
        <InputText
          id="dicDescripcion"
          v-model="form.descripcion"
          fluid
          :invalid="!!errores.descripcion"
          placeholder="Ej. Plantillas del MPA"
        />
        <small class="text-xs text-surface-600 dark:text-surface-400">
          Agrupa el listado. Si se repite el mismo texto en varias entradas, salen juntas.
        </small>
        <Message v-if="errores.descripcion" severity="error" size="small" variant="simple">
          {{ errores.descripcion }}
        </Message>
      </div>

      <div v-if="esVideo" class="flex flex-col gap-1.5">
        <label for="dicUrl" :class="claseLabel">Enlace del video</label>
        <InputText
          id="dicUrl"
          v-model="form.url"
          fluid
          :invalid="!!errores.url"
          placeholder="https://www.youtube.com/watch?v=…"
        />
        <small class="text-xs text-surface-600 dark:text-surface-400">
          YouTube, Vimeo y Google Drive se ven dentro del sistema. Otro enlace se abre en una
          pestaña nueva.
        </small>
        <Message v-if="errores.url" severity="error" size="small" variant="simple">
          {{ errores.url }}
        </Message>
      </div>

      <div v-else class="flex flex-col gap-1.5">
        <span :class="claseLabel">Archivo</span>
        <input
          ref="inputArchivo"
          type="file"
          class="hidden"
          :accept="accept"
          @change="onArchivoElegido"
        />
        <div class="flex items-center gap-2">
          <Button
            type="button"
            label="Elegir archivo"
            icon="pi pi-paperclip"
            size="small"
            outlined
            @click="inputArchivo?.click()"
          />
          <span v-if="archivo" class="text-sm truncate">
            {{ archivo.name }}
            <span class="text-surface-600 dark:text-surface-400">({{ formatearBytes(archivo.size) }})</span>
          </span>
        </div>
        <small class="text-xs text-surface-600 dark:text-surface-400">PDF, Word o Excel, hasta 25 MB.</small>
        <Message v-if="errores.archivo" severity="error" size="small" variant="simple">
          {{ errores.archivo }}
        </Message>
      </div>

      <div class="flex justify-end gap-2 pt-1">
        <Button
          type="button"
          label="Cancelar"
          text
          :disabled="crear.isPending.value"
          @click="abierto = false"
        />
        <Button type="submit" label="Agregar" :loading="crear.isPending.value" />
      </div>
    </form>
  </Dialog>
</template>
