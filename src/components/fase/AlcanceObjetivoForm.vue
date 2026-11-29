<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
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
import { partirObjetivos, unirObjetivos } from '@/lib/objetivos'
import { toastExito, toastInfo } from '@/lib/toast'
import { ETIQUETA_ROL_PROYECTO } from '@/types/domain'
import type { AlcanceObjetivo } from '@/api/alcanceObjetivo'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EsqueletoFormulario from '@/components/esqueleto/EsqueletoFormulario.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import ApartadoFicha from '@/components/ficha/ApartadoFicha.vue'
import IndiceFicha from '@/components/ficha/IndiceFicha.vue'
import { idApartado, listaConTexto, tieneTexto } from '@/lib/ficha'
import { useFichaPorApartados } from '@/composables/useFichaPorApartados'
import { inicialesDe } from '@/lib/notificaciones'

/**
 * Sub-fase 2.1 — Alcance y objetivos (Figura 23).
 *
 * Dos textos, la **lista de objetivos específicos** y el **equipo del encargo**, que es un roster **descriptivo**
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
 *
 * Los **objetivos específicos** se editan como lista, un campo por objetivo y
 * numerados por la pantalla (2026-09-22). En la base siguen siendo un solo
 * texto, un objetivo por línea: se parte al cargar y se une al guardar
 * (`lib/objetivos`). Los datos escritos antes a mano se leen solos, sin la
 * numeración que traigan.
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

interface FilaObjetivo {
  texto: string
}

const form = reactive({
  objetivoPrincipal: '',
  objetivos: [] as ConClave<FilaObjetivo>[],
  alcanceTrabajo: '',
  enfoqueAuditoria: '',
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

const { hayCambios, marcarGuardado } = useCambiosSinGuardar(form, () =>
  guardarFormulario({ silencioso: true }),
)

watch(
  () => query.data.value,
  (datos) => {
    if (!datos) return
    versionCargada.value = datos.version
    form.objetivoPrincipal = datos.objetivoPrincipal ?? ''
    const objetivos = partirObjetivos(datos.objetivosEspecificos)
    // Vacío arranca con un campo listo para escribir: una lista sin ningún campo
    // no se lee como algo que se puede llenar. Se siembra antes de
    // `marcarGuardado`, así que no cuenta como un cambio.
    form.objetivos = conClaves(
      (objetivos.length || props.bloqueado ? objetivos : ['']).map((texto) => ({ texto })),
    )
    form.alcanceTrabajo = datos.alcanceTrabajo ?? ''
    form.enfoqueAuditoria = datos.enfoqueAuditoria ?? ''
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

// --- Objetivos específicos ---------------------------------------------------

const idObjetivo = (clave: number) => `objetivo-${clave}`

/** Agrega un objetivo después de `indice` (al final si no se pasa) y le da el foco. */
async function agregarObjetivo(indice = form.objetivos.length - 1) {
  const nuevo = conClave({ texto: '' })
  form.objetivos.splice(indice + 1, 0, nuevo)
  await nextTick()
  document.getElementById(idObjetivo(nuevo.claveLocal))?.focus()
}

/** Enter no envía el formulario: agrega el siguiente objetivo, como en cualquier lista. */
function onEnterEnObjetivo(indice: number) {
  if (!soloLectura.value) void agregarObjetivo(indice)
}

function quitarObjetivo(indice: number) {
  form.objetivos.splice(indice, 1)
}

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
    objetivosEspecificos: unirObjetivos(form.objetivos.map((o) => o.texto)),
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
    enfoqueAuditoria: resultado.data.enfoqueAuditoria || null,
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

const TEXTOS_ANTES = [
  {
    id: 'objetivoPrincipal',
    etiqueta: 'Objetivo principal',
    icono: 'pi pi-bullseye',
    ayuda: 'Qué se busca lograr con la auditoría, en una frase.',
  },
] as const

const TEXTOS_DESPUES = [
  {
    id: 'alcanceTrabajo',
    etiqueta: 'Alcance del trabajo',
    icono: 'pi pi-expand',
    ayuda: 'Qué cubre la auditoría y qué queda fuera.',
  },
  // Pedido del Dr. Mendoza (2026-10-01). Va también al borrador del MPA y al contexto de la IA.
  {
    id: 'enfoqueAuditoria',
    etiqueta: 'Enfoque de la auditoría',
    icono: 'pi pi-compass',
    ayuda: 'Cómo se va a encarar la auditoría, y por qué.',
  },
] as const

