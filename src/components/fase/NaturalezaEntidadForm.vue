<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Card from 'primevue/card'
import Button from 'primevue/button'
import Textarea from 'primevue/textarea'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import AvisoConflicto from '@/components/fase/AvisoConflicto.vue'
import {
  useNaturalezaEntidad,
  useGuardarNaturalezaEntidad,
} from '@/composables/useNaturalezaEntidad'
import { naturalezaEntidadSchema } from '@/schemas/naturalezaEntidad'
import { MAX_ESTRUCTURA_PROPIEDAD, MAX_TEXTO_LARGO } from '@/schemas/limites'
import { esConflictoDeEdicion, mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import type { NaturalezaEntidad } from '@/api/naturalezaEntidad'

/**
 * Sub-fase 1.2 — Naturaleza de la entidad (Figura 22).
 *
 * Tres campos de texto libre, sin listas hijas: es el formulario más simple de
 * la fase 1. Mismo contrato que 1.1 — el `GET` responde 200 con todo en `null`
 * cuando la fase está vacía, nunca 404.
 */
const props = defineProps<{ faseId: number; bloqueado?: boolean }>()

const query = useNaturalezaEntidad(() => props.faseId)
const guardar = useGuardarNaturalezaEntidad(() => props.faseId)

const form = reactive({
  actividadPrincipal: '',
  estructuraPropiedad: '',
  principalesClientes: '',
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

watch(
  () => query.data.value,
  (datos) => {
    if (!datos) return
    versionCargada.value = datos.version
    form.actividadPrincipal = datos.actividadPrincipal ?? ''
    form.estructuraPropiedad = datos.estructuraPropiedad ?? ''
    form.principalesClientes = datos.principalesClientes ?? ''
  },
  { immediate: true },
)

const soloLectura = computed(() => props.bloqueado === true)

async function onGuardar() {
  errores.value = {}
  conflicto.value = false

  const resultado = naturalezaEntidadSchema.safeParse({ ...form })
  if (!resultado.success) {
    for (const issue of resultado.error.issues) {
      errores.value[issue.path.join('.')] = issue.message
    }
    return
  }

  // Cadena vacía → `null`: para el backend "sin llenar" es `null`, y mandar ""
  // dejaría el campo como respondido con nada.
  const body: NaturalezaEntidad = {
    actividadPrincipal: resultado.data.actividadPrincipal || null,
    estructuraPropiedad: resultado.data.estructuraPropiedad || null,
    principalesClientes: resultado.data.principalesClientes || null,
    version: versionCargada.value,
  }

  try {
    await guardar.mutateAsync(body)
    toastExito('Se guardó la naturaleza de la entidad.', 'Guardado')
  } catch (e) {
    if (esConflictoDeEdicion(e)) conflicto.value = true
    else mostrarError(e)
  }
}

async function recargar() {
  conflicto.value = false
  await query.refetch()
}

const claseLabel = 'text-sm font-medium text-surface-900 dark:text-surface-100'

/**
 * Los tres campos de la sub-fase, con **la forma del control atada a lo que la
 * columna aguanta**.
 *
 * `estructuraPropiedad` es el caso raro: su columna es `VARCHAR(60)`, no `TEXT`
 * como las otras dos. Hasta el 2026-09-09 se dibujaba igual que ellas —una caja
 * de tres líneas que crece— con una ayuda de 67 caracteres que pedía dos cosas
 * ("quiénes son los socios **y** cómo se reparte el control"). O sea: **el
 * enunciado era más largo que la respuesta que el campo aceptaba.** Quien lo
 * contestaba en serio se pasaba siempre.
 *
 * Ahora ese campo es de una línea, con contador, y su ayuda cabe en el límite.
 * El arreglo de fondo es del backend —esa columna debería ser `TEXT` como sus
 * hermanas, está pedido—, pero mientras tanto el control no miente sobre lo que
 * puede recibir.
 */
const CAMPOS = [
  {
    id: 'actividadPrincipal',
    etiqueta: 'Actividad principal',
    ayuda: 'A qué se dedica la entidad: giro del negocio, productos o servicios principales.',
    max: MAX_TEXTO_LARGO,
    multilinea: true,
  },
  {
    id: 'estructuraPropiedad',
    etiqueta: 'Estructura de propiedad',
    ayuda: 'Tipo de sociedad y quién tiene el control.',
    max: MAX_ESTRUCTURA_PROPIEDAD,
    multilinea: false,
  },
  {
    id: 'principalesClientes',
    etiqueta: 'Principales clientes',
    ayuda: 'Clientes más relevantes y su peso en los ingresos.',
    max: MAX_TEXTO_LARGO,
    multilinea: true,
  },
] as const
</script>

<template>
  <Card>
    <template #title>Naturaleza de la entidad</template>
    <template #content>
      <p v-if="query.isPending.value" class="text-sm text-surface-500">Cargando…</p>

      <Message v-else-if="query.isError.value" severity="error" :closable="false">
        No se pudo cargar el contenido de la fase.
      </Message>

      <!-- El aviso de conflicto va dentro del mismo `v-else`: si quedara suelto,
           rompería la cadena y el formulario se mostraría también mientras carga
           o cuando el GET falló. -->
      <template v-else>
        <AvisoConflicto v-if="conflicto" :cargando="query.isFetching.value" @recargar="recargar" />

        <form class="flex flex-col gap-5 mt-2" @submit.prevent="onGuardar">
          <div v-for="campo in CAMPOS" :key="campo.id" class="flex flex-col gap-1.5">
            <label :for="campo.id" :class="claseLabel">{{ campo.etiqueta }}</label>

            <Textarea
              v-if="campo.multilinea"
              :id="campo.id"
              v-model="form[campo.id]"
              rows="3"
              auto-resize
              fluid
              :disabled="soloLectura"
              :invalid="!!errores[campo.id]"
            />
            <!--
              Una sola línea cuando la columna solo admite una: la caja de tres
              renglones invitaba a escribir un párrafo que el campo no puede
              guardar.
            -->
            <InputText
              v-else
              :id="campo.id"
              v-model="form[campo.id]"
              fluid
              :disabled="soloLectura"
              :invalid="!!errores[campo.id]"
            />

            <div class="flex items-start justify-between gap-3">
              <Message
                v-if="errores[campo.id]"
                severity="error"
                size="small"
                variant="simple"
                class="min-w-0"
              >
                {{ errores[campo.id] }}
              </Message>
              <p v-else class="text-xs text-surface-500 min-w-0">{{ campo.ayuda }}</p>

              <!--
                El contador solo aparece donde el límite es apretado: en un campo
                de 5000 sería ruido, en uno de 60 es la única forma de saber
                cuánto queda antes de chocar.
              -->
              <span
                v-if="campo.max <= MAX_ESTRUCTURA_PROPIEDAD"
                class="text-xs tabular-nums shrink-0"
                :class="
                  form[campo.id].trim().length > campo.max ? 'text-red-600' : 'text-surface-400'
                "
              >
                {{ form[campo.id].trim().length }}/{{ campo.max }}
              </span>
            </div>
          </div>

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
