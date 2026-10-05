<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useQuery } from '@tanstack/vue-query'
import Dialog from 'primevue/dialog'
import Tag from 'primevue/tag'
import { listarProyectos } from '@/api/proyectos'
import { useDebounce } from '@/composables/useDebounce'
import { useAuthStore } from '@/stores/auth'
import {
  filtrarPaginas,
  moverSeleccion,
  paginasDisponibles,
  type DestinoRapido,
} from '@/lib/busquedaRapida'
import { ETIQUETA_ESTADO_PROYECTO, SEVERIDAD_ESTADO_PROYECTO, type EstadoProyecto } from '@/types/domain'

/**
 * Búsqueda rápida (2026-10-02, pedido del autor: algo «llamativo»): con **Ctrl+K** (⌘K en Mac) o el botón de la
 * barra se abre una ventana para saltar a cualquier página o proyecto escribiendo, sin pasar por los menús. Las
 * flechas eligen, Enter va y Escape cierra.
 *
 * Es un *combobox* según el patrón de WAI-ARIA: el foco se queda en el campo y la opción elegida se anuncia con
 * `aria-activedescendant`, así un lector de pantalla la lee sin que el foco salte a la lista.
 *
 * Los proyectos los busca el backend (`GET /proyectos?q=`, nombre o entidad; sin texto, los más recientes), solo con
 * la ventana abierta.
 */
const visible = defineModel<boolean>('visible', { required: true })

const router = useRouter()
const auth = useAuthStore()

const texto = ref('')
const textoDemorado = useDebounce(texto, 250)
const elegida = ref(0)

const proyectos = useQuery({
  queryKey: computed(() => ['proyectos', 'busqueda-rapida', textoDemorado.value.trim()]),
  queryFn: () => listarProyectos({ page: 0, size: 6, q: textoDemorado.value.trim() }),
  enabled: visible,
  placeholderData: (anterior) => anterior,
})

interface Opcion extends DestinoRapido {
  estado?: EstadoProyecto
}

const paginas = computed<Opcion[]>(() => filtrarPaginas(paginasDisponibles(auth.esAdministrador), texto.value))
const deProyectos = computed<Opcion[]>(() =>
  (proyectos.data.value?.content ?? []).map((p) => ({
    clave: `proyecto-${p.id}`,
    etiqueta: p.nombre,
    detalle: p.razonSocial,
    icono: 'pi pi-folder-open',
    to: { name: 'proyecto-detalle', params: { id: p.id } },
    estado: p.estado,
  })),
)
/** Una sola lista para las flechas: primero las páginas, después los proyectos. */
const opciones = computed(() => [...paginas.value, ...deProyectos.value])

watch(opciones, () => {
  elegida.value = opciones.value.length ? Math.min(elegida.value, opciones.value.length - 1) : -1
})
watch(texto, () => {
  elegida.value = 0
})
watch(visible, (v) => {
  if (v) {
    texto.value = ''
    elegida.value = 0
  }
})

const idOpcion = (i: number) => `busqueda-rapida-opcion-${i}`

function ir(opcion: Opcion | undefined) {
  if (!opcion) return
  visible.value = false
  void router.push(opcion.to)
}

function alTeclear(evento: KeyboardEvent) {
  if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
    evento.preventDefault()
    elegida.value = moverSeleccion(elegida.value, evento.key === 'ArrowDown' ? 1 : -1, opciones.value.length)
    document.getElementById(idOpcion(elegida.value))?.scrollIntoView({ block: 'nearest' })
  } else if (evento.key === 'Enter') {
    evento.preventDefault()
    ir(opciones.value[elegida.value])
  }
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    dismissable-mask
    header="Ir a…"
    position="top"
    class="busqueda-rapida w-[min(40rem,94vw)] !mt-[12vh]"
    data-testid="busqueda-rapida"
  >
    <div class="flex items-center gap-3 rounded-xl border border-surface-300 bg-surface-0 px-3 dark:border-surface-700 dark:bg-surface-950">
      <i class="pi pi-search texto-secundario" aria-hidden="true" />
      <input
        v-model="texto"
        type="text"
        role="combobox"
        aria-label="Buscar una página o un proyecto"
        aria-autocomplete="list"
        aria-controls="busqueda-rapida-lista"
        :aria-expanded="opciones.length > 0"
        :aria-activedescendant="elegida >= 0 ? idOpcion(elegida) : undefined"
        autocomplete="off"
        placeholder="Una página, un proyecto o una entidad…"
        class="min-w-0 flex-1 bg-transparent py-3 text-base text-surface-900 outline-none placeholder:text-surface-500 dark:text-surface-0"
        autofocus
        @keydown="alTeclear"
      />
      <kbd class="tecla">Esc</kbd>
    </div>

    <ul
      id="busqueda-rapida-lista"
      role="listbox"
      aria-label="Resultados"
      class="mt-3 flex max-h-[50vh] flex-col gap-0.5 overflow-y-auto"
    >
      <template v-for="(o, i) in opciones" :key="o.clave">
        <li
          v-if="i === 0 && paginas.length"
          role="presentation"
          class="px-2 pt-1 pb-1 text-xs font-semibold uppercase tracking-wide texto-secundario"
        >
          Páginas
        </li>
        <li
          v-if="i === paginas.length && deProyectos.length"
          role="presentation"
          class="px-2 pt-3 pb-1 text-xs font-semibold uppercase tracking-wide texto-secundario"
        >
          {{ texto.trim() ? 'Proyectos' : 'Proyectos recientes' }}
        </li>
        <li
          :id="idOpcion(i)"
          role="option"
          :aria-selected="i === elegida"
          class="opcion-rapida"
          data-testid="opcion-rapida"
          @click="ir(o)"
          @mousemove="elegida = i"
        >
          <span class="opcion-rapida-icono" aria-hidden="true"><i :class="o.icono" /></span>
          <span class="min-w-0 flex-1">
            <span class="block truncate font-semibold">{{ o.etiqueta }}</span>
            <span v-if="o.detalle" class="block truncate text-xs texto-secundario">{{ o.detalle }}</span>
          </span>
          <Tag
            v-if="o.estado"
            :value="ETIQUETA_ESTADO_PROYECTO[o.estado]"
            :severity="SEVERIDAD_ESTADO_PROYECTO[o.estado]"
            class="shrink-0"
          />
          <i v-if="i === elegida" class="pi pi-arrow-right text-xs texto-secundario" aria-hidden="true" />
        </li>
      </template>
      <li v-if="!opciones.length" role="presentation" class="px-2 py-6 text-center text-sm texto-secundario">
        <template v-if="proyectos.isFetching.value">Buscando…</template>
        <template v-else>Nada coincide con «{{ texto.trim() }}».</template>
      </li>
    </ul>

    <p class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-surface-200 pt-3 text-xs texto-secundario dark:border-surface-800">
      <span><kbd class="tecla">↑</kbd> <kbd class="tecla">↓</kbd> elegir</span>
      <span><kbd class="tecla">Enter</kbd> ir</span>
      <span><kbd class="tecla">Ctrl</kbd> <kbd class="tecla">K</kbd> abrir desde cualquier pantalla</span>
    </p>
  </Dialog>
</template>
