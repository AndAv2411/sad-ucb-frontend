<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import Card from 'primevue/card'
import InputText from 'primevue/inputtext'
import DatePicker from 'primevue/datepicker'
import Select from 'primevue/select'
import Button from 'primevue/button'
import Message from 'primevue/message'
import Tag from 'primevue/tag'
import CampoNumero from '@/components/CampoNumero.vue'
import PageHeader from '@/components/PageHeader.vue'
import FormInvitacion from '@/components/proyecto/FormInvitacion.vue'
import SelectorPeriodo from '@/components/proyecto/SelectorPeriodo.vue'
import { useCrearProyecto } from '@/composables/useProyectos'
import { invitarAProyecto } from '@/api/invitaciones'
import { MONEDAS, ROLES_PROYECTO, proyectoSchema } from '@/schemas/proyecto'
import { mensajeError } from '@/lib/errores'
import { toastAdvertencia, toastExito } from '@/lib/toast'
import { aFechaIso, duracionEntre, formatearFecha, topesDeRango } from '@/lib/fecha'
import { etiquetaPeriodo, periodoActual } from '@/lib/periodo'
import { ETIQUETA_ROL_PROYECTO, type Moneda, type RolProyecto } from '@/types/domain'

/**
 * Figura 16 — Nuevo proyecto.
 *
 * Dos pasos encadenados, no uno: primero `POST /proyectos` (que además siembra
 * las 12 sub-fases en la misma transacción), y recién con el `id` real un
 * `POST /proyectos/{id}/invitaciones` por cada fila de la tabla. Por eso las
 * invitaciones se acumulan en memoria mientras se llena el formulario.
 *
 * Si una invitación falla (correo sin cuenta, duplicada) **no se deshace la
 * creación**: el proyecto queda creado y se avisa cuáles no salieron.
 */
const router = useRouter()
const crear = useCrearProyecto()

const form = reactive({
  nombre: '',
  razonSocial: '',
  fechaInicio: null as Date | null,
  fechaFin: null as Date | null,
  horasPresupuestadas: null as number | null,
  moneda: 'BOB' as Moneda,
  // Preseleccionado al semestre en curso: es el que se va a usar casi siempre.
  periodo: periodoActual(),
  // Socio de entrada (piloto, 2026-10-25): quien trabaja solo necesita aprobar, y una participante que eligió
  // supervisor no pudo terminar. Se cambia si el encargo lo pide.
  rolCreador: 'SOCIO' as RolProyecto | null,
})

const errores = ref<Record<string, string>>({})
const errorServidor = ref('')

// --- Invitaciones acumuladas (todavía sin proyectoId) ---------------------

interface InvitacionPendiente {
  email: string
  rol: RolProyecto
}
const invitaciones = ref<InvitacionPendiente[]>([])
const formInvitacion = ref<InstanceType<typeof FormInvitacion> | null>(null)
const errorInvitacion = ref('')

function agregarInvitacion(datos: InvitacionPendiente) {
  errorInvitacion.value = ''
  const yaEsta = invitaciones.value.some((i) => i.email.toLowerCase() === datos.email.toLowerCase())
  if (yaEsta) {
    errorInvitacion.value = 'Ese correo ya está en la lista.'
    return
  }
  invitaciones.value.push(datos)
  formInvitacion.value?.limpiar()
}

function quitarInvitacion(indice: number) {
  invitaciones.value.splice(indice, 1)
}

/**
 * Nadie del equipo, ni quien crea ni los invitados, es socio: nadie podría aprobar. La página del proyecto lo avisa
 * también, pero ya creado; acá se ve mientras todavía se puede elegir.
 */
const sinSocio = computed(
  () => form.rolCreador != null && ![form.rolCreador, ...invitaciones.value.map((i) => i.rol)].includes('SOCIO'),
)

// --- Envío ----------------------------------------------------------------

const enviando = ref(false)

/*
 * El resumen del costado (2026-10-04, pedido del autor: «que la pantalla de nuevo proyecto ocupe mejor el espacio en
 * computadores»): el proyecto tal como va quedando, y qué datos obligatorios faltan, junto al botón de crear.
 */
