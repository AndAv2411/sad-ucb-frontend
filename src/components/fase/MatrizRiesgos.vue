<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Card from 'primevue/card'
import EsqueletoTabla from '@/components/esqueleto/EsqueletoTabla.vue'
import Button from 'primevue/button'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import Message from 'primevue/message'
import { useConfirm } from 'primevue/useconfirm'
import {
  useRiesgos,
  useCrearRiesgo,
  useActualizarRiesgo,
  useBorrarRiesgo,
} from '@/composables/useRiesgos'
import { MANEJOS, NIVELES_OPCIONES, riesgoSchema } from '@/schemas/riesgo'
import {
  bandaDeRiesgo,
  deteccionSugerida,
  faltaJustificarNivel,
  incorreccionMaterial,
  textosDelRiesgo,
  riesgoInherente,
  ETIQUETA_BANDA,
  SEVERIDAD_BANDA,
  MATRIZ_INCORRECCION,
  RANGO_BANDA,
} from '@/lib/riesgo'
import AvisoConflicto from '@/components/fase/AvisoConflicto.vue'
import { useCiclos } from '@/composables/useCiclos'
import SugerenciasRiesgoIa from '@/components/fase/SugerenciasRiesgoIa.vue'
import { claveConsulta, consultaIa } from '@/lib/consultasIa'
import { esConflictoDeEdicion, mensajeError, mostrarError } from '@/lib/errores'
import { MAXIMO_JUSTIFICACION, avisoJustificacion, iaHabilitada, sinRespaldoNormativo } from '@/lib/ia'
import { toastExito, toastInfo } from '@/lib/toast'
import {
  ETIQUETA_MANEJO_RIESGO,
  ETIQUETA_NIVEL_RIESGO,
  NIVELES_RIESGO_OPCIONES,
  type ManejoRiesgo,
  type NivelRiesgo,
} from '@/types/domain'
import type { Riesgo, RiesgoCreate, SugerenciaRiesgo } from '@/api/riesgos'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'

/**
 * Matriz de riesgos (sub-fase 4.3, Figura 29).
 *
 * A diferencia del resto de la fase 1 y 2, esto no es un formulario único sino
 * un **CRUD de filas**: cada riesgo se crea, edita y borra por separado.
 *
 * `puntuacion` es una **columna generada del backend** (`impacto × probabilidad`):
 * se muestra, nunca se envía. Por eso la fila puede tener impacto y
 * probabilidad vacíos —un riesgo se anota antes de evaluarlo— y en ese caso no
 * hay puntuación ni banda que mostrar.
 */
const props = defineProps<{
  faseId: number
  /** Para ofrecer los ciclos del proyecto: el riesgo se clasifica por ciclo (auditoría, 2026-09-30). */
  proyectoId?: number
  bloqueado?: boolean
}>()

const ciclos = useCiclos(() => props.proyectoId ?? 0)
const opcionesCiclo = computed(() =>
  (ciclos.data.value ?? []).map((c) => ({ valor: c.id, etiqueta: c.nombre })),
)

const confirm = useConfirm()
const query = useRiesgos(() => props.faseId)
const crear = useCrearRiesgo(() => props.faseId)
const actualizar = useActualizarRiesgo(() => props.faseId)
const borrar = useBorrarRiesgo(() => props.faseId)

/** El orden en que se leen los niveles en la rúbrica: de menor a mayor, como una escala. */
const NIVELES_RUBRICA = ['BAJO', 'MODERADO', 'ALTO'] as const

const soloLectura = computed(() => props.bloqueado === true)
const filas = computed(() => query.data.value ?? [])

// --- Filas desplegadas: los textos del riesgo (2026-10-13) --------------------

/** Por id, como lo pide el `expanded-rows` de PrimeVue con `data-key`. Se conserva al recargar la lista. */
const desplegadas = ref<Record<number, boolean>>({})
const conDetalle = computed(() => filas.value.filter((r) => textosDelRiesgo(r).length))
const todasDesplegadas = computed(
  () => conDetalle.value.length > 0 && conDetalle.value.every((r) => desplegadas.value[r.id]),
)

// Si a uno desplegado le borran los textos (o lo borran), se pliega: si no, quedaría abierto y vacío, sin botón.
watch(conDetalle, (lista) => {
  const vigentes = new Set(lista.map((r) => r.id))
  const quedan = Object.keys(desplegadas.value).map(Number).filter((id) => vigentes.has(id))
  if (quedan.length !== Object.keys(desplegadas.value).length) {
    desplegadas.value = Object.fromEntries(quedan.map((id) => [id, true]))
  }
})

function alternarDetalle(id: number) {
  const { [id]: abierta, ...resto } = desplegadas.value
  desplegadas.value = abierta ? resto : { ...resto, [id]: true }
}

