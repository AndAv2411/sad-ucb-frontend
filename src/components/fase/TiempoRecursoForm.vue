<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Card from 'primevue/card'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import DatePicker from 'primevue/datepicker'
import Select from 'primevue/select'
import Checkbox from 'primevue/checkbox'
import Message from 'primevue/message'
import CampoNumero from '@/components/CampoNumero.vue'
import AvisoConflicto from '@/components/fase/AvisoConflicto.vue'
import { useTiempoRecurso, useGuardarTiempoRecurso } from '@/composables/useTiempoRecurso'
import { useProyecto } from '@/composables/useProyectos'
import { useCambiosSinGuardar } from '@/composables/useCambiosSinGuardar'
import { tiempoRecursoSchema } from '@/schemas/tiempoRecurso'
import { MONEDAS } from '@/schemas/proyecto'
import {
  aFechaIso,
  deFechaIso,
  duracionEntre,
  errorInicioAnterior,
  laMasTardia,
  minimoParaInicio,
  PISO_FECHAS,
  techoFechas,
  topesDeRango,
} from '@/lib/fecha'
import { esConflictoDeEdicion, mostrarError, sinErroresDeLista } from '@/lib/errores'
import { conClave, conClaves, type ConClave } from '@/lib/listaEditable'
import { toastExito } from '@/lib/toast'
import { ETIQUETA_ENTREGABLE, type TipoEntregable } from '@/types/domain'
import type { TiempoRecurso } from '@/api/tiempoRecurso'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EsqueletoFormulario from '@/components/esqueleto/EsqueletoFormulario.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import ApartadoFicha from '@/components/ficha/ApartadoFicha.vue'
import CronogramaEncargo from '@/components/fase/CronogramaEncargo.vue'
import { idApartado } from '@/lib/ficha'
import type { PeriodoCronograma } from '@/lib/cronograma'

/**
 * Sub-fase 2.2 — Tiempo y recursos (Figura 24).
 *
 * El formulario más grande de la fase 2: presupuesto, cinco fechas y dos listas
 * hijas.
 *
 * **Los entregables son casillas, no una lista libre.** El backend recibe una
 * lista de `TipoEntregable` y responde 400 si llega el mismo dos veces
 * (`EntregableDuplicadoException`); modelándolos como tres casillas fijas, el
 * duplicado directamente no se puede construir.
 *
 * Las fechas son `LocalDate` ("YYYY-MM-DD"): se convierten con `deFechaIso` y
 * `aFechaIso`, nunca con `new Date(texto)`, que las correría un día en UTC-4.
 *
 * **La primera vez trae lo del proyecto** (2026-10-01): si la sub-fase nunca se guardó, el inicio, el fin y la
 * moneda salen de los datos del encargo, que ya se cargaron al crearlo. Es una propuesta: no se guarda sola, ni
 * cuenta como cambio para avisar al salir, pero sí se guarda antes de preparar (`guardarAlPreparar`).
 *
 * **El inicio no puede ser anterior a hoy**, salvo una fecha que ya estaba fijada (guardada, o la del proyecto):
 * ver `minimoParaInicio`.
 */
const props = defineProps<{ faseId: number; proyectoId?: number; bloqueado?: boolean }>()

const query = useTiempoRecurso(() => props.faseId)
const proyecto = useProyecto(() => props.proyectoId ?? 0)
const guardar = useGuardarTiempoRecurso(() => props.faseId)

const form = reactive({
  presupuesto: null as number | null,
  moneda: null as 'BOB' | 'USD' | null,
  fechaInicio: null as Date | null,
  fechaFin: null as Date | null,
  fechaTrabajoCampoInicio: null as Date | null,
  fechaTrabajoCampoFin: null as Date | null,
  fechaReunionCierreGerencia: null as Date | null,
  sucursales: [] as ConClave<{ nombreSucursal: string }>[],
  entregables: [] as TipoEntregable[],
})

const errores = ref<Record<string, string>>({})
/** 409 de bloqueo optimista: se resuelve recargando, no reintentando. */
const conflicto = ref(false)

