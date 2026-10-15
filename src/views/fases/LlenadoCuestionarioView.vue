<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Card from 'primevue/card'
import Message from 'primevue/message'
import SelectButton from 'primevue/selectbutton'
import Textarea from 'primevue/textarea'
import PageHeader from '@/components/PageHeader.vue'
import AvisoSoloLectura from '@/components/AvisoSoloLectura.vue'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import EsqueletoLista from '@/components/esqueleto/EsqueletoLista.vue'
import { descargarLlenado, type PreguntaCuestionario, type RespuestaCuestionario } from '@/api/preguntasCuestionario'
import { useCiclos } from '@/composables/useCiclos'
import { useFase } from '@/composables/useFases'
import { usePermisos } from '@/composables/usePermisos'
import {
  useGuardarObservacion,
  useLlenado,
  usePreguntasCuestionario,
  useResponder,
  useSeccionesCuestionario,
} from '@/composables/usePreguntasCuestionario'
import { useRolEnProyecto } from '@/composables/useProyectos'
import {
  armarCuestionario,
  avanceDelLlenado,
  destinosDelLlenado,
  esAprobada,
  OPCIONES_RESPUESTA,
  textoAvance,
  type GrupoCuestionario,
} from '@/lib/cuestionario'
import { esConflictoDeEdicion, mostrarError } from '@/lib/errores'
import { contenidoBloqueado } from '@/lib/fases'
import { formatearFechaHora } from '@/lib/fecha'
import { toastAdvertencia } from '@/lib/toast'
import { MAX_TEXTO_LARGO } from '@/schemas/limites'

/**
 * El llenado del cuestionario de control interno de la 3.1 (pedido P7 de la presentación del 2026-10-13, backend V62).
 *
 * Cada pregunta **aprobada** se responde Sí, No o No aplica, en el orden del cuestionario (secciones y numeración de
 * `armarCuestionario`, que cuenta solo las aprobadas: el número puede no coincidir con el de la lista de la 3.1, y la
 * pantalla lo dice). Cada grupo cierra con sus observaciones. Todo se guarda solo: la respuesta al elegirla, las
 * observaciones al dejar el campo o tras una pausa. Se descarga en Word, todo o solo el ciclo que se ve.
 *
 * Es contenido de la 3.1: con la sub-fase revisada o aprobada, o para el administrador que solo mira, se lee y no se
 * escribe. Las respuestas son radios nativos dentro de un `fieldset` por pregunta: las flechas del teclado ya funcionan.
 */
const props = defineProps<{ id: string; faseId: string }>()

const route = useRoute()
const router = useRouter()
const proyectoId = computed(() => Number(props.id))
const faseId = computed(() => Number(props.faseId))

const fase = useFase(faseId)
const { rol } = useRolEnProyecto(proyectoId)
const permisos = usePermisos(rol)
const esCuestionario = computed(() => fase.data.value?.codigo === '3.1')
const preguntas = usePreguntasCuestionario(faseId, esCuestionario)
const secciones = useSeccionesCuestionario(faseId, esCuestionario)
const llenado = useLlenado(faseId, esCuestionario)
const ciclos = useCiclos(proyectoId)
const responder = useResponder(faseId)
const guardarObservacion = useGuardarObservacion(faseId)

const bloqueado = computed(
  () => contenidoBloqueado(fase.data.value?.estado ?? null) || permisos.soloLecturaPorAdministracion.value,
)
const cargando = computed(
  () =>
    fase.isPending.value ||
    (esCuestionario.value && (preguntas.isPending.value || secciones.isPending.value || llenado.isPending.value)),
)
const consultaConError = computed(() =>
  [fase, preguntas, secciones, llenado].find((c) => c.isError.value) ?? null,
)

// --- Qué ciclo se llena --------------------------------------------------------------------------------------------

const destinos = computed(() => destinosDelLlenado(preguntas.data.value ?? [], ciclos.data.value ?? []))
/** El ciclo va en la dirección (`?ciclo=12`, o `?ciclo=sin` para las sin ciclo), para volver al mismo. */
const SIN_CICLO = 'sin'
const claveDe = (cicloId: number | null) => (cicloId == null ? SIN_CICLO : String(cicloId))
const elegido = computed<string | null>({
  get: () => {
    const pedido = typeof route.query.ciclo === 'string' ? route.query.ciclo : null
    if (pedido && destinos.value.some((d) => claveDe(d.cicloId) === pedido)) return pedido
    return destinos.value.length ? claveDe(destinos.value[0]!.cicloId) : null
  },
  set: (clave) => {
    if (clave) void router.replace({ query: { ...route.query, ciclo: clave } })
  },
})
const cicloId = computed(() => (elegido.value == null || elegido.value === SIN_CICLO ? null : Number(elegido.value)))
const destino = computed(() => destinos.value.find((d) => claveDe(d.cicloId) === elegido.value) ?? null)

