<script setup lang="ts">
import EtiquetaTareas from '@/components/EtiquetaTareas.vue'
import { useConteoDeTareas } from '@/composables/useNotas'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import Card from 'primevue/card'
import EsqueletoLista from '@/components/esqueleto/EsqueletoLista.vue'
import Tag from 'primevue/tag'
import Message from 'primevue/message'
import Button from 'primevue/button'
import ProgressBar from 'primevue/progressbar'
import ProgressSpinner from 'primevue/progressspinner'
import PageHeader from '@/components/PageHeader.vue'
import AvisoSoloLectura from '@/components/AvisoSoloLectura.vue'
import EstadoFaseTag from '@/components/EstadoFaseTag.vue'
import PanelEquipo from '@/components/proyecto/PanelEquipo.vue'
import ActividadReciente from '@/components/proyecto/ActividadReciente.vue'
import BorrarProyecto from '@/components/proyecto/BorrarProyecto.vue'
import EditarProyecto from '@/components/proyecto/EditarProyecto.vue'
import PanelHallazgos from '@/components/proyecto/PanelHallazgos.vue'
import PanelEvaluaciones from '@/components/proyecto/PanelEvaluaciones.vue'
import DialogoIndependencia from '@/components/proyecto/DialogoIndependencia.vue'
import { useAuthStore } from '@/stores/auth'
import { useMiembros, useProyecto, useRolEnProyecto } from '@/composables/useProyectos'
import { avisosDelEquipo, faltantesDelEquipo } from '@/lib/proyectos'
import { useIndiceFases } from '@/composables/useFases'
import AnilloAvance from '@/components/proyecto/AnilloAvance.vue'
import PanelProyecto from '@/components/proyecto/PanelProyecto.vue'
import TarjetaRiesgos from '@/components/graficos/TarjetaRiesgos.vue'
import { usePermisos } from '@/composables/usePermisos'
import { formatearFecha } from '@/lib/fecha'
import { recordarPendientes } from '@/api/proyectos'
import { mostrarError } from '@/lib/errores'
import { toastExito, toastInfo } from '@/lib/toast'
import { sinImplementar } from '@/lib/fases'
import {
  ETIQUETA_ESTADO_PROYECTO,
  ETIQUETA_MONEDA,
  SEVERIDAD_ESTADO_PROYECTO,
} from '@/types/domain'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'

/**
 * Figura 17 — Página principal del proyecto: datos generales, índice de las 12
 * sub-fases agrupadas en 5 padres, y el equipo.
 *
 * No hay desbloqueo secuencial: cualquier sub-fase se puede abrir y preparar en
 * cualquier momento, sin importar el estado de las anteriores.
 */
const props = defineProps<{ id: string }>()

const router = useRouter()
const proyectoId = computed(() => Number(props.id))

const proyecto = useProyecto(proyectoId)
const indice = useIndiceFases(proyectoId)

// Hallazgos y evaluación piden ser miembro; el listado de evaluaciones, además,
// solo se le muestra a los revisores (ver la nota de `PanelEvaluaciones`).
const { rol } = useRolEnProyecto(proyectoId)
const { esMiembro, puedeDirigir, puedeRevisar, soloLecturaPorAdministracion } = usePermisos(rol)

/** Sin revisor o sin socio las sub-fases no se pueden cerrar: se avisa en amarillo (2026-09-30). */
const miembros = useMiembros(proyectoId)
/** La sub-fase 4.3 del proyecto, para resumir sus riesgos en el panel. */
const fase43 = computed(() => indice.data.value?.flatMap((g) => g.fases).find((f) => f.codigo === '4.3')?.id ?? null)
const avisosEquipo = computed(() =>
  miembros.data.value ? avisosDelEquipo(faltantesDelEquipo(miembros.data.value.map((m) => m.rol))) : [],
)

