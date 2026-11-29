<script setup lang="ts">
import { computed, ref, toRef } from 'vue'
import { useRouter } from 'vue-router'
import Card from 'primevue/card'
import EsqueletoLista from '@/components/esqueleto/EsqueletoLista.vue'
import Tag from 'primevue/tag'
import Button from 'primevue/button'
import Message from 'primevue/message'
import Select from 'primevue/select'
import Dialog from 'primevue/dialog'
import { useConfirm } from 'primevue/useconfirm'
import FormInvitacion from '@/components/proyecto/FormInvitacion.vue'
import { useMiembros, useQuitarMiembro, useCambiarRolMiembro } from '@/composables/useProyectos'
import {
  useInvitacionesProyecto,
  useInvitar,
  useCancelarInvitacion,
} from '@/composables/useInvitaciones'
import { useAuthStore } from '@/stores/auth'
import { mensajeError, mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { formatearFecha } from '@/lib/fecha'
import { estadoIndependencia, motivoBloqueoCambiarRol, motivoRolDejariaSinCobertura } from '@/lib/proyectos'
import {
  ETIQUETA_ESTADO_INVITACION,
  ETIQUETA_ROL_PROYECTO,
  SEVERIDAD_ESTADO_INVITACION,
  esDireccion,
  esRevisor,
  esSocio,
  type RolProyecto,
} from '@/types/domain'
import type { Miembro } from '@/api/proyectos'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'

/**
 * Equipo del proyecto: miembros actuales con su rol, historial de invitaciones y
 * el formulario para sumar gente. Invitar lo puede hacer cualquier miembro (no
 * solo revisores); **cambiar roles, no** — ver `lib/proyectos`.
 */
const props = defineProps<{ proyectoId: number }>()

const auth = useAuthStore()
const router = useRouter()
const confirm = useConfirm()

const miembros = useMiembros(toRef(props, 'proyectoId'))
const invitaciones = useInvitacionesProyecto(toRef(props, 'proyectoId'))
const invitar = useInvitar(toRef(props, 'proyectoId'))
const quitar = useQuitarMiembro(toRef(props, 'proyectoId'))
const cambiarRol = useCambiarRolMiembro(toRef(props, 'proyectoId'))
const cancelarInvitacion = useCancelarInvitacion()

const formulario = ref<InstanceType<typeof FormInvitacion> | null>(null)

/**
 * Historial completo, no solo lo pendiente: saber que a alguien lo invitaron y
 * dijo que no es justamente lo que evita volver a invitarlo. Vienen de más
 * reciente a más antigua del backend y se respeta ese orden.
 */
const historialInvitaciones = computed(() => invitaciones.data.value ?? [])
const hayPendientes = computed(() =>
  historialInvitaciones.value.some((i) => i.estado === 'PENDIENTE'),
)

const soyMiembro = computed(() =>
  miembros.data.value?.some((m) => m.usuarioId === auth.usuario?.id),
)

/** Mi rol en ESTE proyecto: el RBAC es por proyecto, no global. */
const miRol = computed<RolProyecto | null>(
  () => miembros.data.value?.find((m) => m.usuarioId === auth.usuario?.id)?.rol ?? null,
)

/**
 * Invitar con un rol de dirección (revisión del 2026-11-29): si el proyecto ya tiene dirección, solo la dirección. Si
 * todavía no tiene, cualquiera, para que un proyecto creado por un junior pueda sumar a su gerente o socio. Espeja
 * `ReglasDeMiembros` del backend, que responde 403 «Rol de dirección».
 */
const soloRolesOperativos = computed(
  () => !esDireccion(miRol.value) && (miembros.data.value ?? []).some((m) => esDireccion(m.rol)),
)

async function onInvitar(datos: { email: string; rol: RolProyecto }) {
  try {
    await invitar.mutateAsync(datos)
    formulario.value?.limpiar()
    toastExito(`Se envió la invitación a ${datos.email}.`, 'Invitación enviada')
  } catch (e) {
    mostrarError(e)
  }
}

function severidadRol(rol: RolProyecto) {
  if (esSocio(rol)) return 'contrast'
  return esRevisor(rol) ? 'info' : 'secondary'
}

/**
 * Cancelar una invitación la puede cualquier miembro, no solo quien la mandó
 * (mismo permiso que crearla).
 *
 * El ADMINISTRADOR **ya no** entra por su rol de sistema: desde el 2026-09-20 su
 * acceso a proyectos ajenos es de solo lectura y el backend le responde 403 a
 * este DELETE. Armar el equipo es del equipo.
 */
const puedeCancelarInvitaciones = computed(() => soyMiembro.value)

function onCancelarInvitacion(invitacion: { id: number; usuarioInvitadoEmail: string }) {
  confirm.require({
    header: 'Cancelar invitación',
    // Es un borrado, no un cambio de estado: la fila desaparece del historial.
    message: `Se eliminará la invitación a ${invitacion.usuarioInvitadoEmail}. No queda registro de que la enviaste.`,
    icon: 'pi pi-exclamation-triangle',
    acceptProps: { label: 'Cancelar invitación', severity: 'danger' },
    rejectProps: { label: 'Volver', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await cancelarInvitacion.mutateAsync(invitacion.id)
        toastExito('Se canceló la invitación.')
      } catch (e) {
        mostrarError(e)
      }
    },
  })
}