/**
 * Versión sobre la que está editando el usuario. Se captura **al sembrar el
 * formulario**, no al guardar: mandar la versión más fresca en el momento del
 * `PUT` haría que el conflicto nunca se detectara, que es justo lo contrario de
 * lo que se busca.
 */
const versionCargada = ref<string | null>(null)

// Antes del watch de sembrado, que es `immediate` y lo usa a través de `traerDelProyecto`.
const soloLectura = computed(() => props.bloqueado === true)

/** El formulario muestra fechas o moneda traídas del proyecto que todavía no se guardaron. */
const traidoDelProyecto = ref(false)

const { marcarGuardado } = useCambiosSinGuardar(
  form,
  () => guardarFormulario({ silencioso: true }),
  {
    guardarAlPreparar: () => traidoDelProyecto.value,
  },
)

/** Completa lo vacío con los datos del proyecto, si la sub-fase nunca se guardó. */
function traerDelProyecto() {
  const p = proyecto.data.value
  if (!p || soloLectura.value || query.data.value?.version !== null) return
  const fechaInicio = deFechaIso(p.fechaInicio)
  const fechaFin = deFechaIso(p.fechaFin)
  let trajo = false
  if (!form.fechaInicio && fechaInicio) {
    form.fechaInicio = fechaInicio
    trajo = true
  }
  if (!form.fechaFin && fechaFin && (!form.fechaInicio || fechaFin >= form.fechaInicio)) {
    form.fechaFin = fechaFin
    trajo = true
  }
  if (!form.moneda) {
    form.moneda = p.moneda
    trajo = true
  }
  if (trajo) {
    traidoDelProyecto.value = true
    marcarGuardado()
  }
}

watch(
  () => query.data.value,
  (datos) => {
    if (!datos) return
    traidoDelProyecto.value = false
    versionCargada.value = datos.version
    form.presupuesto = datos.presupuesto
    form.moneda = datos.moneda
    form.fechaInicio = deFechaIso(datos.fechaInicio)
    form.fechaFin = deFechaIso(datos.fechaFin)
    form.fechaTrabajoCampoInicio = deFechaIso(datos.fechaTrabajoCampoInicio)
    form.fechaTrabajoCampoFin = deFechaIso(datos.fechaTrabajoCampoFin)
    form.fechaReunionCierreGerencia = deFechaIso(datos.fechaReunionCierreGerencia)
    form.sucursales = conClaves(datos.sucursales.map((s) => ({ nombreSucursal: s.nombreSucursal })))
    form.entregables = [...datos.entregables]
    marcarGuardado()
    traerDelProyecto()
  },
  { immediate: true },
)
watch(() => proyecto.data.value, traerDelProyecto)

/** De hoy en adelante, salvo una fecha ya fijada: la guardada en la sub-fase o la del proyecto. */
const minimoInicio = computed(() =>
  minimoParaInicio(
    deFechaIso(query.data.value?.fechaInicio),
    deFechaIso(proyecto.data.value?.fechaInicio),
  ),
)

function agregarSucursal() {
  form.sucursales.push(conClave({ nombreSucursal: '' }))
}

function quitarSucursal(indice: number) {
  form.sucursales.splice(indice, 1)
  errores.value = sinErroresDeLista(errores.value, 'sucursales')
}

