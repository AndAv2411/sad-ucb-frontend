<script setup lang="ts">
import { useRouter } from 'vue-router'
import Card from 'primevue/card'
import Tag from 'primevue/tag'
import Button from 'primevue/button'
import PageHeader from '@/components/PageHeader.vue'
import QueryState from '@/components/QueryState.vue'
import InvitacionesPendientes from '@/components/InvitacionesPendientes.vue'
import { useDashboard } from '@/composables/useDashboard'
import {
  ETIQUETA_ESTADO_PROYECTO,
  SEVERIDAD_ESTADO_PROYECTO,
  type EstadoProyecto,
} from '@/types/domain'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const query = useDashboard()

const severidad = SEVERIDAD_ESTADO_PROYECTO
</script>

<template>
  <PageHeader titulo="Panel" :subtitulo="`Hola, ${auth.usuario?.nombre ?? ''}`">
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
    <div class="grid gap-4 md:grid-cols-3">
      <Card>
        <template #title>Proyectos por estado</template>
        <template #content>
          <ul class="flex flex-col gap-2">
            <li
              v-for="(etiqueta, estado) in ETIQUETA_ESTADO_PROYECTO"
              :key="estado"
              class="flex items-center justify-between"
            >
              <Tag :value="etiqueta" :severity="severidad[estado as EstadoProyecto]" />
              <span class="font-semibold">
                {{ data.contadoresPorEstado[estado as EstadoProyecto] ?? 0 }}
              </span>
            </li>
          </ul>
        </template>
      </Card>

      <Card>
        <template #title>Proyectos recientes</template>
        <template #content>
          <ul v-if="data.proyectosRecientes.length" class="flex flex-col gap-2">
            <li v-for="p in data.proyectosRecientes" :key="p.id">
              <RouterLink
                :to="{ name: 'proyecto-detalle', params: { id: p.id } }"
                class="text-primary-600 hover:underline"
              >
                {{ p.nombre }}
              </RouterLink>
            </li>
          </ul>
          <p v-else class="text-sm text-surface-500">Sin proyectos todavía.</p>
          <RouterLink
            :to="{ name: 'proyectos' }"
            class="block mt-3 text-sm text-primary-600 hover:underline"
          >
            Ver todos los proyectos
          </RouterLink>
        </template>
      </Card>

      <Card>
        <template #title>Notificaciones</template>
        <template #content>
          <p class="text-sm text-surface-500">
            <template v-if="data.notificacionesNoLeidas > 0">
              Tienes
              <span class="font-semibold text-surface-800 dark:text-surface-100">
                {{ data.notificacionesNoLeidas }}
              </span>
              sin leer.
            </template>
            <template v-else>Nada pendiente.</template>
          </p>
          <!-- TODO F4: listar GET /notificaciones (paginado) + marcar leída -->
        </template>
      </Card>
    </div>
  </QueryState>
</template>