/** Quien mira, si es del equipo y todavía no declaró su independencia (V71): se le pide, sin bloquear nada. */
const auth = useAuthStore()
const yo = computed(() => miembros.data.value?.find((m) => m.usuarioId === auth.usuario?.id) ?? null)
const independenciaPendiente = computed(() => !!yo.value && !yo.value.independenciaDeclaradaEn)
const declarandoIndependencia = ref(false)

/**
 * El progreso mide **contenido cargado** (sub-fases con estado != null), no
 * aprobación: un grupo puede estar al 100% y seguir teniendo fases en revisión.
 */
/** El índice viene agrupado por fase padre; la regla de borrado necesita las 12 sueltas. */
const todasLasFases = computed(() => indice.data.value?.flatMap((g) => g.fases))

/** El revisor avisa a los operativos lo que falta preparar (pedido de auditoría, 2026-09-30). */
const recordando = ref(false)

async function onRecordar() {
  recordando.value = true
  try {
    const r = await recordarPendientes(proyectoId.value)
    if (r.fasesPendientes.length === 0) {
      toastInfo('No hay sub-fases por preparar: no se avisó a nadie.', 'Sin pendientes')
    } else {
      toastExito(
        `Se avisó al equipo operativo (${r.avisados}) sobre ${r.fasesPendientes.join(', ')}.`,
        'Recordatorio enviado',
      )
    }
  } catch (e) {
    mostrarError(e)
  } finally {
    recordando.value = false
  }
}

/** Mis tareas pendientes por sub-fase (B5), para el número junto a cada una. */
const { porFase: tareasPorFase } = useConteoDeTareas()
</script>