// --- Cambio de rol ---------------------------------------------------------

/**
 * Por qué no se puede tocar el rol de esta fila, o `null` si sí se puede. La
 * regla vive en `lib/proyectos` porque el backend **no la aplica**: acá solo se
 * decide si el control se dibuja.
 */
function motivoNoPuedeCambiar(m: Miembro): string | null {
  return motivoBloqueoCambiarRol(miRol.value, m.usuarioId === auth.usuario?.id)
}

const editandoRol = ref<Miembro | null>(null)
const rolElegido = ref<RolProyecto | null>(null)
const errorRol = ref('')

/**
 * Opciones del desplegable, con las inviables **atenuadas y con su motivo** en
 * vez de ocultas: si el gerente no ve que "Junior" existe, no entiende por qué
 * no puede degradarse; si la ve deshabilitada con el motivo, sí.
 */
const opcionesRol = computed(() => {
  const m = editandoRol.value
  const rolesDeLosDemas = (miembros.data.value ?? [])
    .filter((otro) => otro.usuarioId !== m?.usuarioId)
    .map((otro) => otro.rol)

  return (['SOCIO', 'GERENTE', 'SUPERVISOR', 'SENIOR', 'JUNIOR'] as RolProyecto[]).map((rol) => {
    const motivo = m ? motivoRolDejariaSinCobertura(m.rol, rol, rolesDeLosDemas) : null
    return {
      valor: rol,
      etiqueta: ETIQUETA_ROL_PROYECTO[rol],
      motivo,
      deshabilitado: motivo !== null,
    }
  })
})

function abrirCambioRol(m: Miembro) {
  editandoRol.value = m
  rolElegido.value = m.rol
  errorRol.value = ''
}

async function guardarRol() {
  const m = editandoRol.value
  const rol = rolElegido.value
  if (!m || !rol || rol === m.rol) {
    editandoRol.value = null
    return
  }
  errorRol.value = ''
  try {
    await cambiarRol.mutateAsync({ usuarioId: m.usuarioId, rol })
    editandoRol.value = null
    toastExito(`${m.nombre} ahora es ${ETIQUETA_ROL_PROYECTO[rol]}.`, 'Rol actualizado')
  } catch (e) {
    // Inline y no toast: el caso típico es el 409 de balance mínimo, que se
    // entiende mirando el desplegable que lo produjo.
    errorRol.value = mensajeError(e)
  }
}

