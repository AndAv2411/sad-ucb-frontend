<script setup lang="ts">
import { computed, ref, toRef, watch } from 'vue'
import CampoNumero from '@/components/CampoNumero.vue'
import Card from 'primevue/card'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Textarea from 'primevue/textarea'
import Message from 'primevue/message'
import Tag from 'primevue/tag'
import { useEvaluaciones, useGuardarEvaluacion } from '@/composables/useEvaluaciones'
import { useMiembros } from '@/composables/useProyectos'
import { useAuthStore } from '@/stores/auth'
import { evaluacionSchema } from '@/schemas/evaluacion'
import { mensajeError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { formatearFechaHora } from '@/lib/fecha'
import { separadorDecimal } from '@/lib/formato'
import { ETIQUETA_ROL_PROYECTO } from '@/types/domain'
import type { Miembro } from '@/api/proyectos'

/**
 * Evaluación del desempeño del equipo. **No tiene figura en el canvas**: la
 * pantalla se diseñó acá a partir del endpoint, y por eso es deliberadamente
 * simple — la lista de miembros con su nota, y un diálogo para ponerla.
 *
 * Es lo que cierra el propósito pedagógico del sistema: el docente califica el
 * trabajo de cada estudiante sobre el proyecto que acaba de revisar.
 *
 * Se muestra **solo a revisores**, y desde el 2026-09-08 eso coincide con lo que
 * el servidor permite: el backend cerró el `GET` a rol revisor, igual que el
 * `POST`. Antes estaba abierto a cualquier miembro y la restricción era solo de
 * presentación — un estudiante podía leer las notas de todo el equipo llamando a
 * la API. Ya no. Por eso el `v-if` de arriba no es cosmético: si se quitara, un
 * operativo vería el panel lleno de errores 403.
 *
 * No hay borrar ni editar: el backend hace **upsert** por miembro, así que
 * corregir una nota es volver a ponerla.
 */
const props = defineProps<{ proyectoId: number }>()

const evaluaciones = useEvaluaciones(() => props.proyectoId)
const { data: miembros } = useMiembros(toRef(props, 'proyectoId'))
const guardar = useGuardarEvaluacion(() => props.proyectoId)

const auth = useAuthStore()

/**
 * Una fila por miembro, con su nota si ya la tiene. Sin la persona que evalúa: nadie se pone nota a sí mismo (el
 * backend lo rechaza desde el 2026-10-01).
 */
const filas = computed(() =>
  (miembros.value ?? [])
    .filter((m) => m.usuarioId !== auth.usuario?.id)
    .map((m) => ({
      miembro: m,
      evaluacion: evaluaciones.data.value?.find((e) => e.usuarioId === m.usuarioId) ?? null,
    })),
)

const evaluados = computed(() => filas.value.filter((f) => f.evaluacion).length)

function nombreDe(usuarioId: number): string {
  return miembros.value?.find((m) => m.usuarioId === usuarioId)?.nombre ?? `Usuario #${usuarioId}`
}

// --- Diálogo ---------------------------------------------------------------

const abierto = ref(false)
const destinatario = ref<Miembro | null>(null)
const nota = ref<number | null>(null)
const comentario = ref('')
const errores = ref<Record<string, string>>({})
const errorServidor = ref('')

function abrir(fila: {
  miembro: Miembro
  evaluacion: { nota: number; comentario: string | null } | null
}) {
  destinatario.value = fila.miembro
  nota.value = fila.evaluacion?.nota ?? null
  comentario.value = fila.evaluacion?.comentario ?? ''
  abierto.value = true
}

watch(abierto, (v) => {
  if (v) return
  errores.value = {}
  errorServidor.value = ''
})

async function enviar() {
  errores.value = {}
  errorServidor.value = ''
  if (!destinatario.value) return

  const r = evaluacionSchema.safeParse({
    usuarioId: destinatario.value.usuarioId,
    nota: nota.value,
    comentario: comentario.value,
  })
  if (!r.success) {
    for (const issue of r.error.issues) errores.value[String(issue.path[0])] = issue.message
    return
  }

  try {
    await guardar.mutateAsync(r.data)
    abierto.value = false
    toastExito(`Nota registrada para ${destinatario.value.nombre}.`, 'Evaluación')
  } catch (e) {
    errorServidor.value = mensajeError(e)
  }
}

/**
 * Ejemplo con el separador que el campo espera de verdad. Sin esto, escribir
 * "87.5" donde va coma da 875 —el punto se descarta— y la nota termina siendo
 * otra.
 *
 * Sale de `LOCALE_NUMEROS`, la misma constante que usa `CampoNumero`, así
 * que el ejemplo no puede contradecir a lo que el campo acepta. Antes se leía
 * del locale del navegador mientras los montos se formateaban con `es-BO` fijo:
 * en una máquina en inglés, el cartel y la pantalla decían cosas distintas.
 */
const ejemploNota = computed(() => `87${separadorDecimal()}5`)

const claseLabel = 'text-sm font-medium text-surface-900 dark:text-surface-100'
</script>

<template>
  <Card>
    <template #title>
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <span>Evaluación final</span>
        <span
          v-if="filas.length"
          class="text-xs font-normal text-surface-600 dark:text-surface-400"
        >
          {{ evaluados }} de {{ filas.length }} evaluados
        </span>
      </div>
    </template>

    <template #content>
      <Message v-if="evaluaciones.isError.value" severity="error" :closable="false" class="mb-3">
        {{ mensajeError(evaluaciones.error.value) }}
      </Message>

      <p v-if="!filas.length" class="text-sm text-surface-600 dark:text-surface-400 py-2">
        Todavía no hay otros miembros a los que evaluar.
      </p>

      <ul v-else class="flex flex-col divide-y divide-surface-200 dark:divide-surface-800">
        <!--
          Dos renglones y no uno (2026-09-22): el comentario ocupa el ancho entero, debajo de la
          nota, en vez de la columna angosta que quedaba a su izquierda. En el panel lateral del
          proyecto esa columna dejaba el comentario en tiras de tres palabras.
        -->
        <li v-for="fila in filas" :key="fila.miembro.usuarioId" class="flex flex-col gap-2 py-3">
          <div class="flex items-center justify-between gap-3">
            <div class="min-w-0 flex-1">
              <p class="text-sm font-medium truncate">{{ fila.miembro.nombre }}</p>
              <p class="text-xs text-surface-600 dark:text-surface-400 truncate">
                {{ ETIQUETA_ROL_PROYECTO[fila.miembro.rol] }}
              </p>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <Tag
                v-if="fila.evaluacion"
                :value="`${fila.evaluacion.nota} / 100`"
                severity="info"
                class="tabular-nums"
              />
              <span v-else class="text-xs text-surface-600 dark:text-surface-400">Sin nota</span>
              <Button
                :label="fila.evaluacion ? 'Cambiar' : 'Poner nota'"
                size="small"
                :outlined="!!fila.evaluacion"
                @click="abrir(fila)"
              />
            </div>
          </div>

          <!-- El comentario es lo que la persona evaluada necesita leer, así que va al mismo
               tamaño que su nombre y no al de los datos secundarios (pedido del usuario,
               2026-09-22). La barra lateral lo separa de la autoría, que sí es secundaria. -->
          <div v-if="fila.evaluacion" class="min-w-0">
            <p
              v-if="fila.evaluacion.comentario"
              class="text-sm text-surface-800 dark:text-surface-100 whitespace-pre-line border-l-2 border-surface-300 dark:border-surface-600 pl-2"
            >
              {{ fila.evaluacion.comentario }}
            </p>
            <p class="text-xs text-surface-600 dark:text-surface-400 mt-1">
              {{ nombreDe(fila.evaluacion.evaluadoPor) }} ·
              {{ formatearFechaHora(fila.evaluacion.creadoEn) }}
            </p>
          </div>
        </li>
      </ul>
    </template>
  </Card>

  <Dialog
    v-model:visible="abierto"
    modal
    :header="destinatario ? `Nota de ${destinatario.nombre}` : 'Nota'"
    class="w-[min(28rem,94vw)]"
  >
    <form class="flex flex-col gap-4 pt-1" @submit.prevent="enviar">
      <Message v-if="errorServidor" severity="error" size="small">{{ errorServidor }}</Message>

      <div class="flex flex-col gap-1.5">
        <label for="evaluacionNota" :class="claseLabel">Nota (0 a 100)</label>
        <!--
          Sin `:max`. PrimeVue recorta al máximo **en silencio** al perder
          el foco: quien escribiera "875" por error vería un 100 sin enterarse,
          que en un campo de notas es el peor error posible. Fuera de rango lo
          rechaza el esquema, con el motivo a la vista.
        -->
        <CampoNumero input-id="evaluacionNota" v-model="nota" :invalid="!!errores.nota" />
        <small class="text-xs text-surface-600 dark:text-surface-400">
          Para los decimales usa {{ separadorDecimal() === ',' ? 'la coma' : 'el punto' }} (ej.
          {{ ejemploNota }}).
        </small>
        <Message v-if="errores.nota" severity="error" size="small" variant="simple">
          {{ errores.nota }}
        </Message>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="evaluacionComentario" :class="claseLabel">Comentario</label>
        <Textarea
          id="evaluacionComentario"
          v-model="comentario"
          rows="3"
          auto-resize
          fluid
          placeholder="Opcional"
        />
      </div>

      <!--
        No es un dato nuevo cada vez: el backend guarda una sola nota por
        miembro y la reemplaza. Decirlo evita que se busque un historial que no
        existe.
      -->
      <Message severity="secondary" size="small" variant="simple">
        Cada miembro tiene una sola nota: si ya tenía una, esta la reemplaza.
      </Message>

      <div class="flex justify-end gap-2 pt-1">
        <Button
          type="button"
          label="Cancelar"
          text
          :disabled="guardar.isPending.value"
          @click="abierto = false"
        />
        <Button type="submit" label="Guardar nota" :loading="guardar.isPending.value" />
      </div>
    </form>
  </Dialog>
</template>