<template>
  <div v-if="proyecto.isPending.value" class="flex justify-center py-12">
    <ProgressSpinner style="width: 2.5rem; height: 2.5rem" />
  </div>

  <ErrorDeCarga v-else-if="proyecto.isError.value" :consulta="proyecto">
    <Button
      size="small"
      text
      severity="secondary"
      label="Volver"
      @click="router.push({ name: 'proyectos' })"
    />
  </ErrorDeCarga>

  <template v-else-if="proyecto.data.value">
    <PageHeader :titulo="proyecto.data.value.nombre" :subtitulo="proyecto.data.value.razonSocial">
      <template #acciones>
        <Tag
          :value="ETIQUETA_ESTADO_PROYECTO[proyecto.data.value.estado]"
          :severity="SEVERIDAD_ESTADO_PROYECTO[proyecto.data.value.estado]"
        />
        <Button
          v-if="puedeDirigir"
          label="Recordar pendientes"
          icon="pi pi-bell"
          severity="secondary"
          outlined
          size="small"
          :loading="recordando"
          data-testid="recordar-pendientes"
          @click="onRecordar"
        />
        <EditarProyecto :proyecto="proyecto.data.value" />
      </template>
    </PageHeader>

    <AvisoSoloLectura v-if="soloLecturaPorAdministracion" contexto="proyecto" />

    <Message
      v-for="aviso in avisosEquipo"
      :key="aviso"
      severity="warn"
      :closable="false"
      class="mb-4"
      data-testid="aviso-equipo"
    >
      {{ aviso }} Se agrega o invita desde el panel del equipo.
    </Message>

    <!-- V71 (NIA 220): la propia declaración de independencia, mientras esté pendiente. -->
    <Message v-if="independenciaPendiente" severity="info" :closable="false" class="mb-4" data-testid="aviso-independencia">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>Todavía no declaraste tu independencia respecto de la entidad auditada en este proyecto.</span>
        <Button
          label="Declarar mi independencia"
          icon="pi pi-shield"
          size="small"
          data-testid="abrir-independencia"
          @click="declarandoIndependencia = true"
        />
      </div>
    </Message>
    <DialogoIndependencia
      v-model:visible="declarandoIndependencia"
      :proyecto-id="proyectoId"
      :razon-social="proyecto.data.value.razonSocial"
      :actual="yo"
    />

    <!--
      `min-w-0` en las dos columnas no es decorativo: un item de grid tiene
      `min-width: auto`, o sea que **no puede encoger por debajo del ancho
      mínimo de su contenido**. Sin esto, un correo largo en el panel de equipo
      estira la columna entera y la página termina desbordando en móvil (medido:
      153 px de más). El `truncate` de adentro no alcanza por sí solo, porque
      necesita que el contenedor tenga un ancho definido.
    -->
    <div class="grid gap-5 lg:grid-cols-3">
      <div class="lg:col-span-2 min-w-0 flex flex-col gap-5">
        <Card>
          <template #title><i class="titulo-icono pi pi-briefcase" aria-hidden="true" />Datos del encargo</template>
          <template #content>
            <!-- Cada dato con su ícono y el valor más marcado que la etiqueta (2026-10-02). -->
            <dl class="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm mt-2 datos-encargo">
              <div>
                <dt class="flex items-center gap-1.5 texto-secundario text-xs">
                  <i class="pi pi-calendar text-[0.8rem] text-primary-600 dark:text-primary-300" aria-hidden="true" />Inicio
                </dt>
                <dd class="font-medium">{{ formatearFecha(proyecto.data.value.fechaInicio) }}</dd>
              </div>
              <div>
                <dt class="flex items-center gap-1.5 texto-secundario text-xs">
                  <i class="pi pi-flag text-[0.8rem] text-primary-600 dark:text-primary-300" aria-hidden="true" />Fin
                </dt>
                <dd class="font-medium">{{ formatearFecha(proyecto.data.value.fechaFin) }}</dd>
              </div>
              <div>
                <dt class="flex items-center gap-1.5 texto-secundario text-xs">
                  <i class="pi pi-clock text-[0.8rem] text-primary-600 dark:text-primary-300" aria-hidden="true" />Horas presupuestadas
                </dt>
                <dd class="font-medium">{{ proyecto.data.value.horasPresupuestadas ?? '—' }}</dd>
              </div>
              <div>
                <dt class="flex items-center gap-1.5 texto-secundario text-xs">
                  <i class="pi pi-wallet text-[0.8rem] text-primary-600 dark:text-primary-300" aria-hidden="true" />Moneda
                </dt>
                <dd class="font-medium">
                  {{ ETIQUETA_MONEDA[proyecto.data.value.moneda] }}
                  ({{ proyecto.data.value.moneda }})
                </dd>
              </div>
              <!--
                `creadoEn` es un instante, no una fecha de calendario como las
                dos de arriba: `formatearFecha` lo pasa por la zona de Bolivia
                en vez de partir el string, que es lo que hace con un `LocalDate`.
              -->
              <div>
                <dt class="flex items-center gap-1.5 texto-secundario text-xs">
                  <i class="pi pi-calendar-plus text-[0.8rem] text-primary-600 dark:text-primary-300" aria-hidden="true" />Creado
                </dt>
                <dd class="font-medium" data-testid="creado-en">
                  {{ formatearFecha(proyecto.data.value.creadoEn) }}
                </dd>
              </div>
            </dl>
          </template>
        </Card>

        <Card>
          <template #title><i class="titulo-icono pi pi-sitemap" aria-hidden="true" />Fases de la planificación</template>
          <template #content>
            <EsqueletoLista v-if="indice.isPending.value" :filas="5" :con-avatar="false" />

            <ErrorDeCarga v-else-if="indice.isError.value" :consulta="indice" />

            <div v-else class="flex flex-col gap-6 mt-1">
              <!-- El avance del proyecto de un vistazo (2026-10-02). -->
              <AnilloAvance
                v-if="todasLasFases?.length"
                :fases="todasLasFases"
                class="border-b border-surface-200 pb-5 dark:border-surface-800"
              />
              <section v-for="grupo in indice.data.value" :key="grupo.fasePadre">
                <div class="flex items-center justify-between gap-3 mb-2">
                  <!--
                    El número de la fase va en un cuadro (2026-10-02); para el lector de pantalla y para quien copie el
                    texto sigue diciendo «1. Conocimiento…»: el número del cuadro sale del CSS (`.numero-fase`).
                  -->
                  <h3 class="flex items-center gap-2.5 text-sm font-semibold text-surface-900 dark:text-surface-0">
                    <span class="numero-fase" :data-numero="grupo.fasePadre" aria-hidden="true" />
                    <span><span class="sr-only">{{ grupo.fasePadre }}. </span>{{ grupo.nombreFasePadre }}</span>
                  </h3>
                  <span class="text-xs texto-secundario shrink-0">
                    {{ grupo.progresoPorcentaje }}% iniciado
                  </span>
                </div>

                <ProgressBar
                  :value="grupo.progresoPorcentaje"
                  :show-value="false"
                  style="height: 6px"
                  class="progreso-fase mb-3"
                />

                <ul class="flex flex-col divide-y divide-surface-200 dark:divide-surface-800">
                  <li v-for="fase in grupo.fases" :key="fase.id">
                    <!--
                      Enlace de verdad, no un `<li>` con `@click`: entrar a una
                      sub-fase es la navegación principal del proyecto, y siendo
                      un `<a>` funciona con teclado, se anuncia como enlace y se
                      puede abrir en otra pestaña para comparar dos sub-fases.
                    -->
                    <RouterLink
                      :to="{ name: 'fase', params: { id: props.id, faseId: fase.id } }"
                      class="flex items-center justify-between gap-3 py-2.5 transition-colors duration-150 hover:bg-surface-50 dark:hover:bg-surface-800/50 -mx-2 px-2 rounded no-underline text-inherit"
                    >
                      <div class="min-w-0 flex items-center gap-2">
                        <span
                          class="shrink-0 rounded-md bg-surface-100 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-surface-700 dark:bg-surface-800 dark:text-surface-200"
                        >
                          {{ fase.codigo }}
                        </span>
                        <span class="text-sm truncate">{{ fase.nombre }}</span>
                        <i
                          v-if="sinImplementar(fase.codigo)"
                          class="pi pi-clock text-xs texto-secundario shrink-0"
                          v-tooltip.top="'Pantalla pendiente de construir'"
                        />
                      </div>
                      <div class="flex items-center gap-2 shrink-0">
                        <EtiquetaTareas v-if="tareasPorFase.get(fase.id)" :conteo="tareasPorFase.get(fase.id)!" corta />
                        <EstadoFaseTag :estado="fase.estado" />
                        <i class="pi pi-chevron-right text-xs texto-secundario" />
                      </div>
                    </RouterLink>
                  </li>
                </ul>
              </section>
            </div>
          </template>
        </Card>

        <PanelHallazgos v-if="esMiembro" :proyecto-id="proyectoId" :puede-editar="esMiembro" :puede-revisar="puedeRevisar" />

        <!-- El panel del proyecto y los riesgos de la 4.3 en números (B3), debajo de los hallazgos (pedido del autor). -->
        <PanelProyecto
          v-if="indice.data.value && miembros.data.value"
          :proyecto-id="proyectoId"
          :indice="indice.data.value"
          :miembros="miembros.data.value"
        />
        <TarjetaRiesgos v-if="fase43" :fase-id="fase43" titulo="Riesgos de la 4.3" />
      </div>

      <div class="lg:col-span-1 min-w-0 flex flex-col gap-5">
        <PanelEquipo :proyecto-id="proyectoId" />
        <!-- Lo último que pasó en el proyecto (bitácora del proyecto, V59), con el enlace a la pantalla completa. -->
        <ActividadReciente :proyecto-id="proyectoId" />
        <PanelEvaluaciones v-if="puedeDirigir" :proyecto-id="proyectoId" />
      </div>
    </div>

    <BorrarProyecto
      :proyecto-id="proyectoId"
      :nombre="proyecto.data.value.nombre"
      :fases="todasLasFases"
    />
  </template>
</template>