/**
 * Salir es el mismo endpoint que sacar a otro, con el propio id. El backend
 * responde 409 si dejaría el proyecto sin miembros, o sin ningún revisor u
 * operativo — el `detail` explica cuál de los dos casos es.
 */
function onSalir() {
  const yo = auth.usuario?.id
  if (!yo) return
  confirm.require({
    header: 'Salir del proyecto',
    message: 'Vas a dejar de tener acceso a este proyecto. ¿Continuar?',
    icon: 'pi pi-exclamation-triangle',
    acceptLabel: 'Salir',
    rejectLabel: 'Cancelar',
    acceptProps: { severity: 'danger' },
    rejectProps: { text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await quitar.mutateAsync(yo)
        toastExito('Saliste del proyecto.')
        router.push({ name: 'proyectos' })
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
        <span><i class="titulo-icono pi pi-users" aria-hidden="true" />Equipo</span>
        <Button
          v-if="soyMiembro"
          label="Salir del proyecto"
          icon="pi pi-sign-out"
          text
          size="small"
          severity="danger"
          :loading="quitar.isPending.value"
          @click="onSalir"
        />
      </div>
    </template>

    <template #content>
      <EsqueletoLista v-if="miembros.isPending.value" :filas="3" />

      <ErrorDeCarga v-else-if="miembros.isError.value" :consulta="miembros" mensaje="No se pudo cargar el equipo." />

      <ul v-else class="flex flex-col divide-y divide-surface-200 dark:divide-surface-800">
        <li
          v-for="m in miembros.data.value"
          :key="m.usuarioId"
          class="flex items-center justify-between gap-3 py-2.5"
        >
          <div class="min-w-0 flex-1">
            <p class="text-sm font-medium truncate">
              {{ m.nombre }}
              <span v-if="m.usuarioId === auth.usuario?.id" class="texto-secundario font-normal">
                (tú)
              </span>
            </p>
            <p class="text-xs texto-secundario truncate">{{ m.email }}</p>
            <!-- V71: su declaración de independencia; lo informado, solo para quien puede verlo. -->
            <p class="mt-0.5 flex items-center gap-1 text-xs texto-secundario" data-testid="independencia-miembro">
              <i :class="estadoIndependencia(m).icono" aria-hidden="true" />{{ estadoIndependencia(m).texto }}
            </p>
            <p
              v-if="m.independenciaSituacion"
              class="mt-0.5 text-xs break-words text-surface-800 dark:text-surface-100"
              data-testid="situacion-independencia"
            >
              «{{ m.independenciaSituacion }}»
            </p>
          </div>

          <div class="flex items-center gap-1 shrink-0">
            <Tag :value="ETIQUETA_ROL_PROYECTO[m.rol]" :severity="severidadRol(m.rol)" />
            <!--
              Cuando no se puede, el botón queda visible y deshabilitado con el
              motivo en el tooltip: esconderlo dejaría al usuario preguntándose
              si la función existe.
            -->
            <Button
              icon="pi pi-user-edit"
              text
              rounded
              size="small"
              :disabled="motivoNoPuedeCambiar(m) !== null"
              :aria-label="`Cambiar el rol de ${m.nombre}`"
              v-tooltip.top="motivoNoPuedeCambiar(m) ?? 'Cambiar rol'"
              @click="abrirCambioRol(m)"
            />
          </div>
        </li>
      </ul>

      <div class="mt-6 pt-5 border-t border-surface-200 dark:border-surface-800">
        <h3 class="text-sm font-semibold mb-3">Invitar a alguien más</h3>
        <FormInvitacion
          ref="formulario"
          :cargando="invitar.isPending.value"
          :solo-operativos="soloRolesOperativos"
          @invitar="onInvitar"
        />
      </div>

      <div v-if="historialInvitaciones.length" class="mt-5">
        <h3 class="text-sm font-semibold mb-2">Invitaciones enviadas</h3>
        <ul class="flex flex-col gap-2">
          <!--
            La lista es historial, no cola de trabajo, pero las ya resueltas
            **no se atenúan con `opacity`**: la atenuación se multiplica con el
            color de todo lo que hay dentro, y hundía tanto el texto secundario
            como la etiqueta de estado por debajo del mínimo legible (2,3:1 al
            60 %, y todavía 3,2:1 al 80 %). Cuál es el estado lo dice el `Tag`
            de al lado con todas las letras, que es más claro que un matiz.
          -->
          <li
            v-for="i in historialInvitaciones"
            :key="i.id"
            class="flex items-center justify-between gap-3 text-sm"
          >
            <span class="min-w-0 flex-1">
              <span class="block truncate text-surface-600 dark:text-surface-300">
                {{ i.usuarioInvitadoEmail }}
              </span>
              <span class="block truncate text-xs texto-secundario">
                {{ ETIQUETA_ROL_PROYECTO[i.rolPropuesto] }} ·
                {{ formatearFecha(i.respondidoEn ?? i.creadoEn) }}
              </span>
            </span>
            <span class="flex items-center gap-1 shrink-0">
              <Tag
                :value="ETIQUETA_ESTADO_INVITACION[i.estado]"
                :severity="SEVERIDAD_ESTADO_INVITACION[i.estado]"
                class="text-xs"
              />
              <!--
                Solo sobre las pendientes: el backend responde 409 sobre una ya
                respondida, así que ni se ofrece.
              -->
              <Button
                v-if="i.estado === 'PENDIENTE' && puedeCancelarInvitaciones"
                icon="pi pi-times"
                text
                rounded
                size="small"
                severity="danger"
                :aria-label="`Cancelar la invitación a ${i.usuarioInvitadoEmail}`"
                v-tooltip.top="'Cancelar invitación'"
                @click="onCancelarInvitacion(i)"
              />
            </span>
          </li>
        </ul>
        <p v-if="hayPendientes" class="text-xs texto-secundario mt-2">
          Una invitación pendiente la resuelve la persona invitada, aceptándola o rechazándola.
          Desde acá solo se puede cancelar.
        </p>
      </div>
    </template>
  </Card>

  <Dialog
    :visible="editandoRol !== null"
    modal
    :header="editandoRol ? `Rol de ${editandoRol.nombre}` : 'Rol'"
    class="w-[min(26rem,94vw)]"
    @update:visible="editandoRol = null"
  >
    <form class="flex flex-col gap-4 pt-1" @submit.prevent="guardarRol">
      <Message v-if="errorRol" severity="error" size="small">{{ errorRol }}</Message>

      <div class="flex flex-col gap-1.5">
        <label for="nuevoRol" class="etiqueta-campo">
          Rol en el proyecto
        </label>
        <Select
          input-id="nuevoRol"
          v-model="rolElegido"
          :options="opcionesRol"
          option-label="etiqueta"
          option-value="valor"
          option-disabled="deshabilitado"
          fluid
        >
          <template #option="{ option }">
            <div class="flex flex-col">
              <span>{{ option.etiqueta }}</span>
              <small v-if="option.motivo" class="text-xs texto-secundario">
                {{ option.motivo }}
              </small>
            </div>
          </template>
        </Select>
      </div>

      <p class="text-xs texto-secundario">
        Cualquier miembro prepara las fases. Las revisan el gerente, el supervisor o el socio, y las aprueba el
        socio; todos ellos pueden observarlas.
      </p>

      <div class="flex justify-end gap-2 pt-1">
        <Button
          type="button"
          label="Cancelar"
          text
          :disabled="cambiarRol.isPending.value"
          @click="editandoRol = null"
        />
        <Button
          type="submit"
          label="Guardar rol"
          :loading="cambiarRol.isPending.value"
          :disabled="rolElegido === editandoRol?.rol"
        />
      </div>
    </form>
  </Dialog>
</template>
