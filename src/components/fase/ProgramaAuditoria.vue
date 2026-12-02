<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Card from 'primevue/card'
import Button from 'primevue/button'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'
import Select from 'primevue/select'
import SelectButton from 'primevue/selectbutton'
import MultiSelect from 'primevue/multiselect'
import Tag from 'primevue/tag'
import Message from 'primevue/message'
import { useConfirm } from 'primevue/useconfirm'
import EsqueletoTabla from '@/components/esqueleto/EsqueletoTabla.vue'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import AvisoConflicto from '@/components/fase/AvisoConflicto.vue'
import SugerenciasProcedimientoIa from '@/components/fase/SugerenciasProcedimientoIa.vue'
import { claveConsulta, consultaIa } from '@/lib/consultasIa'
import {
  useActualizarProcedimiento,
  useBorrarProcedimiento,
  useCrearProcedimiento,
  useProcedimientos,
} from '@/composables/useProgramaAuditoria'
import { useIndiceFases } from '@/composables/useFases'
import { useRiesgos } from '@/composables/useRiesgos'
import { useCiclos } from '@/composables/useCiclos'
import { useMaterialidad41 } from '@/composables/useMaterialidad'
import { useMiembros } from '@/composables/useProyectos'
import { useAlcanceObjetivo } from '@/composables/useAlcanceObjetivo'
import {
  etiquetasEquipo,
  etiquetasMiembros,
  fueraDeLasListas as estaFuera,
  gruposResponsables,
} from '@/lib/responsables'
import { esConflictoDeEdicion, mensajeError, mostrarError } from '@/lib/errores'
import { MAXIMO_JUSTIFICACION, avisoJustificacion, iaHabilitada, sinRespaldoNormativo } from '@/lib/ia'
import { toastExito, toastInfo } from '@/lib/toast'
import { agruparProcedimientos, cuentasConocidas } from '@/lib/programa'
import { MAX_CUENTA_PROCEDIMIENTO, MAX_REFERENCIA_NIA } from '@/schemas/limites'
import {
  ASERCIONES_OPCIONES,
  ETIQUETA_ASERCION,
  type Asercion,
  type Procedimiento,
  type SugerenciaProcedimiento,
} from '@/api/programa'

/**
 * Programa de auditoría (sub-fase 5.3, Figura 35).
 *
 * Cada procedimiento responde, normalmente, a un riesgo evaluado en 4.3: el programa es la respuesta
 * del auditor a esos riesgos (NIA 330). Cada uno va en un **ciclo** o en una **cuenta**, exactamente uno
 * de los dos (B7 del Dr. Mendoza, V52), y así se agrupa: ciclos, cuentas, y al final los que no tienen
 * ninguno (anteriores a V52, o de un ciclo borrado), con un aviso para asignarles uno. Es un CRUD de filas como la matriz de riesgos, con el mismo bloqueo optimista y
 * el mismo candado de la IA: «Sugerir procedimientos con IA» propone, y el estudiante acepta
 * —justificando— o descarta.
 */
const props = defineProps<{ faseId: number; proyectoId: number; bloqueado?: boolean }>()

const confirm = useConfirm()
const query = useProcedimientos(() => props.faseId)
const crear = useCrearProcedimiento(() => props.faseId)
const actualizar = useActualizarProcedimiento(() => props.faseId)
const borrar = useBorrarProcedimiento(() => props.faseId)

// Las opciones: los riesgos de la 4.3 del proyecto, sus ciclos, y como responsables el equipo de 2.1 y los miembros.
const indice = useIndiceFases(() => props.proyectoId)
const faseDe = (codigo: string) =>
  indice.data.value?.flatMap((g) => g.fases).find((f) => f.codigo === codigo)?.id ?? 0
const fase43 = computed(() => faseDe('4.3'))
const fase21 = computed(() => faseDe('2.1'))
const riesgos = useRiesgos(fase43)
const ciclos = useCiclos(() => props.proyectoId)
const miembros = useMiembros(() => props.proyectoId)
const alcance = useAlcanceObjetivo(fase21)
const materialidad = useMaterialidad41(() => props.proyectoId)