const duracion = computed(() => duracionEntre(form.fechaInicio, form.fechaFin))
const monedaElegida = computed(() => MONEDAS.find((m) => m.valor === form.moneda)?.etiqueta ?? form.moneda)
const obligatorios = computed(() => [
  { clave: 'nombre', etiqueta: 'Nombre', listo: form.nombre.trim() !== '' },
  { clave: 'entidad', etiqueta: 'Entidad auditada', listo: form.razonSocial.trim() !== '' },
  { clave: 'fechas', etiqueta: 'Fechas', listo: !!form.fechaInicio && !!form.fechaFin },
  { clave: 'rol', etiqueta: 'Tu rol', listo: form.rolCreador != null },
])

async function onSubmit() {
  errores.value = {}
  errorServidor.value = ''

  const r = proyectoSchema.safeParse({ ...form })
  if (!r.success) {
    for (const issue of r.error.issues) errores.value[String(issue.path[0])] = issue.message
    return
  }

  enviando.value = true
  try {
    const proyecto = await crear.mutateAsync({
      nombre: r.data.nombre,
      razonSocial: r.data.razonSocial,
      fechaInicio: aFechaIso(r.data.fechaInicio)!,
      fechaFin: aFechaIso(r.data.fechaFin)!,
      horasPresupuestadas: r.data.horasPresupuestadas,
      moneda: r.data.moneda,
      periodo: r.data.periodo,
      rolCreador: r.data.rolCreador,
    })

    const fallidas: string[] = []
    for (const invitacion of invitaciones.value) {
      try {
        await invitarAProyecto(proyecto.id, invitacion)
      } catch (e) {
        fallidas.push(`${invitacion.email}: ${mensajeError(e)}`)
      }
    }

    toastExito(`Se creó "${proyecto.nombre}" con sus 12 sub-fases.`, 'Proyecto creado')
    if (fallidas.length) {
      toastAdvertencia(
        `No se pudieron enviar ${fallidas.length} invitación(es). ${fallidas.join(' · ')}`,
        'Invitaciones con problemas',
      )
    }

    router.push({ name: 'proyecto-detalle', params: { id: proyecto.id } })
  } catch (e) {
    // Solo el recuadro del formulario: el usuario se queda en esta pantalla,
    // y duplicarlo además como Toast era ruido.
    errorServidor.value = mensajeError(e)
  } finally {
    enviando.value = false
  }
}

const claseLabel = 'etiqueta-campo'

/** Topes del calendario: piso y techo, cada punta por la otra y encargo de hasta cinco años (el inicio puede ser pasado). */
const topes = computed(() => topesDeRango(form.fechaInicio, form.fechaFin))
</script>