const respuestas = computed(() => llenado.data.value?.respuestas ?? [])
const respuestaDe = computed(() => new Map(respuestas.value.map((r) => [r.preguntaId, r])))

function gruposDe(c: number | null): GrupoCuestionario[] {
  const delCiclo = (preguntas.data.value ?? []).filter((p) => p.cicloId === c)
  const seccionesDelCiclo = (secciones.data.value ?? []).filter((s) => s.cicloId === c)
  return armarCuestionario(delCiclo, seccionesDelCiclo, esAprobada).filter((g) => g.preguntas.length)
}
const grupos = computed(() => gruposDe(cicloId.value))
const conSecciones = computed(() => grupos.value.some((g) => g.seccion))
const avance = computed(() => avanceDelLlenado(grupos.value, respuestas.value))
const opcionesDestino = computed(() =>
  destinos.value.map((d) => {
    const a = avanceDelLlenado(gruposDe(d.cicloId), respuestas.value)
    return { valor: claveDe(d.cicloId), etiqueta: `${d.nombre} · ${a.respondidas}/${a.total}` }
  }),
)

// --- Responder -----------------------------------------------------------------------------------------------------

function elegir(p: PreguntaCuestionario, respuesta: RespuestaCuestionario | null) {
  if (bloqueado.value) return
  responder.mutate({ preguntaId: p.id, respuesta }, { onError: (e) => mostrarError(e) })
}

function quien(p: PreguntaCuestionario) {
  const r = respuestaDe.value.get(p.id)
  if (!r?.respuesta || !r.respondidoPorNombre) return null
  return `Respondida por ${r.respondidoPorNombre} · ${formatearFechaHora(r.respondidoEn)}`
}

// --- Observaciones -------------------------------------------------------------------------------------------------

/** Una por grupo: la clave junta el ciclo y la sección. */
const claveGrupo = (c: number | null, seccionId: number | null) => `${c ?? SIN_CICLO}|${seccionId ?? 'sin'}`
type EstadoObservacion = 'guardada' | 'sin-guardar' | 'guardando' | 'error'
const borradores = reactive(new Map<string, { texto: string; estado: EstadoObservacion }>())

function guardadaDe(c: number | null, seccionId: number | null) {
  return (llenado.data.value?.observaciones ?? []).find((o) => o.cicloId === c && o.seccionId === seccionId) ?? null
}

/** El texto que se ve: el borrador si se está escribiendo, si no lo guardado. */
function textoObservacion(g: GrupoCuestionario) {
  const clave = claveGrupo(cicloId.value, g.seccion?.id ?? null)
  return borradores.get(clave)?.texto ?? guardadaDe(cicloId.value, g.seccion?.id ?? null)?.texto ?? ''
}

function estadoObservacion(g: GrupoCuestionario): EstadoObservacion {
  return borradores.get(claveGrupo(cicloId.value, g.seccion?.id ?? null))?.estado ?? 'guardada'
}

const temporizadores = new Map<string, ReturnType<typeof setTimeout>>()

function escribir(g: GrupoCuestionario, texto: string) {
  const c = cicloId.value
  const seccionId = g.seccion?.id ?? null
  const clave = claveGrupo(c, seccionId)
  borradores.set(clave, { texto, estado: 'sin-guardar' })
  clearTimeout(temporizadores.get(clave))
  temporizadores.set(clave, setTimeout(() => void guardar(c, seccionId), 1500))
}

/** Al dejar el campo, o tras una pausa al escribir. Un 409 trae lo que guardó otra persona. */
async function guardar(c: number | null, seccionId: number | null) {
  const clave = claveGrupo(c, seccionId)
  clearTimeout(temporizadores.get(clave))
  const borrador = borradores.get(clave)
  if (!borrador || borrador.estado === 'guardando' || borrador.estado === 'guardada') return
  const texto = borrador.texto
  borradores.set(clave, { texto, estado: 'guardando' })
  try {
    await guardarObservacion.mutateAsync({ cicloId: c, seccionId, texto, version: guardadaDe(c, seccionId)?.version ?? null })
    // Si se siguió escribiendo mientras se guardaba, queda pendiente lo nuevo.
    const ahora = borradores.get(clave)
    if (ahora?.texto === texto) borradores.delete(clave)
    else if (ahora) borradores.set(clave, { texto: ahora.texto, estado: 'sin-guardar' })
  } catch (e) {
    if (esConflictoDeEdicion(e)) {
      borradores.delete(clave)
      toastAdvertencia('Otra persona cambió estas observaciones: se volvieron a cargar. Revísalas y vuelve a escribir.', 'Conflicto de edición')
      void llenado.refetch()
      return
    }
    borradores.set(clave, { texto, estado: 'error' })
    mostrarError(e)
  }
}

