<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Card from 'primevue/card'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import InputNumber from 'primevue/inputnumber'
import DatePicker from 'primevue/datepicker'
import Select from 'primevue/select'
import Checkbox from 'primevue/checkbox'
import Message from 'primevue/message'
import AvisoConflicto from '@/components/fase/AvisoConflicto.vue'
import { useTiempoRecurso, useGuardarTiempoRecurso } from '@/composables/useTiempoRecurso'
import { useCambiosSinGuardar } from '@/composables/useCambiosSinGuardar'
import { tiempoRecursoSchema } from '@/schemas/tiempoRecurso'
import { MONEDAS } from '@/schemas/proyecto'
import { aFechaIso, deFechaIso } from '@/lib/fecha'
import { esConflictoDeEdicion, mostrarError, sinErroresDeLista } from '@/lib/errores'
import { conClave, conClaves, type ConClave } from '@/lib/listaEditable'
import { toastExito } from '@/lib/toast'
import { ETIQUETA_ENTREGABLE, type TipoEntregable } from '@/types/domain'
import type { TiempoRecurso } from '@/api/tiempoRecurso'
import { LOCALE_NUMEROS } from '@/lib/formato'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EsqueletoFormulario from '@/components/esqueleto/EsqueletoFormulario.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'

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
 */
const props = defineProps<{ faseId: number; bloqueado?: boolean }>()

const query = useTiempoRecurso(() => props.faseId)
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

const { marcarGuardado } = useCambiosSinGuardar(form, () => guardarFormulario({ silencioso: true }))

watch(
  () => query.data.value,
  (datos) => {
    if (!datos) return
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
  },
  { immediate: true },
)

const soloLectura = computed(() => props.bloqueado === true)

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
    return false
  }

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

const claseLabel = 'text-sm font-medium text-surface-900 dark:text-surface-100'

type ClaveFecha =
  | 'fechaInicio'
  | 'fechaFin'
  | 'fechaTrabajoCampoInicio'
  | 'fechaTrabajoCampoFin'
  | 'fechaReunionCierreGerencia'

/**
 * Las cinco fechas, y qué otra fecha limita a cada una en el calendario.
 *
 * Son dos pares —el encargo y el trabajo de campo— y cada uno se limita a sí
 * mismo en los dos sentidos: elegido el inicio, el calendario del fin no deja
 * elegir nada anterior, y al revés. Un rango que termina antes de empezar deja
 * de ser algo que el usuario escribe y el sistema le rechaza después: no se
 * puede ni elegir.
 *
 * Mover un rango entero hacia adelante obliga a cambiar primero el fin y
 * después el inicio. Es un orden distinto, no un callejón: el fin nunca tiene
 * tope superior.
 *
 * **No se encadena nada más.** Que el trabajo de campo caiga dentro del
 * encargo, o que la reunión de cierre venga después, parece razonable, pero es
 * una suposición sobre cómo trabaja cada equipo (decisión del usuario,
 * 2026-09-22). El backend valida exactamente estos dos pares y nada más.
 */
const FECHAS: {
  id: ClaveFecha
  etiqueta: string
  noAntesDe?: ClaveFecha
  noDespuesDe?: ClaveFecha
}[] = [
  { id: 'fechaInicio', etiqueta: 'Inicio de la auditoría', noDespuesDe: 'fechaFin' },
  { id: 'fechaFin', etiqueta: 'Fin de la auditoría', noAntesDe: 'fechaInicio' },
  {
    id: 'fechaTrabajoCampoInicio',
    etiqueta: 'Inicio del trabajo de campo',
    noDespuesDe: 'fechaTrabajoCampoFin',
  },
  {
    id: 'fechaTrabajoCampoFin',
    etiqueta: 'Fin del trabajo de campo',
    noAntesDe: 'fechaTrabajoCampoInicio',
  },
  { id: 'fechaReunionCierreGerencia', etiqueta: 'Reunión de cierre con gerencia' },
]

/** El tope que impone la otra fecha del par, o ninguno mientras esa otra no se haya elegido. */
function limite(clave: ClaveFecha | undefined): Date | undefined {
  return clave ? (form[clave] ?? undefined) : undefined
}

const ENTREGABLES = Object.keys(ETIQUETA_ENTREGABLE) as TipoEntregable[]
</script>

<template>
  <Card>
    <template #title>Tiempo y recursos</template>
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

        <form class="flex flex-col gap-5 mt-2" @submit.prevent="guardarFormulario()">
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="flex flex-col gap-1.5">
              <label for="presupuesto" :class="claseLabel">Presupuesto</label>
              <InputNumber
                :locale="LOCALE_NUMEROS"
                input-id="presupuesto"
                v-model="form.presupuesto"
                :max-fraction-digits="2"
                fluid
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

            <div v-for="campo in FECHAS" :key="campo.id" class="flex flex-col gap-1.5">
              <label :for="campo.id" :class="claseLabel">{{ campo.etiqueta }}</label>
              <DatePicker
                :input-id="campo.id"
                v-model="form[campo.id]"
                date-format="dd/mm/yy"
                show-icon
                icon-display="input"
                show-button-bar
                fluid
                :min-date="limite(campo.noAntesDe)"
                :max-date="limite(campo.noDespuesDe)"
                :disabled="soloLectura"
                :invalid="!!errores[campo.id]"
              />
              <Message v-if="errores[campo.id]" severity="error" size="small" variant="simple">
                {{ errores[campo.id] }}
              </Message>
            </div>
          </div>

          <section class="flex flex-col gap-3">
            <h3 :class="claseLabel">Sucursales a visitar</h3>

            <EstadoVacio
              v-if="!form.sucursales.length"
              icono="pi pi-map-marker"
              titulo="No se registraron sucursales"
              detalle="Si la entidad opera en más de una ubicación, listalas acá: condicionan el tiempo y los recursos del encargo."
              compacto
            />

            <TransitionGroup name="lista" tag="div" class="relative flex flex-col gap-2">
              <div
                v-for="(sucursal, i) in form.sucursales"
                :key="sucursal.claveLocal"
                class="flex items-start gap-2"
              >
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

            <div v-if="!soloLectura">
              <Button
                type="button"
                label="Agregar sucursal"
                icon="pi pi-plus"
                text
                size="small"
                @click="agregarSucursal"
              />
            </div>
          </section>

          <!--
          Casillas y no una lista libre: el backend acepta solo estos tres
          valores y rechaza repetidos con un 400. Así el duplicado no existe.
        -->
          <section class="flex flex-col gap-2">
            <h3 :class="claseLabel">Entregables comprometidos</h3>
            <div class="flex flex-col gap-2">
              <div v-for="tipo in ENTREGABLES" :key="tipo" class="flex items-center gap-2">
                <Checkbox
                  v-model="form.entregables"
                  :input-id="`entregable-${tipo}`"
                  :value="tipo"
                  :disabled="soloLectura"
                />
                <label :for="`entregable-${tipo}`" class="text-sm">
                  {{ ETIQUETA_ENTREGABLE[tipo] }}
                </label>
              </div>
            </div>
          </section>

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
