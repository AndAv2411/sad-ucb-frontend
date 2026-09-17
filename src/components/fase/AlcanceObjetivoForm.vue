<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Card from 'primevue/card'
import Button from 'primevue/button'
import Textarea from 'primevue/textarea'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import AvisoConflicto from '@/components/fase/AvisoConflicto.vue'
import { useAlcanceObjetivo, useGuardarAlcanceObjetivo } from '@/composables/useAlcanceObjetivo'
import { useCambiosSinGuardar } from '@/composables/useCambiosSinGuardar'
import { useMiembros } from '@/composables/useProyectos'
import { alcanceObjetivoSchema } from '@/schemas/alcanceObjetivo'
import { esConflictoDeEdicion, mostrarError, sinErroresDeLista } from '@/lib/errores'
import { conClave, conClaves, type ConClave } from '@/lib/listaEditable'
import { toastExito, toastInfo } from '@/lib/toast'
import { ETIQUETA_ROL_PROYECTO } from '@/types/domain'
import type { AlcanceObjetivo } from '@/api/alcanceObjetivo'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EsqueletoFormulario from '@/components/esqueleto/EsqueletoFormulario.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'

/**
 * Sub-fase 2.1 — Alcance y objetivos (Figura 23).
 *
 * Tres textos más el **equipo del encargo**, que es un roster **descriptivo**
 * del papel de trabajo: nombre, cargo y responsabilidad en texto libre. No es
 * el RBAC del proyecto y no otorga ningún permiso — por eso se puede escribir
 * a mano gente que ni siquiera tiene cuenta en el sistema.
 *
 * Como el equipo real casi siempre coincide con los miembros del proyecto, hay
 * un botón para copiarlos como punto de partida. Es **explícito y no
 * automático** a propósito: rellenarlo solo confundiría los dos conceptos y
 * escribiría datos que el usuario no puso.
 *
 * La lista es **reemplazo completo** en el backend (borra e inserta), así que
 * se edita en memoria y se guarda entera de una vez.
 */
const props = defineProps<{ faseId: number; proyectoId: number; bloqueado?: boolean }>()

const query = useAlcanceObjetivo(() => props.faseId)
const guardar = useGuardarAlcanceObjetivo(() => props.faseId)
const miembros = useMiembros(() => props.proyectoId)

interface FilaEquipo {
  nombre: string
  cargo: string
  responsabilidad: string
}