function desplegarTodas(desplegar: boolean) {
  desplegadas.value = desplegar ? Object.fromEntries(conDetalle.value.map((r) => [r.id, true])) : {}
}
const guardando = computed(() => crear.isPending.value || actualizar.isPending.value)

// --- Diálogo de alta / edición ---------------------------------------------

const abierto = ref(false)
/** `null` = alta; con un riesgo, edición. */
const enEdicion = ref<Riesgo | null>(null)
/**
 * Un alta a partir de una sugerencia de la IA («Editar y aceptar»): el diálogo arranca con sus datos
 * y, al guardar, el riesgo entra con la marca «IA». `clave` es la de la sugerencia en el diálogo de
 * sugerencias, para marcarla aceptada allá.
 */
const semilla = ref<{ sugerencia: SugerenciaRiesgo; clave: number } | null>(null)
const errores = ref<Record<string, string>>({})
const errorServidor = ref('')
/** 409 al editar: otra persona guardó este riesgo mientras estaba abierto. */
const conflicto = ref(false)

const form = reactive({
  descripcion: '',
  cicloId: null as number | null,
  manejoRiesgo: null as RiesgoCreate['manejoRiesgo'],
  impacto: null as number | null,
  probabilidad: null as number | null,
  riesgoControl: null as NivelRiesgo | null,
  riesgoDeteccion: null as NivelRiesgo | null,
  estrategiaControl: '',
  comentarios: '',
  justificacionNivel: '',
  referenciaNia: '',
  justificacionAceptacion: '',
})

/**
 * El campo de la justificación (2026-09-28): al aceptar una sugerencia con «Editar y aceptar», y al
 * editar un riesgo que vino de la IA, para poder corregirla. Un riesgo cargado a mano no la tiene.
 */
const pideJustificacion = computed(
  () => (semilla.value !== null && !enEdicion.value) || enEdicion.value?.sugeridoPorIa === true,
)

// --- Modelo de riesgo de auditoría -----------------------------------------
// El inherente sale de impacto × probabilidad (la banda del mapa de calor), así que no se pregunta:
// lo único que se valora a mano es el riesgo de control. Ver `lib/riesgo.ts`.
const inherente = computed(() => riesgoInherente(form.impacto, form.probabilidad))
const incorreccion = computed(() => incorreccionMaterial(inherente.value, form.riesgoControl))
const sugerida = computed(() => deteccionSugerida(incorreccion.value))

/**
 * Mientras el usuario no toque el riesgo de detección, se mantiene en la sugerencia y sigue los
 * cambios del control. En cuanto lo elige a mano, el sistema deja de pisarlo: sugiere, no decide.
 */
const deteccionElegidaAMano = ref(false)

watch(sugerida, (nivel) => {
  if (!deteccionElegidaAMano.value) form.riesgoDeteccion = nivel
})

const deteccionDistintaDeLaSugerida = computed(
  () => !!sugerida.value && !!form.riesgoDeteccion && form.riesgoDeteccion !== sugerida.value,
)

watch(abierto, (v) => {
  if (v) sembrar()
  // Al cerrar un alta que venía de una sugerencia —guardada o no— se vuelve a las sugerencias.
  else if (semilla.value) {
    semilla.value = null
    sugerenciasAbiertas.value = true
  }
})

/**
 * Llena el diálogo con `enEdicion`. Esa fila es la foto de cuando se abrió, y
 * de ahí sale la `version` que se manda al guardar: si el listado se refresca
 * mientras el diálogo está abierto, se sigue editando sobre la misma versión y
 * el conflicto se detecta igual.
 */
function sembrar() {
  const r = enEdicion.value
  const s = r ? null : semilla.value?.sugerencia
  errores.value = {}
  errorServidor.value = ''
  conflicto.value = false
  form.descripcion = r?.descripcion ?? s?.descripcion ?? ''
  form.cicloId = r?.cicloId ?? s?.cicloId ?? null
  form.manejoRiesgo = r?.manejoRiesgo ?? null
  form.impacto = r?.impacto ?? s?.impacto ?? null
  form.probabilidad = r?.probabilidad ?? s?.probabilidad ?? null
  form.riesgoControl = r?.riesgoControl ?? null
  form.riesgoDeteccion = r?.riesgoDeteccion ?? null
  // Un riesgo que ya tenía detección guardada trae una decisión tomada: no se le vuelve a escribir
  // encima al cambiar el control. En un alta, en cambio, la sugerencia arranca sola.
  deteccionElegidaAMano.value = r?.riesgoDeteccion != null
  form.estrategiaControl = r?.estrategiaControl ?? ''
  form.comentarios = r?.comentarios ?? ''
  form.justificacionNivel = r?.justificacionNivel ?? s?.justificacionNivel ?? ''
  form.referenciaNia = r?.referenciaNia ?? s?.referenciaNia ?? ''
  form.justificacionAceptacion = r?.justificacionAceptacion ?? ''
}