onBeforeUnmount(() => {
  for (const t of temporizadores.values()) clearTimeout(t)
})
// Al cambiar de ciclo, lo que quedó escrito se guarda.
watch(cicloId, (_, anterior) => {
  for (const [clave, b] of borradores) {
    if (b.estado !== 'sin-guardar' || !clave.startsWith(`${anterior ?? SIN_CICLO}|`)) continue
    const seccion = clave.split('|')[1]
    void guardar(anterior ?? null, seccion === 'sin' ? null : Number(seccion))
  }
})

const TEXTO_ESTADO: Record<EstadoObservacion, string> = {
  guardada: 'Guardadas',
  'sin-guardar': 'Sin guardar',
  guardando: 'Guardando…',
  error: 'No se pudieron guardar',
}

/** Un campo vacío que nadie tocó no dice «Guardadas»: no hay nada guardado. */
function textoEstado(g: GrupoCuestionario) {
  const estado = estadoObservacion(g)
  return estado === 'guardada' && !textoObservacion(g) ? '' : TEXTO_ESTADO[estado]
}

// --- Descargar -----------------------------------------------------------------------------------------------------

const descargando = ref<'todo' | 'ciclo' | null>(null)
async function descargar(que: 'todo' | 'ciclo') {
  descargando.value = que
  try {
    await descargarLlenado(faseId.value, que === 'ciclo' && cicloId.value != null ? cicloId.value : undefined)
  } catch (e) {
    mostrarError(e)
  } finally {
    descargando.value = null
  }
}

const volver = () => router.push({ name: 'fase', params: { id: props.id, faseId: props.faseId } })
</script>