const form = reactive({
  objetivoPrincipal: '',
  objetivosEspecificos: '',
  alcanceTrabajo: '',
  equipo: [] as ConClave<FilaEquipo>[],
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

const { marcarGuardado } = useCambiosSinGuardar(form, () =>
  guardarFormulario({ silencioso: true }),
)

watch(
  () => query.data.value,
  (datos) => {
    if (!datos) return
    versionCargada.value = datos.version
    form.objetivoPrincipal = datos.objetivoPrincipal ?? ''
    form.objetivosEspecificos = datos.objetivosEspecificos ?? ''
    form.alcanceTrabajo = datos.alcanceTrabajo ?? ''
    form.equipo = conClaves(datos.equipo.map((m) => ({
      nombre: m.nombre,
      cargo: m.cargo ?? '',
      responsabilidad: m.responsabilidad ?? '',
    })))
    marcarGuardado()
  },
  { immediate: true },
)

const soloLectura = computed(() => props.bloqueado === true)

function agregarIntegrante() {
  form.equipo.push(conClave({ nombre: '', cargo: '', responsabilidad: '' }))
}

function quitarIntegrante(indice: number) {
  form.equipo.splice(indice, 1)
  errores.value = sinErroresDeLista(errores.value, 'equipo')
}

/** Copia los miembros del proyecto como punto de partida editable. */
function traerDelProyecto() {
  const lista = miembros.data.value ?? []
  const yaEstan = new Set(form.equipo.map((m) => m.nombre.trim().toLowerCase()))
  const nuevos = lista
    .filter((m) => !yaEstan.has(m.nombre.trim().toLowerCase()))
    .map((m) => ({
      nombre: m.nombre,
      cargo: ETIQUETA_ROL_PROYECTO[m.rol],
      responsabilidad: '',
    }))
  if (nuevos.length === 0) {
    toastInfo('El equipo del proyecto ya está en la lista.', 'Sin cambios')
    return
  }
  form.equipo.push(...conClaves(nuevos))
}

/** `silencioso`: sin toast de éxito (guardado previo a "Marcar preparada"). */
async function guardarFormulario({ silencioso = false } = {}): Promise<boolean> {
  errores.value = {}
  conflicto.value = false

  const resultado = alcanceObjetivoSchema.safeParse({
    ...form,
    equipo: form.equipo.map((m, i) => ({
      nombre: m.nombre,
      cargo: m.cargo.trim() || null,
      responsabilidad: m.responsabilidad.trim() || null,
      // El backend guarda el orden tal cual: se deriva de la posición.
      orden: i + 1,
    })),
  })

  if (!resultado.success) {
    for (const issue of resultado.error.issues) {
      errores.value[issue.path.join('.')] = issue.message
    }
    return false
  }

  const body: AlcanceObjetivo = {
    objetivoPrincipal: resultado.data.objetivoPrincipal || null,
    objetivosEspecificos: resultado.data.objetivosEspecificos || null,
    alcanceTrabajo: resultado.data.alcanceTrabajo || null,
    equipo: resultado.data.equipo,
    version: versionCargada.value,
  }

  try {
    await guardar.mutateAsync(body)
    marcarGuardado()
    if (!silencioso) toastExito('Se guardó el alcance y los objetivos.', 'Guardado')
    return true
  } catch (e) {
    if (esConflictoDeEdicion(e)) conflicto.value = true
    else mostrarError(e)
    return false
  }
}

async function recargar() {
  conflicto.value = false
  await query.refetch()
}

const claseLabel = 'text-sm font-medium text-surface-900 dark:text-surface-100'

const TEXTOS = [
  {
    id: 'objetivoPrincipal',
    etiqueta: 'Objetivo principal',
    ayuda: 'Qué se busca lograr con la auditoría, en una frase.',
  },
  {
    id: 'objetivosEspecificos',
    etiqueta: 'Objetivos específicos',
    ayuda: 'Los objetivos concretos que desagregan al principal.',
  },
  {
    id: 'alcanceTrabajo',
    etiqueta: 'Alcance del trabajo',
    ayuda: 'Qué se cubre y qué queda fuera: períodos, áreas, limitaciones.',
  },
] as const
</script>

<template>
  <Card>
    <template #title>Alcance y objetivos</template>
    <template #content>
      <EsqueletoFormulario v-if="query.isPending.value" :campos="3" con-lista />

      <ErrorDeCarga v-else-if="query.isError.value" :consulta="query" mensaje="No se pudo cargar el contenido de la fase." />

      <!-- El aviso de conflicto va dentro del mismo `v-else`: si quedara suelto,
           rompería la cadena y el formulario se mostraría también mientras carga
           o cuando el GET falló. -->
      <template v-else>
        <!-- Aparece justo después de pulsar Guardar y empuja el formulario hacia
             abajo. El fundido corto evita que el salto se lea como un error de la
             pantalla en vez de como el aviso que es. -->
        <Transition name="aparecer">
          <AvisoConflicto v-if="conflicto" :cargando="query.isFetching.value" @recargar="recargar" />
        </Transition>

        <form class="flex flex-col gap-5 mt-2" @submit.prevent="guardarFormulario()">
          <div v-for="campo in TEXTOS" :key="campo.id" class="flex flex-col gap-1.5">
            <label :for="campo.id" :class="claseLabel">{{ campo.etiqueta }}</label>
            <Textarea
              :id="campo.id"
              v-model="form[campo.id]"
              rows="3"
              auto-resize
              fluid
              :disabled="soloLectura"
              :invalid="!!errores[campo.id]"
            />
            <Message v-if="errores[campo.id]" severity="error" size="small" variant="simple">
              {{ errores[campo.id] }}
            </Message>
            <p v-else class="text-xs text-surface-600 dark:text-surface-400">{{ campo.ayuda }}</p>
          </div>

          <section class="flex flex-col gap-3">
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 :class="claseLabel">Equipo del encargo</h3>
                <p class="text-xs text-surface-600 dark:text-surface-400 mt-0.5">
                  Es la descripción que va en el papel de trabajo, no los permisos del sistema.
                </p>
              </div>
              <Button
                v-if="!soloLectura"
                type="button"
                label="Traer del equipo del proyecto"
                icon="pi pi-users"
                text
                size="small"
                :disabled="miembros.isPending.value"
                @click="traerDelProyecto"
              />
            </div>

            <EstadoVacio
              v-if="!form.equipo.length"
              icono="pi pi-users"
              titulo="Todavía no hay integrantes"
              detalle="Agregalos uno por uno, o traé de una vez el equipo del proyecto con el botón de arriba."
              compacto
            />

            <TransitionGroup name="lista" tag="div" class="relative flex flex-col gap-2">
              <div
                v-for="(integrante, i) in form.equipo"
                :key="integrante.claveLocal"
                class="grid gap-2 sm:grid-cols-[1fr_1fr_1.4fr_auto] items-start"
              >
              <div class="flex flex-col gap-1">
                <InputText
                  v-model="integrante.nombre"
                  placeholder="Nombre"
                  fluid
                  :disabled="soloLectura"
                  :invalid="!!errores[`equipo.${i}.nombre`]"
                  :aria-label="`Nombre del integrante ${i + 1}`"
                />
                <Message
                  v-if="errores[`equipo.${i}.nombre`]"
                  severity="error"
                  size="small"
                  variant="simple"
                >
                  {{ errores[`equipo.${i}.nombre`] }}
                </Message>
              </div>
              <InputText
                v-model="integrante.cargo"
                placeholder="Cargo"
                fluid
                :disabled="soloLectura"
                :aria-label="`Cargo del integrante ${i + 1}`"
              />
              <InputText
                v-model="integrante.responsabilidad"
                placeholder="Responsabilidad"
                fluid
                :disabled="soloLectura"
                :aria-label="`Responsabilidad del integrante ${i + 1}`"
              />
              <Button
                v-if="!soloLectura"
                type="button"
                icon="pi pi-trash"
                text
                rounded
                severity="danger"
                :aria-label="`Quitar integrante ${i + 1}`"
                @click="quitarIntegrante(i)"
              />
              </div>
            </TransitionGroup>

            <div v-if="!soloLectura">
              <Button
                type="button"
                label="Agregar integrante"
                icon="pi pi-plus"
                text
                size="small"
                @click="agregarIntegrante"
              />
            </div>
          </section>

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