<template>
  <PageHeader titulo="Nuevo proyecto" subtitulo="Datos generales del encargo de auditoría" />

  <!--
    En una pantalla ancha, dos columnas (2026-10-04): a la izquierda lo que se llena —los datos del encargo y el
    equipo—, y a la derecha, fijos al desplazarse, el período y un resumen del proyecto tal como va quedando, con el
    botón de crear siempre a la vista. Antes era una sola columna de 48 rem que dejaba vacía la mitad de la pantalla.
    En un celular, una columna como siempre.
  -->
  <form
    class="grid gap-5 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start"
    @submit.prevent="onSubmit"
  >
    <div class="flex min-w-0 flex-col gap-5">
      <Card>
        <template #title><i class="titulo-icono pi pi-briefcase" aria-hidden="true" />Datos generales</template>
        <template #content>
          <div class="grid gap-4 sm:grid-cols-2 mt-2">
            <div class="flex flex-col gap-1.5 sm:col-span-2">
              <label for="nombre" :class="claseLabel">Nombre del proyecto</label>
              <InputText
                id="nombre"
                v-model="form.nombre"
                fluid
                placeholder="Auditoría de estados financieros 2026"
                :invalid="!!errores.nombre"
              />
              <Message v-if="errores.nombre" severity="error" size="small" variant="simple">
                {{ errores.nombre }}
              </Message>
            </div>

            <div class="flex flex-col gap-1.5 sm:col-span-2">
              <label for="razonSocial" :class="claseLabel">Razón social de la entidad auditada</label>
              <InputText
                id="razonSocial"
                v-model="form.razonSocial"
                fluid
                placeholder="Empresa S.A."
                :invalid="!!errores.razonSocial"
              />
              <Message v-if="errores.razonSocial" severity="error" size="small" variant="simple">
                {{ errores.razonSocial }}
              </Message>
            </div>

            <div class="flex flex-col gap-1.5">
              <label for="fechaInicio" :class="claseLabel">Fecha de inicio</label>
              <DatePicker
                input-id="fechaInicio"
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
              <label for="fechaFin" :class="claseLabel">Fecha de fin</label>
              <DatePicker
                input-id="fechaFin"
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
              <label for="horas" :class="claseLabel">Horas presupuestadas</label>
              <CampoNumero
                input-id="horas"
                v-model="form.horasPresupuestadas"
                unidad="horas"
                placeholder="Opcional"
                :invalid="!!errores.horasPresupuestadas"
              />
              <Message
                v-if="errores.horasPresupuestadas"
                severity="error"
                size="small"
                variant="simple"
              >
                {{ errores.horasPresupuestadas }}
              </Message>
            </div>

            <div class="flex flex-col gap-1.5">
              <label for="moneda" :class="claseLabel">Moneda</label>
              <Select
                input-id="moneda"
                v-model="form.moneda"
                :options="MONEDAS"
                option-label="etiqueta"
                option-value="valor"
                fluid
                :invalid="!!errores.moneda"
              />
              <Message v-if="errores.moneda" severity="error" size="small" variant="simple">
                {{ errores.moneda }}
              </Message>
            </div>

            <div class="flex flex-col gap-1.5 sm:col-span-2">
              <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <label for="rolCreador" :class="claseLabel" class="shrink-0">Tu rol en este proyecto</label>
                <span class="text-xs texto-secundario">
                  Todos preparan · Revisan gerente, supervisor o socio · Aprueba el socio
                </span>
              </div>
              <Select
                input-id="rolCreador"
                v-model="form.rolCreador"
                :options="ROLES_PROYECTO"
                option-label="etiqueta"
                option-value="valor"
                placeholder="Elegir rol"
                fluid
                :invalid="!!errores.rolCreador"
              >
                <template #option="{ option }">
                  <div class="flex items-center justify-between gap-3 w-full">
                    <span>{{ option.etiqueta }}</span>
                    <span class="text-xs texto-secundario">{{
                      option.grupo
                    }}</span>
                  </div>
                </template>
              </Select>
              <Message v-if="errores.rolCreador" severity="error" size="small" variant="simple">
                {{ errores.rolCreador }}
              </Message>
              <Message v-else-if="sinSocio" severity="warn" size="small" data-testid="aviso-sin-socio">
                Sin un socio en el equipo nadie podrá aprobar las sub-fases: elige «Socio» o invita a alguien con ese
                rol.
              </Message>
              <p v-else class="text-xs texto-secundario">
                El rol es por proyecto: puedes tener uno distinto en cada encargo.
              </p>
            </div>
          </div>
        </template>
      </Card>

      <Card>
        <template #title><i class="titulo-icono pi pi-users" aria-hidden="true" />Invitar al equipo</template>
        <template #content>
          <p class="text-sm texto-secundario -mt-2 mb-4">
            Opcional. Las invitaciones se envían recién después de crear el proyecto; quien las reciba
            decide si acepta.
          </p>

          <FormInvitacion
            ref="formInvitacion"
            etiqueta-boton="Agregar"
            @invitar="agregarInvitacion"
          />

          <Message v-if="errorInvitacion" severity="warn" class="mt-3" :closable="false">
            {{ errorInvitacion }}
          </Message>

          <!-- Ya tenía clave estable (el correo, único por deduplicación), así que
               solo faltaba envolverla para que las altas y bajas se vean. -->
          <TransitionGroup
            v-if="invitaciones.length"
            name="lista"
            tag="ul"
            class="relative mt-4 flex flex-col gap-2"
          >
            <li
              v-for="(invitacion, i) in invitaciones"
              :key="invitacion.email"
              class="flex items-center justify-between gap-3 rounded-md bg-surface-100 dark:bg-surface-800 px-3 py-2"
            >
              <span class="text-sm truncate">{{ invitacion.email }}</span>
              <span class="flex items-center gap-2 shrink-0">
                <Tag :value="ETIQUETA_ROL_PROYECTO[invitacion.rol]" severity="secondary" />
                <Button
                  type="button"
                  text
                  rounded
                  size="small"
                  severity="danger"
                  icon="pi pi-times"
                  aria-label="Quitar de la lista"
                  @click="quitarInvitacion(i)"
                />
              </span>
            </li>
          </TransitionGroup>
        </template>
      </Card>
    </div>

    <aside class="flex min-w-0 flex-col gap-5 lg:sticky lg:top-4" aria-label="Período y resumen">
      <Card>
        <template #title><i class="titulo-icono pi pi-calendar" aria-hidden="true" />Período académico</template>
        <template #content>
          <p class="text-sm texto-secundario -mt-2 mb-4">
            Es un registro del sistema, no un dato del encargo de auditoría: agrupa los proyectos por
            semestre para encontrarlos después. Va aparte para que no se confunda con las fechas
            reales de la auditoría.
          </p>
          <div class="flex flex-col gap-1.5">
            <SelectorPeriodo v-model="form.periodo" :invalid="!!errores.periodo" />
            <Message v-if="errores.periodo" severity="error" size="small" variant="simple">
              {{ errores.periodo }}
            </Message>
          </div>
        </template>
      </Card>

      <Card class="resumen-proyecto">
        <template #title><i class="titulo-icono pi pi-eye" aria-hidden="true" />Así queda</template>
        <template #content>
          <div class="flex flex-col gap-3" data-testid="resumen-proyecto">
            <div>
              <p
                class="font-bold leading-snug break-words"
                :class="form.nombre.trim() ? 'text-surface-900 dark:text-surface-0' : 'texto-secundario italic'"
              >
                {{ form.nombre.trim() || 'Sin nombre todavía' }}
              </p>
              <p class="text-sm texto-secundario break-words">
                {{ form.razonSocial.trim() || 'Entidad auditada' }}
              </p>
            </div>

            <dl class="dato-resumen">
              <dt><i class="pi pi-calendar" aria-hidden="true" />Período</dt>
              <dd>{{ etiquetaPeriodo(form.periodo) }}</dd>
              <dt><i class="pi pi-clock" aria-hidden="true" />Fechas</dt>
              <dd>
                <template v-if="form.fechaInicio && form.fechaFin">
                  {{ formatearFecha(form.fechaInicio) }} – {{ formatearFecha(form.fechaFin) }}
                  <span v-if="duracion" class="duracion-resumen">{{ duracion }}</span>
                </template>
                <span v-else class="texto-secundario">Por elegir</span>
              </dd>
              <dt><i class="pi pi-stopwatch" aria-hidden="true" />Horas</dt>
              <dd>
                {{ form.horasPresupuestadas != null ? `${form.horasPresupuestadas} h` : 'Sin presupuesto' }}
              </dd>
              <dt><i class="pi pi-wallet" aria-hidden="true" />Moneda</dt>
              <dd>{{ monedaElegida }}</dd>
              <dt><i class="pi pi-user" aria-hidden="true" />Tu rol</dt>
              <dd>
                <Tag
                  v-if="form.rolCreador"
                  :value="ETIQUETA_ROL_PROYECTO[form.rolCreador]"
                  severity="info"
                />
                <span v-else class="texto-secundario">Por elegir</span>
              </dd>
              <dt><i class="pi pi-users" aria-hidden="true" />Equipo</dt>
              <dd>
                Tú{{
                  invitaciones.length
                    ? ` y ${invitaciones.length} ${invitaciones.length === 1 ? 'invitación' : 'invitaciones'}`
                    : ''
                }}
              </dd>
            </dl>

            <!-- Qué falta para poder crearlo: el botón no se bloquea, pero se ve antes de pulsarlo. -->
            <ul class="flex flex-col gap-1 border-t border-surface-200 pt-3 text-sm dark:border-surface-800">
              <li
                v-for="o in obligatorios"
                :key="o.clave"
                class="flex items-center gap-2"
                :class="o.listo ? 'text-surface-900 dark:text-surface-0' : 'texto-secundario'"
              >
                <i
                  :class="o.listo ? 'pi pi-check-circle text-green-700 dark:text-green-400' : 'pi pi-circle'"
                  aria-hidden="true"
                />
                {{ o.etiqueta }}
                <span class="sr-only">{{ o.listo ? '(listo)' : '(falta)' }}</span>
              </li>
            </ul>

          <Message v-if="errorServidor" severity="error" :closable="false" class="text-sm">
            No se pudo crear el proyecto: {{ errorServidor }}
          </Message>

            <Button
              type="submit"
              label="Crear proyecto"
              icon="pi pi-check"
              :loading="enviando"
              fluid
            />
            <Button
              type="button"
              label="Cancelar"
              text
              severity="secondary"
              fluid
              @click="router.push({ name: 'proyectos' })"
            />
          </div>
        </template>
      </Card>
    </aside>
  </form>
</template>