<template>
  <Button
    text
    size="small"
    severity="secondary"
    icon="pi pi-arrow-left"
    label="Volver a la 3.1"
    class="-ml-2 mb-2"
    @click="volver"
  />
  <PageHeader titulo="Llenar el cuestionario" subtitulo="3.1 · Cuestionarios de control interno" />

  <EsqueletoLista v-if="cargando" :filas="4" />

  <ErrorDeCarga
    v-else-if="consultaConError"
    :consulta="consultaConError"
    mensaje="No se pudo cargar el cuestionario."
  />

  <Message v-else-if="!esCuestionario" severity="warn" :closable="false">
    El llenado es del cuestionario de la sub-fase 3.1.
  </Message>

  <EstadoVacio
    v-else-if="!destinos.length"
    icono="pi pi-list-check"
    titulo="Todavía no hay preguntas aprobadas"
    detalle="Se llenan las preguntas que un gerente, un supervisor o el socio aprobaron en la 3.1."
  />

  <template v-else>
    <AvisoSoloLectura v-if="permisos.soloLecturaPorAdministracion.value" contexto="fase" />
    <Message v-else-if="bloqueado" severity="info" :closable="false" class="mb-3">
      La 3.1 está {{ fase.data.value?.estado === 'APROBADO' ? 'aprobada' : 'revisada' }}: el cuestionario se lee, no se
      cambia.
    </Message>

    <div class="llenado-barra" data-testid="barra-llenado">
      <div class="flex min-w-0 flex-col gap-1.5">
        <span id="elegir-ciclo" class="text-xs font-medium uppercase tracking-wide texto-secundario">Ciclo</span>
        <SelectButton
          v-model="elegido"
          :options="opcionesDestino"
          option-label="etiqueta"
          option-value="valor"
          :allow-empty="false"
          aria-labelledby="elegir-ciclo"
          data-testid="elegir-ciclo"
        />
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <Button
          v-if="cicloId != null"
          label="Descargar este ciclo"
          icon="pi pi-file-word"
          size="small"
          outlined
          :loading="descargando === 'ciclo'"
          data-testid="descargar-ciclo"
          @click="descargar('ciclo')"
        />
        <Button
          label="Descargar todo"
          icon="pi pi-download"
          size="small"
          :loading="descargando === 'todo'"
          data-testid="descargar-todo"
          @click="descargar('todo')"
        />
      </div>
    </div>

    <Card class="mt-4">
      <template #title>
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <span><i class="titulo-icono pi pi-list-check" aria-hidden="true" />{{ destino?.nombre }}</span>
          <span class="text-sm font-normal texto-secundario" data-testid="avance-llenado">{{ textoAvance(avance) }}</span>
        </div>
      </template>
      <template #content>
        <div
          class="avance-llenado"
          role="progressbar"
          :aria-valuenow="avance.respondidas"
          aria-valuemin="0"
          :aria-valuemax="avance.total"
          :aria-label="`Preguntas respondidas de ${destino?.nombre}`"
        >
          <span :style="{ width: `${avance.total ? (avance.respondidas / avance.total) * 100 : 0}%` }" />
        </div>
        <p class="mt-2 text-xs texto-secundario">
          Solo las preguntas aprobadas, en el orden del cuestionario: el número puede no coincidir con el de la lista de
          la 3.1, que cuenta también las pendientes.
        </p>

        <section
          v-for="g in grupos"
          :key="g.seccion?.id ?? 'sin-seccion'"
          class="grupo-llenado"
          :aria-labelledby="conSecciones ? `grupo-${g.seccion?.id ?? 'sin'}` : undefined"
          :data-testid="g.seccion ? `llenado-seccion-${g.seccion.id}` : 'llenado-sin-seccion'"
        >
          <h3 v-if="conSecciones" :id="`grupo-${g.seccion?.id ?? 'sin'}`" class="grupo-llenado-titulo">
            <i :class="g.seccion ? 'pi pi-folder' : 'pi pi-inbox'" aria-hidden="true" />
            {{ g.seccion ? g.seccion.nombre : 'Sin sección' }}
          </h3>

          <fieldset
            v-for="{ pregunta: p, numero } in g.preguntas"
            :key="p.id"
            class="llenado-pregunta"
            :class="{ respondida: !!respuestaDe.get(p.id)?.respuesta }"
            :disabled="bloqueado"
            :data-testid="`llenado-${p.id}`"
          >
            <legend class="llenado-enunciado">
              <span class="pregunta-numero" aria-hidden="true">{{ numero }}</span>
              <span class="sr-only">Pregunta {{ numero }}: </span>{{ p.texto }}
            </legend>
            <div class="llenado-opciones">
              <label
                v-for="op in OPCIONES_RESPUESTA"
                :key="op.valor"
                class="llenado-opcion"
                :class="[`opcion-${op.valor}`, { marcada: respuestaDe.get(p.id)?.respuesta === op.valor }]"
                :for="`respuesta-${p.id}-${op.valor}`"
              >
                <input
                  :id="`respuesta-${p.id}-${op.valor}`"
                  type="radio"
                  :name="`respuesta-${p.id}`"
                  :value="op.valor"
                  :checked="respuestaDe.get(p.id)?.respuesta === op.valor"
                  :disabled="bloqueado"
                  @change="elegir(p, op.valor)"
                />
                {{ op.etiqueta }}
              </label>
              <Button
                v-if="!bloqueado && respuestaDe.get(p.id)?.respuesta"
                label="Borrar respuesta"
                text
                size="small"
                severity="secondary"
                :aria-label="`Borrar la respuesta de la pregunta ${numero}`"
                @click="elegir(p, null)"
              />
            </div>
            <p v-if="quien(p)" class="text-xs texto-secundario">{{ quien(p) }}</p>
          </fieldset>

          <div class="llenado-observaciones">
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <label :for="`observaciones-${g.seccion?.id ?? 'sin'}`" class="text-sm font-semibold">
                Observaciones{{ g.seccion ? ` de ${g.seccion.nombre}` : conSecciones ? ' (sin sección)' : '' }}
              </label>
              <span
                v-if="!bloqueado"
                class="text-xs"
                :class="estadoObservacion(g) === 'error' ? 'estado-observacion-error' : 'texto-secundario'"
                aria-live="polite"
                :data-testid="`estado-observaciones-${g.seccion?.id ?? 'sin'}`"
              >
                {{ textoEstado(g) }}
              </span>
            </div>
            <Textarea
              :id="`observaciones-${g.seccion?.id ?? 'sin'}`"
              :model-value="textoObservacion(g)"
              rows="2"
              auto-resize
              fluid
              :maxlength="MAX_TEXTO_LARGO"
              :disabled="bloqueado"
              placeholder="Lo que se observó al responder esta parte"
              @update:model-value="escribir(g, $event ?? '')"
              @blur="guardar(cicloId, g.seccion?.id ?? null)"
            />
          </div>
        </section>
      </template>
    </Card>
  </template>
</template>
