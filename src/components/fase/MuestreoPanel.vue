<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useConfirm } from 'primevue/useconfirm'
import Card from 'primevue/card'
import Steps from 'primevue/steps'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import EsqueletoLista from '@/components/esqueleto/EsqueletoLista.vue'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import MuestreoPoblacion from '@/components/fase/MuestreoPoblacion.vue'
import MuestreoConfiguracion from '@/components/fase/MuestreoConfiguracion.vue'
import MuestreoResultado from '@/components/fase/MuestreoResultado.vue'
import { useBorrarMuestreo, useCrearMuestreo, useMuestreos } from '@/composables/useMuestreo'
import { usarRegistroFormularios } from '@/composables/useCambiosSinGuardar'
import { nombreMuestreoSchema } from '@/schemas/muestreo'
import { mensajeError, mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { descartarBorradorPoblacion } from '@/lib/borradoresPoblacion'

/**
 * Sub-fase 4.2 — Muestreo de auditoría (backend V39, 2026-09-30).
 *
 * **Varios muestreos**, uno por población (pedido de auditoría): arriba se elige cuál, se crea uno
 * nuevo o se borra. Cada uno pasa por tres pasos: **población → sorteo → resultado**.
 *
 * El muestreo es **aleatorio simple de registros** con semilla, como el de IDEA: sin cálculo detrás,
 * y con la misma semilla sobre el mismo universo sale la misma muestra.
 *
 * El stepper se navega en cualquier orden, y cambiar de paso —o de muestreo— con cambios sin guardar
 * pregunta antes: los pasos se montan con `v-if` y lo escrito se perdería.
 */
const props = defineProps<{ faseId: number; bloqueado?: boolean; proyectoId?: number }>()

const muestreos = useMuestreos(() => props.faseId)
const crear = useCrearMuestreo(() => props.faseId)
const borrar = useBorrarMuestreo()
const confirm = useConfirm()
const registro = usarRegistroFormularios()

const PASOS = [{ label: 'Población' }, { label: 'Sorteo' }, { label: 'Resultado' }]

const seleccionadoId = ref<number | null>(null)
const pasoActual = ref(0)
/** Remonta el stepper cuando un cambio de paso se cancela: `Steps` guarda su propio paso activo. */
const versionPasos = ref(0)

const lista = computed(() => muestreos.data.value ?? [])
const seleccionado = computed(() => lista.value.find((m) => m.id === seleccionadoId.value) ?? null)

/** Al llegar la lista (o cambiar), si no hay uno elegido que exista, el primero. */
watch(
  lista,
  (l) => {
    if (!l.some((m) => m.id === seleccionadoId.value)) {
      seleccionadoId.value = l[0]?.id ?? null
      posicionar()
    }
  },
  { immediate: true },
)

/** Se arranca donde está el trabajo: con sorteo, en el resultado; con población, en el sorteo. */
function posicionar() {
  const m = seleccionado.value
  if (!m) pasoActual.value = 0
  else if (m.ejecutadoEn) pasoActual.value = 2
  else if ((m.totalRegistrosPoblacion ?? 0) > 0) pasoActual.value = 1
  else pasoActual.value = 0
}

type DecisionCambio = 'guardar' | 'descartar' | 'quedarse'

/** Tres salidas: guardar e irse, descartar e irse, o quedarse (cerrar con Escape cuenta como quedarse). */
function confirmarCambio(): Promise<DecisionCambio> {
  return new Promise((resolver) => {
    confirm.require({
      header: 'Cambios sin guardar',
      message: 'Hay cambios sin guardar. Puedes guardarlos antes de cambiar, o cambiar y descartarlos.',
      icon: 'pi pi-exclamation-triangle',
      acceptProps: { label: 'Guardar y cambiar' },
      rejectProps: { label: 'Descartar y cambiar', severity: 'danger', outlined: true },
      accept: () => resolver('guardar'),
      reject: () => resolver('descartar'),
      onHide: () => resolver('quedarse'),
    })
  })
}

/** `true` si se puede seguir: no había cambios, o se guardaron o descartaron. */
async function puedeSalir(): Promise<boolean> {
  if (!registro?.hayCambios()) return true
  const decision = await confirmarCambio()
  if (decision === 'quedarse') return false
  if (decision === 'guardar' && (await registro.guardarPendientes()) === 'fallo') return false
  return true
}

const paso = computed({
  get: () => pasoActual.value,
  set: (nuevo) => void cambiarDePaso(nuevo),
})

async function cambiarDePaso(nuevo: number) {
  if (nuevo === pasoActual.value) return
  if (!(await puedeSalir())) {
    versionPasos.value++
    return
  }
  pasoActual.value = nuevo
}

async function elegir(id: number) {
  if (id === seleccionadoId.value) return
  if (!(await puedeSalir())) return
  seleccionadoId.value = id
  posicionar()
}

// --- Crear ------------------------------------------------------------------------------------------

const dialogoNuevo = ref(false)
const nombreNuevo = ref('')
const errorNuevo = ref('')

function abrirNuevo() {
  // Vacío: lo escribe quien lo crea (pedido de auditoría, 2026-09-30; antes venía "Cuentas por cobrar").
  nombreNuevo.value = ''
  errorNuevo.value = ''
  dialogoNuevo.value = true
}

async function onCrear() {
  const r = nombreMuestreoSchema.safeParse(nombreNuevo.value)
  if (!r.success) {
    errorNuevo.value = r.error.issues[0]!.message
    return
  }
  if (!(await puedeSalir())) return
  try {
    const creado = await crear.mutateAsync(r.data)
    dialogoNuevo.value = false
    seleccionadoId.value = creado.id
    pasoActual.value = 0
    toastExito(`Se creó el muestreo «${creado.nombre}». Ahora carga su población.`, 'Muestreo')
  } catch (e) {
    errorNuevo.value = mensajeError(e)
  }
}

// --- Borrar -----------------------------------------------------------------------------------------

function onBorrar() {
  const m = seleccionado.value
  if (!m) return
  confirm.require({
    header: 'Borrar el muestreo',
    message: `Se borra «${m.nombre}» con su población y su muestra. El Excel importado sigue en los archivos de la sub-fase.`,
    icon: 'pi pi-exclamation-triangle',
    acceptProps: { label: 'Borrar', severity: 'danger' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await borrar.mutateAsync(m.id)
        descartarBorradorPoblacion(m.id)
        toastExito(`Se borró «${m.nombre}».`, 'Muestreo')
      } catch (e) {
        mostrarError(e)
      }
    },
  })
}
</script>