/** Tras un conflicto: trae la versión actual del riesgo y la vuelve a cargar en el diálogo. */
async function recargarRiesgo() {
  const id = enEdicion.value?.id
  await query.refetch()
  const actual = query.data.value?.find((x) => x.id === id)
  if (!actual) {
    abierto.value = false
    toastInfo('Ese riesgo ya no está en la matriz: otra persona lo eliminó.', 'Matriz de riesgos')
    return
  }
  enEdicion.value = actual
  sembrar()
}

function abrirAlta() {
  enEdicion.value = null
  semilla.value = null
  abierto.value = true
}

// --- Sugerencias de la IA ----------------------------------------------------

const sugerenciasAbiertas = ref(false)
/**
 * Si hay una consulta a la IA en curso para esta sub-fase (aunque se haya pedido antes de salir y
 * volver): el botón lo muestra, para que no parezca que se perdió.
 */
const consultandoIa = computed(() => consultaIa(claveConsulta('riesgos', props.faseId)).consultando)
const dialogoSugerencias = ref<InstanceType<typeof SugerenciasRiesgoIa> | null>(null)
/** En un despliegue sin IA (la prueba piloto) el botón no se ofrece. */
const conIa = iaHabilitada()

/** «Editar y aceptar»: se deja el diálogo de sugerencias y se abre el del riesgo con sus datos. */
function editarSugerencia(sugerencia: SugerenciaRiesgo, clave: number) {
  sugerenciasAbiertas.value = false
  enEdicion.value = null
  semilla.value = { sugerencia, clave }
  abierto.value = true
}

function abrirEdicion(riesgo: Riesgo) {
  enEdicion.value = riesgo
  abierto.value = true
}

/** Vista previa de la puntuación mientras se elige impacto y probabilidad. */
const puntuacionPrevia = computed(() =>
  form.impacto && form.probabilidad ? form.impacto * form.probabilidad : null,
)

async function guardar() {
  errores.value = {}
  errorServidor.value = ''
  conflicto.value = false

  const r = riesgoSchema.safeParse({
    descripcion: form.descripcion,
    cicloId: form.cicloId,
    manejoRiesgo: form.manejoRiesgo,
    impacto: form.impacto,
    probabilidad: form.probabilidad,
    estrategiaControl: form.estrategiaControl.trim() || null,
    comentarios: form.comentarios.trim() || null,
    justificacionNivel: form.justificacionNivel.trim() || null,
    referenciaNia: form.referenciaNia.trim() || null,
    riesgoControl: form.riesgoControl,
    riesgoDeteccion: form.riesgoDeteccion,
  })
  if (!r.success) {
    for (const issue of r.error.issues) errores.value[String(issue.path[0])] = issue.message
  }
  const aviso = pideJustificacion.value ? avisoJustificacion(form.justificacionAceptacion) : ''
  if (aviso) errores.value.justificacionAceptacion = aviso
  if (!r.success || aviso) return
  const justificacionAceptacion = pideJustificacion.value
    ? form.justificacionAceptacion.trim()
    : null

  try {
    if (enEdicion.value)
      await actualizar.mutateAsync({
        id: enEdicion.value.id,
        body: { ...r.data, version: enEdicion.value.version, justificacionAceptacion },
      })
    else
      await crear.mutateAsync({
        ...r.data,
        sugeridoPorIa: semilla.value !== null,
        // De la sugerencia tal como llegó, no de lo que se haya escrito en el formulario (V54).
        sinRespaldoNormativo: semilla.value !== null && sinRespaldoNormativo(semilla.value.sugerencia),
        justificacionAceptacion,
      })
    const desdeSugerencia = semilla.value
    if (desdeSugerencia) dialogoSugerencias.value?.marcarAceptada(desdeSugerencia.clave)
    abierto.value = false
    toastExito(
      enEdicion.value
        ? 'Se guardó el riesgo.'
        : desdeSugerencia
          ? 'Se agregó a la matriz con la marca «IA».'
          : 'Se agregó el riesgo.',
      'Matriz de riesgos',
    )
  } catch (e) {
    if (esConflictoDeEdicion(e)) conflicto.value = true
    else errorServidor.value = mensajeError(e)
  }
}

function confirmarBorrado(riesgo: Riesgo) {
  confirm.require({
    header: 'Eliminar riesgo',
    message: `¿Eliminar "${riesgo.descripcion.slice(0, 80)}"? No se puede deshacer.`,
    icon: 'pi pi-exclamation-triangle',
    acceptProps: { label: 'Eliminar', severity: 'danger' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await borrar.mutateAsync(riesgo.id)
        toastExito('Riesgo eliminado.')
      } catch (e) {
        mostrarError(e)
      }
    },
  })
}

