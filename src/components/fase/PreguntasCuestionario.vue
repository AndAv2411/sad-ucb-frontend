<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import Textarea from 'primevue/textarea'
import { useConfirm } from 'primevue/useconfirm'
import { useQueryClient } from '@tanstack/vue-query'
import {
  CLAVE_PREGUNTAS,
  useAprobarPregunta,
  useBorrarPregunta,
  useBorrarSeccion,
  useCrearPregunta,
  useCrearSeccion,
  useEditarPregunta,
  useOrdenarCiclo,
  useRechazarPregunta,
  useRenombrarSeccion,
  useSeccionesCuestionario,
} from '@/composables/usePreguntasCuestionario'
import SugerenciasPreguntaIa from '@/components/fase/SugerenciasPreguntaIa.vue'
import { consultaIa, hayConsultando } from '@/lib/consultasIa'
import { iaHabilitada } from '@/lib/ia'
import {
  armarCuestionario,
  clavePreguntasIa,
  disposicionDe,
  prefijoPreguntasIa,
  moverPregunta,
  moverSeccion,
  moverUnPaso,
  pedidoDeOrden,
  resumirPreguntas,
  textoResumen,
  type Disposicion,
  type GrupoCuestionario,
} from '@/lib/cuestionario'
import { mostrarError } from '@/lib/errores'
import { formatearFecha, formatearFechaHora } from '@/lib/fecha'
import { inicialesDe } from '@/lib/notificaciones'
import { toastExito } from '@/lib/toast'
import { MAX_TEXTO_LARGO } from '@/schemas/limites'
import type { EstadoPregunta, PreguntaCuestionario, SeccionCuestionario } from '@/api/preguntasCuestionario'

/**
 * Las preguntas del cuestionario de control interno de un ciclo, en la 3.1 (B4 del Dr. Mendoza, backend V48).
 *
 * Cualquier miembro las escribe, edita y borra; gerente, supervisor o socio las aprueban o las rechazan con un motivo
 * (sin Sí / No / No aplica: se revisa la pregunta). Editar el texto de una ya revisada la devuelve a «Pendiente»: lo hace
 * el backend, y acá se avisa antes de guardar. Una rechazada muestra su motivo a quien la corrige.
 *
 * **Orden y secciones** (V61, pedidos P3 y P4 de la presentación del 2026-10-13): las preguntas se agrupan en secciones
 * del ciclo —primero las sin sección— y llevan un número corrido en todo el ciclo, que sale del orden
 * (`armarCuestionario`) y se recalcula solo. Se reordenan arrastrándolas por su asa o, con el teclado, con las flechas
 * sobre el asa; al pasar el borde de un grupo, pasan al vecino. Mover no es editar: no cambia el estado ni la revisión.
 * Las secciones se crean, renombran, mueven y borran acá; borrar una deja sus preguntas sin sección.
 *
 * Con `ciclo: null`, son las preguntas **sin ciclo** (V58): su sección aparte, con lo mismo. El botón «Desde el banco»
 * le pide al padre que abra el popup del banco con este destino.
 *
 * Va dentro del bloque de cada ciclo de `EvidenciasPorCiclo`, encima de los archivos, que se mantienen. Las preguntas
 * llegan del padre; las secciones se piden acá, con una sola consulta compartida por todos los ciclos de la sub-fase.
 */
const props = defineProps<{
  faseId: number
  /** `null`: las preguntas sin ciclo (V58). */
  ciclo: { id: number; nombre: string } | null
  preguntas: PreguntaCuestionario[]
  /** Sub-fase revisada o aprobada, o administrador mirando: nada se escribe, se ordena ni se revisa. */
  bloqueado?: boolean
  /** Gerente, supervisor o socio. */
  puedeRevisar?: boolean
}>()

const confirm = useConfirm()
const qc = useQueryClient()
const crear = useCrearPregunta(() => props.faseId)
const editar = useEditarPregunta(() => props.faseId)
const borrar = useBorrarPregunta(() => props.faseId)
const aprobar = useAprobarPregunta(() => props.faseId)
const rechazar = useRechazarPregunta(() => props.faseId)
const secciones = useSeccionesCuestionario(() => props.faseId)
const crearSeccion = useCrearSeccion(() => props.faseId)
const renombrarSeccion = useRenombrarSeccion(() => props.faseId)
const borrarSeccion = useBorrarSeccion(() => props.faseId)
const ordenar = useOrdenarCiclo(() => props.faseId)

const cicloId = computed(() => props.ciclo?.id ?? null)
const seccionesDelCiclo = computed<SeccionCuestionario[]>(() =>
  (secciones.data.value ?? []).filter((s) => s.cicloId === cicloId.value),
)
const grupos = computed(() => armarCuestionario(props.preguntas, seccionesDelCiclo.value))
/** El grupo de sin sección se muestra si tiene preguntas o si todavía no hay secciones (es donde caen las nuevas). */
const gruposVisibles = computed(() =>
  grupos.value.filter((g) => g.seccion || g.preguntas.length || !seccionesDelCiclo.value.length),
)
const numeroDe = computed(() => {
  const mapa = new Map<number, number>()
  for (const g of grupos.value) for (const i of g.preguntas) mapa.set(i.pregunta.id, i.numero)
  return mapa
})