<template>
  <Card>
    <template #title>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span>Muestreo de auditoría</span>
        <Button
          v-if="!bloqueado && lista.length"
          label="Nuevo muestreo"
          icon="pi pi-plus"
          size="small"
          outlined
          data-testid="nuevo-muestreo"
          @click="abrirNuevo"
        />
      </div>
    </template>
    <template #content>
      <EsqueletoLista v-if="muestreos.isPending.value" :filas="2" :con-avatar="false" />

      <ErrorDeCarga
        v-else-if="muestreos.isError.value"
        :consulta="muestreos"
        mensaje="No se pudieron cargar los muestreos."
      />

      <EstadoVacio
        v-else-if="!lista.length"
        icono="pi pi-percentage"
        titulo="Todavía no hay ningún muestreo"
        detalle="Crea un muestreo por cada población que vayas a examinar."
        compacto
      >
        <Button
          v-if="!bloqueado"
          label="Crear el primero"
          icon="pi pi-plus"
          data-testid="nuevo-muestreo"
          @click="abrirNuevo"
        />
      </EstadoVacio>

      <div v-else class="flex flex-col gap-5 mt-1">
        <!-- Los muestreos de la sub-fase: uno por población. -->
        <div class="flex flex-wrap items-center gap-2" role="tablist" aria-label="Muestreos de la sub-fase">
          <Button
            v-for="m in lista"
            :key="m.id"
            :label="m.nombre"
            :icon="m.ejecutadoEn ? 'pi pi-check-circle' : undefined"
            size="small"
            :outlined="m.id !== seleccionadoId"
            :severity="m.id === seleccionadoId ? undefined : 'secondary'"
            role="tab"
            :aria-selected="m.id === seleccionadoId"
            data-testid="muestreo"
            @click="elegir(m.id)"
          />
          <Button
            v-if="!bloqueado && seleccionado"
            icon="pi pi-trash"
            text
            rounded
            size="small"
            severity="danger"
            :aria-label="`Borrar el muestreo ${seleccionado.nombre}`"
            v-tooltip.top="'Borrar este muestreo'"
            @click="onBorrar"
          />
        </div>

        <template v-if="seleccionadoId">
          <Steps
            :key="versionPasos"
            v-model:activeStep="paso"
            :model="PASOS"
            :readonly="false"
            class="text-sm"
            aria-label="Pasos del muestreo"
          />

          <MuestreoPoblacion
            v-if="paso === 0"
            :key="`p${seleccionadoId}`"
            :fase-id="faseId"
            :muestreo-id="seleccionadoId"
            :bloqueado="bloqueado"
            @ir-al-sorteo="paso = 1"
          />
          <MuestreoConfiguracion
            v-else-if="paso === 1"
            :key="`c${seleccionadoId}`"
            :muestreo-id="seleccionadoId"
            :bloqueado="bloqueado"
            @ejecutado="pasoActual = 2"
          />
          <MuestreoResultado
            v-else
            :key="`r${seleccionadoId}`"
            :muestreo-id="seleccionadoId"
            :nombre="seleccionado?.nombre"
            :bloqueado="bloqueado"
          />
        </template>
      </div>
    </template>
  </Card>

  <Dialog v-model:visible="dialogoNuevo" modal header="Nuevo muestreo" class="w-[min(28rem,92vw)]">
    <form class="flex flex-col gap-3 pt-1" @submit.prevent="onCrear">
      <label for="nombreMuestreo" class="text-sm font-medium">Nombre</label>
      <InputText
        id="nombreMuestreo"
        v-model="nombreNuevo"
        fluid
        autofocus
        :invalid="!!errorNuevo"
      />
      <Message v-if="errorNuevo" severity="error" size="small" variant="simple">{{ errorNuevo }}</Message>
      <p class="text-xs texto-secundario">
        Uno por población. La población, la ficha y el sorteo se completan después.
      </p>
    </form>
    <template #footer>
      <Button label="Cancelar" text severity="secondary" @click="dialogoNuevo = false" />
      <Button label="Crear" icon="pi pi-check" :loading="crear.isPending.value" @click="onCrear" />
    </template>
  </Dialog>
</template>