/*
 * La ficha por apartados (2026-10-04), en el orden de la pantalla. El objetivo principal va destacado: es la frase que
 * resume el encargo. El alcance y el enfoque van lado a lado en una pantalla ancha. Cada apartado se marca completo
 * con su botón (ver `useFichaPorApartados`); en el equipo, cambiar el cargo o la responsabilidad también cuenta como
 * un cambio.
 */
const { apartados, propsDe, activo, alEntrar, alSalir, celebrarTodo, cargandoMarcas } = useFichaPorApartados(
  () => props.faseId,
  () => [
    ...TEXTOS_ANTES.map((c) => ({
      clave: c.id,
      titulo: c.etiqueta,
      icono: c.icono,
      destino: c.id,
      conTexto: tieneTexto(form[c.id]),
      partes: [form[c.id]],
    })),
    {
      clave: 'objetivosEspecificos',
      titulo: 'Objetivos específicos',
      icono: 'pi pi-list-check',
      conTexto: listaConTexto(form.objetivos, (o) => o.texto),
      partes: form.objetivos.map((o) => o.texto),
    },
    ...TEXTOS_DESPUES.map((c) => ({
      clave: c.id,
      titulo: c.etiqueta,
      icono: c.icono,
      destino: c.id,
      conTexto: tieneTexto(form[c.id]),
      partes: [form[c.id]],
    })),
    {
      clave: 'equipo',
      titulo: 'Equipo del encargo',
      icono: 'pi pi-users',
      conTexto: listaConTexto(form.equipo, (m) => m.nombre),
      partes: form.equipo.map((m) =>
        m.nombre.trim() ? [m.nombre, m.cargo, m.responsabilidad].map((t) => t.trim()).join(' | ') : '',
      ),
    },
  ],
  guardarAntesDeMarcar,
)
/** Lo que se marca completo es lo que queda guardado: si hay cambios, se guardan antes (sin aviso de éxito). */
function guardarAntesDeMarcar(): Promise<boolean> {
  return hayCambios.value ? guardarFormulario({ silencioso: true }) : Promise.resolve(true)
}
</script>

