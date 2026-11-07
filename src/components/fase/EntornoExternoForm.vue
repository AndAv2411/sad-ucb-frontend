<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Card from 'primevue/card'
import Button from 'primevue/button'
import Textarea from 'primevue/textarea'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import AvisoConflicto from '@/components/fase/AvisoConflicto.vue'
import { useEntornoExterno, useGuardarEntornoExterno } from '@/composables/useEntornoExterno'
import { useCambiosSinGuardar } from '@/composables/useCambiosSinGuardar'
import { entornoExternoSchema } from '@/schemas/entornoExterno'
import { esConflictoDeEdicion, mostrarError, sinErroresDeLista } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { conClave, conClaves, type ConClave } from '@/lib/listaEditable'
import type { EntornoExterno } from '@/api/entornoExterno'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EsqueletoFormulario from '@/components/esqueleto/EsqueletoFormulario.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import ApartadoFicha from '@/components/ficha/ApartadoFicha.vue'
import IndiceFicha from '@/components/ficha/IndiceFicha.vue'
import { idApartado, listaConTexto, tieneTexto } from '@/lib/ficha'
import { useFichaPorApartados } from '@/composables/useFichaPorApartados'

/**
 * Sub-fase 1.1 — Entorno externo (Figura 21).
 *
 * La tabla de competidores es **reemplazo completo**: no hay CRUD por fila, el
 * PUT manda siempre la lista entera y el backend borra e inserta de nuevo. Por
 * eso se edita todo en memoria y se guarda de una sola vez.
 */
const props = defineProps<{ faseId: number; bloqueado?: boolean }>()

const query = useEntornoExterno(() => props.faseId)
const guardar = useGuardarEntornoExterno(() => props.faseId)

