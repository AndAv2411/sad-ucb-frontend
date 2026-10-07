<script setup lang="ts">
import EtiquetaTareas from '@/components/EtiquetaTareas.vue'
import { useConteoDeTareas } from '@/composables/useNotas'
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import Card from 'primevue/card'
import Tag from 'primevue/tag'
import Button from 'primevue/button'
import PageHeader from '@/components/PageHeader.vue'
import QueryState from '@/components/QueryState.vue'
import InvitacionesPendientes from '@/components/InvitacionesPendientes.vue'
import NotificacionesRecientes from '@/components/NotificacionesRecientes.vue'
import ProgresoProyecto from '@/components/proyecto/ProgresoProyecto.vue'
import NumeroAnimado from '@/components/NumeroAnimado.vue'
import MisTareas from '@/components/dashboard/MisTareas.vue'
import PanelGerencial from '@/components/dashboard/PanelGerencial.vue'
import { useDashboard } from '@/composables/useDashboard'
import {
  ETIQUETA_ESTADO_PROYECTO,
  SEVERIDAD_ESTADO_PROYECTO,
  type EstadoProyecto,
} from '@/types/domain'
import { useAuthStore } from '@/stores/auth'
import { etiquetaPeriodo } from '@/lib/periodo'
import { saludoDelPanel } from '@/lib/saludo'

const auth = useAuthStore()
const router = useRouter()
const query = useDashboard()

const severidad = SEVERIDAD_ESTADO_PROYECTO

/** «Buenas tardes, Ana · viernes, 2 de octubre» (2026-10-02). */
const saludo = computed(() => saludoDelPanel(auth.usuario?.nombre))

/**
 * Un indicador por estado del proyecto (2026-10-02, antes una lista de etiquetas con su número): el número grande se
 * lee de un vistazo, y cada uno lleva a la lista de proyectos ya filtrada por ese estado. El color es el mismo de la
 * etiqueta del estado en todo el sistema; los estilos, en `estilo-marca.css` (`.indicador`).
 */
const INDICADORES: { estado: EstadoProyecto; icono: string; tono: string }[] = [
  { estado: 'POR_INICIAR', icono: 'pi pi-inbox', tono: 'indicador-gris' },
  { estado: 'EN_PROCESO', icono: 'pi pi-pencil', tono: 'indicador-celeste' },
  { estado: 'EN_REVISION', icono: 'pi pi-eye', tono: 'indicador-naranja' },
  { estado: 'TERMINADO', icono: 'pi pi-check-circle', tono: 'indicador-verde' },
]

/** Mis tareas pendientes por proyecto (B5): la misma consulta que la tarjeta «Mis tareas». */
const { porProyecto: tareasPorProyecto } = useConteoDeTareas()
</script>