const resumen = computed(() => textoResumen(resumirPreguntas(props.preguntas)))

// El llenado de este ciclo (V62, P7), si tiene preguntas aprobadas: la pantalla vive bajo la misma ruta de la sub-fase.
const ruta = useRoute()
const router = useRouter()
const hayAprobadas = computed(() => props.preguntas.some((p) => p.estado === 'APROBADA'))
function abrirLlenado() {
  void router.push({
    name: 'llenado-cuestionario',
    params: { id: ruta.params.id, faseId: props.faseId },
    query: { ciclo: props.ciclo ? String(props.ciclo.id) : 'sin' },
  })
}
const revisa = computed(() => props.puedeRevisar && !props.bloqueado)

const ESTADO: Record<EstadoPregunta, { texto: string; icono: string; severidad: string }> = {
  PENDIENTE: { texto: 'Pendiente', icono: 'pi pi-clock', severidad: 'secondary' },
  APROBADA: { texto: 'Aprobada', icono: 'pi pi-check-circle', severidad: 'success' },
  RECHAZADA: { texto: 'Rechazada', icono: 'pi pi-times-circle', severidad: 'danger' },
}

/**
 * La revisión queda a nombre de quien la dio, como las firmas de la sub-fase (pedido del autor, 2026-10-05: que se vea
 * bien quién aprobó y quién rechazó). `null` en una pendiente.
 */
function revision(p: PreguntaCuestionario) {
  if (p.estado === 'PENDIENTE' || !p.revisadoPorNombre) return null
  return {
    nombre: p.revisadoPorNombre,
    iniciales: inicialesDe(p.revisadoPorNombre),
    verbo: p.estado === 'APROBADA' ? 'Aprobada' : 'Rechazada',
    icono: p.estado === 'APROBADA' ? 'pi pi-verified' : 'pi pi-times-circle',
    cuando: formatearFechaHora(p.revisadoEn),
  }
}

/** Un 409 «Conflicto de edición» deja la lista vieja: se vuelve a pedir para tener las versiones de ahora. */
function fallo(e: unknown) {
  mostrarError(e)
  void qc.invalidateQueries({ queryKey: [...CLAVE_PREGUNTAS, props.faseId] })
}

// --- Agregar ---------------------------------------------------------------

const nueva = ref('')
/** En qué sección entra la pregunta nueva: `null`, sin sección. */
const seccionNueva = ref<number | null>(null)
/** PrimeVue no muestra una opción de valor `null`: «Sin sección» lleva una clave propia en el desplegable. */
const SIN_SECCION = 'sin-seccion'
const opcionesSeccion = computed(() => [
  { valor: SIN_SECCION, etiqueta: 'Sin sección' },
  ...seccionesDelCiclo.value.map((s) => ({ valor: s.id, etiqueta: s.nombre })),
])
const seccionElegida = computed<number | typeof SIN_SECCION>({
  get: () => seccionNueva.value ?? SIN_SECCION,
  set: (valor) => {
    seccionNueva.value = valor === SIN_SECCION ? null : valor
  },
})
// Si la sección elegida se borra, la próxima pregunta vuelve a ir sin sección.
watch(seccionesDelCiclo, (lista) => {
  if (seccionNueva.value != null && !lista.some((s) => s.id === seccionNueva.value)) seccionNueva.value = null
})
/** El popup del banco de preguntas (V57). */
const emit = defineEmits<{ 'abrir-banco': [cicloId: number | null] }>()

// --- Sugerencias de la IA (V74) ----------------------------------------------------------------------------------

/** Con la IA apagada en este despliegue, el botón no aparece. */
const conIa = iaHabilitada()
const sugerenciasAbiertas = ref(false)
/** El diálogo se monta la primera vez que se abre: no hace falta uno oculto por cada ciclo. */
const sugerenciasMontadas = ref(false)
function abrirSugerencias() {
  sugerenciasMontadas.value = true
  sugerenciasAbiertas.value = true
}
/** La consulta sigue aunque se cierre el diálogo: el botón lo dice. */
const consultandoIa = computed(() => consultaIa(clavePreguntasIa(props.faseId, cicloId.value)).consultando)
/** El backend admite una consulta de preguntas a la vez por sub-fase: mientras otro ciclo consulta, este espera. */
const otroCicloConsultando = computed(() => !consultandoIa.value && hayConsultando(prefijoPreguntasIa(props.faseId)))

/** Para los ids y los textos: el ciclo, o «sin ciclo». */
const clave = computed(() => props.ciclo?.id ?? 'sin-ciclo')
const deDonde = computed(() => (props.ciclo ? `de ${props.ciclo.nombre}` : 'sin ciclo'))