/** `silencioso`: sin toast de éxito (guardado previo a "Marcar preparada"). */
async function guardarFormulario({ silencioso = false } = {}): Promise<boolean> {
  errores.value = {}
  conflicto.value = false

  const resultado = tiempoRecursoSchema.safeParse({
    ...form,
    sucursales: form.sucursales.map((s, i) => ({
      nombreSucursal: s.nombreSucursal,
      orden: i + 1,
    })),
  })

  if (!resultado.success) {
    for (const issue of resultado.error.issues) {
      errores.value[issue.path.join('.')] = issue.message
    }
  }
  const errorInicio = errorInicioAnterior(form.fechaInicio, minimoInicio.value)
  if (errorInicio) errores.value.fechaInicio ??= errorInicio
  if (!resultado.success || errorInicio) return false

  const d = resultado.data
  const body: TiempoRecurso = {
    presupuesto: d.presupuesto,
    moneda: d.moneda,
    fechaInicio: aFechaIso(d.fechaInicio),
    fechaFin: aFechaIso(d.fechaFin),
    fechaTrabajoCampoInicio: aFechaIso(d.fechaTrabajoCampoInicio),
    fechaTrabajoCampoFin: aFechaIso(d.fechaTrabajoCampoFin),
    fechaReunionCierreGerencia: aFechaIso(d.fechaReunionCierreGerencia),
    sucursales: d.sucursales,
    entregables: d.entregables,
    version: versionCargada.value,
  }

  try {
    await guardar.mutateAsync(body)
    traidoDelProyecto.value = false
    marcarGuardado()
    if (!silencioso) toastExito('Se guardaron el tiempo y los recursos.', 'Guardado')
    return true
  } catch (e) {
    if (esConflictoDeEdicion(e)) conflicto.value = true
    else mostrarError(e)
    return false
  }
}

async function recargar() {
  conflicto.value = false
  await query.refetch()
}

const claseLabel = 'etiqueta-campo'

type ClaveFecha =
  | 'fechaInicio'
  | 'fechaFin'
  | 'fechaTrabajoCampoInicio'
  | 'fechaTrabajoCampoFin'
  | 'fechaReunionCierreGerencia'

/**
 * Las cinco fechas, y cómo se limitan en el calendario.
 *
 * Son dos pares —el encargo y el trabajo de campo— y cada uno se limita a sí
 * mismo en los dos sentidos: elegido el inicio, el calendario del fin no deja
 * elegir nada anterior, y al revés. Un rango que termina antes de empezar deja
 * de ser algo que el usuario escribe y el sistema le rechaza después: no se
 * puede ni elegir.
 *
 * Desde el 2026-10-01 todas tienen además piso (01/01/2000) y techo (diez años
 * desde hoy), cada par dura como mucho cinco años, y el inicio del encargo no va
 * antes de hoy salvo una fecha ya fijada (`topesDeRango`, `minimoInicio`).
 *
 * **No se encadena nada más.** Que el trabajo de campo caiga dentro del
 * encargo, o que la reunión de cierre venga después, parece razonable, pero es
 * una suposición sobre cómo trabaja cada equipo (decisión del usuario,
 * 2026-09-22). El backend valida exactamente estos dos pares y nada más.
 */
const FECHAS: { id: ClaveFecha; etiqueta: string }[] = [
  { id: 'fechaInicio', etiqueta: 'Inicio de la auditoría' },
  { id: 'fechaFin', etiqueta: 'Fin de la auditoría' },
  { id: 'fechaTrabajoCampoInicio', etiqueta: 'Inicio del trabajo de campo' },
  { id: 'fechaTrabajoCampoFin', etiqueta: 'Fin del trabajo de campo' },
  { id: 'fechaReunionCierreGerencia', etiqueta: 'Reunión de cierre con gerencia' },
]

const topesEncargo = computed(() =>
  topesDeRango(form.fechaInicio, form.fechaFin, laMasTardia(minimoInicio.value, PISO_FECHAS)),
)
const topesCampo = computed(() =>
  topesDeRango(form.fechaTrabajoCampoInicio, form.fechaTrabajoCampoFin),
)

/** `[mínimo, máximo]` del calendario de cada fecha. */
function topes(id: ClaveFecha): [Date | undefined, Date | undefined] {
  switch (id) {
    case 'fechaInicio':
      return [topesEncargo.value.inicioMin, topesEncargo.value.inicioMax]
    case 'fechaFin':
      return [topesEncargo.value.finMin, topesEncargo.value.finMax]
    case 'fechaTrabajoCampoInicio':
      return [topesCampo.value.inicioMin, topesCampo.value.inicioMax]
    case 'fechaTrabajoCampoFin':
      return [topesCampo.value.finMin, topesCampo.value.finMax]
    case 'fechaReunionCierreGerencia':
      return [PISO_FECHAS, techoFechas()]
  }
}