<template>
  <PageHeader titulo="Panel" :subtitulo="saludo">
    <template #acciones>
      <Button
        label="Nuevo proyecto"
        icon="pi pi-plus"
        size="small"
        @click="router.push({ name: 'proyecto-nuevo' })"
      />
    </template>
  </PageHeader>

  <InvitacionesPendientes />

  <QueryState :query="query" v-slot="{ data }">
    <section aria-label="Proyectos por estado" class="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
      <RouterLink
        v-for="(ind, i) in INDICADORES"
        :key="ind.estado"
        :to="{ name: 'proyectos', query: { estado: ind.estado } }"
        class="indicador group"
        :class="ind.tono"
        :style="{ animationDelay: `${i * 40}ms` }"
        data-testid="indicador-estado"
      >
        <span class="indicador-icono"><i :class="ind.icono" aria-hidden="true" /></span>
        <span class="min-w-0">
          <span
            class="block text-3xl leading-none font-extrabold tabular-nums text-surface-900 dark:text-surface-0"
          >
            <NumeroAnimado :valor="data.contadoresPorEstado[ind.estado] ?? 0" />
          </span>
          <span class="mt-1.5 block truncate text-sm font-medium texto-secundario">
            {{ ETIQUETA_ESTADO_PROYECTO[ind.estado] }}
          </span>
        </span>
        <i class="indicador-flecha pi pi-arrow-right" aria-hidden="true" />
      </RouterLink>
    </section>

    <div class="grid gap-5 lg:grid-cols-3">
      <Card class="min-w-0 lg:col-span-2">
        <template #title><i class="titulo-icono pi pi-folder-open" aria-hidden="true" />Proyectos recientes</template>
        <template #content>
          <ul
            v-if="data.proyectosRecientes.length"
            class="-my-1 flex flex-col divide-y divide-surface-200 dark:divide-surface-800"
          >
            <li v-for="p in data.proyectosRecientes" :key="p.id">
              <RouterLink
                :to="{ name: 'proyecto-detalle', params: { id: p.id } }"
                class="group -mx-2 flex items-center gap-3 rounded-lg px-2 py-3 transition-colors duration-150 hover:bg-surface-50 sm:gap-4 dark:hover:bg-surface-800/50"
              >
                <span
                  class="hidden size-10 shrink-0 place-items-center rounded-lg bg-primary-50 sm:grid text-primary-700 ring-1 ring-primary-100 dark:bg-primary-400/15 dark:text-primary-300 dark:ring-primary-400/20"
                  aria-hidden="true"
                >
                  <i class="pi pi-folder" />
                </span>
                <span class="min-w-0 flex-1">
                  <span
                    class="block truncate font-semibold text-primary-800 group-hover:underline dark:text-primary-200"
                  >
                    {{ p.nombre }}
                  </span>
                  <span class="block truncate text-xs texto-secundario">
                    {{ p.razonSocial }}<template v-if="p.periodo"> · {{ etiquetaPeriodo(p.periodo) }}</template>
                  </span>
                  <span v-if="tareasPorProyecto.get(p.id)" class="mt-1 block">
                    <EtiquetaTareas :conteo="tareasPorProyecto.get(p.id)!" />
                  </span>
                </span>
                <!-- El avance, solo donde entra: en un celular quedan el nombre y el estado. -->
                <span class="hidden w-36 shrink-0 md:block">
                  <ProgresoProyecto
                    :fases-total="p.fasesTotal"
                    :fases-aprobadas="p.fasesAprobadas"
                    :fases-iniciadas="p.fasesIniciadas"
                  />
                </span>
                <Tag
                  :value="ETIQUETA_ESTADO_PROYECTO[p.estado]"
                  :severity="severidad[p.estado]"
                  class="shrink-0"
                />
              </RouterLink>
            </li>
          </ul>
          <p v-else class="text-sm texto-secundario">Sin proyectos todavía.</p>
          <RouterLink
            :to="{ name: 'proyectos' }"
            class="mt-3 inline-flex items-center gap-1.5 py-1 text-sm font-medium text-primary-600 hover:underline dark:text-primary-400"
          >
            Ver todos los proyectos <i class="pi pi-arrow-right text-xs" aria-hidden="true" />
          </RouterLink>
        </template>
      </Card>

      <Card class="min-w-0">
        <template #title><i class="titulo-icono pi pi-bell" aria-hidden="true" />Notificaciones</template>
        <template #content>
          <NotificacionesRecientes :total-no-leidas="data.notificacionesNoLeidas" :maximo="3" />
        </template>
      </Card>
    </div>
  </QueryState>

  <!-- Mis tareas (B5): las notas abiertas que me dejaron en las sub-fases de mis proyectos. -->
  <MisTareas class="mt-5" />

  <!--
    El panel gerencial (B3, 2026-10-05): solo el administrador, sobre todos los proyectos. Debajo de lo de siempre
    (pedido del autor): primero lo suyo, después el sistema entero.
  -->
  <PanelGerencial v-if="auth.esAdministrador" class="mt-5" />
</template>
