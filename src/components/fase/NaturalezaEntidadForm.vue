<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Card from 'primevue/card'
import Button from 'primevue/button'
import Textarea from 'primevue/textarea'
import Message from 'primevue/message'
import AvisoConflicto from '@/components/fase/AvisoConflicto.vue'
import {
  useNaturalezaEntidad,
  useGuardarNaturalezaEntidad,
} from '@/composables/useNaturalezaEntidad'
import { useCambiosSinGuardar } from '@/composables/useCambiosSinGuardar'
import { naturalezaEntidadSchema } from '@/schemas/naturalezaEntidad'
import { esConflictoDeEdicion, mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import type { NaturalezaEntidad } from '@/api/naturalezaEntidad'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EsqueletoFormulario from '@/components/esqueleto/EsqueletoFormulario.vue'
import ApartadoFicha from '@/components/ficha/ApartadoFicha.vue'
import IndiceFicha from '@/components/ficha/IndiceFicha.vue'
import { idApartado, tieneTexto } from '@/lib/ficha'
import { useFichaPorApartados } from '@/composables/useFichaPorApartados'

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
  entornoTi: '',
  partesRelacionadas: '',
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
    form.actividadPrincipal = datos.actividadPrincipal ?? ''
    form.estructuraPropiedad = datos.estructuraPropiedad ?? ''
    form.principalesClientes = datos.principalesClientes ?? ''
    form.entornoTi = datos.entornoTi ?? ''
    form.partesRelacionadas = datos.partesRelacionadas ?? ''
    marcarGuardado()
  },
  { immediate: true },
)

const soloLectura = computed(() => props.bloqueado === true)

/** `silencioso`: sin toast de éxito (guardado previo a "Marcar preparada"). */
async function guardarFormulario({ silencioso = false } = {}): Promise<boolean> {
  errores.value = {}
  conflicto.value = false

  const resultado = naturalezaEntidadSchema.safeParse({ ...form })
  if (!resultado.success) {
    for (const issue of resultado.error.issues) {
      errores.value[issue.path.join('.')] = issue.message
    }
    return false
  }

  // Cadena vacía → `null`: para el backend "sin llenar" es `null`, y mandar ""
  // dejaría el campo como respondido con nada.
  const body: NaturalezaEntidad = {
    actividadPrincipal: resultado.data.actividadPrincipal || null,
    estructuraPropiedad: resultado.data.estructuraPropiedad || null,
    principalesClientes: resultado.data.principalesClientes || null,
    entornoTi: resultado.data.entornoTi || null,
    partesRelacionadas: resultado.data.partesRelacionadas || null,
    version: versionCargada.value,
  }

  try {
    await guardar.mutateAsync(body)
    marcarGuardado()
    if (!silencioso) toastExito('Se guardó la naturaleza de la entidad.', 'Guardado')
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

/**
 * Los tres campos de la sub-fase. Vuelven a ser uniformes: las tres columnas
 * son `TEXT`.
 *
 * No siempre lo fueron. `estructuraPropiedad` era `VARCHAR(60)` —menos que una
 * frase— mientras su ayuda pedía dos cosas en 67 caracteres: el enunciado era
 * más largo que la respuesta posible. Se le puso un control de una línea con
 * contador hasta que el backend igualara la columna a sus hermanas (V16), y
 * hecho eso el parche se retiró. Las ayudas de los tres son de una frase y sin
 * ejemplos desde el 2026-10-04 (pedido del autor).
 */
const CAMPOS = [
  {
    id: 'actividadPrincipal',
    etiqueta: 'Actividad principal',
    icono: 'pi pi-briefcase',
    pareja: false,
    ayuda: 'A qué se dedica la entidad y qué ofrece.',
  },
  {
    id: 'estructuraPropiedad',
    etiqueta: 'Estructura de propiedad y gobierno',
    icono: 'pi pi-sitemap',
    pareja: true,
    ayuda: 'Quiénes son los dueños y quién dirige y administra la entidad.',
  },
  {
    id: 'principalesClientes',
    etiqueta: 'Principales clientes',
    icono: 'pi pi-users',
    pareja: true,
    ayuda: 'Clientes más relevantes y su peso en los ingresos.',
  },
  // V69 (NIA 315 y 550): opcionales, como los demás; van lado a lado en una pantalla ancha.
  {
    id: 'entornoTi',
    etiqueta: 'Entorno de tecnología de la información',
    icono: 'pi pi-desktop',
    pareja: true,
    ayuda: 'Los sistemas con que la entidad procesa su información contable y qué tan complejos son.',
  },
  {
    id: 'partesRelacionadas',
    etiqueta: 'Partes relacionadas',
    icono: 'pi pi-link',
    pareja: true,
    ayuda: 'Las personas y empresas vinculadas a la entidad y las transacciones que tiene con ellas.',
  },
] as const

/*
 * La ficha por apartados (2026-10-04). La propiedad y los clientes van lado a lado en una pantalla ancha. Cada
 * apartado se marca completo con su botón (ver `useFichaPorApartados`).
 */
const { apartados, propsDe, activo, alEntrar, alSalir, celebrarTodo, cargandoMarcas } = useFichaPorApartados(
  () => props.faseId,
  () =>
    CAMPOS.map((c) => ({
      clave: c.id,
      titulo: c.etiqueta,
      icono: c.icono,
      destino: c.id,
      conTexto: tieneTexto(form[c.id]),
      partes: [form[c.id]],
    })),
  guardarAntesDeMarcar,
)
/** Lo que se marca completo es lo que queda guardado: si hay cambios, se guardan antes (sin aviso de éxito). */
function guardarAntesDeMarcar(): Promise<boolean> {
  return hayCambios.value ? guardarFormulario({ silencioso: true }) : Promise.resolve(true)
}
</script>

<template>
  <Card>
    <template #title><i class="titulo-icono pi pi-building" aria-hidden="true" />Naturaleza de la entidad</template>
    <template #content>
      <EsqueletoFormulario v-if="query.isPending.value || cargandoMarcas" :campos="5" />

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

            <div class="grid gap-4 xl:grid-cols-2">
              <ApartadoFicha
                v-for="campo in CAMPOS"
                :id="idApartado(campo.id)"
                :key="campo.id"
                :class="{ 'xl:col-span-2': !campo.pareja }"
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
