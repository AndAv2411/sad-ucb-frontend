<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useConfirm } from 'primevue/useconfirm'
import EsqueletoTabla from '@/components/esqueleto/EsqueletoTabla.vue'
import DataTable, { type DataTablePageEvent } from 'primevue/datatable'
import Column from 'primevue/column'
import Button from 'primevue/button'
import Tag from 'primevue/tag'
import Dialog from 'primevue/dialog'
import Message from 'primevue/message'
import InputText from 'primevue/inputtext'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import Select from 'primevue/select'
import PageHeader from '@/components/PageHeader.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import FormUsuario from '@/components/usuario/FormUsuario.vue'
import { useDebounce } from '@/composables/useDebounce'
import {
  useUsuarios,
  useCrearUsuario,
  useActualizarUsuario,
  useDesactivarUsuario,
} from '@/composables/useUsuarios'
import { useAuthStore } from '@/stores/auth'
import { esUnoMismo, motivoBloqueoDesactivar } from '@/lib/usuarios'
import { mensajeError, mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import type { Usuario, UsuarioCreate, UsuarioUpdate } from '@/api/usuarios'

/**
 * Figura 27 — Gestión de usuarios. Solo ADMINISTRADOR (el guard `soloAdministrador`
 * de la ruta ya lo cubre; el backend devuelve 403 igual).
 *
 * El "Estado" de la tabla es literalmente `activo: true/false` — no es un
 * estado de proceso como el de los proyectos o las fases.
 */
const auth = useAuthStore()
const confirm = useConfirm()

const TAMANO = 10
const pagina = ref(0)

// --- Búsqueda y filtro ------------------------------------------------------

/** Lo que se ve en el input (inmediato) vs. lo que dispara la petición (demorado). */
const busqueda = ref('')
const busquedaDemorada = useDebounce(busqueda, 300)
const estado = ref<boolean | null>(null)

const ESTADOS: { valor: boolean | null; etiqueta: string }[] = [
  { valor: null, etiqueta: 'Todos' },
  { valor: true, etiqueta: 'Activos' },
  { valor: false, etiqueta: 'Inactivos' },
]

const filtros = computed(() => ({ q: busquedaDemorada.value, activo: estado.value }))
const hayFiltros = computed(() => busqueda.value.trim() !== '' || estado.value !== null)

// Sin esto, filtrar desde la página 4 deja la tabla vacía: el resultado
// filtrado tiene menos páginas y el paginador se queda apuntando a una que ya
// no existe.
watch(filtros, () => {
  pagina.value = 0
})

function limpiarFiltros() {
  busqueda.value = ''
  estado.value = null
}

const query = useUsuarios(pagina, filtros, TAMANO)

const crear = useCrearUsuario()
const actualizar = useActualizarUsuario()
const desactivar = useDesactivarUsuario()

const filas = computed(() => query.data.value?.content ?? [])
const total = computed(() => query.data.value?.page.totalElements ?? 0)
const primeraFila = computed(() => pagina.value * TAMANO)

function onPagina(evento: DataTablePageEvent) {
  pagina.value = evento.page
}

// --- Diálogo de alta / edición ---------------------------------------------

const dialogoAbierto = ref(false)
/** `null` = alta; con un usuario, edición. */
const enEdicion = ref<Usuario | null>(null)
const errorServidor = ref<string | null>(null)
const guardando = computed(() => crear.isPending.value || actualizar.isPending.value)

function abrirAlta() {
  enEdicion.value = null
  errorServidor.value = null
  dialogoAbierto.value = true
}

function abrirEdicion(usuario: Usuario) {
  enEdicion.value = usuario
  errorServidor.value = null
  dialogoAbierto.value = true
}

async function onCrear(body: UsuarioCreate) {
  errorServidor.value = null
  try {
    await crear.mutateAsync(body)
    dialogoAbierto.value = false
    toastExito(`${body.nombre} ya puede iniciar sesión.`, 'Usuario creado')
  } catch (e) {
    // Inline y no toast: el caso típico es "email ya registrado", que se
    // corrige en este mismo formulario sin cerrarlo.
    errorServidor.value = mensajeError(e)
  }
}

async function onEditar(body: UsuarioUpdate) {
  if (!enEdicion.value) return
  errorServidor.value = null
  try {
    await actualizar.mutateAsync({ id: enEdicion.value.id, body })
    dialogoAbierto.value = false
    toastExito('Los cambios se guardaron.', body.nombre)
  } catch (e) {
    errorServidor.value = mensajeError(e)
  }
}

// --- Activar / desactivar ---------------------------------------------------

/**
 * Suspender a otro administrador está permitido —el sistema admite varios y
 * ninguna norma de gestión de accesos pide una jerarquía entre ellos—, pero no
 * es lo mismo que dar de baja a un estudiante: deja al sistema con un
 * administrador menos y se avisa a los demás. El texto lo dice antes del clic en
 * vez de después.
 */
function confirmarDesactivar(usuario: Usuario) {
  const esAdministrador = usuario.rolSistema === 'ADMINISTRADOR'
  confirm.require({
    header: esAdministrador ? 'Suspender a un administrador' : 'Desactivar usuario',
    message: esAdministrador
      ? `${usuario.nombre} administra el sistema. Al suspenderlo dejará de poder iniciar sesión, sus sesiones abiertas se cerrarán y el resto de los administradores recibirá un aviso. Queda registrado en la bitácora y puedes reactivarlo cuando quieras.`
      : `${usuario.nombre} dejará de poder iniciar sesión, y sus sesiones abiertas se cerrarán. Sus datos y su trabajo en los proyectos se conservan, y puedes reactivarlo cuando quieras.`,
    icon: 'pi pi-user-minus',
    rejectProps: { label: 'Cancelar', severity: 'secondary', text: true },
    acceptProps: { label: esAdministrador ? 'Suspender' : 'Desactivar', severity: 'danger' },
    accept: async () => {
      try {
        await desactivar.mutateAsync(usuario.id)
        toastExito(`${usuario.nombre} quedó inactivo.`, 'Usuario desactivado')
      } catch (e) {
        mostrarError(e, 'No se pudo desactivar')
      }
    },
  })
}

/** Reactivar es un `PUT` con `activo: true` — no hay endpoint dedicado. */
async function reactivar(usuario: Usuario) {
  try {
    await actualizar.mutateAsync({
      id: usuario.id,
      body: {
        nombre: usuario.nombre,
        email: usuario.email,
        rolSistema: usuario.rolSistema,
        activo: true,
      },
    })
    toastExito(`${usuario.nombre} puede volver a iniciar sesión.`, 'Usuario reactivado')
  } catch (e) {
    mostrarError(e, 'No se pudo reactivar')
  }
}

function bloqueoDesactivar(usuario: Usuario) {
  return motivoBloqueoDesactivar(usuario, auth.usuario?.id)
}

function esMiFila(usuario: Usuario) {
  return esUnoMismo(usuario, auth.usuario?.id)
}
</script>

<template>
  <PageHeader titulo="Usuarios" subtitulo="Cuentas del sistema">
    <template #acciones>
      <Button label="Nuevo usuario" icon="pi pi-user-plus" @click="abrirAlta" />
    </template>
  </PageHeader>

  <div class="@container mb-4">
    <div class="flex flex-col @md:flex-row gap-3 @md:items-center">
      <IconField class="flex-1 min-w-0">
        <InputIcon class="pi pi-search" />
        <InputText
          v-model="busqueda"
          placeholder="Buscar por nombre o correo"
          fluid
          aria-label="Buscar usuarios"
        />
      </IconField>

      <Select
        v-model="estado"
        :options="ESTADOS"
        option-label="etiqueta"
        option-value="valor"
        class="@md:w-44"
        aria-label="Filtrar por estado"
      />

      <Button
        v-if="hayFiltros"
        label="Limpiar"
        icon="pi pi-times"
        severity="secondary"
        text
        @click="limpiarFiltros"
      />
    </div>
    <!--
      La búsqueda del backend ignora mayúsculas pero NO acentos ("Perez" no
      encuentra a "Pérez"): decisión asumida allá, así que se avisa acá en vez
      de dejar que parezca un resultado incompleto.
    -->
    <p v-if="busqueda.trim()" class="text-xs text-surface-600 dark:text-surface-400 mt-2">
      La búsqueda distingue acentos: prueba escribiéndolos tal como estén guardados.
    </p>
  </div>

  <EsqueletoTabla v-if="query.isPending.value" :filas="5" />

  <Message v-else-if="query.isError.value" severity="error" class="flex items-center gap-4">
    <span>{{ mensajeError(query.error.value) }}</span>
    <Button size="small" text label="Reintentar" @click="query.refetch()" />
  </Message>

  <!--
    Vacío por el filtro y vacío de verdad son situaciones distintas: en la
    primera lo útil es poder deshacer el filtro, no crear un usuario.
  -->
  <EstadoVacio
    v-else-if="!total"
    :icono="hayFiltros ? 'pi pi-search' : 'pi pi-users'"
    :titulo="hayFiltros ? 'Ningún usuario coincide con la búsqueda' : 'Todavía no hay usuarios'"
    enmarcado
  >
    <Button v-if="hayFiltros" label="Limpiar filtros" text @click="limpiarFiltros" />
  </EstadoVacio>

  <!--
    Las filas de usuarios desactivados **no se atenúan con `opacity`**: la
    atenuación se multiplica con el color de todo lo que hay dentro y bajaba
    tanto el texto secundario como la etiqueta de estado por debajo del mínimo
    legible. Que la cuenta esté desactivada ya lo dice su etiqueta, con todas
    las letras.
  -->
  <DataTable
    v-else
    :value="filas"
    lazy
    paginator
    :rows="TAMANO"
    :first="primeraFila"
    :total-records="total"
    :loading="query.isFetching.value"
    data-key="id"
    class="text-sm"
    @page="onPagina"
  >
    <Column field="nombre" header="Nombre">
      <template #body="{ data }">
        <div class="flex items-center gap-2">
          <span class="font-medium text-surface-900 dark:text-surface-0">{{ data.nombre }}</span>
          <Tag v-if="esMiFila(data)" value="Tú" severity="info" class="text-xs" />
        </div>
      </template>
    </Column>

    <Column field="email" header="Correo" />

    <Column field="rolSistema" header="Rol" class="w-36">
      <template #body="{ data }">
        <Tag
          :value="data.rolSistema === 'ADMINISTRADOR' ? 'Administrador' : 'Usuario'"
          :severity="data.rolSistema === 'ADMINISTRADOR' ? 'warn' : 'secondary'"
        />
      </template>
    </Column>

    <Column field="activo" header="Estado" class="w-32">
      <template #body="{ data }">
        <Tag
          :value="data.activo ? 'Activo' : 'Inactivo'"
          :severity="data.activo ? 'success' : 'danger'"
        />
      </template>
    </Column>

    <Column header="Acciones" class="w-44">
      <template #body="{ data }">
        <div class="flex items-center gap-1">
          <Button
            icon="pi pi-pencil"
            text
            rounded
            size="small"
            aria-label="Editar"
            v-tooltip.top="'Editar'"
            @click="abrirEdicion(data)"
          />
          <Button
            v-if="data.activo"
            icon="pi pi-user-minus"
            text
            rounded
            size="small"
            severity="danger"
            aria-label="Desactivar"
            :disabled="!!bloqueoDesactivar(data)"
            v-tooltip.top="bloqueoDesactivar(data) ?? 'Desactivar'"
            @click="confirmarDesactivar(data)"
          />
          <Button
            v-else
            icon="pi pi-user-plus"
            text
            rounded
            size="small"
            severity="success"
            aria-label="Reactivar"
            :loading="actualizar.isPending.value"
            v-tooltip.top="'Reactivar'"
            @click="reactivar(data)"
          />
        </div>
      </template>
    </Column>
  </DataTable>

  <Dialog
    v-model:visible="dialogoAbierto"
    modal
    :header="enEdicion ? 'Editar usuario' : 'Nuevo usuario'"
    class="w-[min(30rem,92vw)]"
  >
    <FormUsuario
      :usuario="enEdicion"
      :cargando="guardando"
      :id-usuario-actual="auth.usuario?.id"
      :error-servidor="errorServidor"
      @crear="onCrear"
      @editar="onEditar"
      @cancelar="dialogoAbierto = false"
    />
  </Dialog>
</template>