async function agregar() {
  const texto = nueva.value.trim()
  if (!texto || crear.isPending.value) return
  try {
    await crear.mutateAsync({ cicloId: cicloId.value, texto, seccionId: seccionNueva.value })
    nueva.value = ''
  } catch (e) {
    fallo(e)
  }
}

// --- Editar ----------------------------------------------------------------

const enEdicion = ref<number | null>(null)
const textoEdicion = ref('')

async function abrirEdicion(p: PreguntaCuestionario) {
  enEdicion.value = p.id
  textoEdicion.value = p.texto
  await nextTick()
  document.getElementById(`editar-pregunta-${p.id}`)?.focus()
}

async function guardarEdicion(p: PreguntaCuestionario) {
  const texto = textoEdicion.value.trim()
  if (!texto) return
  try {
    await editar.mutateAsync({ id: p.id, texto, version: p.version })
    enEdicion.value = null
  } catch (e) {
    fallo(e)
  }
}

function confirmarBorrado(p: PreguntaCuestionario, numero: number) {
  confirm.require({
    header: 'Eliminar pregunta',
    message: `Se elimina la pregunta ${numero} ${props.ciclo ? `del ciclo «${props.ciclo.nombre}»` : 'sin ciclo'}${p.estado === 'PENDIENTE' ? '' : ', con su revisión'}.`,
    icon: 'pi pi-exclamation-triangle',
    acceptProps: { label: 'Eliminar', severity: 'danger' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await borrar.mutateAsync(p.id)
        toastExito('Pregunta eliminada.')
      } catch (e) {
        fallo(e)
      }
    },
  })
}

// --- Revisar ---------------------------------------------------------------

/** La última revisada, para que su sello «rebote» una vez: solo después de revisar, no al cargar la lista. */
const recienRevisada = ref<number | null>(null)

async function onAprobar(p: PreguntaCuestionario) {
  try {
    await aprobar.mutateAsync({ id: p.id, version: p.version })
    recienRevisada.value = p.id
  } catch (e) {
    fallo(e)
  }
}

const aRechazar = ref<PreguntaCuestionario | null>(null)
const motivo = ref('')
const errorMotivo = ref('')
const dialogoRechazo = computed({
  get: () => aRechazar.value !== null,
  set: (abierto) => {
    if (!abierto) aRechazar.value = null
  },
})

function abrirRechazo(p: PreguntaCuestionario) {
  aRechazar.value = p
  motivo.value = ''
  errorMotivo.value = ''
}

async function confirmarRechazo() {
  const p = aRechazar.value
  if (!p) return
  const texto = motivo.value.trim()
  if (!texto) {
    errorMotivo.value = 'Escribe por qué se rechaza la pregunta.'
    return
  }
  try {
    await rechazar.mutateAsync({ id: p.id, motivo: texto, version: p.version })
    recienRevisada.value = p.id
    aRechazar.value = null
  } catch (e) {
    fallo(e)
  }
}

// --- Ordenar (V61, P3) -------------------------------------------------------

/** Lo que se anuncia a los lectores de pantalla después de mover algo. */
const anuncio = ref('')
/** La pregunta movida con el teclado, para devolverle el foco a su asa cuando la lista se vuelva a dibujar. */
const focoPendiente = ref<number | null>(null)

function guardarOrden(d: Disposicion) {
  const antes = JSON.stringify(disposicionDe(grupos.value))
  if (JSON.stringify(d) === antes) return
  ordenar.mutate(pedidoDeOrden(cicloId.value, d), { onError: fallo })
}

function nombreDelGrupo(seccionId: number | null) {
  return seccionesDelCiclo.value.find((s) => s.id === seccionId)?.nombre ?? null
}

/** Con el teclado, un lugar arriba o abajo; al pasar el borde de un grupo, al grupo vecino. */
function paso(p: PreguntaCuestionario, direccion: -1 | 1) {
  const d = moverUnPaso(disposicionDe(grupos.value), p.id, direccion)
  if (!d) {
    anuncio.value = direccion === -1 ? 'Ya es la primera pregunta.' : 'Ya es la última pregunta.'
    return
  }
  focoPendiente.value = p.id
  guardarOrden(d)
}

const raiz = ref<HTMLElement | null>(null)

watch(grupos, async (lista) => {
  const id = focoPendiente.value
  if (id == null) return
  const grupo = lista.find((g) => g.preguntas.some((i) => i.pregunta.id === id))
  if (!grupo) return
  focoPendiente.value = null
  const seccion = grupo.seccion?.nombre
  anuncio.value = `Pregunta movida al lugar ${numeroDe.value.get(id)}${seccion ? `, en la sección ${seccion}` : ', sin sección'}.`
  await nextTick()
  // Se busca en el grupo donde quedó: si cambió de sección, la copia que sale del grupo anterior sigue un momento en
  // el DOM, y enfocarla perdería el foco al desaparecer.
  const enGrupo = grupo.seccion ? `seccion-${grupo.seccion.id}` : 'sin-seccion'
  raiz.value?.querySelector<HTMLElement>(`[data-testid="${enGrupo}"] [data-testid="mover-${id}"]`)?.focus()
})

