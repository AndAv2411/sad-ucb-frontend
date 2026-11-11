<script setup lang="ts">
import { computed, reactive, ref, toRef, watch } from 'vue'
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
import { LOCALE_NUMEROS, separadorDecimal } from '@/lib/formato'
import { CRITERIOS_RUBRICA, MAXIMO_CRITERIO, notaDeRubrica } from '@/lib/rubrica'
import { ETIQUETA_ROL_PROYECTO } from '@/types/domain'
import type { Miembro } from '@/api/proyectos'
import type { Evaluacion, PuntajesRubrica } from '@/api/evaluaciones'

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
 *
 * Desde el 2026-11-11 (V73, aprobado por el Dr. Mendoza) la nota sale de una rúbrica: cuatro criterios de 0 a 25
 * (`lib/rubrica`) y la nota es la suma, que calcula el backend. Una evaluación anterior, sin puntajes, se sigue
 * mostrando con su nota; al cambiarla se califica con la rúbrica.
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
const puntajes = reactive<Record<keyof PuntajesRubrica, number | null>>({
  conocimiento: null,
  papeles: null,
  equipo: null,
  plazos: null,
})
/** La suma en vivo mientras se califica; con algún criterio vacío, nada. */
const notaPrevia = computed(() => notaDeRubrica(puntajes))
const comentario = ref('')
const errores = ref<Record<string, string>>({})
const errorServidor = ref('')

function abrir(fila: { miembro: Miembro; evaluacion: Evaluacion | null }) {
  destinatario.value = fila.miembro
  for (const c of CRITERIOS_RUBRICA) puntajes[c.clave] = fila.evaluacion?.puntajes?.[c.clave] ?? null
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
    puntajes: { ...puntajes },
    comentario: comentario.value,
  })
  if (!r.success) {
    // La ruta entera (`puntajes.conocimiento`): cada error va junto a su criterio.
    for (const issue of r.error.issues) errores.value[issue.path.join('.')] = issue.message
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

/** Notas y puntajes con el mismo separador que `CampoNumero` (`LOCALE_NUMEROS`), sin ceros de más. */
const fmt = new Intl.NumberFormat(LOCALE_NUMEROS, { maximumFractionDigits: 2 })
const numero = (v: number | null | undefined) => (v == null ? '—' : fmt.format(v))

const claseLabel = 'etiqueta-campo'
</script>

<template>
  <Card>
    <template #title>
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <span><i class="titulo-icono pi pi-star" aria-hidden="true" />Evaluación final</span>
        <span
          v-if="filas.length"
          class="text-xs font-normal texto-secundario"
        >
          {{ evaluados }} de {{ filas.length }} evaluados
        </span>
      </div>
    </template>

    <template #content>
      <Message v-if="evaluaciones.isError.value" severity="error" :closable="false" class="mb-3">
        {{ mensajeError(evaluaciones.error.value) }}
      </Message>

      <p v-if="!filas.length" class="text-sm texto-secundario py-2">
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
              <p class="text-xs texto-secundario truncate">
                {{ ETIQUETA_ROL_PROYECTO[fila.miembro.rol] }}
              </p>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <Tag
                v-if="fila.evaluacion"
                :value="`${numero(fila.evaluacion.nota)} / 100`"
                severity="info"
                class="tabular-nums"
              />
              <span v-else class="text-xs texto-secundario">Sin nota</span>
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
            <!-- El desglose de la rúbrica (V73); una evaluación anterior solo tiene la nota. -->
            <p
              v-if="fila.evaluacion.puntajes"
              class="text-xs texto-secundario mb-1 tabular-nums"
              data-testid="desglose-rubrica"
            >
              <template v-for="(c, i) in CRITERIOS_RUBRICA" :key="c.clave">
                {{ i ? ' · ' : '' }}{{ c.corto }} {{ numero(fila.evaluacion.puntajes[c.clave]) }}
              </template>
            </p>
            <p
              v-if="fila.evaluacion.comentario"
              class="text-sm text-surface-800 dark:text-surface-100 whitespace-pre-line border-l-2 border-surface-300 dark:border-surface-600 pl-2"
            >
              {{ fila.evaluacion.comentario }}
            </p>
            <p class="text-xs texto-secundario mt-1">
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
    class="w-[min(32rem,94vw)]"
  >
    <form class="flex flex-col gap-4 pt-1" @submit.prevent="enviar">
      <Message v-if="errorServidor" severity="error" size="small">{{ errorServidor }}</Message>

      <!--
        La rúbrica (V73): un campo por criterio, de 0 a 25. Sin `:max`: PrimeVue recorta al máximo **en silencio**
        al perder el foco, y quien escribiera 250 por error vería un 25 sin enterarse. Fuera de rango lo rechaza el
        esquema, con el motivo a la vista.
      -->
      <fieldset class="flex flex-col gap-3">
        <legend class="sr-only">Rúbrica</legend>
        <div v-for="c in CRITERIOS_RUBRICA" :key="c.clave" class="flex flex-col gap-1.5">
          <label :for="`evaluacion-${c.clave}`" :class="claseLabel">{{ c.nombre }} (0 a {{ MAXIMO_CRITERIO }})</label>
          <CampoNumero
            :input-id="`evaluacion-${c.clave}`"
            v-model="puntajes[c.clave]"
            :invalid="!!errores[`puntajes.${c.clave}`]"
          />
          <Message v-if="errores[`puntajes.${c.clave}`]" severity="error" size="small" variant="simple">
            {{ errores[`puntajes.${c.clave}`] }}
          </Message>
        </div>
        <small class="text-xs texto-secundario">
          Para los decimales usa {{ separadorDecimal() === ',' ? 'la coma' : 'el punto' }}.
        </small>
      </fieldset>

      <p class="flex items-baseline justify-between text-sm font-semibold" data-testid="nota-rubrica">
        <span>Nota</span>
        <span class="tabular-nums">{{ notaPrevia == null ? '—' : numero(notaPrevia) }} / 100</span>
      </p>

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
