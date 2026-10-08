<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import { useConfirm } from 'primevue/useconfirm'
import PageHeader from '@/components/PageHeader.vue'
import EstadoBaseIa from '@/components/diccionario/EstadoBaseIa.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import EsqueletoLista from '@/components/esqueleto/EsqueletoLista.vue'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import FormDocumento from '@/components/diccionario/FormDocumento.vue'
import TarjetaDocumento from '@/components/diccionario/TarjetaDocumento.vue'
import { useDebounce } from '@/composables/useDebounce'
import { useDiccionario, useBorrarDocumento } from '@/composables/useDiccionario'
import { useAuthStore } from '@/stores/auth'
import {
  agruparPorDescripcion,
  avisoBorradoIa,
  contarPorVista,
  filtrarDiccionario,
  type VistaDiccionario,
} from '@/lib/diccionario'
import { mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import type { DocumentoDiccionario } from '@/api/diccionario'

/**
 * Figura 18 — Diccionario de documentos: plantillas, normativa y videos de apoyo.
 *
 * A diferencia del resto del sistema, esto **no pertenece a ningún proyecto**: lo lee cualquier usuario autenticado,
 * sin ser miembro de nada. Solo el ADMINISTRADOR agrega y borra.
 *
 * **Rediseño del 2026-10-02** (pedido del autor: «el diccionario sí se podría ver mucho mejor, aun si tienes que
 * reestructurarlo por completo»): de una lista dentro de una tarjeta pasó a una **biblioteca** de tarjetas en
 * cuadrícula, con un filtro que dice cuántas entradas hay de cada tipo —incluidas las que consulta la IA—, accesos
 * directos a cada sección y lo buscado resaltado en los nombres.
 *
 * Desde entonces se trae **el catálogo entero** y se filtra acá, también por tipo (antes el tipo iba como
 * `?categoria=` al servidor): hacen falta los conteos de todas las vistas a la vez, y el catálogo es una lista curada
 * a mano por el docente, lo bastante chica para traerla de una vez. Si algún día creciera, el arreglo es paginar en
 * el backend.
 */
const auth = useAuthStore()
const confirm = useConfirm()

const VISTAS: { valor: VistaDiccionario; etiqueta: string; icono: string }[] = [
  { valor: 'TODO', etiqueta: 'Todo', icono: 'pi pi-th-large' },
  { valor: 'DOCUMENTO', etiqueta: 'Documentos', icono: 'pi pi-file' },
  { valor: 'VIDEO', etiqueta: 'Videos', icono: 'pi pi-video' },
  { valor: 'IA', etiqueta: 'Los usa la IA', icono: 'pi pi-sparkles' },
]

const vista = ref<VistaDiccionario>('TODO')
const busqueda = ref('')

const query = useDiccionario(null)
const borrar = useBorrarDocumento()

/**
 * El filtro va **demorado**, igual que en proyectos y usuarios. Acá no hay ninguna petición que ahorrar: lo que se
 * evita es visual. Sin demora, cada tecla recomponía la lista entera —desaparecían tarjetas y secciones letra por
 * letra—. Los mismos 300 ms que los otros dos buscadores.
 */
const busquedaDemorada = useDebounce(busqueda, 300)

const todos = computed(() => query.data.value ?? [])
/** Los conteos siguen a la búsqueda: dicen cuántas coincidencias hay en cada vista, no el total del catálogo. */
const conteos = computed(() => contarPorVista(filtrarDiccionario(todos.value, 'TODO', busquedaDemorada.value)))
const filtrados = computed(() => filtrarDiccionario(todos.value, vista.value, busquedaDemorada.value))
const grupos = computed(() => agruparPorDescripcion(filtrados.value))
const hayFiltros = computed(() => busqueda.value.trim() !== '' || vista.value !== 'TODO')

function limpiarFiltros() {
  busqueda.value = ''
  vista.value = 'TODO'
}

/** El ancla de cada sección, para los accesos directos. */
function idSeccion(indice: number): string {
  return `seccion-diccionario-${indice}`
}

function irASeccion(indice: number) {
  const destino = document.getElementById(idSeccion(indice))
  if (!destino) return
  const sinMovimiento = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  destino.scrollIntoView({ behavior: sinMovimiento ? 'auto' : 'smooth', block: 'start' })
  // El foco va al título: quien navega con teclado sigue leyendo desde ahí.
  destino.focus({ preventScroll: true })
}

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
    message: `¿Eliminar "${documento.nombre}"? Deja de estar disponible para todos los usuarios y no se puede deshacer.${avisoBorradoIa(documento, todos.value)}`,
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

  <!-- La barra de búsqueda y filtros, en su propio bloque blanco. -->
  <section class="panel-diccionario mb-6" aria-label="Buscar y filtrar">
    <IconField>
      <InputIcon class="pi pi-search" />
      <InputText
        v-model="busqueda"
        placeholder="Buscar por nombre, sección o para qué sirve"
        size="large"
        fluid
        aria-label="Buscar en el diccionario"
      />
    </IconField>

    <div class="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Mostrar">
      <button
        v-for="v in VISTAS"
        :key="v.valor"
        type="button"
        class="filtro-pildora"
        :class="{ 'filtro-ia': v.valor === 'IA' }"
        :aria-pressed="vista === v.valor"
        data-testid="filtro-diccionario"
        @click="vista = v.valor"
      >
        <i :class="v.icono" aria-hidden="true" />
        {{ v.etiqueta }}
        <span class="filtro-conteo">{{ conteos[v.valor] }}</span>
      </button>
      <Button
        v-if="hayFiltros"
        label="Limpiar"
        icon="pi pi-times"
        text
        size="small"
        severity="secondary"
        @click="limpiarFiltros"
      />
    </div>

    <!-- Accesos directos: con muchas secciones, bajar hasta los videos era un largo desplazamiento. -->
    <nav
      v-if="grupos.length > 1"
      class="mt-4 flex flex-wrap items-center gap-x-1.5 gap-y-1 border-t border-surface-200 pt-3 dark:border-surface-800"
      aria-label="Secciones del diccionario"
    >
      <span class="mr-1 text-xs font-semibold uppercase tracking-wide texto-secundario">Ir a</span>
      <button
        v-for="(grupo, i) in grupos"
        :key="grupo.titulo"
        type="button"
        class="rounded-full px-2.5 py-1 text-sm font-medium text-primary-700 transition-colors duration-150 hover:bg-primary-50 dark:text-primary-300 dark:hover:bg-primary-400/10"
        @click="irASeccion(i)"
      >
        {{ grupo.titulo }}
      </button>
    </nav>
  </section>

  <EstadoBaseIa v-if="auth.esAdministrador && query.isSuccess.value" :documentos="todos" class="mb-6" />

  <EsqueletoLista v-if="query.isPending.value" :filas="4" />

  <ErrorDeCarga v-else-if="query.isError.value" :consulta="query" />

  <EstadoVacio
    v-else-if="!grupos.length && hayFiltros"
    icono="pi pi-search"
    titulo="Nada coincide con la búsqueda"
    detalle="Prueba con otra palabra, o mira todo el diccionario."
    enmarcado
  >
    <Button label="Limpiar filtros" text @click="limpiarFiltros" />
  </EstadoVacio>

  <EstadoVacio
    v-else-if="!grupos.length"
    icono="pi pi-book"
    titulo="El diccionario está vacío"
    :detalle="
      auth.esAdministrador
        ? 'Agrega la primera plantilla, norma o video con «Agregar».'
        : 'Cuando el administrador agregue plantillas, normas o videos, aparecerán acá.'
    "
    enmarcado
  />

  <div v-else class="flex flex-col gap-8">
    <section v-for="(grupo, i) in grupos" :key="grupo.titulo" :aria-labelledby="idSeccion(i)">
      <h2
        :id="idSeccion(i)"
        tabindex="-1"
        class="seccion-diccionario mb-3 flex items-center gap-2.5 text-base font-bold text-primary-900 dark:text-surface-0"
      >
        <span class="titulo-icono !mr-0" aria-hidden="true">
          <i
            :class="
              grupo.documentos.every((d) => d.categoria === 'VIDEO') ? 'pi pi-video' : 'pi pi-folder-open'
            "
          />
        </span>
        {{ grupo.titulo }}
        <!-- El paréntesis queda para el lector de pantalla y para quien copie: a la vista, una píldora. -->
        <span
          class="rounded-full bg-surface-0 px-2 text-xs font-semibold tabular-nums text-surface-700 ring-1 ring-surface-200 dark:bg-surface-800 dark:text-surface-200 dark:ring-surface-700"
        >
          <span class="sr-only">(</span>{{ grupo.documentos.length }}<span class="sr-only">)</span>
        </span>
      </h2>
      <ul class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <TarjetaDocumento
          v-for="documento in grupo.documentos"
          :key="documento.id"
          :documento="documento"
          :resaltar="busquedaDemorada"
          :puede-borrar="auth.esAdministrador"
          :puede-editar="auth.esAdministrador"
          :puede-gestionar-ia="auth.esAdministrador"
          @borrar="confirmarBorrado"
          @editar="abrirEdicion"
        />
      </ul>
    </section>
  </div>

  <FormDocumento v-if="auth.esAdministrador" v-model:visible="dialogoAlta" />
  <FormDocumento
    v-if="auth.esAdministrador"
    v-model:visible="dialogoEdicion"
    :documento="documentoEnEdicion"
  />
</template>