// Arrastrar y soltar (HTML nativo, sin librerías): se arrastra desde el asa, que es lo arrastrable. El navegador decide
// qué se arrastra al presionar el botón, así que no puede depender de un cambio de estado en ese mismo momento.
const arrastrando = ref<number | null>(null)
/** Dónde caería: la pregunta junto a la que va (y de qué lado) o, sobre un grupo vacío, ese grupo. */
const marca = ref<{ preguntaId: number; lado: 'antes' | 'despues' } | { grupo: number | null } | null>(null)
const destino = ref<{ seccionId: number | null; indice: number } | null>(null)

function empezar(evento: DragEvent, p: PreguntaCuestionario) {
  arrastrando.value = p.id
  const datos = evento.dataTransfer
  if (!datos) return
  datos.setData('text/plain', String(p.id))
  datos.effectAllowed = 'move'
  // Lo que se ve al arrastrar es la tarjeta, no solo el asa.
  const tarjeta = (evento.currentTarget as HTMLElement | null)?.closest('li')
  if (tarjeta) datos.setDragImage(tarjeta, 24, 20)
}

function terminar() {
  arrastrando.value = null
  marca.value = null
  destino.value = null
}

/** El índice en el grupo **sin** la pregunta que se mueve, que es lo que espera `moverPregunta`. */
function indiceSin(g: GrupoCuestionario, indice: number) {
  const propio = g.preguntas.findIndex((i) => i.pregunta.id === arrastrando.value)
  return propio >= 0 && propio < indice ? indice - 1 : indice
}

function sobrePregunta(evento: DragEvent, g: GrupoCuestionario, indice: number, p: PreguntaCuestionario) {
  if (arrastrando.value == null) return
  evento.preventDefault()
  const caja = (evento.currentTarget as HTMLElement).getBoundingClientRect()
  const antes = evento.clientY < caja.top + caja.height / 2
  marca.value = { preguntaId: p.id, lado: antes ? 'antes' : 'despues' }
  destino.value = { seccionId: g.seccion?.id ?? null, indice: indiceSin(g, antes ? indice : indice + 1) }
}

function sobreGrupo(evento: DragEvent, g: GrupoCuestionario) {
  if (arrastrando.value == null) return
  evento.preventDefault()
  if (g.preguntas.length) return
  marca.value = { grupo: g.seccion?.id ?? null }
  destino.value = { seccionId: g.seccion?.id ?? null, indice: 0 }
}

function soltar() {
  const id = arrastrando.value
  const d = destino.value
  terminar()
  if (id == null || !d) return
  guardarOrden(moverPregunta(disposicionDe(grupos.value), id, d.seccionId, d.indice))
  const seccion = nombreDelGrupo(d.seccionId)
  anuncio.value = `Pregunta movida${seccion ? ` a la sección ${seccion}` : ''}.`
}

const marcaDe = (p: PreguntaCuestionario) =>
  marca.value && 'preguntaId' in marca.value && marca.value.preguntaId === p.id ? `soltar-${marca.value.lado}` : ''
const grupoMarcado = (g: GrupoCuestionario) =>
  !!marca.value && 'grupo' in marca.value && marca.value.grupo === (g.seccion?.id ?? null)

// --- Secciones (V61, P4) -----------------------------------------------------

const creandoSeccion = ref(false)
const nombreSeccion = ref('')

async function abrirNuevaSeccion() {
  creandoSeccion.value = true
  nombreSeccion.value = ''
  await nextTick()
  document.getElementById(`nueva-seccion-${clave.value}`)?.focus()
}

async function guardarSeccion() {
  const nombre = nombreSeccion.value.trim()
  if (!nombre || crearSeccion.isPending.value) return
  try {
    const creada = await crearSeccion.mutateAsync({ cicloId: cicloId.value, nombre })
    creandoSeccion.value = false
    // Lo natural después de crear una sección es llenarla: la próxima pregunta va ahí.
    seccionNueva.value = creada.id
    toastExito(`Sección «${creada.nombre}» creada.`)
  } catch (e) {
    mostrarError(e)
  }
}

const renombrando = ref<number | null>(null)
const nombreRenombrado = ref('')

async function abrirRenombrado(s: SeccionCuestionario) {
  renombrando.value = s.id
  nombreRenombrado.value = s.nombre
  await nextTick()
  document.getElementById(`renombrar-seccion-${s.id}`)?.focus()
}

async function guardarRenombrado(s: SeccionCuestionario) {
  const nombre = nombreRenombrado.value.trim()
  if (!nombre) return
  try {
    await renombrarSeccion.mutateAsync({ id: s.id, nombre, version: s.version })
    renombrando.value = null
  } catch (e) {
    mostrarError(e)
  }
}

function moverSeccionUnPaso(s: SeccionCuestionario, direccion: -1 | 1) {
  const d = moverSeccion(disposicionDe(grupos.value), s.id, direccion)
  if (d) guardarOrden(d)
}