<template>
  <Card>
    <template #title><i class="titulo-icono pi pi-flag" aria-hidden="true" />Alcance y objetivos</template>
    <template #content>
      <EsqueletoFormulario v-if="query.isPending.value || cargandoMarcas" :campos="3" con-lista />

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

        <!-- Por apartados, con un índice al costado (2026-10-04): ver `ApartadoFicha` e `IndiceFicha`. -->
        <div class="ficha-con-indice mt-2">
          <form
            class="flex min-w-0 flex-col gap-4"
            @submit.prevent="guardarFormulario()"
            @focusin="alEntrar"
            @focusout="alSalir"
          >
            <IndiceFicha class="lg:hidden" compacto :apartados="apartados" :celebrar="celebrarTodo" />

            <ApartadoFicha
              v-for="campo in TEXTOS_ANTES"
              :id="idApartado(campo.id)"
              :key="campo.id"
              :icono="campo.icono"
              :titulo="campo.etiqueta"
              :para="campo.id"
              :ayuda="campo.ayuda"
              v-bind="propsDe(campo.id)"
              :editable="!soloLectura"
              destacado
            >
              <Textarea
                :id="campo.id"
                v-model="form[campo.id]"
                rows="2"
                auto-resize
                fluid
                :disabled="soloLectura"
                :invalid="!!errores[campo.id]"
              />
              <Message v-if="errores[campo.id]" severity="error" size="small" variant="simple">
                {{ errores[campo.id] }}
              </Message>
            </ApartadoFicha>

            <ApartadoFicha
              :id="idApartado('objetivosEspecificos')"
              icono="pi pi-list-check"
              titulo="Objetivos específicos"
              v-bind="propsDe('objetivosEspecificos')"
              :editable="!soloLectura"
            >
              <template #ayuda>
                Los que desagregan al principal<template v-if="!soloLectura"
                  >, uno por campo. Enter agrega el siguiente</template
                >.
              </template>

              <p v-if="!form.objetivos.length" class="text-sm texto-secundario">
                Todavía no hay objetivos específicos.
              </p>

              <TransitionGroup v-else name="lista" tag="ol" class="relative flex flex-col gap-2">
                <li
                  v-for="(objetivo, i) in form.objetivos"
                  :key="objetivo.claveLocal"
                  class="flex items-start gap-2"
                >
                  <span class="numero-lista mt-1.5" aria-hidden="true">{{ i + 1 }}</span>
                  <!-- Textarea de una fila que crece, y no InputText: un objetivo suele ser una
                       frase larga, y en una sola línea se corta. Enter no mete un salto: agrega
                       el siguiente objetivo, porque en la base cada línea es un objetivo. -->
                  <Textarea
                    :id="idObjetivo(objetivo.claveLocal)"
                    v-model="objetivo.texto"
                    rows="1"
                    auto-resize
                    fluid
                    :disabled="soloLectura"
                    :invalid="!!errores.objetivosEspecificos"
                    :placeholder="i === 0 ? 'Escribe el primer objetivo' : ''"
                    :aria-label="`Objetivo específico ${i + 1}`"
                    @keydown.enter.prevent="onEnterEnObjetivo(i)"
                  />
                  <Button
                    v-if="!soloLectura"
                    type="button"
                    icon="pi pi-trash"
                    text
                    rounded
                    severity="danger"
                    :aria-label="`Quitar el objetivo ${i + 1}`"
                    @click="quitarObjetivo(i)"
                  />
                </li>
              </TransitionGroup>

              <Message v-if="errores.objetivosEspecificos" severity="error" size="small" variant="simple">
                {{ errores.objetivosEspecificos }}
              </Message>

              <div v-if="!soloLectura" class="mt-1">
                <Button
                  type="button"
                  label="Agregar objetivo"
                  icon="pi pi-plus"
                  text
                  size="small"
                  @click="agregarObjetivo()"
                />
              </div>
            </ApartadoFicha>

            <div class="grid gap-4 xl:grid-cols-2">
              <ApartadoFicha
                v-for="campo in TEXTOS_DESPUES"
                :id="idApartado(campo.id)"
                :key="campo.id"
                :icono="campo.icono"
                :titulo="campo.etiqueta"
                :para="campo.id"
                :ayuda="campo.ayuda"
                v-bind="propsDe(campo.id)"
                :editable="!soloLectura"
              >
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
              </ApartadoFicha>
            </div>

            <ApartadoFicha
              :id="idApartado('equipo')"
              icono="pi pi-users"
              titulo="Equipo del encargo"
              ayuda="Quiénes trabajan en el encargo, sin que eso dé permisos en el sistema."
              v-bind="propsDe('equipo')"
              :editable="!soloLectura"
            >
              <template v-if="!soloLectura" #acciones>
                <Button
                  type="button"
                  label="Traer del equipo del proyecto"
                  icon="pi pi-users"
                  text
                  size="small"
                  :disabled="miembros.isPending.value"
                  @click="traerDelProyecto"
                />
              </template>

              <EstadoVacio
                v-if="!form.equipo.length"
                icono="pi pi-users"
                titulo="Todavía no hay integrantes"
                detalle="Agrégalos uno por uno, o trae de una vez el equipo del proyecto con el botón de arriba."
                compacto
              />

              <TransitionGroup name="lista" tag="div" class="relative flex flex-col gap-2.5">
                <div
                  v-for="(integrante, i) in form.equipo"
                  :key="integrante.claveLocal"
                  class="flex items-start gap-2.5"
                >
                  <!-- Las iniciales de quien se va escribiendo, como el avatar del encabezado. -->
                  <span class="avatar-integrante" aria-hidden="true">
                    <template v-if="inicialesDe(integrante.nombre)">{{ inicialesDe(integrante.nombre) }}</template>
                    <i v-else class="pi pi-user" />
                  </span>
                  <div class="grid min-w-0 flex-1 gap-2 sm:grid-cols-[1fr_1fr_1.4fr] items-start">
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
                  </div>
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

              <div v-if="!soloLectura" class="mt-1">
                <Button
                  type="button"
                  label="Agregar integrante"
                  icon="pi pi-plus"
                  text
                  size="small"
                  @click="agregarIntegrante"
                />
              </div>
            </ApartadoFicha>

            <div v-if="!soloLectura" class="flex justify-end">
              <Button
                type="submit"
                label="Guardar"
                icon="pi pi-save"
                :loading="guardar.isPending.value"
              />
            </div>
          </form>

          <IndiceFicha
            class="hidden lg:block lg:sticky lg:top-4"
            :apartados="apartados"
            :activo="activo"
            :celebrar="celebrarTodo"
          />
        </div>
      </template>
    </template>
  </Card>
</template>