const form = reactive({
  sectorEconomico: '',
  marcoRegulatorio: '',
  marcoNormativo: '',
  factoresEconomicosActuales: '',
  objetivosEstrategias: '',
  cumplimientoLeyes: '',
  competidores: [] as ConClave<{ razonSocial: string }>[],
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

const { hayCambios, marcarGuardado } = useCambiosSinGuardar(form, () =>
  guardarFormulario({ silencioso: true }),
)

// El GET responde 200 con todo en null cuando la fase está vacía (nunca 404).
watch(
  () => query.data.value,
  (datos) => {
    if (!datos) return
    versionCargada.value = datos.version
    form.sectorEconomico = datos.sectorEconomico ?? ''
    form.marcoRegulatorio = datos.marcoRegulatorio ?? ''
    form.marcoNormativo = datos.marcoNormativo ?? ''
    form.factoresEconomicosActuales = datos.factoresEconomicosActuales ?? ''
    form.objetivosEstrategias = datos.objetivosEstrategias ?? ''
    form.cumplimientoLeyes = datos.cumplimientoLeyes ?? ''
    form.competidores = conClaves(datos.competidores.map((c) => ({ razonSocial: c.razonSocial })))
    marcarGuardado()
  },
  { immediate: true },
)

function agregarCompetidor() {
  form.competidores.push(conClave({ razonSocial: '' }))
}

function quitarCompetidor(indice: number) {
  form.competidores.splice(indice, 1)
  errores.value = sinErroresDeLista(errores.value, 'competidores')
}

const soloLectura = computed(() => props.bloqueado === true)

/**
 * `silencioso`: sin toast de éxito. Lo usa el guardado previo a "Marcar
 * preparada", que avisa una sola vez por los dos pasos.
 */
async function guardarFormulario({ silencioso = false } = {}): Promise<boolean> {
  errores.value = {}
  conflicto.value = false

  const resultado = entornoExternoSchema.safeParse({
    ...form,
    competidores: form.competidores.map((c, i) => ({ razonSocial: c.razonSocial, orden: i + 1 })),
  })

  if (!resultado.success) {
    for (const issue of resultado.error.issues) {
      errores.value[issue.path.join('.')] = issue.message
    }
    return false
  }

  // `orden` se deriva de la posición en la lista: es lo único que el backend
  // usa para reconstruir el mismo orden al releer.
  const body: EntornoExterno = {
    sectorEconomico: resultado.data.sectorEconomico || null,
    marcoRegulatorio: resultado.data.marcoRegulatorio || null,
    marcoNormativo: resultado.data.marcoNormativo || null,
    factoresEconomicosActuales: resultado.data.factoresEconomicosActuales || null,
    objetivosEstrategias: resultado.data.objetivosEstrategias || null,
    cumplimientoLeyes: resultado.data.cumplimientoLeyes || null,
    competidores: resultado.data.competidores,
    version: versionCargada.value,
  }

  try {
    await guardar.mutateAsync(body)
    marcarGuardado()
    if (!silencioso) toastExito('Se guardó el entorno externo.', 'Guardado')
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

/**
 * Los campos de texto de la sub-fase, con el mismo patrón que la 1.2.
 *
 * El marco regulatorio y el normativo eran un solo campo hasta el 2026-09-19.
 * La cátedra pidió separarlos porque se confunden: uno es el entorno legal del
 * **negocio** (quién regula a la entidad) y el otro el marco técnico del
 * **trabajo** (bajo qué normas se preparan y se auditan los estados
 * financieros). Por eso la ayuda de cada uno **nombra al otro**: lo que hace
 * falta no es definir cada término por separado, es saber cuál de los dos
 * corresponde a lo que se está por escribir.
 *
 * La ayuda va en un `<p>` persistente y no en un `placeholder` justamente por
 * eso: el placeholder desaparece con la primera tecla, que es cuando más se
 * necesita. Desde el 2026-10-04 las ayudas son de una frase y sin ejemplos
 * (pedido del autor), pero la de cada marco sigue nombrando al otro.
 *
 * El `id` está acotado a las claves de texto (`ClaveTexto`) porque `form` tiene
 * además `competidores`: sin eso, `form[campo.id]` se infiere como
 * `string | ConClave<…>[]` y el `Textarea` lo rechaza. Es la única línea que la
 * 1.1 necesita y la 1.2 no.
 */
type ClaveTexto =
  | 'sectorEconomico'
  | 'marcoRegulatorio'
  | 'marcoNormativo'
  | 'factoresEconomicosActuales'
  | 'objetivosEstrategias'
  | 'cumplimientoLeyes'

const CAMPOS = [
  {
    id: 'sectorEconomico',
    etiqueta: 'Sector económico',
    icono: 'pi pi-chart-bar',
    pareja: false,
    ayuda: 'El rubro y el mercado en que opera la entidad.',
  },
  {
    id: 'marcoRegulatorio',
    etiqueta: 'Marco regulatorio',
    icono: 'pi pi-building-columns',
    pareja: true,
    ayuda: 'Las leyes y los entes que regulan a la entidad. Las normas contables y de auditoría van en «Marco normativo».',
  },
  {
    id: 'marcoNormativo',
    etiqueta: 'Marco normativo',
    icono: 'pi pi-book',
    pareja: true,
    ayuda: 'Las normas con que se preparan y se auditan los estados financieros. Las leyes del sector van en «Marco regulatorio».',
  },
  // V69 (NIA 250): junto a los marcos, pero no es lo mismo que el regulatorio: aquel dice qué normas aplican.
  {
    id: 'cumplimientoLeyes',
    etiqueta: 'Cumplimiento de leyes y regulaciones',
    icono: 'pi pi-verified',
    pareja: false,
    ayuda: 'Cómo cumple la entidad las leyes y regulaciones que le aplican, y qué riesgo hay de que las incumpla.',
  },
  {
    id: 'factoresEconomicosActuales',
    etiqueta: 'Factores económicos actuales',
    icono: 'pi pi-chart-line',
    pareja: false,
    ayuda: 'La situación económica que hoy afecta al negocio.',
  },
  {
    id: 'objetivosEstrategias',
    etiqueta: 'Objetivos, estrategias y riesgos del negocio',
    icono: 'pi pi-flag',
    pareja: false,
    ayuda: 'Qué se propone la entidad, cómo piensa lograrlo y qué puede salirle mal.',
  },
] as const satisfies readonly {
  id: ClaveTexto
  etiqueta: string
  ayuda: string
  icono: string
  /** Los dos marcos van lado a lado en una pantalla ancha: son la pareja que se confunde, y así se leen juntos. */
  pareja: boolean
}[]

/*
 * La ficha por apartados (2026-10-04): los cinco textos y la lista de competidores, en el orden de la pantalla. Cada
 * uno se marca completo con su botón (ver `useFichaPorApartados`).
 */
const { apartados, propsDe, activo, alEntrar, alSalir, celebrarTodo, cargandoMarcas } = useFichaPorApartados(
  () => props.faseId,
  () => [
    ...CAMPOS.map((c) => ({
      clave: c.id,
      titulo: c.etiqueta,
      icono: c.icono,
      destino: c.id,
      conTexto: tieneTexto(form[c.id]),
      partes: [form[c.id]],
    })),
    {
      clave: 'competidores',
      titulo: 'Competidores',
      icono: 'pi pi-shop',
      conTexto: listaConTexto(form.competidores, (c) => c.razonSocial),
      partes: form.competidores.map((c) => c.razonSocial),
    },
  ],
  guardarAntesDeMarcar,
)
/** Lo que se marca completo es lo que queda guardado: si hay cambios, se guardan antes (sin aviso de éxito). */
function guardarAntesDeMarcar(): Promise<boolean> {
  return hayCambios.value ? guardarFormulario({ silencioso: true }) : Promise.resolve(true)
}
</script>

<template>
  <Card>
    <template #title><i class="titulo-icono pi pi-globe" aria-hidden="true" />Entorno externo</template>
    <template #content>
      <EsqueletoFormulario v-if="query.isPending.value || cargandoMarcas" :campos="6" con-lista />

      <ErrorDeCarga v-else-if="query.isError.value" :consulta="query" mensaje="No se pudo cargar el contenido de la fase." />

      <!-- El aviso de conflicto va dentro del mismo `v-else`: si quedara suelto,
           rompería la cadena y el formulario se mostraría también mientras carga
           o cuando el GET falló. -->
      <template v-else>
        <!-- Aparece justo después de pulsar Guardar y empuja el formulario hacia
             abajo. El fundido corto evita que el salto se lea como un error de la
             pantalla en vez de como el aviso que es. -->
        <Transition name="aparecer">
          <AvisoConflicto v-if="conflicto" :cargando="query.isFetching.value" @recargar="recargar" />
        </Transition>

        <!--
          Por apartados, con un índice al costado (2026-10-04, pedido del autor: «que se vea más llamativo»). Ver
          `ApartadoFicha` e `IndiceFicha`.
        -->
        <div class="ficha-con-indice mt-2">
          <form
            class="flex min-w-0 flex-col gap-4"
            @submit.prevent="guardarFormulario()"
            @focusin="alEntrar"
            @focusout="alSalir"
          >
            <IndiceFicha class="lg:hidden" compacto :apartados="apartados" :celebrar="celebrarTodo" />

            <div class="grid gap-4 xl:grid-cols-2">
              <ApartadoFicha
                v-for="campo in CAMPOS"
                :id="idApartado(campo.id)"
                :key="campo.id"
                :class="{ 'xl:col-span-2': !campo.pareja }"
                :icono="campo.icono"
                :titulo="campo.etiqueta"
                :para="campo.id"
                :ayuda="campo.ayuda"
                v-bind="propsDe(campo.id)"
                :editable="!soloLectura"
              >
                <Textarea
                  :id="campo.id"
                  v-model="form[campo.id]"
                  rows="3"
                  auto-resize
                  fluid
                  :disabled="soloLectura"
                  :invalid="!!errores[campo.id]"
                />
                <Message v-if="errores[campo.id]" severity="error" size="small" variant="simple">
                  {{ errores[campo.id] }}
                </Message>
              </ApartadoFicha>
            </div>

            <ApartadoFicha
              :id="idApartado('competidores')"
              icono="pi pi-shop"
              titulo="Competidores"
              ayuda="Los más relevantes del sector."
              v-bind="propsDe('competidores')"
              :editable="!soloLectura"
            >
              <template v-if="!soloLectura" #acciones>
                <Button
                  type="button"
                  label="Agregar"
                  icon="pi pi-plus"
                  text
                  size="small"
                  @click="agregarCompetidor"
                />
              </template>

              <EstadoVacio
                v-if="!form.competidores.length"
                icono="pi pi-building"
                titulo="Sin competidores registrados"
                detalle="Agrega los competidores más relevantes del sector en el que opera la entidad."
                compacto
              />

              <!--
                `<TransitionGroup>` y no un `<div>` pelado: al quitar una fila del
                medio, las de abajo suben deslizándose (FLIP) en vez de saltar. La
                clave es `claveLocal`, no el índice — con el índice, Vue creería
                que la fila que se fue es la última y animaría la equivocada.

                `relative` es necesario porque `.lista-leave-active` saca al
                elemento saliente del flujo con `position: absolute`.
              -->
              <TransitionGroup name="lista" tag="div" class="relative flex flex-col gap-3">
                <div
                  v-for="(competidor, i) in form.competidores"
                  :key="competidor.claveLocal"
                  class="flex flex-col gap-1"
                >
                  <div class="flex items-center gap-2">
                    <span class="numero-lista" aria-hidden="true">{{ i + 1 }}</span>
                    <InputText
                      v-model="competidor.razonSocial"
                      fluid
                      :disabled="soloLectura"
                      placeholder="Razón social del competidor"
                      :invalid="!!errores[`competidores.${i}.razonSocial`]"
                      :aria-label="`Competidor ${i + 1}`"
                    />
                    <Button
                      v-if="!soloLectura"
                      type="button"
                      text
                      rounded
                      severity="danger"
                      icon="pi pi-times"
                      aria-label="Quitar competidor"
                      @click="quitarCompetidor(i)"
                    />
                  </div>
                  <Message
                    v-if="errores[`competidores.${i}.razonSocial`]"
                    severity="error"
                    size="small"
                    variant="simple"
                    class="ml-9"
                  >
                    {{ errores[`competidores.${i}.razonSocial`] }}
                  </Message>
                </div>
              </TransitionGroup>
            </ApartadoFicha>

            <div v-if="!soloLectura" class="flex justify-end">
              <Button
                type="submit"
                label="Guardar"
                icon="pi pi-save"
                :loading="guardar.isPending.value"
              />
            </div>
          </form>

          <IndiceFicha
            class="hidden lg:block lg:sticky lg:top-4"
            :apartados="apartados"
            :activo="activo"
            :celebrar="celebrarTodo"
          />
        </div>
      </template>
    </template>
  </Card>
</template>