const opcionesRiesgo = computed(() =>
  (riesgos.data.value ?? []).map((r) => ({ valor: r.id, etiqueta: r.descripcion })),
)
const opcionesCiclo = computed(() =>
  (ciclos.data.value ?? []).map((c) => ({ valor: c.id, etiqueta: c.nombre })),
)
const OPCIONES_UBICACION: { valor: 'ciclo' | 'cuenta'; etiqueta: string }[] = [
  { valor: 'ciclo', etiqueta: 'Ciclo' },
  { valor: 'cuenta', etiqueta: 'Cuenta' },
]
/** Las específicas de la 4.1 y las que ya usa el programa: ayudan a escribir la misma cuenta siempre igual. */
const cuentasSugeridas = computed(() =>
  cuentasConocidas(
    (materialidad.value?.materialidadesEspecificas ?? []).map((m) => m.cuenta),
    filas.value.map((p) => p.cuenta),
  ),
)

/**
 * Al elegir un riesgo que ya tiene ciclo (4.3 clasifica por ciclo desde el 2026-09-30), el procedimiento lo hereda
 * si todavía no tenía ni ciclo ni cuenta: es lo que casi siempre corresponde, y se puede cambiar.
 */
function alElegirRiesgo(riesgoId: number | null) {
  const ciclo = riesgos.data.value?.find((r) => r.id === riesgoId)?.cicloId
  if (ciclo && form.cicloId == null && !form.cuenta.trim()) {
    form.cicloId = ciclo
    form.ubicacion = 'ciclo'
  }
}

/** "Existencia, Valoración", o una raya si no tiene ninguna. */
function etiquetasAserciones(aserciones: Asercion[]): string {
  return aserciones.length ? aserciones.map((a) => ETIQUETA_ASERCION[a]).join(', ') : '—'
}

// El responsable: el equipo de 2.1 primero, después los miembros (ver `lib/responsables.ts`).
const equipo21 = computed(() => etiquetasEquipo(alcance.data.value?.equipo ?? []))
const deMiembros = computed(() => etiquetasMiembros(miembros.data.value ?? []))
const fueraDeLasListas = (texto: string | null) =>
  estaFuera(texto, equipo21.value, deMiembros.value)
const opcionesResponsable = computed(() =>
  gruposResponsables(equipo21.value, deMiembros.value, form.responsable),
)
const matrizVacia = computed(() => riesgos.isSuccess.value && !opcionesRiesgo.value.length)

const soloLectura = computed(() => props.bloqueado === true)
const filas = computed(() => query.data.value ?? [])
const guardando = computed(() => crear.isPending.value || actualizar.isPending.value)

/** Ciclos, después cuentas, y al final los que no tienen ninguno (`lib/programa`). */
const grupos = computed(() => agruparProcedimientos(filas.value))

// --- Diálogo de alta / edición ---------------------------------------------

const abierto = ref(false)
const enEdicion = ref<Procedimiento | null>(null)
/** Un alta a partir de una sugerencia de la IA («Editar y aceptar»). */
const semilla = ref<{ sugerencia: SugerenciaProcedimiento; clave: number } | null>(null)
const errores = ref<Record<string, string>>({})
const errorServidor = ref('')
const conflicto = ref(false)

const form = reactive({
  procedimiento: '',
  riesgoId: null as number | null,
  /** Dónde va: en un ciclo o en una cuenta (V52). Se guardan los dos campos, pero solo se manda el elegido. */
  ubicacion: 'ciclo' as 'ciclo' | 'cuenta',
  cicloId: null as number | null,
  cuenta: '',
  aserciones: [] as Asercion[],
  responsable: null as string | null,
  referenciaPapelTrabajo: '',
  referenciaNia: '',
  justificacionAceptacion: '',
})

const pideJustificacion = computed(
  () => (semilla.value !== null && !enEdicion.value) || enEdicion.value?.sugeridoPorIa === true,
)

const sugerenciasAbiertas = ref(false)
/** Consulta a la IA en curso para esta sub-fase, aunque se haya pedido antes de salir y volver. */
const consultandoIa = computed(
  () => consultaIa(claveConsulta('procedimientos', props.faseId)).consultando,
)
const dialogoSugerencias = ref<InstanceType<typeof SugerenciasProcedimientoIa> | null>(null)
/** En un despliegue sin IA (la prueba piloto) el botón no se ofrece. */
const conIa = iaHabilitada()

watch(abierto, (v) => {
  if (v) sembrar()
  else if (semilla.value) {
    semilla.value = null
    sugerenciasAbiertas.value = true
  }
})

