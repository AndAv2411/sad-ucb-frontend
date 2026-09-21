<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import InputText from 'primevue/inputtext'
import Password from 'primevue/password'
import Select from 'primevue/select'
import ToggleSwitch from 'primevue/toggleswitch'
import Button from 'primevue/button'
import Message from 'primevue/message'
import { ROLES_SISTEMA, usuarioCrearSchema, usuarioEditarSchema } from '@/schemas/usuario'
import { motivoBloqueoEditar } from '@/lib/usuarios'
import type { Usuario, UsuarioCreate, UsuarioUpdate } from '@/api/usuarios'
import type { RolSistema } from '@/types/domain'

/**
 * Alta y edición de un usuario (Figura 27). No llama a la API: valida y emite,
 * el contenedor decide.
 *
 * Un mismo componente para los dos modos porque solo cambian dos cosas: al
 * crear se fija la contraseña (el backend no permite cambiarla después) y al
 * editar aparece el interruptor de activo.
 */
const props = defineProps<{
  /** `null` = alta. Con un usuario, edición. */
  usuario: Usuario | null
  cargando?: boolean
  /** Id de la sesión abierta, para bloquear que uno se quite el acceso. */
  idUsuarioActual: number | null | undefined
  /** Error del servidor (email duplicado, etc.) ya legible. */
  errorServidor?: string | null
}>()

const emit = defineEmits<{
  crear: [UsuarioCreate]
  editar: [UsuarioUpdate]
  cancelar: []
}>()

const editando = computed(() => props.usuario !== null)

const form = reactive({
  nombre: '',
  email: '',
  password: '',
  rolSistema: 'USUARIO' as RolSistema,
  activo: true,
})
const errores = ref<Record<string, string>>({})

/**
 * Si el ADMINISTRADOR se está editando a sí mismo, quitarse el rol o desactivarse
 * lo dejaría fuera del sistema en el acto —y si es el último, sin forma de
 * volver a entrar—. Esos dos controles se bloquean; el resto se puede editar.
 */
const bloqueoPropio = computed(() =>
  props.usuario ? motivoBloqueoEditar(props.usuario, props.idUsuarioActual) : null,
)

// El diálogo se reusa entre filas, así que hay que resembrar los campos cada
// vez que cambia el usuario (o al pasar a "alta", que limpia).
watch(
  () => props.usuario,
  (u) => {
    errores.value = {}
    form.nombre = u?.nombre ?? ''
    form.email = u?.email ?? ''
    form.password = ''
    form.rolSistema = u?.rolSistema ?? 'USUARIO'
    form.activo = u?.activo ?? true
  },
  { immediate: true },
)

function enviar() {
  errores.value = {}
  const datos = {
    nombre: form.nombre.trim(),
    email: form.email.trim(),
    rolSistema: form.rolSistema,
    ...(editando.value ? { activo: form.activo } : { password: form.password }),
  }
  const esquema = editando.value ? usuarioEditarSchema : usuarioCrearSchema
  const r = esquema.safeParse(datos)
  if (!r.success) {
    for (const issue of r.error.issues) errores.value[String(issue.path[0])] = issue.message
    return
  }
  if (editando.value) emit('editar', r.data as UsuarioUpdate)
  else emit('crear', r.data as UsuarioCreate)
}

const claseLabel = 'text-sm font-medium text-surface-900 dark:text-surface-100'
</script>

<template>
  <form class="flex flex-col gap-4 pt-1" @submit.prevent="enviar">
    <Message v-if="errorServidor" severity="error" size="small">{{ errorServidor }}</Message>

    <div class="flex flex-col gap-1.5">
      <label for="usuarioNombre" :class="claseLabel">Nombre</label>
      <InputText
        id="usuarioNombre"
        v-model="form.nombre"
        fluid
        autocomplete="off"
        :invalid="!!errores.nombre"
      />
      <Message v-if="errores.nombre" severity="error" size="small" variant="simple">
        {{ errores.nombre }}
      </Message>
    </div>

    <div class="flex flex-col gap-1.5">
      <label for="usuarioEmail" :class="claseLabel">Correo</label>
      <InputText
        id="usuarioEmail"
        v-model="form.email"
        type="email"
        fluid
        autocomplete="off"
        placeholder="persona@ucb.edu.bo"
        :invalid="!!errores.email"
      />
      <Message v-if="errores.email" severity="error" size="small" variant="simple">
        {{ errores.email }}
      </Message>
    </div>

    <!--
      Solo al crear. Cambiarle la contraseña a alguien no se hace editándolo:
      es una acción aparte, con otros efectos (cierra sus sesiones, queda en la
      bitácora, lo obliga a elegir una propia), y vive en el botón de la llave
      de la tabla.
    -->
    <div v-if="!editando" class="flex flex-col gap-1.5">
      <div class="flex items-baseline justify-between gap-3">
        <label for="usuarioPassword" :class="claseLabel">Contraseña</label>
        <span class="text-xs text-surface-600 dark:text-surface-400 whitespace-nowrap">
          8+ caracteres · una letra · un número
        </span>
      </div>
      <Password
        input-id="usuarioPassword"
        v-model="form.password"
        :feedback="false"
        toggle-mask
        autocomplete="new-password"
        fluid
        :invalid="!!errores.password"
      />
      <Message v-if="errores.password" severity="error" size="small" variant="simple">
        {{ errores.password }}
      </Message>
      <p v-else class="text-xs text-surface-600 dark:text-surface-400">
        Comunícasela a la persona: después no se puede volver a consultar. Si se pierde, se
        restablece desde la tabla.
      </p>
    </div>

    <div class="flex flex-col gap-1.5">
      <label for="usuarioRol" :class="claseLabel">Rol de sistema</label>
      <Select
        input-id="usuarioRol"
        v-model="form.rolSistema"
        :options="ROLES_SISTEMA"
        option-label="etiqueta"
        option-value="valor"
        fluid
        :disabled="!!bloqueoPropio"
        :invalid="!!errores.rolSistema"
      >
        <template #option="{ option }">
          <div class="flex flex-col">
            <span>{{ option.etiqueta }}</span>
            <span class="text-xs text-surface-600 dark:text-surface-400">{{ option.ayuda }}</span>
          </div>
        </template>
      </Select>
      <Message v-if="errores.rolSistema" severity="error" size="small" variant="simple">
        {{ errores.rolSistema }}
      </Message>
    </div>

    <!-- Solo al editar: un usuario recién creado siempre nace activo. -->
    <div v-if="editando" class="flex items-center gap-3">
      <ToggleSwitch
        v-model="form.activo"
        input-id="usuarioActivo"
        :disabled="!!bloqueoPropio"
        aria-describedby="ayudaActivo"
      />
      <label for="usuarioActivo" class="text-sm">
        {{ form.activo ? 'Activo' : 'Inactivo' }}
        <span class="text-surface-600 dark:text-surface-400">
          — {{ form.activo ? 'puede iniciar sesión' : 'no puede iniciar sesión' }}
        </span>
      </label>
    </div>

    <Message
      v-if="bloqueoPropio"
      id="ayudaActivo"
      severity="secondary"
      size="small"
      variant="simple"
    >
      <i class="pi pi-lock text-xs mr-1" />{{ bloqueoPropio }}
    </Message>

    <div class="flex justify-end gap-2 pt-2">
      <Button type="button" label="Cancelar" text @click="emit('cancelar')" />
      <Button
        type="submit"
        :label="editando ? 'Guardar cambios' : 'Crear usuario'"
        :loading="cargando"
      />
    </div>
  </form>
</template>
