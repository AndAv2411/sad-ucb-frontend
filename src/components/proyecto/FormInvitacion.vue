<script setup lang="ts">
import { computed, ref } from 'vue'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Button from 'primevue/button'
import Message from 'primevue/message'
import { invitacionSchema } from '@/schemas/invitacion'
import { ROLES_PROYECTO } from '@/schemas/proyecto'
import type { RolProyecto } from '@/types/domain'

/**
 * Formulario de invitación (email + rol propuesto). No llama a la API: emite
 * los datos y el contenedor decide qué hacer — al crear un proyecto las
 * invitaciones se acumulan en memoria (todavía no existe el `proyectoId`), y en
 * un proyecto ya creado se mandan de a una.
 */
const props = defineProps<{
  cargando?: boolean
  etiquetaBoton?: string
  /**
   * Solo roles operativos (revisión del 2026-11-29): en un proyecto con dirección, un rol de dirección lo da la
   * dirección, y el backend responde 403 «Rol de dirección». Los demás quedan visibles, deshabilitados y con su motivo.
   */
  soloOperativos?: boolean
}>()

const emit = defineEmits<{ invitar: [{ email: string; rol: RolProyecto }] }>()

const MOTIVO_DIRECCION = 'Lo da la dirección del proyecto'

const opciones = computed(() =>
  ROLES_PROYECTO.map((r) => {
    const deshabilitado = !!props.soloOperativos && r.grupo !== 'Operativo'
    return { ...r, deshabilitado, motivo: deshabilitado ? MOTIVO_DIRECCION : null }
  }),
)

const email = ref('')
const rol = ref<RolProyecto | null>(null)
const errores = ref<Record<string, string>>({})

function enviar() {
  errores.value = {}
  const r = invitacionSchema.safeParse({ email: email.value.trim(), rol: rol.value })
  if (!r.success) {
    for (const issue of r.error.issues) errores.value[String(issue.path[0])] = issue.message
    return
  }
  if (opciones.value.find((o) => o.valor === r.data.rol)?.deshabilitado) {
    errores.value.rol = MOTIVO_DIRECCION
    return
  }
  emit('invitar', r.data)
}

/** El contenedor la llama tras un alta exitosa para dejar el formulario limpio. */
function limpiar() {
  email.value = ''
  rol.value = null
  errores.value = {}
}

defineExpose({ limpiar })

const claseLabel = 'etiqueta-campo'
</script>

<template>
  <!--
    Container query, no breakpoint de viewport: este formulario se usa tanto en
    una tarjeta ancha (nuevo proyecto) como en la columna angosta del panel de
    equipo. Con `sm:` se aplastaba en la columna angosta, porque mide el ancho
    de la ventana y no el del contenedor real.
  -->
  <div class="@container">
    <form class="flex flex-col @md:flex-row gap-3 @md:items-start" @submit.prevent="enviar">
      <div class="flex flex-col gap-1.5 flex-1 min-w-0">
        <label for="emailInvitado" :class="claseLabel">Correo</label>
        <InputText
          id="emailInvitado"
          v-model="email"
          type="email"
          fluid
          placeholder="colega@ucb.edu.bo"
          :invalid="!!errores.email"
        />
        <Message v-if="errores.email" severity="error" size="small" variant="simple">
          {{ errores.email }}
        </Message>
        <p v-else class="text-xs texto-secundario">
          Debe tener una cuenta ya creada en el sistema.
        </p>
      </div>

      <div class="flex flex-col gap-1.5 @md:w-48">
        <label for="rolInvitado" :class="claseLabel">Rol en el proyecto</label>
        <Select
          input-id="rolInvitado"
          v-model="rol"
          :options="opciones"
          option-label="etiqueta"
          option-value="valor"
          option-disabled="deshabilitado"
          placeholder="Elegir"
          fluid
          :invalid="!!errores.rol"
        >
          <template #option="{ option }">
            <div class="flex flex-col w-full">
              <div class="flex items-center justify-between gap-3">
                <span>{{ option.etiqueta }}</span>
                <span class="text-xs texto-secundario">{{ option.grupo }}</span>
              </div>
              <small v-if="option.motivo" class="text-xs texto-secundario">{{ option.motivo }}</small>
            </div>
          </template>
        </Select>
        <Message v-if="errores.rol" severity="error" size="small" variant="simple">
          {{ errores.rol }}
        </Message>
      </div>

      <Button
        type="submit"
        :label="etiquetaBoton ?? 'Invitar'"
        icon="pi pi-user-plus"
        :loading="cargando"
        class="@md:mt-6"
      />
    </form>
  </div>
</template>