function sembrar() {
  const p = enEdicion.value
  const s = p ? null : semilla.value?.sugerencia
  errores.value = {}
  errorServidor.value = ''
  conflicto.value = false
  form.procedimiento = p?.procedimiento ?? s?.procedimiento ?? ''
  form.riesgoId = p?.riesgoId ?? s?.riesgoId ?? null
  form.cicloId = p?.cicloId ?? s?.cicloId ?? null
  form.cuenta = p?.cuenta ?? s?.cuenta ?? ''
  // Lo que ya tiene; si no tiene nada, ciclo, salvo que el proyecto no tenga ninguno.
  form.ubicacion = form.cicloId != null ? 'ciclo' : form.cuenta || !opcionesCiclo.value.length ? 'cuenta' : 'ciclo'
  form.aserciones = [...(p?.aserciones ?? s?.aserciones ?? [])]
  form.responsable = p?.responsable ?? null
  form.referenciaPapelTrabajo = p?.referenciaPapelTrabajo ?? ''
  form.referenciaNia = p?.referenciaNia ?? s?.referenciaNia ?? ''
  form.justificacionAceptacion = p?.justificacionAceptacion ?? ''
}

function abrirAlta() {
  enEdicion.value = null
  semilla.value = null
  abierto.value = true
}

function abrirEdicion(p: Procedimiento) {
  enEdicion.value = p
  semilla.value = null
  abierto.value = true
}

function editarSugerencia(sugerencia: SugerenciaProcedimiento, clave: number) {
  sugerenciasAbiertas.value = false
  enEdicion.value = null
  semilla.value = { sugerencia, clave }
  abierto.value = true
}

async function recargar() {
  const id = enEdicion.value?.id
  await query.refetch()
  const actual = query.data.value?.find((x) => x.id === id)
  if (!actual) {
    abierto.value = false
    toastInfo('Ese procedimiento ya no está en el programa: otra persona lo eliminó.', 'Programa')
    return
  }
  enEdicion.value = actual
  sembrar()
}

async function guardar() {
  errores.value = {}
  errorServidor.value = ''
  conflicto.value = false
  const procedimiento = form.procedimiento.trim()
  if (!procedimiento) errores.value.procedimiento = 'Describe el procedimiento'
  else if (procedimiento.length > 5000) errores.value.procedimiento = 'Máximo 5000 caracteres'
  const cuenta = form.cuenta.replace(/\s+/g, ' ').trim()
  if (form.ubicacion === 'ciclo' && form.cicloId == null) errores.value.ubicacion = 'Elige el ciclo'
  else if (form.ubicacion === 'cuenta' && !cuenta) errores.value.ubicacion = 'Escribe la cuenta'
  else if (form.ubicacion === 'cuenta' && cuenta.length > MAX_CUENTA_PROCEDIMIENTO)
    errores.value.ubicacion = `Máximo ${MAX_CUENTA_PROCEDIMIENTO} caracteres`
  if (form.referenciaPapelTrabajo.trim().length > 20) errores.value.referenciaPapelTrabajo = 'Máximo 20 caracteres'
  if (form.referenciaNia.trim().length > MAX_REFERENCIA_NIA)
    errores.value.referenciaNia = `Máximo ${MAX_REFERENCIA_NIA} caracteres`
  const aviso = pideJustificacion.value ? avisoJustificacion(form.justificacionAceptacion) : ''
  if (aviso) errores.value.justificacionAceptacion = aviso
  if (Object.keys(errores.value).length) return

  const body = {
    procedimiento,
    riesgoId: form.riesgoId,
    // Exactamente uno de los dos (V52): el que no se eligió va en null.
    cicloId: form.ubicacion === 'ciclo' ? form.cicloId : null,
    cuenta: form.ubicacion === 'cuenta' ? cuenta : null,
    aserciones: form.aserciones,
    responsable: form.responsable,
    referenciaPapelTrabajo: form.referenciaPapelTrabajo.trim() || null,
    referenciaNia: form.referenciaNia.trim() || null,
    justificacionAceptacion: pideJustificacion.value ? form.justificacionAceptacion.trim() : null,
  }
  try {
    if (enEdicion.value)
      await actualizar.mutateAsync({
        id: enEdicion.value.id,
        body: { ...body, version: enEdicion.value.version },
      })
    else
      await crear.mutateAsync({
        ...body,
        sugeridoPorIa: semilla.value !== null,
        // De la sugerencia tal como llegó, no de lo que se haya escrito en el formulario (V54).
        sinRespaldoNormativo: semilla.value !== null && sinRespaldoNormativo(semilla.value.sugerencia),
      })
    const desdeSugerencia = semilla.value
    if (desdeSugerencia) dialogoSugerencias.value?.marcarAceptada(desdeSugerencia.clave)
    abierto.value = false
    toastExito(
      enEdicion.value
        ? 'Se guardó el procedimiento.'
        : desdeSugerencia
          ? 'Se agregó al programa con la marca «IA».'
          : 'Se agregó el procedimiento.',
      'Programa de auditoría',
    )
  } catch (e) {
    if (esConflictoDeEdicion(e)) conflicto.value = true
    else errorServidor.value = mensajeError(e)
  }
}