function confirmarBorradoSeccion(g: GrupoCuestionario) {
  const s = g.seccion
  if (!s) return
  const n = g.preguntas.length
  confirm.require({
    header: 'Eliminar sección',
    message: n
      ? `Se elimina la sección «${s.nombre}». ${n === 1 ? 'Su pregunta queda' : `Sus ${n} preguntas quedan`} sin sección, con su revisión.`
      : `Se elimina la sección «${s.nombre}».`,
    icon: 'pi pi-exclamation-triangle',
    acceptProps: { label: 'Eliminar', severity: 'danger' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await borrarSeccion.mutateAsync(s.id)
        toastExito('Sección eliminada.')
      } catch (e) {
        mostrarError(e)
      }
    },
  })
}

/** Las secciones de un ciclo, para saber si una es la primera o la última al moverlas. */
const posicionSeccion = (s: SeccionCuestionario) => seccionesDelCiclo.value.findIndex((x) => x.id === s.id)
</script>

<template>
  <section
    ref="raiz"
    class="preguntas-ciclo flex flex-col gap-2"
    :aria-labelledby="`preguntas-${clave}`"
    data-testid="preguntas-ciclo"
  >
    <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <h4
        :id="`preguntas-${clave}`"
        class="text-xs font-medium uppercase tracking-wide texto-secundario"
      >
        Preguntas del cuestionario
      </h4>
      <div class="flex items-center gap-2">
        <span v-if="resumen" class="text-xs texto-secundario" data-testid="resumen-preguntas">{{ resumen }}</span>
        <Button
          v-if="hayAprobadas"
          :label="bloqueado ? 'Ver llenado' : 'Llenar'"
          icon="pi pi-check-square"
          text
          size="small"
          :aria-label="`${bloqueado ? 'Ver el llenado' : 'Llenar el cuestionario'} ${deDonde}`"
          data-testid="llenar-ciclo"
          @click="abrirLlenado"
        />
      </div>
    </div>

    <p class="sr-only" aria-live="polite" data-testid="anuncio-orden">{{ anuncio }}</p>

    <div
      v-for="g in gruposVisibles"
      :key="g.seccion?.id ?? 'sin-seccion'"
      class="grupo-cuestionario flex flex-col gap-2"
      :class="{ 'con-seccion': !!g.seccion, 'soltar-aqui': grupoMarcado(g) }"
      :data-testid="g.seccion ? `seccion-${g.seccion.id}` : 'sin-seccion'"
      @dragover="sobreGrupo($event, g)"
      @drop.prevent="soltar"
    >
      <!-- La cabecera de la sección; el grupo de sin sección solo la lleva cuando hay secciones, para distinguirlo. -->
      <div v-if="g.seccion || seccionesDelCiclo.length" class="seccion-cabecera">
        <template v-if="g.seccion && renombrando === g.seccion.id">
          <label :for="`renombrar-seccion-${g.seccion.id}`" class="sr-only">Nombre de la sección</label>
          <InputText
            :id="`renombrar-seccion-${g.seccion.id}`"
            v-model="nombreRenombrado"
            size="small"
            class="flex-1"
            maxlength="200"
            @keydown.enter.prevent="guardarRenombrado(g.seccion)"
            @keydown.esc.prevent="renombrando = null"
          />
          <Button label="Guardar" icon="pi pi-check" size="small" :loading="renombrarSeccion.isPending.value" @click="guardarRenombrado(g.seccion)" />
          <Button label="Cancelar" size="small" text severity="secondary" @click="renombrando = null" />
        </template>
        <template v-else>
          <h5 class="seccion-titulo" :class="{ 'texto-secundario': !g.seccion }">
            <i :class="g.seccion ? 'pi pi-folder' : 'pi pi-inbox'" aria-hidden="true" />
            {{ g.seccion ? g.seccion.nombre : 'Sin sección' }}
            <span class="seccion-cuenta">{{ g.preguntas.length }}</span>
          </h5>
          <div v-if="g.seccion && !bloqueado" class="ml-auto flex items-center gap-0.5">
            <Button
              icon="pi pi-arrow-up"
              text
              rounded
              size="small"
              severity="secondary"
              :disabled="posicionSeccion(g.seccion) === 0"
              :aria-label="`Subir la sección ${g.seccion.nombre}`"
              v-tooltip.top="'Subir la sección'"
              @click="moverSeccionUnPaso(g.seccion, -1)"
            />
            <Button
              icon="pi pi-arrow-down"
              text
              rounded
              size="small"
              severity="secondary"
              :disabled="posicionSeccion(g.seccion) === seccionesDelCiclo.length - 1"
              :aria-label="`Bajar la sección ${g.seccion.nombre}`"
              v-tooltip.top="'Bajar la sección'"
              @click="moverSeccionUnPaso(g.seccion, 1)"
            />
            <Button
              icon="pi pi-pencil"
              text
              rounded
              size="small"
              severity="secondary"
              :aria-label="`Renombrar la sección ${g.seccion.nombre}`"
              v-tooltip.top="'Renombrar'"
              @click="abrirRenombrado(g.seccion)"
            />
            <Button
              icon="pi pi-trash"
              text
              rounded
              size="small"
              severity="danger"
              :aria-label="`Eliminar la sección ${g.seccion.nombre}`"
              v-tooltip.top="'Eliminar la sección'"
              data-testid="borrar-seccion"
              @click="confirmarBorradoSeccion(g)"
            />
          </div>
        </template>
      </div>

      <TransitionGroup v-if="g.preguntas.length" tag="ol" name="pregunta-mover" class="flex flex-col gap-2">
        <li
          v-for="({ pregunta: p, numero }, i) in g.preguntas"
          :key="p.id"
          class="pregunta"
          :class="[
            `pregunta-${p.estado}`,
            marcaDe(p),
            { 'pregunta-sello': recienRevisada === p.id, 'pregunta-arrastrada': arrastrando === p.id },
          ]"
          :data-testid="`pregunta-${p.id}`"
          @dragover.stop="sobrePregunta($event, g, i, p)"
          @drop.stop.prevent="soltar"
        >
          <!--
            El asa: se arrastra desde acá, o con el foco en ella se mueve con las flechas. Es un `span` con rol de botón y
            no un `button`: Firefox no deja arrastrar botones.
          -->
          <span
            v-if="!bloqueado"
            role="button"
            tabindex="0"
            draggable="true"
            class="pregunta-asa"
            :aria-label="`Mover la pregunta ${numero} ${deDonde}: flechas arriba y abajo`"
            v-tooltip.top="'Arrastra para cambiar el orden, o usa las flechas'"
            :data-testid="`mover-${p.id}`"
            @dragstart="empezar($event, p)"
            @dragend="terminar"
            @keydown.up.prevent="paso(p, -1)"
            @keydown.down.prevent="paso(p, 1)"
          >
            <i class="pi pi-bars" aria-hidden="true" />
          </span>
          <span class="pregunta-numero" aria-hidden="true" data-testid="numero-pregunta">{{ numero }}</span>

          <div class="flex min-w-0 flex-1 flex-col gap-1">
            <template v-if="enEdicion === p.id">
              <label :for="`editar-pregunta-${p.id}`" class="sr-only">Texto de la pregunta {{ numero }}</label>
              <Textarea
                :id="`editar-pregunta-${p.id}`"
                v-model="textoEdicion"
                rows="2"
                auto-resize
                fluid
                :maxlength="MAX_TEXTO_LARGO"
                @keydown.enter.ctrl.prevent="guardarEdicion(p)"
                @keydown.esc.prevent="enEdicion = null"
              />
              <p v-if="p.estado !== 'PENDIENTE'" class="text-xs texto-secundario">
                Si cambias el texto, la pregunta vuelve a revisión.
              </p>
              <div class="flex gap-2">
                <Button
                  label="Guardar"
                  icon="pi pi-check"
                  size="small"
                  :disabled="!textoEdicion.trim()"
                  :loading="editar.isPending.value"
                  @click="guardarEdicion(p)"
                />
                <Button label="Cancelar" size="small" text severity="secondary" @click="enEdicion = null" />
              </div>
            </template>

            <template v-else>
              <p class="pregunta-texto">{{ p.texto }}</p>
              <template v-if="p.sugeridoPorIa">
                <p class="flex flex-wrap items-center gap-1.5 text-xs texto-secundario" data-testid="de-la-ia">
                  <Tag
                    value="IA"
                    severity="info"
                    class="text-xs"
                    v-tooltip.top="'Sugerida por la IA y agregada por el equipo'"
                    data-testid="marca-ia"
                  />
                  <Tag
                    v-if="p.sinRespaldoNormativo"
                    value="Sin respaldo normativo"
                    severity="warn"
                    class="text-xs"
                    v-tooltip.top="'La IA la sugirió sin una fuente de la base de conocimientos'"
                    data-testid="marca-sin-respaldo"
                  />
                  <span>
                    Sugerida por la IA · agregada por {{ p.creadoPorNombre }} el {{ formatearFecha(p.creadoEn) }}
                    <template v-if="p.fuente"> · Fuente: {{ p.fuente }}</template>
                  </span>
                </p>
                <p
                  v-if="p.justificacionAceptacion"
                  class="text-xs text-surface-700 dark:text-surface-300"
                  data-testid="justificacion-ia"
                >
                  <span class="font-medium">Agregada porque:</span> {{ p.justificacionAceptacion }}
                </p>
              </template>
              <p v-else-if="p.bancoPreguntaId != null" class="text-xs texto-secundario" data-testid="del-banco">
                <i class="pi pi-list-check mr-1 text-[0.7rem]" aria-hidden="true" />Del banco de preguntas · agregada
                por {{ p.creadoPorNombre }} el {{ formatearFecha(p.creadoEn) }}
              </p>
              <p v-else class="text-xs texto-secundario">
                <i class="pi pi-pen-to-square mr-1 text-[0.7rem]" aria-hidden="true" />Escrita por
                {{ p.creadoPorNombre }} el {{ formatearFecha(p.creadoEn) }}
              </p>
              <div
                v-if="revision(p)"
                class="pregunta-revision"
                :class="`revision-${p.estado}`"
                data-testid="revision"
              >
                <span class="revision-avatar" aria-hidden="true">{{ revision(p)!.iniciales }}</span>
                <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                  <p class="revision-firma">
                    <i :class="revision(p)!.icono" aria-hidden="true" />
                    <span>
                      <span class="font-semibold">{{ revision(p)!.verbo }} por {{ revision(p)!.nombre }}</span>
                      <span class="revision-fecha"> · {{ revision(p)!.cuando }}</span>
                    </span>
                  </p>
                  <p v-if="p.estado === 'RECHAZADA' && p.motivoRechazo" class="revision-motivo" data-testid="motivo-rechazo">
                    <span class="font-semibold">Motivo:</span> {{ p.motivoRechazo }}
                  </p>
                </div>
              </div>
              <p v-else class="text-xs texto-secundario">
                <i class="pi pi-hourglass mr-1 text-[0.7rem]" aria-hidden="true" />Espera la revisión de un gerente, un
                supervisor o el socio.
              </p>
            </template>
          </div>

          <div class="ml-auto flex max-w-full flex-wrap items-center justify-end gap-1">
            <!-- El estado va en palabras y con icono, no solo en color. -->
            <Tag :value="ESTADO[p.estado].texto" :icon="ESTADO[p.estado].icono" :severity="ESTADO[p.estado].severidad" />
            <!-- Los botones van juntos: en un ciclo angosto bajan en bloque debajo de la etiqueta, no de a uno. -->
            <div v-if="enEdicion !== p.id" class="flex items-center gap-1">
              <Button
                v-if="revisa && p.estado !== 'APROBADA'"
                icon="pi pi-check"
                text
                rounded
                size="small"
                severity="success"
                :aria-label="`Aprobar la pregunta ${numero} ${deDonde}`"
                v-tooltip.top="'Aprobar'"
                :loading="aprobar.isPending.value && aprobar.variables.value?.id === p.id"
                data-testid="aprobar-pregunta"
                @click="onAprobar(p)"
              />
              <Button
                v-if="revisa && p.estado !== 'RECHAZADA'"
                icon="pi pi-times"
                text
                rounded
                size="small"
                severity="danger"
                :aria-label="`Rechazar la pregunta ${numero} ${deDonde}`"
                v-tooltip.top="'Rechazar'"
                data-testid="rechazar-pregunta"
                @click="abrirRechazo(p)"
              />
              <Button
                v-if="!bloqueado"
                icon="pi pi-pencil"
                text
                rounded
                size="small"
                severity="secondary"
                :aria-label="`Editar la pregunta ${numero} ${deDonde}`"
                v-tooltip.top="'Editar'"
                data-testid="editar-pregunta"
                @click="abrirEdicion(p)"
              />
              <Button
                v-if="!bloqueado"
                icon="pi pi-trash"
                text
                rounded
                size="small"
                severity="danger"
                :aria-label="`Eliminar la pregunta ${numero} ${deDonde}`"
                v-tooltip.top="'Eliminar'"
                @click="confirmarBorrado(p, numero)"
              />
            </div>
          </div>
        </li>
      </TransitionGroup>

      <p v-else-if="g.seccion" class="seccion-vacia text-sm texto-secundario">
        {{ bloqueado ? 'Esta sección no tiene preguntas.' : 'Arrastra preguntas acá, o agrégalas eligiendo esta sección.' }}
      </p>
    </div>

    <p v-if="!preguntas.length && !seccionesDelCiclo.length" class="text-sm texto-secundario">
      {{ ciclo ? 'Todavía no hay preguntas en este ciclo.' : 'Todavía no hay preguntas sin ciclo.' }}
    </p>

    <form v-if="!bloqueado" class="flex flex-col gap-2" @submit.prevent="agregar">
      <div class="flex flex-col gap-2 @md:flex-row @md:items-start">
        <label :for="`nueva-pregunta-${clave}`" class="sr-only">
          {{ ciclo ? `Nueva pregunta para el ciclo ${ciclo.nombre}` : 'Nueva pregunta sin ciclo' }}
        </label>
        <Textarea
          :id="`nueva-pregunta-${clave}`"
          v-model="nueva"
          rows="1"
          auto-resize
          fluid
          :maxlength="MAX_TEXTO_LARGO"
          placeholder="Escribe una pregunta del cuestionario"
          data-testid="nueva-pregunta"
          @keydown.enter.ctrl.prevent="agregar"
        />
        <!-- En qué sección entra (V61): solo si el ciclo tiene secciones. -->
        <div v-if="seccionesDelCiclo.length" class="shrink-0 @md:w-52">
          <label :for="`seccion-nueva-${clave}`" class="sr-only">Sección de la pregunta nueva</label>
          <Select
            v-model="seccionElegida"
            :input-id="`seccion-nueva-${clave}`"
            :options="opcionesSeccion"
            option-label="etiqueta"
            option-value="valor"
            size="small"
            fluid
            data-testid="seccion-nueva"
          />
        </div>
      </div>
      <div class="flex flex-wrap gap-2">
        <!--
          Preguntas sugeridas por la IA (V74), con el mismo candado que en 4.3, 5.1 y 5.3. Primero y con el estilo
          propio de la IA (`boton-ia`, 2026-12-02): al final y contorneado quedaba escondido junto a «Desde el banco».
        -->
        <Button
          v-if="conIa"
          type="button"
          :label="consultandoIa ? 'IA consultando…' : 'Sugerir con IA'"
          :icon="consultandoIa ? 'pi pi-spin pi-spinner' : 'pi pi-sparkles'"
          size="small"
          class="boton-ia shrink-0"
          :aria-label="`Sugerir con IA preguntas ${ciclo ? `para el ciclo ${ciclo.nombre}` : 'sin ciclo'}`"
          :disabled="otroCicloConsultando"
          v-tooltip.top="consultandoIa ? 'La IA sigue trabajando: ábrelo para ver el avance' : undefined"
          data-testid="abrir-sugerencias-preguntas"
          @click="abrirSugerencias"
        />
        <Button
          type="submit"
          label="Agregar pregunta"
          icon="pi pi-plus"
          size="small"
          outlined
          class="shrink-0"
          :disabled="!nueva.trim()"
          :loading="crear.isPending.value"
          data-testid="agregar-pregunta"
        />
        <!-- El banco de preguntas (V57): agregar sin escribir, desde un popup con este destino ya elegido. -->
        <Button
          type="button"
          label="Desde el banco"
          icon="pi pi-list-check"
          size="small"
          class="boton-banco shrink-0"
          :aria-label="`Desde el banco: agregar preguntas ${ciclo ? `al ciclo ${ciclo.nombre}` : 'sin ciclo'}`"
          data-testid="abrir-desde-banco"
          @click="emit('abrir-banco', ciclo?.id ?? null)"
        />
        <Button
          v-if="!creandoSeccion"
          type="button"
          label="Agregar sección"
          icon="pi pi-folder-plus"
          size="small"
          text
          class="shrink-0"
          data-testid="agregar-seccion"
          @click="abrirNuevaSeccion"
        />
      </div>
    </form>

    <p v-if="!bloqueado && conIa && otroCicloConsultando" class="text-xs texto-secundario" data-testid="ia-en-otro-ciclo">
      <i class="pi pi-spin pi-spinner mr-1 text-[0.7rem]" aria-hidden="true" />La IA está sugiriendo preguntas para otro
      ciclo de esta sub-fase: cuando termine, puedes pedirlas para este.
    </p>

    <form v-if="!bloqueado && creandoSeccion" class="nueva-seccion flex flex-wrap items-center gap-2" @submit.prevent="guardarSeccion">
      <label :for="`nueva-seccion-${clave}`" class="text-sm font-medium">Nueva sección</label>
      <InputText
        :id="`nueva-seccion-${clave}`"
        v-model="nombreSeccion"
        size="small"
        class="min-w-0 flex-1"
        maxlength="200"
        placeholder="Nombre de la sección"
        data-testid="nombre-seccion"
        @keydown.esc.prevent="creandoSeccion = false"
      />
      <Button type="submit" label="Crear" icon="pi pi-check" size="small" :disabled="!nombreSeccion.trim()" :loading="crearSeccion.isPending.value" data-testid="crear-seccion" />
      <Button type="button" label="Cancelar" size="small" text severity="secondary" @click="creandoSeccion = false" />
    </form>
  </section>

  <SugerenciasPreguntaIa
    v-if="conIa && !bloqueado && sugerenciasMontadas"
    v-model:visible="sugerenciasAbiertas"
    :fase-id="faseId"
    :ciclo="ciclo"
  />

  <Dialog
    v-model:visible="dialogoRechazo"
    modal
    header="Rechazar pregunta"
    class="w-[min(30rem,92vw)]"
  >
    <form class="flex flex-col gap-3 pt-1" @submit.prevent="confirmarRechazo">
      <p v-if="aRechazar" class="pregunta-citada">{{ aRechazar.texto }}</p>
      <Message v-if="errorMotivo" severity="error" size="small" :closable="false">{{ errorMotivo }}</Message>
      <div class="flex flex-col gap-1.5">
        <label :for="`motivo-rechazo-${clave}`" class="text-sm font-medium">Motivo</label>
        <Textarea
          :id="`motivo-rechazo-${clave}`"
          v-model="motivo"
          rows="3"
          auto-resize
          fluid
          autofocus
          :maxlength="MAX_TEXTO_LARGO"
        />
        <p class="text-xs texto-secundario">Quien la escribió lo verá para corregirla.</p>
      </div>
    </form>
    <template #footer>
      <Button label="Cancelar" text severity="secondary" @click="aRechazar = null" />
      <Button
        label="Rechazar"
        icon="pi pi-times"
        severity="danger"
        :loading="rechazar.isPending.value"
        data-testid="confirmar-rechazo"
        @click="confirmarRechazo"
      />
    </template>
  </Dialog>
</template>