const ENTREGABLES = Object.keys(ETIQUETA_ENTREGABLE) as TipoEntregable[]

/*
 * La presentación por apartados (2026-10-04, pedido del autor: «que se vea más llamativo», «tal vez la 2.2 no tanto»):
 * sin índice ni estados, como la 1.1 a la 2.1, pero con lo que esta ficha tiene de propio —cuánto dura cada rango, y
 * un cronograma con las fechas elegidas—, y los entregables como tarjetas que se marcan.
 */
const ICONO_ENTREGABLE: Record<TipoEntregable, string> = {
  DICTAMEN: 'pi pi-verified',
  CARTA_CONTROL_INTERNO: 'pi pi-envelope',
  INFORME_FISCAL: 'pi pi-receipt',
}
const duracionEncargo = computed(() => duracionEntre(form.fechaInicio, form.fechaFin))
const duracionCampo = computed(() => duracionEntre(form.fechaTrabajoCampoInicio, form.fechaTrabajoCampoFin))
const periodosCronograma = computed<PeriodoCronograma[]>(() => [
  { clave: 'encargo', etiqueta: 'Encargo', inicio: form.fechaInicio, fin: form.fechaFin },
  {
    clave: 'campo',
    etiqueta: 'Trabajo de campo',
    inicio: form.fechaTrabajoCampoInicio,
    fin: form.fechaTrabajoCampoFin,
  },
  { clave: 'reunion', etiqueta: 'Reunión de cierre', inicio: form.fechaReunionCierreGerencia, hito: true },
])
/** Los dos pares de fechas, cada uno en su apartado; la reunión de cierre va sola, con el título como rótulo. */
const FECHAS_ENCARGO = FECHAS.slice(0, 2)
const FECHAS_CAMPO = FECHAS.slice(2, 4)
</script>

