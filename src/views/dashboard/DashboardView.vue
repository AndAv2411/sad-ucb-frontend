<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Card from 'primevue/card'
import Tag from 'primevue/tag'
import Message from 'primevue/message'
import ProgressSpinner from 'primevue/progressspinner'
import PageHeader from '@/components/PageHeader.vue'
import { getDashboard, type DashboardData } from '@/api/dashboard'
import { ETIQUETA_ESTADO_PROYECTO, type EstadoProyecto } from '@/types/domain'
import { normalizarError } from '@/api/http'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const data = ref<DashboardData | null>(null)
const cargando = ref(true)
const error = ref('')

onMounted(async () => {
  try {
    data.value = await getDashboard()
  } catch (e) {
    error.value = normalizarError(e).detail
  } finally {
    cargando.value = false
  }
})

const severidad: Record<EstadoProyecto, string> = {
  POR_INICIAR: 'secondary',
  EN_PROCESO: 'info',
  EN_REVISION: 'warn',
  TERMINADO: 'success',
}
</script>

<template>
  <PageHeader titulo="Panel" :subtitulo="`Hola, ${auth.usuario?.nombre ?? ''}`" />

  <div v-if="cargando" class="flex justify-center py-12">
    <ProgressSpinner />
  </div>

  <Message v-else-if="error" severity="error">{{ error }}</Message>

  <div v-else-if="data" class="grid gap-4 md:grid-cols-3">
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
            <span class="font-semibold">{{
              data.contadoresPorEstado[estado as EstadoProyecto] ?? 0
            }}</span>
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
      </template>
    </Card>

    <Card>
      <template #title>Notificaciones</template>
      <template #content>
        <p class="text-sm text-surface-500">
          <template v-if="data.notificacionesNoLeidas > 0">
            Tenés <span class="font-semibold text-surface-800 dark:text-surface-100">{{
              data.notificacionesNoLeidas
            }}</span>
            sin leer.
          </template>
          <template v-else>Nada pendiente.</template>
        </p>
        <!-- TODO F4: listar GET /notificaciones (paginado) + marcar leída -->
      </template>
    </Card>
  </div>
</template>