const claseLabel = 'etiqueta-campo'
</script>

<template>
  <Card>
    <template #title>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span>Matriz de riesgos</span>
        <div class="flex items-center gap-2">
          <!--
            Punto 1 del candado pedagógico (2026-09-28). Oculto en solo lectura: aceptar una
            sugerencia es agregar un riesgo, y ahí no se puede.
          -->
          <Button
            v-if="!soloLectura && conIa"
            :label="consultandoIa ? 'IA consultando…' : 'Sugerencias IA'"
            :icon="consultandoIa ? 'pi pi-spin pi-spinner' : 'pi pi-sparkles'"
            size="small"
            class="boton-ia"
            v-tooltip.top="consultandoIa ? 'La IA sigue trabajando: ábrelo para ver el avance' : undefined"
            data-testid="abrir-sugerencias"
            @click="sugerenciasAbiertas = true"
          />
          <Button
            v-if="!soloLectura"
            label="Agregar riesgo"
            icon="pi pi-plus"
            size="small"
            @click="abrirAlta"
          />
        </div>
      </div>
    </template>

    <template #content>
      <!--
        La rúbrica, plegada y arriba, como las de 4.1 y 4.2: de dónde salen los tres niveles que la tabla
        muestra. El inherente sale de la puntuación, el de incorrección material de cruzarlo con el de
        control, y el de detección es el inverso del anterior. Es lo que vuelve defendible cada nivel ante
        quien revisa la sub-fase.
      -->
      <!-- El mismo recuadro y la misma flecha que la rúbrica de 4.1 (2026-10-04, pedido del autor). -->
      <details class="rubrica-plegable mb-4">
        <summary class="flex cursor-pointer items-center gap-2 text-sm font-semibold text-primary-800 dark:text-primary-200">
          <span class="chevron-desplegable" aria-hidden="true"><i class="pi pi-chevron-right" /></span>
          <i class="pi pi-table" aria-hidden="true" />
          De dónde salen los niveles de riesgo
          <span class="hidden text-xs font-normal texto-secundario sm:inline">(impacto × probabilidad, e inherente × control)</span>
        </summary>

        <!-- `min-w-0` y desplazamiento propio: en un celular, la tabla de cuatro columnas no estira la pantalla. -->
        <div class="grid gap-4 mt-3 sm:grid-cols-2">
          <div class="min-w-0 overflow-x-auto">
            <p class="text-xs font-semibold text-surface-800 dark:text-surface-100">
              Riesgo inherente: impacto × probabilidad
            </p>
            <table class="w-full mt-1 text-xs border-collapse" data-testid="tabla-bandas">
              <thead>
                <tr class="text-left texto-secundario">
                  <th class="py-1 pr-2 font-medium">Puntuación</th>
                  <th class="py-1 px-2 font-medium">Nivel</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="banda in NIVELES_RUBRICA"
                  :key="banda"
                  class="border-t border-surface-200 dark:border-surface-700"
                >
                  <td class="py-1 pr-2 tabular-nums">{{ RANGO_BANDA[banda] }}</td>
                  <td class="py-1 px-2">
                    <span class="banda-pildora" :class="`banda-${banda}`">{{ ETIQUETA_BANDA[banda] }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="min-w-0 overflow-x-auto">
            <p class="text-xs font-semibold text-surface-800 dark:text-surface-100">
              Riesgo de incorrección material: inherente × control
            </p>
            <table class="w-full mt-1 text-xs border-collapse" data-testid="tabla-incorreccion">
              <thead>
                <tr class="text-left texto-secundario">
                  <th class="py-1 pr-2 font-medium">Inherente</th>
                  <th
                    v-for="control in NIVELES_RUBRICA"
                    :key="control"
                    class="py-1 px-2 font-medium"
                  >
                    Control {{ ETIQUETA_BANDA[control].toLowerCase() }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="inherente in NIVELES_RUBRICA"
                  :key="inherente"
                  class="border-t border-surface-200 dark:border-surface-700"
                >
                  <td class="py-1 pr-2 font-medium">{{ ETIQUETA_BANDA[inherente] }}</td>
                  <td
                    v-for="control in NIVELES_RUBRICA"
                    :key="control"
                    class="py-1 px-2"
                  >
                    <span
                      class="banda-pildora"
                      :class="`banda-${MATRIZ_INCORRECCION[inherente][control]}`"
                      >{{ ETIQUETA_BANDA[MATRIZ_INCORRECCION[inherente][control]] }}</span
                    >
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Solo la norma en que se apoya: el porqué de cada casilla es criterio profesional y no se explica acá. -->
        <p class="mt-2 text-xs texto-secundario">Basado en las NIA 315 y 330.</p>
      </details>

      <EsqueletoTabla v-if="query.isPending.value" :filas="3" />

      <ErrorDeCarga v-else-if="query.isError.value" :consulta="query" mensaje="No se pudieron cargar los riesgos." />

      <EstadoVacio
        v-else-if="!filas.length"
        icono="pi pi-exclamation-triangle"
        titulo="Todavía no se registró ningún riesgo"
        detalle="Cada riesgo se puntúa por impacto y probabilidad, y alimenta el mapa de calor de abajo."
      />

      <template v-else>
      <!-- Para quien revisa y quiere leer todo de corrido. -->
      <div v-if="conDetalle.length" class="flex justify-end -mt-1 mb-1">
        <Button
          :label="todasDesplegadas ? 'Plegar todos' : 'Desplegar todos'"
          :icon="todasDesplegadas ? 'pi pi-angle-double-up' : 'pi pi-angle-double-down'"
          text
          size="small"
          data-testid="desplegar-todos"
          @click="desplegarTodas(!todasDesplegadas)"
        />
      </div>

      <DataTable v-model:expanded-rows="desplegadas" :value="filas" data-key="id" class="text-sm">
        <Column field="descripcion" header="Riesgo">
          <template #body="{ data }">
            <div class="flex items-start gap-2">
              <!--
                Lo que se escribió en el diálogo se lee desplegando la fila (2026-10-13): antes solo se veía con
                «Editar», que en solo lectura ni aparece. Sin textos no hay nada que desplegar, pero el lugar se
                guarda para que las descripciones queden alineadas.
              -->
              <Button
                v-if="textosDelRiesgo(data).length"
                :icon="desplegadas[data.id] ? 'pi pi-chevron-down' : 'pi pi-chevron-right'"
                text
                rounded
                size="small"
                class="desplegar-riesgo shrink-0"
                :aria-expanded="!!desplegadas[data.id]"
                :aria-label="`${desplegadas[data.id] ? 'Plegar' : 'Desplegar'} el detalle de «${data.descripcion}»`"
                data-testid="desplegar-riesgo"
                @click="alternarDetalle(data.id)"
              />
              <span v-else class="desplegar-riesgo shrink-0" aria-hidden="true" />
              <span class="pt-1">{{ data.descripcion }}</span>
              <!-- Procedencia, no aceptación: la marca queda aunque el riesgo se haya editado después. -->
              <Tag
                v-if="data.sugeridoPorIa"
                value="IA"
                severity="info"
                class="text-xs shrink-0"
                v-tooltip.top="'Sugerido por la IA y aceptado por el equipo'"
                data-testid="marca-ia"
              />
              <Tag
                v-if="data.sugeridoPorIa && data.sinRespaldoNormativo"
                value="Sin respaldo normativo"
                severity="warn"
                class="text-xs shrink-0"
                v-tooltip.top="'La IA lo sugirió sin una fuente de la base de conocimientos'"
                data-testid="marca-sin-respaldo"
              />
            </div>
            <div class="ml-10">
              <span v-if="data.referenciaNia" class="block text-xs texto-secundario mt-0.5">
                {{ data.referenciaNia }}
              </span>
              <!-- Qué tiene escrito, a la vista con la fila plegada; y lo que le falta a quien revisa. -->
              <div
                v-if="textosDelRiesgo(data).length || faltaJustificarNivel(data)"
                class="flex flex-wrap gap-1 mt-1"
                data-testid="marcas-riesgo"
              >
                <span
                  v-for="texto in textosDelRiesgo(data)"
                  :key="texto.clave"
                  class="marca-texto-riesgo"
                  :class="texto.clase"
                >
                  <i :class="texto.icono" aria-hidden="true" />{{ texto.marca }}
                </span>
                <span
                  v-if="faltaJustificarNivel(data)"
                  class="marca-texto-riesgo marca-falta-riesgo"
                  data-testid="falta-justificar"
                >
                  <i class="pi pi-exclamation-triangle" aria-hidden="true" />Falta justificar el nivel
                </span>
              </div>
              <span
                v-if="data.sugeridoPorIa && data.justificacionAceptacion"
                class="block text-xs texto-secundario mt-1"
                data-testid="justificacion-aceptacion"
              >
                <span class="font-medium">Aceptado porque:</span> {{ data.justificacionAceptacion }}
              </span>
            </div>
          </template>
        </Column>

        <Column field="cicloNombre" header="Ciclo" class="w-40">
          <template #body="{ data }">
            <span :class="data.cicloNombre ? '' : 'texto-secundario'">
              {{ data.cicloNombre ?? '—' }}
            </span>
          </template>
        </Column>

        <Column header="Impacto × Prob." class="w-32">
          <template #body="{ data }">
            <span v-if="data.impacto && data.probabilidad" class="tabular-nums">
              {{ data.impacto }} × {{ data.probabilidad }}
            </span>
            <span v-else class="texto-secundario">Sin evaluar</span>
          </template>
        </Column>

        <!-- La puntuación la calcula el backend: se muestra, no se edita. -->
        <Column header="Puntuación" class="w-36">
          <template #body="{ data }">
            <Tag
              v-if="data.puntuacion"
              :value="`${data.puntuacion} · ${ETIQUETA_BANDA[bandaDeRiesgo(data.puntuacion)]}`"
              :severity="SEVERIDAD_BANDA[bandaDeRiesgo(data.puntuacion)]"
            />
            <span v-else class="texto-secundario">—</span>
          </template>
        </Column>

        <!--
          Una sola columna para el modelo de riesgo: los tres niveles por separado harían ilegible
          una tabla que ya tiene seis columnas. El detalle editable está en el diálogo.
        -->
        <Column header="Incorrección material" class="w-48">
          <template #body="{ data }">
            <template v-if="data.riesgoIncorreccionMaterial">
              <Tag
                :value="ETIQUETA_NIVEL_RIESGO[data.riesgoIncorreccionMaterial as NivelRiesgo]"
                :severity="SEVERIDAD_BANDA[data.riesgoIncorreccionMaterial as NivelRiesgo]"
              />
              <span class="block text-xs texto-secundario mt-0.5">
                Inherente {{ ETIQUETA_NIVEL_RIESGO[data.riesgoInherente as NivelRiesgo] }} · control
                {{ ETIQUETA_NIVEL_RIESGO[data.riesgoControl as NivelRiesgo] }}
                <template v-if="data.riesgoDeteccion">
                  · detección {{ ETIQUETA_NIVEL_RIESGO[data.riesgoDeteccion as NivelRiesgo] }}
                </template>
              </span>
            </template>
            <span v-else class="texto-secundario">
              {{ data.riesgoInherente ? 'Falta el riesgo de control' : '—' }}
            </span>
          </template>
        </Column>

        <Column field="manejoRiesgo" header="Manejo" class="w-32">
          <template #body="{ data }">
            <span :class="data.manejoRiesgo ? '' : 'texto-secundario'">
              {{
                data.manejoRiesgo ? ETIQUETA_MANEJO_RIESGO[data.manejoRiesgo as ManejoRiesgo] : '—'
              }}
            </span>
          </template>
        </Column>

        <Column v-if="!soloLectura" header="Acciones" class="w-28">
          <template #body="{ data }">
            <div class="flex items-center gap-1">
              <Button
                icon="pi pi-pencil"
                text
                rounded
                size="small"
                aria-label="Editar riesgo"
                v-tooltip.top="'Editar'"
                @click="abrirEdicion(data)"
              />
              <Button
                icon="pi pi-trash"
                text
                rounded
                size="small"
                severity="danger"
                aria-label="Eliminar riesgo"
                v-tooltip.top="'Eliminar'"
                @click="confirmarBorrado(data)"
              />
            </div>
          </template>
        </Column>

        <template #expansion="{ data }">
          <dl class="detalle-riesgo grid gap-3 md:grid-cols-2" :data-testid="`detalle-riesgo-${data.id}`">
            <div
              v-for="texto in textosDelRiesgo(data)"
              :key="texto.clave"
              class="atributo-hallazgo"
              :class="[texto.clase, { 'md:col-span-2': texto.clave === 'comentarios' }]"
              :data-testid="`texto-${texto.clave}`"
            >
              <dt class="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide">
                <i :class="texto.icono" aria-hidden="true" />{{ texto.etiqueta }}
              </dt>
              <dd class="mt-1 text-sm whitespace-pre-line break-words text-surface-800 dark:text-surface-100">
                {{ texto.valor }}
              </dd>
            </div>
          </dl>
        </template>
      </DataTable>
      </template>
    </template>
  </Card>

  <Dialog
    v-model:visible="abierto"
    modal
    :header="enEdicion ? 'Editar riesgo' : semilla ? 'Revisar sugerencia de la IA' : 'Nuevo riesgo'"
    class="w-[min(38rem,94vw)]"
  >
    <form class="flex flex-col gap-4 pt-1" @submit.prevent="guardar">
      <Message
        v-if="semilla && !enEdicion"
        severity="info"
        size="small"
        data-testid="aviso-sugerencia"
      >
        Ajusta lo que haga falta antes de agregarlo: el riesgo quedará marcado como «IA».
        <span v-if="semilla.sugerencia.justificacion" class="block mt-1">
          <span class="font-medium">Por qué lo sugirió:</span> {{ semilla.sugerencia.justificacion }}
        </span>
      </Message>
      <Message v-if="errorServidor" severity="error" size="small">{{ errorServidor }}</Message>
      <AvisoConflicto
        v-if="conflicto"
        mensaje="Otra persona guardó este riesgo mientras lo editabas y tu cambio no se aplicó. Carga la versión actual y vuelve a aplicarlo."
        etiqueta-boton="Cargar la actual"
        :cargando="query.isFetching.value"
        @recargar="recargarRiesgo"
      />

      <div class="flex flex-col gap-1.5">
        <label for="riesgoDescripcion" :class="claseLabel">Descripción del riesgo</label>
        <Textarea
          id="riesgoDescripcion"
          v-model="form.descripcion"
          rows="3"
          auto-resize
          fluid
          :invalid="!!errores.descripcion"
        />
        <Message v-if="errores.descripcion" severity="error" size="small" variant="simple">
          {{ errores.descripcion }}
        </Message>
      </div>

      <div v-if="pideJustificacion" class="flex flex-col gap-1.5" data-testid="campo-justificacion-riesgo">
        <label for="riesgoJustificacion" :class="claseLabel">¿Por qué aceptas esta sugerencia?</label>
        <Textarea
          id="riesgoJustificacion"
          v-model="form.justificacionAceptacion"
          rows="2"
          auto-resize
          fluid
          :maxlength="MAXIMO_JUSTIFICACION"
          :invalid="!!errores.justificacionAceptacion"
        />
        <Message v-if="errores.justificacionAceptacion" severity="error" size="small" variant="simple">
          {{ errores.justificacionAceptacion }}
        </Message>
        <p v-else class="text-xs texto-secundario">
          Queda guardada con el riesgo y la ve quien revise la sub-fase.
        </p>
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <div class="flex flex-col gap-1.5">
          <label for="riesgoCiclo" :class="claseLabel">Ciclo</label>
          <Select
            input-id="riesgoCiclo"
            v-model="form.cicloId"
            :options="opcionesCiclo"
            option-label="etiqueta"
            option-value="valor"
            placeholder="Sin ciclo"
            empty-message="El proyecto no tiene ciclos: se crean en 3.1 o 3.2"
            show-clear
            fluid
            :invalid="!!errores.cicloId"
          />
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="riesgoManejo" :class="claseLabel">Manejo del riesgo</label>
          <Select
            input-id="riesgoManejo"
            v-model="form.manejoRiesgo"
            :options="MANEJOS"
            option-label="etiqueta"
            option-value="valor"
            placeholder="Sin definir"
            show-clear
            fluid
          />
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="riesgoImpacto" :class="claseLabel">Impacto (1–5)</label>
          <Select
            input-id="riesgoImpacto"
            v-model="form.impacto"
            :options="NIVELES_OPCIONES"
            option-label="etiqueta"
            option-value="valor"
            placeholder="Sin evaluar"
            show-clear
            fluid
          />
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="riesgoProbabilidad" :class="claseLabel">Probabilidad (1–5)</label>
          <Select
            input-id="riesgoProbabilidad"
            v-model="form.probabilidad"
            :options="NIVELES_OPCIONES"
            option-label="etiqueta"
            option-value="valor"
            placeholder="Sin evaluar"
            show-clear
            fluid
          />
        </div>
      </div>

      <!--
        La puntuación real la calcula el backend; esto es solo una vista previa
        para que se vea en qué banda va a caer antes de guardar.
      -->
      <Message v-if="puntuacionPrevia" severity="secondary" size="small" variant="simple">
        Puntuación: <strong>{{ puntuacionPrevia }}</strong> ·
        {{ ETIQUETA_BANDA[bandaDeRiesgo(puntuacionPrevia)] }}
      </Message>

      <!-- Pedido del Dr. Mendoza (2026-10-01): el nivel elegido se fundamenta. Va al borrador del MPA. -->
      <div class="flex flex-col gap-1.5">
        <label for="riesgoJustificacionNivel" :class="claseLabel">Justificación del nivel de riesgo</label>
        <Textarea
          id="riesgoJustificacionNivel"
          v-model="form.justificacionNivel"
          rows="2"
          auto-resize
          fluid
          placeholder="Por qué ese impacto y esa probabilidad: el dato del proyecto que lo sostiene"
          :invalid="!!errores.justificacionNivel"
        />
        <Message v-if="errores.justificacionNivel" severity="error" size="small" variant="simple">
          {{ errores.justificacionNivel }}
        </Message>
      </div>

      <!--
        Modelo de riesgo de auditoría. El riesgo inherente NO se pregunta: es la banda de impacto ×
        probabilidad que ya se acaba de calcular arriba, que es como lo valora la NIA 315. Acá solo
        se agrega el riesgo de control y se decide el de detección.
      -->
      <section class="flex flex-col gap-3 border-t border-surface-200 dark:border-surface-700 pt-4">
        <div>
          <h3 class="text-sm font-semibold text-surface-900 dark:text-surface-0">
            Modelo de riesgo de auditoría
          </h3>
          <p class="text-xs texto-secundario mt-0.5">
            El riesgo inherente sale de impacto y probabilidad. El de control es la posibilidad de
            que los controles de la entidad no eviten ni detecten ese riesgo.
          </p>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <div class="flex flex-col gap-1.5">
            <span :class="claseLabel">Riesgo inherente</span>
            <div class="min-h-9 flex items-center">
              <Tag
                v-if="inherente"
                :value="ETIQUETA_NIVEL_RIESGO[inherente]"
                :severity="SEVERIDAD_BANDA[inherente]"
              />
              <span v-else class="text-sm texto-secundario">
                Falta puntuar impacto y probabilidad
              </span>
            </div>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="riesgoControlNivel" :class="claseLabel">Riesgo de control</label>
            <Select
              input-id="riesgoControlNivel"
              v-model="form.riesgoControl"
              :options="NIVELES_RIESGO_OPCIONES"
              option-label="etiqueta"
              option-value="valor"
              placeholder="Sin valorar"
              show-clear
              fluid
            />
          </div>
        </div>

        <Message v-if="incorreccion" severity="secondary" size="small" variant="simple">
          Riesgo de incorrección material:
          <strong>{{ ETIQUETA_NIVEL_RIESGO[incorreccion] }}</strong> · detección aceptable sugerida:
          <strong>{{ sugerida ? ETIQUETA_NIVEL_RIESGO[sugerida] : '—' }}</strong>
        </Message>

        <div class="flex flex-col gap-1.5 sm:max-w-xs">
          <label for="riesgoDeteccionNivel" :class="claseLabel">Riesgo de detección aceptado</label>
          <Select
            input-id="riesgoDeteccionNivel"
            v-model="form.riesgoDeteccion"
            :options="NIVELES_RIESGO_OPCIONES"
            option-label="etiqueta"
            option-value="valor"
            placeholder="Sin definir"
            show-clear
            fluid
            @change="deteccionElegidaAMano = true"
          />
          <p class="text-xs texto-secundario">
            Cuanto menor sea el riesgo de detección aceptado, más pruebas sustantivas hacen falta.
          </p>
          <Message
            v-if="deteccionDistintaDeLaSugerida"
            severity="warn"
            size="small"
            variant="simple"
          >
            Elegiste un riesgo de detección distinto del sugerido. Conviene dejar el motivo en los
            comentarios.
          </Message>
        </div>
      </section>

      <div class="flex flex-col gap-1.5">
        <!-- «De auditoría» y no «de control» (Dr. Mendoza, 2026-10-01): es cómo responde el auditor al
             riesgo. El campo sigue llamándose `estrategiaControl` en el contrato de la API. -->
        <label for="riesgoEstrategia" :class="claseLabel">Estrategia de auditoría</label>
        <Textarea
          id="riesgoEstrategia"
          v-model="form.estrategiaControl"
          rows="2"
          auto-resize
          fluid
        />
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <div class="flex flex-col gap-1.5">
          <!-- «Fuente» (2026-10-08) y no «Referencia normativa»: puede ser una norma, COSO o normativa
               sectorial, y la IA cita el nombre del documento del diccionario cuando no es una norma (una guía
               no es una norma, y decirlo sería poco transparente). El campo sigue llamándose `referenciaNia` en
               el contrato de la API. -->
          <label for="riesgoNia" :class="claseLabel">Fuente</label>
          <InputText
            id="riesgoNia"
            v-model="form.referenciaNia"
            fluid
            placeholder="Opcional"
            :invalid="!!errores.referenciaNia"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="riesgoComentarios" :class="claseLabel">Comentarios</label>
          <InputText
            id="riesgoComentarios"
            v-model="form.comentarios"
            fluid
            placeholder="Opcional"
          />
        </div>
      </div>

      <div class="flex justify-end gap-2 pt-1">
        <Button
          type="button"
          label="Cancelar"
          text
          :disabled="guardando"
          @click="abierto = false"
        />
        <Button
          type="submit"
          :label="enEdicion ? 'Guardar cambios' : 'Agregar'"
          :loading="guardando"
        />
      </div>
    </form>
  </Dialog>

  <SugerenciasRiesgoIa
    ref="dialogoSugerencias"
    v-model:visible="sugerenciasAbiertas"
    :fase-id="faseId"
    @editar="editarSugerencia"
  />
</template>