function confirmarBorrado(p: Procedimiento) {
  confirm.require({
    header: 'Eliminar procedimiento',
    message: `¿Eliminar "${p.procedimiento.slice(0, 80)}"? No se puede deshacer.`,
    icon: 'pi pi-exclamation-triangle',
    acceptProps: { label: 'Eliminar', severity: 'danger' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await borrar.mutateAsync(p.id)
        toastExito('Procedimiento eliminado.')
      } catch (e) {
        mostrarError(e)
      }
    },
  })
}

const claseLabel = 'etiqueta-campo'
const claseTenue = 'texto-secundario'
</script>

<template>
  <Card>
    <template #title>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span>Programa de auditoría</span>
        <div v-if="!soloLectura" class="flex items-center gap-2">
          <!--
            Punto 2 del candado pedagógico (2026-09-28). Deshabilitado con la matriz de 4.3 vacía: la IA
            propone respuestas a riesgos, y sin riesgos no hay a qué responder.
          -->
          <Button
            v-if="conIa"
            :label="consultandoIa ? 'IA consultando…' : 'Sugerir procedimientos con IA'"
            :icon="consultandoIa ? 'pi pi-spin pi-spinner' : 'pi pi-sparkles'"
            size="small"
            class="boton-ia"
            :disabled="matrizVacia"
            v-tooltip.top="
              matrizVacia
                ? 'Primero registra riesgos en la matriz de 4.3'
                : consultandoIa
                  ? 'La IA sigue trabajando: ábrelo para ver el avance'
                  : undefined
            "
            data-testid="abrir-sugerencias-procedimientos"
            @click="sugerenciasAbiertas = true"
          />
          <Button
            label="Agregar procedimiento"
            icon="pi pi-plus"
            size="small"
            data-testid="agregar-procedimiento"
            @click="abrirAlta"
          />
        </div>
      </div>
    </template>

    <template #content>
      <p class="text-sm mb-4" :class="claseTenue">
        Cada procedimiento responde a un riesgo evaluado en 4.3. El programa es la respuesta del
        auditor a esos riesgos (NIA 330).
      </p>

      <Message v-if="matrizVacia && !soloLectura" severity="secondary" size="small" class="mb-4">
        La matriz de riesgos de 4.3 está vacía. Puedes agregar procedimientos generales, pero para
        vincularlos a un riesgo, y para las sugerencias de la IA, primero hay que registrar riesgos.
      </Message>

      <EsqueletoTabla v-if="query.isPending.value" :filas="3" />

      <ErrorDeCarga
        v-else-if="query.isError.value"
        :consulta="query"
        mensaje="No se pudo cargar el programa de auditoría."
      />

      <EstadoVacio
        v-else-if="!filas.length"
        icono="pi pi-list-check"
        titulo="El programa todavía no tiene procedimientos"
        detalle="Agrega los procedimientos con los que vas a responder a cada riesgo, o pide sugerencias a la IA."
      />

      <div v-else class="flex flex-col gap-6">
        <section v-for="grupo in grupos" :key="grupo.clave" data-testid="grupo-ciclo">
          <h3 class="text-sm font-semibold text-surface-900 dark:text-surface-0 mb-2">
            {{ grupo.titulo }}
          </h3>
          <Message
            v-if="grupo.tipo === 'ninguno' && !soloLectura"
            severity="warn"
            size="small"
            class="mb-2"
            data-testid="aviso-sin-ubicacion"
          >
            Asígnales un ciclo o una cuenta: cada procedimiento va en uno de los dos.
          </Message>
          <DataTable :value="grupo.procedimientos" data-key="id" class="text-sm">
            <Column header="Riesgo (de 4.3)" class="w-56">
              <template #body="{ data }">
                <span v-if="data.riesgoDescripcion">{{ data.riesgoDescripcion }}</span>
                <span v-else :class="claseTenue">General</span>
              </template>
            </Column>

            <Column header="Procedimiento">
              <template #body="{ data }">
                <div class="flex items-start gap-2">
                  <span>{{ data.procedimiento }}</span>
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
                <span v-if="data.referenciaNia" class="block text-xs mt-0.5" :class="claseTenue">
                  {{ data.referenciaNia }}
                </span>
                <span
                  v-if="data.sugeridoPorIa && data.justificacionAceptacion"
                  class="block text-xs mt-0.5"
                  :class="claseTenue"
                  data-testid="justificacion-aceptacion"
                >
                  <span class="font-medium">Aceptado porque:</span> {{ data.justificacionAceptacion }}
                </span>
              </template>
            </Column>

            <Column header="Aserciones" class="w-36">
              <template #body="{ data }">
                <span :class="data.aserciones.length ? '' : claseTenue" data-testid="aserciones">
                  {{ etiquetasAserciones(data.aserciones) }}
                </span>
              </template>
            </Column>

            <Column header="Responsable" class="w-36">
              <template #body="{ data }">
                <span :class="data.responsable ? '' : claseTenue">
                  {{ data.responsable ?? 'Sin asignar' }}
                </span>
                <span
                  v-if="fueraDeLasListas(data.responsable) && (alcance.isSuccess.value || miembros.isSuccess.value)"
                  class="block text-xs text-orange-700 dark:text-orange-400 mt-0.5"
                  data-testid="responsable-fuera"
                >
                  No figura en el equipo de 2.1 ni entre los miembros
                </span>
              </template>
            </Column>

            <Column header="Ref. P/T" class="w-20">
              <template #body="{ data }">
                <span :class="data.referenciaPapelTrabajo ? 'tabular-nums' : claseTenue">
                  {{ data.referenciaPapelTrabajo ?? '—' }}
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
                    aria-label="Editar procedimiento"
                    v-tooltip.top="'Editar'"
                    @click="abrirEdicion(data)"
                  />
                  <Button
                    icon="pi pi-trash"
                    text
                    rounded
                    size="small"
                    severity="danger"
                    aria-label="Eliminar procedimiento"
                    v-tooltip.top="'Eliminar'"
                    @click="confirmarBorrado(data)"
                  />
                </div>
              </template>
            </Column>
          </DataTable>
        </section>
      </div>
    </template>
  </Card>

  <Dialog
    v-model:visible="abierto"
    modal
    :header="enEdicion ? 'Editar procedimiento' : semilla ? 'Revisar sugerencia de la IA' : 'Nuevo procedimiento'"
    class="w-[min(38rem,94vw)]"
  >
    <form class="flex flex-col gap-4 pt-1" @submit.prevent="guardar">
      <Message v-if="errorServidor" severity="error" size="small">{{ errorServidor }}</Message>
      <AvisoConflicto
        v-if="conflicto"
        mensaje="Otra persona guardó este procedimiento mientras lo editabas y tu cambio no se aplicó. Carga la versión actual y vuelve a aplicarlo."
        etiqueta-boton="Cargar la actual"
        :cargando="query.isFetching.value"
        @recargar="recargar"
      />
      <Message v-if="semilla && !enEdicion" severity="info" size="small" data-testid="aviso-sugerencia">
        Ajusta lo que haga falta antes de agregarlo: el procedimiento quedará marcado como «IA».
        <span v-if="semilla.sugerencia.justificacion" class="block mt-1">
          <span class="font-medium">Por qué lo sugirió:</span> {{ semilla.sugerencia.justificacion }}
        </span>
      </Message>

      <div class="flex flex-col gap-1.5">
        <label for="procRiesgo" :class="claseLabel">Riesgo al que responde</label>
        <Select
          input-id="procRiesgo"
          v-model="form.riesgoId"
          :options="opcionesRiesgo"
          option-label="etiqueta"
          option-value="valor"
          placeholder="General (sin un riesgo en particular)"
          show-clear
          filter
          fluid
          @update:model-value="alElegirRiesgo"
        />
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="procTexto" :class="claseLabel">Procedimiento</label>
        <Textarea
          id="procTexto"
          v-model="form.procedimiento"
          rows="3"
          auto-resize
          fluid
          :invalid="!!errores.procedimiento"
        />
        <Message v-if="errores.procedimiento" severity="error" size="small" variant="simple">
          {{ errores.procedimiento }}
        </Message>
      </div>

      <div v-if="pideJustificacion" class="flex flex-col gap-1.5" data-testid="campo-justificacion-procedimiento">
        <label for="procJustificacion" :class="claseLabel">¿Por qué aceptas esta sugerencia?</label>
        <Textarea
          id="procJustificacion"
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
        <p v-else class="text-xs" :class="claseTenue">
          Queda guardada con el procedimiento y la ve quien revise la sub-fase.
        </p>
      </div>

      <div class="flex flex-col gap-1.5" data-testid="campo-ubicacion">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <label :for="form.ubicacion === 'ciclo' ? 'procCiclo' : 'procCuenta'" :class="claseLabel">
            {{ form.ubicacion === 'ciclo' ? 'Ciclo' : 'Cuenta' }}
          </label>
          <SelectButton
            v-model="form.ubicacion"
            :options="OPCIONES_UBICACION"
            option-label="etiqueta"
            option-value="valor"
            :allow-empty="false"
            size="small"
            aria-label="El procedimiento va en un ciclo o en una cuenta"
            data-testid="ubicacion"
          />
        </div>
        <Select
          v-if="form.ubicacion === 'ciclo'"
          input-id="procCiclo"
          v-model="form.cicloId"
          :options="opcionesCiclo"
          option-label="etiqueta"
          option-value="valor"
          placeholder="Elige el ciclo"
          empty-message="El proyecto todavía no tiene ciclos"
          fluid
          :invalid="!!errores.ubicacion"
        />
        <template v-else>
          <InputText
            id="procCuenta"
            v-model="form.cuenta"
            list="procCuentasConocidas"
            autocomplete="off"
            fluid
            :maxlength="MAX_CUENTA_PROCEDIMIENTO"
            :invalid="!!errores.ubicacion"
          />
          <datalist id="procCuentasConocidas">
            <option v-for="c in cuentasSugeridas" :key="c" :value="c" />
          </datalist>
        </template>
        <Message v-if="errores.ubicacion" severity="error" size="small" variant="simple">
          {{ errores.ubicacion }}
        </Message>
        <p v-else class="text-xs" :class="claseTenue">
          Cada procedimiento va en un ciclo del proyecto o en una cuenta, uno de los dos.
        </p>
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <div class="flex flex-col gap-1.5">
          <label for="procAsercion" :class="claseLabel">Aserciones</label>
          <MultiSelect
            input-id="procAsercion"
            v-model="form.aserciones"
            :options="ASERCIONES_OPCIONES"
            option-label="etiqueta"
            option-value="valor"
            placeholder="Sin definir"
            display="chip"
            :show-toggle-all="false"
            fluid
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="procResponsable" :class="claseLabel">Responsable</label>
          <Select
            input-id="procResponsable"
            v-model="form.responsable"
            :options="opcionesResponsable"
            option-label="etiqueta"
            option-value="valor"
            option-group-label="grupo"
            option-group-children="opciones"
            placeholder="Sin asignar"
            show-clear
            fluid
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="procRefPt" :class="claseLabel">Ref. papel de trabajo</label>
          <InputText
            id="procRefPt"
            v-model="form.referenciaPapelTrabajo"
            fluid
            placeholder="Opcional: C-1"
            :invalid="!!errores.referenciaPapelTrabajo"
          />
          <Message v-if="errores.referenciaPapelTrabajo" severity="error" size="small" variant="simple">
            {{ errores.referenciaPapelTrabajo }}
          </Message>
        </div>
      </div>

      <div class="flex flex-col gap-1.5">
        <!-- «Fuente» (2026-10-08): la norma, o el documento del diccionario del que sale la sugerencia de la IA. -->
        <label for="procNia" :class="claseLabel">Fuente</label>
        <InputText
          id="procNia"
          v-model="form.referenciaNia"
          fluid
          placeholder="Opcional"
          :invalid="!!errores.referenciaNia"
        />
        <Message v-if="errores.referenciaNia" severity="error" size="small" variant="simple">
          {{ errores.referenciaNia }}
        </Message>
      </div>

      <div class="flex justify-end gap-2 pt-1">
        <Button type="button" label="Cancelar" text :disabled="guardando" @click="abierto = false" />
        <Button type="submit" :label="enEdicion ? 'Guardar cambios' : 'Agregar'" :loading="guardando" />
      </div>
    </form>
  </Dialog>

  <SugerenciasProcedimientoIa
    ref="dialogoSugerencias"
    v-model:visible="sugerenciasAbiertas"
    :fase-id="faseId"
    @editar="editarSugerencia"
  />
</template>
