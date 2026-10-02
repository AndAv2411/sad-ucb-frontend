<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import DatePicker from 'primevue/datepicker'
import Select from 'primevue/select'
import Checkbox from 'primevue/checkbox'
import Message from 'primevue/message'
import CampoNumero from '@/components/CampoNumero.vue'
import SelectorPeriodo from '@/components/proyecto/SelectorPeriodo.vue'
import { MONEDAS, proyectoEditarSchema } from '@/schemas/proyecto'
import { useActualizarProyecto } from '@/composables/useProyectos'
import {
  aFechaIso,
  deFechaIso,
  errorInicioAnterior,
  laMasTardia,
  minimoParaInicio,
  PISO_FECHAS,
  topesDeRango,
} from '@/lib/fecha'
import { periodoActual } from '@/lib/periodo'
import { mensajeError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import type { Proyecto } from '@/api/proyectos'
import type { Moneda } from '@/types/domain'

/**
 * Edición de los datos generales del proyecto (Figura 17).
 *
 * Puede editar **cualquier miembro** (`esMiembro` en el backend), no solo un
 * revisor, así que no lleva guard propio.
 *
 * **Cuidado con el período.** `ProyectoService.actualizar` hace
 * `setPeriodo(request.periodo())` sin condición: omitir el campo no significa
 * "dejarlo como está" sino **borrarlo**. Por eso el formulario manda siempre un
 * valor explícito. Y por eso hay una casilla en vez de dejar el selector
 * suelto: si un proyecto sin cohorte mostrara el selector con el período en
 * curso preseleccionado, guardar cualquier otro cambio le asignaría una que
 * nadie eligió.
 */
const props = defineProps<{ proyecto: Proyecto }>()

const abierto = ref(false)
const errorServidor = ref<string | null>(null)
const errores = ref<Record<string, string>>({})
const actualizar = useActualizarProyecto()

const form = reactive({
  nombre: '',
  razonSocial: '',
  fechaInicio: null as Date | null,
  fechaFin: null as Date | null,
  horasPresupuestadas: null as number | null,
  moneda: 'BOB' as Moneda,
  periodo: '',
})

/** Desmarcada = el proyecto queda sin cohorte (se manda `periodo: null`). */
const conPeriodo = ref(false)

function sembrar() {
  const p = props.proyecto
  errores.value = {}
  errorServidor.value = null
  form.nombre = p.nombre
  form.razonSocial = p.razonSocial
  form.fechaInicio = deFechaIso(p.fechaInicio)
  form.fechaFin = deFechaIso(p.fechaFin)
  form.horasPresupuestadas = p.horasPresupuestadas
  form.moneda = p.moneda
  conPeriodo.value = p.periodo !== null
  // Si no tiene, el selector arranca en el período en curso pero eso NO se
  // manda mientras la casilla siga desmarcada.
  form.periodo = p.periodo ?? periodoActual()
}

// Al abrir se resiembra: si el usuario cambió cosas y canceló, no deben quedar.
watch(abierto, (v) => v && sembrar())
watch(() => props.proyecto, sembrar, { immediate: true })

const guardando = computed(() => actualizar.isPending.value)

/** De hoy en adelante, salvo la fecha que el proyecto ya tenía: un encargo en curso se tiene que poder editar. */
const minimoInicio = computed(() =>
  laMasTardia(minimoParaInicio(deFechaIso(props.proyecto.fechaInicio)), PISO_FECHAS)!,
)
const topes = computed(() => topesDeRango(form.fechaInicio, form.fechaFin, minimoInicio.value))

async function guardar() {
  errores.value = {}
  errorServidor.value = null

  const r = proyectoEditarSchema.safeParse({
    ...form,
    periodo: conPeriodo.value ? form.periodo : null,
  })
  if (!r.success) {
    for (const issue of r.error.issues) errores.value[String(issue.path[0])] = issue.message
  }
  const errorInicio = errorInicioAnterior(form.fechaInicio, minimoInicio.value)
  if (errorInicio) errores.value.fechaInicio ??= errorInicio
  if (!r.success || errorInicio) return

  try {
    await actualizar.mutateAsync({
      id: props.proyecto.id,
      body: {
        nombre: r.data.nombre,
        razonSocial: r.data.razonSocial,
        fechaInicio: aFechaIso(r.data.fechaInicio)!,
        fechaFin: aFechaIso(r.data.fechaFin)!,
        horasPresupuestadas: r.data.horasPresupuestadas,
        moneda: r.data.moneda,
        periodo: r.data.periodo,
      },
    })
    abierto.value = false
    toastExito('Se guardaron los datos del proyecto.', props.proyecto.nombre)
  } catch (e) {
    errorServidor.value = mensajeError(e)
  }
}

const claseLabel = 'text-sm font-medium text-surface-900 dark:text-surface-100'
</script>

<template>
  <Button label="Editar" icon="pi pi-pencil" outlined size="small" @click="abierto = true" />

  <Dialog
    v-model:visible="abierto"
    modal
    header="Editar proyecto"
    class="w-[min(34rem,92vw)]"
    :closable="!guardando"
  >
    <form class="flex flex-col gap-4 pt-1" @submit.prevent="guardar">
      <Message v-if="errorServidor" severity="error" size="small">{{ errorServidor }}</Message>

      <div class="flex flex-col gap-2 pb-4 border-b border-surface-200 dark:border-surface-800">
        <p class="text-xs text-surface-600 dark:text-surface-400">
          Registro del sistema, no un dato del encargo de auditoría — va aparte del resto.
        </p>
        <div class="flex items-center gap-2">
          <Checkbox v-model="conPeriodo" input-id="editConPeriodo" binary />
          <label for="editConPeriodo" class="text-sm">Asignar un período académico</label>
        </div>
        <SelectorPeriodo v-if="conPeriodo" v-model="form.periodo" :invalid="!!errores.periodo" />
        <p v-else class="text-xs text-surface-600 dark:text-surface-400">
          El proyecto quedará sin cohorte y aparecerá bajo "Sin período asignado" en la lista.
        </p>
        <Message v-if="errores.periodo" severity="error" size="small" variant="simple">
          {{ errores.periodo }}
        </Message>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="editNombre" :class="claseLabel">Nombre del proyecto</label>
        <InputText id="editNombre" v-model="form.nombre" fluid :invalid="!!errores.nombre" />
        <Message v-if="errores.nombre" severity="error" size="small" variant="simple">
          {{ errores.nombre }}
        </Message>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="editRazon" :class="claseLabel">Razón social de la entidad auditada</label>
        <InputText
          id="editRazon"
          v-model="form.razonSocial"
          fluid
          :invalid="!!errores.razonSocial"
        />
        <Message v-if="errores.razonSocial" severity="error" size="small" variant="simple">
          {{ errores.razonSocial }}
        </Message>
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <div class="flex flex-col gap-1.5">
          <label for="editInicio" :class="claseLabel">Fecha de inicio</label>
          <DatePicker
            input-id="editInicio"
            v-model="form.fechaInicio"
            date-format="dd/mm/yy"
            show-icon
            icon-display="input"
            fluid
            :min-date="topes.inicioMin"
            :max-date="topes.inicioMax"
            :invalid="!!errores.fechaInicio"
          />
          <Message v-if="errores.fechaInicio" severity="error" size="small" variant="simple">
            {{ errores.fechaInicio }}
          </Message>
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="editFin" :class="claseLabel">Fecha de fin</label>
          <DatePicker
            input-id="editFin"
            v-model="form.fechaFin"
            date-format="dd/mm/yy"
            show-icon
            icon-display="input"
            fluid
            :min-date="topes.finMin"
            :max-date="topes.finMax"
            :invalid="!!errores.fechaFin"
          />
          <Message v-if="errores.fechaFin" severity="error" size="small" variant="simple">
            {{ errores.fechaFin }}
          </Message>
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="editHoras" :class="claseLabel">Horas presupuestadas</label>
          <CampoNumero
            input-id="editHoras"
            v-model="form.horasPresupuestadas"
            unidad="horas"
            placeholder="Opcional"
          />
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="editMoneda" :class="claseLabel">Moneda</label>
          <Select
            input-id="editMoneda"
            v-model="form.moneda"
            :options="MONEDAS"
            option-label="etiqueta"
            option-value="valor"
            fluid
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
        <Button type="submit" label="Guardar cambios" :loading="guardando" />
      </div>
    </form>
  </Dialog>
</template>
