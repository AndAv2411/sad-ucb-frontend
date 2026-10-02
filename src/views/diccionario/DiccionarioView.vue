<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import EsqueletoLista from '@/components/esqueleto/EsqueletoLista.vue'
import Card from 'primevue/card'
import InputText from 'primevue/inputtext'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import SelectButton from 'primevue/selectbutton'
import { useConfirm } from 'primevue/useconfirm'
import PageHeader from '@/components/PageHeader.vue'
import FormDocumento from '@/components/diccionario/FormDocumento.vue'
import TarjetaDocumento from '@/components/diccionario/TarjetaDocumento.vue'
import { useDebounce } from '@/composables/useDebounce'
import { useDiccionario, useBorrarDocumento } from '@/composables/useDiccionario'
import { useAuthStore } from '@/stores/auth'
import { agruparPorDescripcion } from '@/lib/diccionario'
import { mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import type { DocumentoDiccionario } from '@/api/diccionario'
import type { CategoriaDiccionario } from '@/types/domain'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'

/**
 * Figura 18 — Diccionario de documentos: plantillas, normativa y videos de
 * apoyo.
 *
 * A diferencia del resto del sistema, esto **no pertenece a ningún proyecto**:
 * lo lee cualquier usuario autenticado, sin ser miembro de nada. Solo el
 * ADMINISTRADOR agrega y borra.
 *
 * El filtro por categoría lo hace el servidor (`?categoria=`), pero la búsqueda
 * por nombre es **del lado del cliente**: el endpoint no tiene un parámetro `q`
 * como los de usuarios y proyectos, y el catálogo es lo bastante chico —una
 * lista curada a mano por el docente— como para que traerlo entero y filtrarlo
 * acá sea razonable. Si algún día creciera, el arreglo es agregar `q` al
 * backend, no paginar del lado del cliente.
 */
const auth = useAuthStore()
const confirm = useConfirm()

const CATEGORIAS: { valor: CategoriaDiccionario | null; etiqueta: string }[] = [
  { valor: null, etiqueta: 'Todo' },
  { valor: 'DOCUMENTO', etiqueta: 'Documentos' },
  { valor: 'VIDEO', etiqueta: 'Videos' },
]

const categoria = ref<CategoriaDiccionario | null>(null)
const busqueda = ref('')

const query = useDiccionario(categoria)
const borrar = useBorrarDocumento()

/**
 * El filtro va **demorado**, igual que en proyectos y usuarios.
 *
 * Acá el filtrado es en cliente, así que no hay ninguna petición que ahorrar:
 * lo que se evita es visual. Sin demora, cada tecla recomponía la lista entera
 * —desaparecían tarjetas y hasta secciones completas letra por letra, y la
 * altura de la tarjeta saltaba en cada pulsación—. Los mismos 300 ms que ya
 * usan los otros dos buscadores.
 */
const busquedaDemorada = useDebounce(busqueda, 300)

const filtrados = computed(() => {
  const todos = query.data.value ?? []
  const texto = busquedaDemorada.value.trim().toLocaleLowerCase('es')
  if (!texto) return todos
  // Se busca también en la sección —quien escribe "plantilla" espera encontrar
  // el grupo entero— y en la descripción, que es justamente para eso: dónde se
  // usa cada entrada ("4.3", "riesgos").
  return todos.filter((d) =>
    `${d.nombre} ${d.descripcion ?? ''} ${d.detalle ?? ''}`
      .toLocaleLowerCase('es')
      .includes(texto),
  )
})

const grupos = computed(() => agruparPorDescripcion(filtrados.value))
const hayFiltros = computed(() => busqueda.value.trim() !== '' || categoria.value !== null)

const dialogoAlta = ref(false)
const dialogoEdicion = ref(false)
const documentoEnEdicion = ref<DocumentoDiccionario | null>(null)

function abrirEdicion(documento: DocumentoDiccionario) {
  documentoEnEdicion.value = documento
  dialogoEdicion.value = true
}

function confirmarBorrado(documento: DocumentoDiccionario) {
  confirm.require({
    header: 'Eliminar del diccionario',
    message: `¿Eliminar "${documento.nombre}"? Deja de estar disponible para todos los usuarios y no se puede deshacer.`,
    icon: 'pi pi-exclamation-triangle',
    acceptProps: { label: 'Eliminar', severity: 'danger' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await borrar.mutateAsync(documento.id)
        toastExito('Se eliminó del diccionario.')
      } catch (e) {
        mostrarError(e)
      }
    },
  })
}
</script>

<template>
  <PageHeader titulo="Diccionario" subtitulo="Plantillas, normativa y videos de apoyo">
    <template #acciones>
      <Button
        v-if="auth.esAdministrador"
        label="Agregar"
        icon="pi pi-plus"
        size="small"
        @click="dialogoAlta = true"
      />
    </template>
  </PageHeader>

  <Card>
    <template #content>
      <div class="flex flex-wrap items-center gap-3 mb-4">
        <IconField class="grow max-w-sm">
          <InputIcon class="pi pi-search" />
          <InputText
            v-model="busqueda"
            placeholder="Buscar por nombre, categoría o descripción"
            fluid
            aria-label="Buscar en el diccionario"
          />
        </IconField>

        <SelectButton
          v-model="categoria"
          :options="CATEGORIAS"
          option-label="etiqueta"
          option-value="valor"
          :allow-empty="false"
          aria-label="Filtrar por tipo"
        />
      </div>

      <EsqueletoLista v-if="query.isPending.value" :filas="4" />

      <ErrorDeCarga v-else-if="query.isError.value" :consulta="query" />

      <div v-else-if="!grupos.length" class="text-sm texto-secundario py-6 text-center">
        <template v-if="hayFiltros">
          No hay resultados para esa búsqueda.
          <Button
            label="Limpiar filtros"
            text
            size="small"
            @click="
              () => {
                busqueda = ''
                categoria = null
              }
            "
          />
        </template>
        <template v-else>
          El diccionario está vacío.
          <span v-if="auth.esAdministrador">Agrega la primera plantilla o video con "Agregar".</span>
        </template>
      </div>

      <div v-else class="flex flex-col gap-6">
        <section v-for="grupo in grupos" :key="grupo.titulo">
          <h2 class="mb-2 flex items-center gap-2 text-sm font-bold text-primary-800 dark:text-primary-200">
            {{ grupo.titulo }}
            <!-- El paréntesis queda para el lector de pantalla y para quien copie: a la vista, una píldora. -->
            <span
              class="rounded-full bg-surface-100 px-2 text-xs font-semibold tabular-nums text-surface-700 dark:bg-surface-800 dark:text-surface-200"
            >
              <span class="sr-only">(</span>{{ grupo.documentos.length }}<span class="sr-only">)</span>
            </span>
          </h2>
          <ul class="flex flex-col gap-2">
            <TarjetaDocumento
              v-for="documento in grupo.documentos"
              :key="documento.id"
              :documento="documento"
              :puede-borrar="auth.esAdministrador"
              :puede-editar="auth.esAdministrador"
              :puede-gestionar-ia="auth.esAdministrador"
              @borrar="confirmarBorrado"
              @editar="abrirEdicion"
            />
          </ul>
        </section>
      </div>
    </template>
  </Card>

  <FormDocumento v-if="auth.esAdministrador" v-model:visible="dialogoAlta" />
  <FormDocumento
    v-if="auth.esAdministrador"
    v-model:visible="dialogoEdicion"
    :documento="documentoEnEdicion"
  />
</template>