<template>
  <Card>
    <template #title><i class="titulo-icono pi pi-clock" aria-hidden="true" />Tiempo y recursos</template>
    <template #content>
      <EsqueletoFormulario v-if="query.isPending.value" :campos="2" con-lista />

      <ErrorDeCarga
        v-else-if="query.isError.value"
        :consulta="query"
        mensaje="No se pudo cargar el contenido de la fase."
      />

      <!-- El aviso de conflicto va dentro del mismo `v-else`: si quedara suelto,
           rompería la cadena y el formulario se mostraría también mientras carga
           o cuando el GET falló. -->
      <template v-else>
        <!-- Aparece justo después de pulsar Guardar y empuja el formulario hacia
             abajo. El fundido corto evita que el salto se lea como un error de la
             pantalla en vez de como el aviso que es. -->
        <Transition name="aparecer">
          <AvisoConflicto
            v-if="conflicto"
            :cargando="query.isFetching.value"
            @recargar="recargar"
          />
        </Transition>

        <form class="flex flex-col gap-4 mt-2" @submit.prevent="guardarFormulario()">
          <Message
            v-if="traidoDelProyecto"
            severity="info"
            size="small"
            :closable="false"
            data-testid="traido-del-proyecto"
          >
            Las fechas y la moneda vienen de los datos del proyecto. Revísalas: se guardan al pulsar
            «Guardar».
          </Message>

          <div class="grid gap-4 xl:grid-cols-2">
            <ApartadoFicha
              :id="idApartado('presupuesto')"
              icono="pi pi-wallet"
              titulo="Presupuesto y moneda"
              ayuda="Lo presupuestado para el encargo."
            >
              <div class="grid gap-3 sm:grid-cols-2">
                <div class="flex flex-col gap-1.5">
                  <label for="presupuesto" :class="claseLabel">Presupuesto</label>
                  <CampoNumero
                    input-id="presupuesto"
                    v-model="form.presupuesto"
                    placeholder="Opcional"
                    :disabled="soloLectura"
                  />
                  <Message v-if="errores.presupuesto" severity="error" size="small" variant="simple">
                    {{ errores.presupuesto }}
                  </Message>
                </div>

                <div class="flex flex-col gap-1.5">
                  <label for="monedaTR" :class="claseLabel">Moneda</label>
                  <Select
                    input-id="monedaTR"
                    v-model="form.moneda"
                    :options="MONEDAS"
                    option-label="etiqueta"
                    option-value="valor"
                    placeholder="Sin especificar"
                    show-clear
                    fluid
                    :disabled="soloLectura"
                  />
                </div>
              </div>
            </ApartadoFicha>

            <ApartadoFicha
              :id="idApartado('encargo')"
              icono="pi pi-calendar"
              titulo="Fechas del encargo"
              ayuda="Cuándo empieza y termina la auditoría."
            >
              <template v-if="duracionEncargo" #acciones>
                <span class="duracion-resumen">{{ duracionEncargo }}</span>
              </template>
                <div class="grid gap-3 sm:grid-cols-2">
                  <div v-for="campo in FECHAS_ENCARGO" :key="campo.id" class="flex flex-col gap-1.5">
                    <label :for="campo.id" :class="claseLabel">{{ campo.etiqueta }}</label>
                    <DatePicker
                      :input-id="campo.id"
                      v-model="form[campo.id]"
                      date-format="dd/mm/yy"
                      show-icon
                      icon-display="input"
                      show-button-bar
                      fluid
                      :min-date="topes(campo.id)[0]"
                      :max-date="topes(campo.id)[1]"
                      :disabled="soloLectura"
                      :invalid="!!errores[campo.id]"
                    />
                    <Message v-if="errores[campo.id]" severity="error" size="small" variant="simple">
                      {{ errores[campo.id] }}
                    </Message>
                  </div>
                </div>
            </ApartadoFicha>

            <ApartadoFicha
              :id="idApartado('campo')"
              icono="pi pi-map"
              titulo="Trabajo de campo"
              ayuda="Cuándo el equipo trabaja con la entidad."
            >
              <template v-if="duracionCampo" #acciones>
                <span class="duracion-resumen">{{ duracionCampo }}</span>
              </template>
                <div class="grid gap-3 sm:grid-cols-2">
                  <div v-for="campo in FECHAS_CAMPO" :key="campo.id" class="flex flex-col gap-1.5">
                    <label :for="campo.id" :class="claseLabel">{{ campo.etiqueta }}</label>
                    <DatePicker
                      :input-id="campo.id"
                      v-model="form[campo.id]"
                      date-format="dd/mm/yy"
                      show-icon
                      icon-display="input"
                      show-button-bar
                      fluid
                      :min-date="topes(campo.id)[0]"
                      :max-date="topes(campo.id)[1]"
                      :disabled="soloLectura"
                      :invalid="!!errores[campo.id]"
                    />
                    <Message v-if="errores[campo.id]" severity="error" size="small" variant="simple">
                      {{ errores[campo.id] }}
                    </Message>
                  </div>
                </div>
            </ApartadoFicha>

            <ApartadoFicha
              :id="idApartado('reunion')"
              icono="pi pi-comments"
              titulo="Reunión de cierre con gerencia"
              para="fechaReunionCierreGerencia"
              ayuda="Cuándo se presentan los resultados a la gerencia."
            >
              <DatePicker
                input-id="fechaReunionCierreGerencia"
                v-model="form.fechaReunionCierreGerencia"
                date-format="dd/mm/yy"
                show-icon
                icon-display="input"
                show-button-bar
                fluid
                :min-date="topes('fechaReunionCierreGerencia')[0]"
                :max-date="topes('fechaReunionCierreGerencia')[1]"
                :disabled="soloLectura"
                :invalid="!!errores.fechaReunionCierreGerencia"
              />
              <Message
                v-if="errores.fechaReunionCierreGerencia"
                severity="error"
                size="small"
                variant="simple"
              >
                {{ errores.fechaReunionCierreGerencia }}
              </Message>
            </ApartadoFicha>
          </div>

          <ApartadoFicha
            :id="idApartado('cronograma')"
            icono="pi pi-calendar-clock"
            titulo="Cronograma"
            ayuda="Las fechas de arriba, en una línea de tiempo."
          >
            <CronogramaEncargo :periodos="periodosCronograma" />
          </ApartadoFicha>

          <!-- `items-start`: la lista de sucursales crece, y las tarjetas de entregables no tienen por qué bajar con ella. -->
          <div class="grid gap-4 xl:grid-cols-2 xl:items-start">
            <ApartadoFicha
              :id="idApartado('sucursales')"
              icono="pi pi-map-marker"
              titulo="Sucursales a visitar"
              ayuda="Las ubicaciones de la entidad que el equipo visitará."
            >
              <EstadoVacio
                v-if="!form.sucursales.length"
                icono="pi pi-map-marker"
                titulo="No se registraron sucursales"
                detalle="Si la entidad opera en más de una ubicación, agrégalas."
                compacto
              />

              <TransitionGroup name="lista" tag="div" class="relative flex flex-col gap-2">
                <div
                  v-for="(sucursal, i) in form.sucursales"
                  :key="sucursal.claveLocal"
                  class="flex items-start gap-2"
                >
                  <span class="numero-lista mt-1.5" aria-hidden="true">{{ i + 1 }}</span>
                  <div class="flex flex-col gap-1 flex-1">
                    <InputText
                      v-model="sucursal.nombreSucursal"
                      placeholder="Nombre de la sucursal"
                      fluid
                      :disabled="soloLectura"
                      :invalid="!!errores[`sucursales.${i}.nombreSucursal`]"
                      :aria-label="`Sucursal ${i + 1}`"
                    />
                    <Message
                      v-if="errores[`sucursales.${i}.nombreSucursal`]"
                      severity="error"
                      size="small"
                      variant="simple"
                    >
                      {{ errores[`sucursales.${i}.nombreSucursal`] }}
                    </Message>
                  </div>
                  <Button
                    v-if="!soloLectura"
                    type="button"
                    icon="pi pi-trash"
                    text
                    rounded
                    severity="danger"
                    :aria-label="`Quitar sucursal ${i + 1}`"
                    @click="quitarSucursal(i)"
                  />
                </div>
              </TransitionGroup>

              <div v-if="!soloLectura" class="mt-1">
                <Button
                  type="button"
                  label="Agregar sucursal"
                  icon="pi pi-plus"
                  text
                  size="small"
                  @click="agregarSucursal"
                />
              </div>
            </ApartadoFicha>

            <!--
              Casillas y no una lista libre: el backend acepta solo estos tres
              valores y rechaza repetidos con un 400. Así el duplicado no existe.
              Cada casilla es una tarjeta entera que se marca: el rótulo la cubre.
            -->
            <ApartadoFicha
              :id="idApartado('entregables')"
              icono="pi pi-file-check"
              titulo="Entregables comprometidos"
              ayuda="Lo que se entrega al terminar el encargo."
            >
              <div class="grid gap-2 sm:grid-cols-3 xl:grid-cols-1 2xl:grid-cols-3">
                <div
                  v-for="tipo in ENTREGABLES"
                  :key="tipo"
                  class="opcion-entregable"
                  :class="{
                    'entregable-elegido': form.entregables.includes(tipo),
                    'entregable-deshabilitado': soloLectura,
                  }"
                >
                  <Checkbox
                    v-model="form.entregables"
                    :input-id="`entregable-${tipo}`"
                    :value="tipo"
                    :disabled="soloLectura"
                  />
                  <i :class="ICONO_ENTREGABLE[tipo]" class="opcion-entregable-icono" aria-hidden="true" />
                  <label :for="`entregable-${tipo}`" class="opcion-entregable-rotulo">
                    {{ ETIQUETA_ENTREGABLE[tipo] }}
                  </label>
                </div>
              </div>
            </ApartadoFicha>
          </div>

          <div v-if="!soloLectura" class="flex justify-end">
            <Button
              type="submit"
              label="Guardar"
              icon="pi pi-save"
              :loading="guardar.isPending.value"
            />
          </div>
        </form>
      </template>
    </template>
  </Card>
</template>
