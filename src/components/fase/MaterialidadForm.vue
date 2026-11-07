<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Card from 'primevue/card'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'
import Checkbox from 'primevue/checkbox'
import Message from 'primevue/message'
import CampoNumero from '@/components/CampoNumero.vue'
import BarraCriterio from '@/components/fase/BarraCriterio.vue'
import EscaleraUmbrales from '@/components/fase/EscaleraUmbrales.vue'
import AvisoConflicto from '@/components/fase/AvisoConflicto.vue'
import { useDebounce } from '@/composables/useDebounce'
import { useMaterialidad, useGuardarMaterialidad } from '@/composables/useMaterialidad'
import { useCambiosSinGuardar } from '@/composables/useCambiosSinGuardar'
import {
  BASES_REFERENCIA,
  baseDeDesempeno,
  baseDesdeTexto,
  calcularCriterio,
  calcularMaterialidad,
  calcularMaterialidadEspecifica,
  diferenciaRedondeo,
  fraccionAPorcentaje,
  porcentajeAFraccion,
  rangoDeBase,
  rangoSugeridoDistinto,
  motivoPorcentajeFueraDelRango,
  motivoDesempenoFueraDeRango,
  type BaseReferencia,
} from '@/lib/materialidad'
import { materialidadSchema } from '@/schemas/materialidad'
import { DECIMALES_PORCENTAJE } from '@/schemas/limites'
import { esConflictoDeEdicion, mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { conClave, conClaves, type ConClave } from '@/lib/listaEditable'
import type { MaterialidadCampos } from '@/api/materialidad'
import { LOCALE_NUMEROS } from '@/lib/formato'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EsqueletoFormulario from '@/components/esqueleto/EsqueletoFormulario.vue'

/**
 * Sub-fase 4.1 — Materialidad (Figura 30). Dos pasos encadenados:
 *
 * 1. **Global**: monto base × porcentaje = materialidad calculada, y el auditor
 *    la **redondea a mano**. El redondeo no es una fórmula: es criterio
 *    profesional, por eso el campo se escribe y no se deriva.
 * 2. **De desempeño**: se calcula sobre la materialidad global **ya redondeada**, y si el auditor no
 *    la redondeó, sobre la calculada (hay prácticas de la cátedra que no redondean). Vuelve a
 *    redondearse.
 *
 * El **rango de porcentaje por base** (ingresos, activo, utilidad, patrimonio) sale de una tabla que
 * traen los dos casos de la cátedra, y el checkbox "Empresa PIE" decide qué columna aplica. Se ofrece
 * como sugerencia: el punto de referencia es texto libre y el rango se puede ajustar.
 *
 * El cálculo se reproduce en vivo para que el número esté a la vista antes de
 * confirmar; el valor que se persiste lo recalcula el backend.
 *
 * **Ningún campo numérico admite negativos** (2026-09-22): bloquean la tecla del signo menos.
 * No era solo cosmético: en los campos con sufijo " %" un "-" suelto **no se podía borrar con
 * Backspace** y se le pegaba lo que se escribiera después ("-25 %"). Se hace con la tecla y **no
 * con `:min`**, que el proyecto prohíbe porque recorta en silencio; lo pegado sigue dando el error
 * visible del esquema. Desde el 2026-09-24 lo resuelve `CampoNumero`, no cada campo por su cuenta.
 *
 * **Cuidado con las escalas de porcentaje.** En la pantalla todo se escribe
 * como porcentaje (`5` = 5 %), pero el contrato mezcla dos formatos: los
 * porcentajes van en fracción y el rango del criterio en puntos. La conversión
 * pasa siempre por `lib/materialidad.ts`.
 */
const props = defineProps<{ faseId: number; bloqueado?: boolean }>()

const query = useMaterialidad(() => props.faseId)
const guardar = useGuardarMaterialidad(() => props.faseId)

const conflicto = ref(false)
const soloLectura = computed(() => props.bloqueado === true)

/**
 * Versión sobre la que se está editando, capturada **al sembrar** (ver el mismo
 * comentario en `EntornoExternoForm`): mandar la más fresca al guardar haría que
 * el conflicto no saltara nunca.
 */
const versionCargada = ref<string | null>(null)

/** Una cuenta de la materialidad específica mientras se edita. El monto se deriva, no se escribe. */
interface FilaEspecifica {
  cuenta: string
  saldo: number | null
  resultadoNormalizado: number | null
}

/** Todo en unidades de pantalla: los porcentajes como porcentaje, no en fracción. */
const form = reactive({
  empresaPie: false,
  puntoReferencia: '',
  valorBase: null as number | null,
  rangoPieMin: null as number | null,
  rangoPieMax: null as number | null,
  porcentajeSeleccionado: null as number | null,
  valorRedondeado: null as number | null,
  resultadoNormalizado: null as number | null,
  rangoDesempenoMin: null as number | null,
  rangoDesempenoMax: null as number | null,
  porcentajeDesempeno: null as number | null,
  valorDesempenoRedondeado: null as number | null,
  resultadoNormalizadoDesempeno: null as number | null,
  baseMaterialidadEspecifica: null as number | null,
  especificas: [] as ConClave<FilaEspecifica>[],
  justificacion: '',
  porcentajeInsignificante: null as number | null,
})

/** El % sugerido del umbral de errores claramente insignificantes (V68): se precarga solo en una materialidad nueva. */
const INSIGNIFICANTE_SUGERIDO = 5

const { marcarGuardado } = useCambiosSinGuardar(form, () =>
  guardarFormulario({ silencioso: true }),
)

watch(
  () => query.data.value,
  (d) => {
    if (!d) return
    versionCargada.value = d.version
    form.empresaPie = d.empresaPie
    form.puntoReferencia = d.puntoReferencia ?? ''
    form.valorBase = d.valorBase
    form.rangoPieMin = d.rangoPieMin
    form.rangoPieMax = d.rangoPieMax
    form.porcentajeSeleccionado = fraccionAPorcentaje(d.porcentajeSeleccionado)
    form.valorRedondeado = d.valorRedondeado
    form.resultadoNormalizado = d.resultadoNormalizado ?? null
    form.rangoDesempenoMin = d.rangoDesempenoMin
    form.rangoDesempenoMax = d.rangoDesempenoMax
    form.porcentajeDesempeno = fraccionAPorcentaje(d.porcentajeDesempeno)
    form.valorDesempenoRedondeado = d.valorDesempenoRedondeado
    form.resultadoNormalizadoDesempeno = d.resultadoNormalizadoDesempeno ?? null
    form.baseMaterialidadEspecifica = d.baseMaterialidadEspecifica
    form.especificas = conClaves(
      (d.materialidadesEspecificas ?? []).map((e) => ({
        cuenta: e.cuenta,
        saldo: e.saldo,
        resultadoNormalizado: e.resultadoNormalizado ?? null,
      })),
    )
    form.justificacion = d.justificacion ?? ''
    form.porcentajeInsignificante =
      d.version == null && d.porcentajeInsignificante == null
        ? INSIGNIFICANTE_SUGERIDO
        : fraccionAPorcentaje(d.porcentajeInsignificante ?? null)
    marcarGuardado()
  },
  { immediate: true },
)

// --- Cálculo en vivo --------------------------------------------------------

const calculado = computed(() =>
  calcularMaterialidad(form.valorBase, porcentajeAFraccion(form.porcentajeSeleccionado)),
)
const criterioMin = computed(() => calcularCriterio(form.valorBase, form.rangoPieMin))
const criterioMax = computed(() => calcularCriterio(form.valorBase, form.rangoPieMax))
/**
 * El desempeño sale de la global **redondeada** si el auditor la redondeó, y si no, de la calculada
 * (2026-09-23). Con la regla vieja —siempre la redondeada— la práctica de BEBA, que no redondea nada, no
 * mostraba ningún desempeño y no decía por qué. Misma regla que el backend.
 */
const desempenoCalculado = computed(() =>
  calcularMaterialidad(
    baseDeDesempeno(form.valorRedondeado, calculado.value),
    porcentajeAFraccion(form.porcentajeDesempeno),
  ),
)
/** V68: sobre la misma materialidad global que el desempeño (la redondeada si la hay). Misma regla que el backend. */
const umbralInsignificante = computed(() =>
  calcularMaterialidad(
    baseDeDesempeno(form.valorRedondeado, calculado.value),
    porcentajeAFraccion(form.porcentajeInsignificante),
  ),
)
const difGlobal = computed(() => diferenciaRedondeo(calculado.value, form.valorRedondeado))
const difDesempeno = computed(() =>
  diferenciaRedondeo(desempenoCalculado.value, form.valorDesempenoRedondeado),
)

/**
 * La materialidad de desempeño sobre la que se calculan las específicas: la redondeada si la hay, y si no
 * la calculada — la misma regla de `baseDeDesempeno`, porque BEBA no redondea y MACOFI sí.
 */
const desempenoParaEspecificas = computed(() =>
  baseDeDesempeno(form.valorDesempenoRedondeado, desempenoCalculado.value),
)

/*
 * El resumen de arriba (2026-10-02, pedido del autor: «la pantalla de cálculo de materialidad más linda a la vista»):
 * las tres cifras que salen de la pantalla, en vivo. La global y la de desempeño son las que manda cada regla —la
 * redondeada si la hay, y si no la calculada—, así el resumen dice lo mismo que los cálculos de abajo.
 */
const globalVigente = computed(() => baseDeDesempeno(form.valorRedondeado, calculado.value))
const cuentasConMonto = computed(() => form.especificas.filter((f) => especificaDe(f) != null).length)
/** Qué parte de la global es la de desempeño, para la barrita de su ficha (de 0 a 1). */
const proporcionDesempeno = computed(() => {
  const g = globalVigente.value
  const d = desempenoParaEspecificas.value
  return g && d != null && g > 0 ? Math.min(1, Math.max(0, d / g)) : null
})

/** Las específicas para la escalera de umbrales, con su monto en vivo. */
const escalonesEspecificos = computed(() =>
  form.especificas.map((f) => ({ cuenta: f.cuenta, monto: especificaDe(f) })),
)

/** El monto de cada cuenta, en vivo. `null` mientras falte el desempeño o la base. */
function especificaDe(fila: FilaEspecifica): number | null {
  return calcularMaterialidadEspecifica(
    desempenoParaEspecificas.value,
    form.baseMaterialidadEspecifica,
    fila.saldo,
  )
}

function agregarEspecifica() {
  form.especificas.push(conClave({ cuenta: '', saldo: null, resultadoNormalizado: null }))
}

function quitarEspecifica(indice: number) {
  form.especificas.splice(indice, 1)
}

// --- La tabla de rangos de la cátedra ---------------------------------------
//
// Los ocho rangos vienen de dos casos independientes (MACOFI/SOBOCE y BEBA) que traen la misma tabla, así
// que se pueden ofrecer. Hasta hoy el rango se escribía a mano y el checkbox "Empresa PIE" **prometía en su
// etiqueta que cambiaba el rango y no hacía nada**: se guardaba y ya. Ahora es el que decide qué columna
// de la tabla aplica.

/** La base reconocida en el punto de referencia escrito, para resaltar su fila. */
const baseDetectada = computed(() => baseDesdeTexto(form.puntoReferencia))

/** Escribe la base y su rango. Es una sugerencia: el texto sigue siendo libre y el rango, editable. */
function usarBase(base: BaseReferencia) {
  const [min, max] = rangoDeBase(base, form.empresaPie)
  form.puntoReferencia = base.nombre
  form.rangoPieMin = min
  form.rangoPieMax = max
}

/**
 * La base se reconoce pero el rango no es el que la tabla le da. Se **ofrece** el cambio en vez de
 * aplicarlo: el caso que importa es marcar "Empresa PIE" con el rango ya cargado, donde el número queda
 * mal en silencio; pero el auditor también puede haber movido el rango a propósito.
 */
const rangoSugerido = computed(() =>
  rangoSugeridoDistinto(form.puntoReferencia, form.empresaPie, form.rangoPieMin, form.rangoPieMax),
)

function aplicarRangoSugerido() {
  const r = rangoSugerido.value
  if (!r) return
  form.rangoPieMin = r[0]
  form.rangoPieMax = r[1]
}

const comoPorcentaje = (n: number) => `${n.toLocaleString(LOCALE_NUMEROS, { maximumFractionDigits: 2 })} %`

/** ¿El redondeo global quedó fuera del rango del criterio? También es solo un aviso. */
const fueraDelCriterio = computed(() => {
  const v = form.valorRedondeado
  if (v == null || criterioMin.value == null || criterioMax.value == null) return false
  return v < criterioMin.value || v > criterioMax.value
})

/**
 * El aviso se muestra **con demora**, aunque se calcule al instante.
 *
 * El cálculo tiene que ser inmediato —lo consumen las cifras derivadas—, pero
 * mostrarlo en cada tecla hacía parpadear el aviso mientras se escribe: el
 * redondeo pasa por valores intermedios que caen fuera del criterio antes de
 * llegar a la cifra final, y un aviso que va y viene mientras uno escribe se lee
 * como un error del sistema, no como una sugerencia.
 *
 * Con la demora el aviso espera a que el usuario termine de escribir, que es
 * cuando la cifra significa algo.
 *
 * (Hasta el 2026-09-23 había un segundo aviso, el del rango de desempeño de
 * 70–80 %. Se quitó a pedido del usuario: no viene de la cátedra.)
 */
const avisoFueraDelCriterio = useDebounce(fueraDelCriterio, 500)

/**
 * El % seleccionado fuera del rango PIE elegido (2026-09-22). A diferencia de los avisos de arriba, esto
 * **no es un aviso**: el esquema lo rechaza al guardar. Se muestra en vivo, con la misma demora, para
 * que se vea mientras se escribe y no recién al pulsar Guardar.
 */
/**
 * En la materialidad de desempeño el rango se elige **antes** que el % usado (2026-09-23, ejemplo de la
 * cátedra: rango 70 %–80 %, % elegido 75 %). El campo del % no se habilita hasta que el rango esté completo;
 * si ya trae un valor (filas guardadas antes de que existiera el rango) queda habilitado, y el esquema
 * pide completar el rango al guardar.
 */
const rangoDesempenoCompleto = computed(
  () => form.rangoDesempenoMin != null && form.rangoDesempenoMax != null,
)
const porcentajeDesempenoBloqueado = computed(
  () => soloLectura.value || (!rangoDesempenoCompleto.value && form.porcentajeDesempeno == null),
)

const motivoDesempeno = useDebounce(
  computed(() =>
    motivoDesempenoFueraDeRango(form.porcentajeDesempeno, form.rangoDesempenoMin, form.rangoDesempenoMax),
  ),
  500,
)

// Igual que con el % seleccionado: los errores de un intento de guardado anterior se sueltan cuando el
// valor ya es válido, y no antes.
watch(
  () => [form.porcentajeDesempeno, form.rangoDesempenoMin, form.rangoDesempenoMax],
  () => {
    const copia = { ...errores.value }
    if (
      !motivoDesempenoFueraDeRango(form.porcentajeDesempeno, form.rangoDesempenoMin, form.rangoDesempenoMax)
    ) {
      delete copia.porcentajeDesempeno
    }
    if (rangoDesempenoCompleto.value || form.porcentajeDesempeno == null) delete copia.rangoDesempenoMin
    if (Object.keys(copia).length !== Object.keys(errores.value).length) errores.value = copia
  },
)

const motivoPorcentaje = useDebounce(
  computed(() =>
    motivoPorcentajeFueraDelRango(form.porcentajeSeleccionado, form.rangoPieMin, form.rangoPieMax),
  ),
  500,
)

/** Errores por campo del esquema. Vacío = el formulario está bien. */
const errores = ref<Record<string, string>>({})

// El error de un intento de guardado anterior se queda hasta el próximo Guardar, y contradiría al aviso en
// vivo del % seleccionado: cuando se corrige el valor (o el rango contra el que se compara) y **ya es
// válido**, el error viejo se suelta. Mientras siga fuera del rango se conserva: soltarlo igual escondería
// el motivo de un guardado que acaba de fallar.
watch(
  () => [form.porcentajeSeleccionado, form.rangoPieMin, form.rangoPieMax],
  () => {
    if (!errores.value.porcentajeSeleccionado) return
    if (motivoPorcentajeFueraDelRango(form.porcentajeSeleccionado, form.rangoPieMin, form.rangoPieMax)) return
    const copia = { ...errores.value }
    delete copia.porcentajeSeleccionado
    errores.value = copia
  },
)

/** `silencioso`: sin toast de éxito (guardado previo a "Marcar preparada"). */
async function guardarFormulario({ silencioso = false } = {}): Promise<boolean> {
  conflicto.value = false
  errores.value = {}

  // Se valida en unidades de pantalla (porcentajes como porcentaje), que es lo
  // que el usuario escribió y sobre lo que tiene sentido hablarle.
  const r = materialidadSchema.safeParse({ ...form })
  if (!r.success) {
    // La ruta **entera**, no solo el primer tramo: en las listas es `especificas.0.saldo`, y con `path[0]`
    // todos los errores de filas caían en la misma clave "especificas" y no se mostraba ninguno junto a su
    // campo. Para los campos sueltos el resultado es el mismo de antes.
    for (const issue of r.error.issues) errores.value[issue.path.join('.')] = issue.message
    return false
  }

  const body: MaterialidadCampos = {
    empresaPie: form.empresaPie,
    puntoReferencia: form.puntoReferencia.trim() || null,
    valorBase: form.valorBase,
    rangoPieMin: form.rangoPieMin,
    rangoPieMax: form.rangoPieMax,
    // A fracción justo antes de enviar: es lo único que espera el backend.
    porcentajeSeleccionado: porcentajeAFraccion(form.porcentajeSeleccionado),
    valorRedondeado: form.valorRedondeado,
    resultadoNormalizado: form.resultadoNormalizado,
    rangoDesempenoMin: form.rangoDesempenoMin,
    rangoDesempenoMax: form.rangoDesempenoMax,
    porcentajeDesempeno: porcentajeAFraccion(form.porcentajeDesempeno),
    valorDesempenoRedondeado: form.valorDesempenoRedondeado,
    resultadoNormalizadoDesempeno: form.resultadoNormalizadoDesempeno,
    baseMaterialidadEspecifica: form.baseMaterialidadEspecifica,
    justificacion: form.justificacion.trim() || null,
    porcentajeInsignificante: porcentajeAFraccion(form.porcentajeInsignificante),
    // Las filas vacías no se guardan: agregar una y no llenarla es lo más fácil del mundo.
    materialidadesEspecificas: form.especificas
      .filter((e) => e.cuenta.trim() !== '' || e.saldo != null)
      .map((e, orden) => ({
        cuenta: e.cuenta.trim(),
        saldo: e.saldo ?? 0,
        orden,
        resultadoNormalizado: e.resultadoNormalizado,
      })),
    version: versionCargada.value,
  }
  try {
    const guardada = await guardar.mutateAsync(body)
    // La caché se relee después (ver `useGuardarMaterialidad`); la versión se
    // toma ya de la respuesta para que un segundo guardado inmediato, antes de
    // que llegue la relectura, no choque contra la propia escritura.
    versionCargada.value = guardada.version
    // Acá el `watch` también vuelve a sembrar cuando llega la relectura (el
    // backend recalcula valores), y marca de nuevo con lo que quedó.
    marcarGuardado()
    if (!silencioso) toastExito('Se guardó la materialidad.', 'Guardado')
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

const claseLabel = 'etiqueta-campo'
// Misma constante que usa `CampoNumero`: si el formateo
// de salida y el parseo de entrada usaran locales distintos, el monto calculado
// se mostraría con un separador y habría que escribirlo con otro.
const fmt = new Intl.NumberFormat(LOCALE_NUMEROS, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const monto = (v: number | null) => (v == null ? '—' : fmt.format(v))
</script>

<template>
  <Card>
    <template #title><i class="titulo-icono pi pi-calculator" aria-hidden="true" />Cálculo de materialidad</template>
    <template #content>
      <EsqueletoFormulario v-if="query.isPending.value" :campos="3" />

      <ErrorDeCarga v-else-if="query.isError.value" :consulta="query" mensaje="No se pudo cargar el contenido de la fase." />

      <template v-else>
        <!-- Aparece justo después de pulsar Guardar y empuja el formulario hacia
             abajo. El fundido corto evita que el salto se lea como un error de la
             pantalla en vez de como el aviso que es. -->
        <Transition name="aparecer">
          <AvisoConflicto v-if="conflicto" :cargando="query.isFetching.value" @recargar="recargar" />
        </Transition>

        <!--
          La rúbrica, arriba de todo (2026-09-23, a pedido del usuario): de dónde salen los rangos. Se
          consulta **antes** de llenar nada, que es cuando hace falta, y es lo que vuelve defendible el %
          elegido — quien revisa la sub-fase ve contra qué se comparó.

          Va fuera del `<form>` a propósito: no es un campo, es material de referencia. Sigue siendo
          plegable para no empujar el formulario hacia abajo en cada visita; la columna que aplica se
          resalta según el checkbox "Empresa PIE" y la fila según el punto de referencia escrito, así que
          abrirla mientras se llena sigue diciendo algo.
        -->
        <!-- Las tres cifras que salen de la pantalla, en vivo (2026-10-02). -->
        <section class="grid gap-3 sm:grid-cols-3" aria-label="Resumen de la materialidad" data-testid="resumen-materialidad">
          <div class="ficha-materialidad ficha-global">
            <span class="ficha-titulo"><i class="pi pi-globe" aria-hidden="true" />Materialidad global</span>
            <strong class="ficha-cifra">{{ monto(globalVigente) }}</strong>
            <span class="text-xs texto-secundario">
              <template v-if="form.valorRedondeado != null">Redondeada · calculada {{ monto(calculado) }}</template>
              <template v-else-if="calculado != null && form.porcentajeSeleccionado != null">
                {{ comoPorcentaje(form.porcentajeSeleccionado) }} de {{ form.puntoReferencia || 'la base' }}
              </template>
              <template v-else>Falta el valor base o el %</template>
            </span>
          </div>
          <div class="ficha-materialidad ficha-desempeno">
            <span class="ficha-titulo"><i class="pi pi-bullseye" aria-hidden="true" />De desempeño</span>
            <strong class="ficha-cifra">{{ monto(desempenoParaEspecificas) }}</strong>
            <span class="text-xs texto-secundario">
              <template v-if="proporcionDesempeno != null">
                {{ comoPorcentaje(Math.round(proporcionDesempeno * 10000) / 100) }} de la global
              </template>
              <template v-else>Falta la global o el % de desempeño</template>
            </span>
            <span class="ficha-proporcion" aria-hidden="true">
              <span :style="{ width: `${(proporcionDesempeno ?? 0) * 100}%` }" />
            </span>
          </div>
          <div class="ficha-materialidad ficha-especifica">
            <span class="ficha-titulo"><i class="pi pi-list" aria-hidden="true" />Específicas por cuenta</span>
            <strong class="ficha-cifra">{{ cuentasConMonto }}</strong>
            <span class="text-xs texto-secundario">
              {{ cuentasConMonto === 1 ? 'cuenta con materialidad propia' : 'cuentas con materialidad propia' }}
            </span>
          </div>
        </section>

        <!-- La escalera de umbrales (2026-10-05): la global, la de desempeño y cada específica, en la misma regla. -->
        <EscaleraUmbrales
          class="mt-4"
          :global="globalVigente"
          :desempeno="desempenoParaEspecificas"
          :especificas="escalonesEspecificos"
          :formato="monto"
        />

        <details class="rubrica-plegable rubrica-materialidad mt-4">
          <!-- La flecha la pone la pantalla: con `flex`, el resumen pierde el triángulo del navegador (2026-10-04). -->
          <summary class="flex cursor-pointer items-center gap-2 text-sm font-semibold text-primary-800 dark:text-primary-200">
            <span class="chevron-desplegable" aria-hidden="true"><i class="pi pi-chevron-right" /></span>
            <i class="pi pi-table" aria-hidden="true" />
            Rangos de referencia por base
            <span class="hidden text-xs font-normal texto-secundario sm:inline">(de dónde salen los porcentajes)</span>
          </summary>
          <table class="w-full mt-2 text-xs border-collapse" data-testid="tabla-rangos">
            <thead>
              <tr class="text-left texto-secundario">
                <th class="py-1 pr-2 font-medium">Base</th>
                <th class="py-1 px-2 font-medium" :class="{ 'columna-activa': form.empresaPie }">
                  PIE o listada
                </th>
                <th class="py-1 px-2 font-medium" :class="{ 'columna-activa': !form.empresaPie }">
                  No PIE
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="base in BASES_REFERENCIA"
                :key="base.clave"
                class="border-t border-surface-200 dark:border-surface-700"
                :class="{ 'font-semibold fila-activa': baseDetectada?.clave === base.clave }"
              >
                <td class="py-1 pr-2">{{ base.nombre }}</td>
                <td
                  class="py-1 px-2 tabular-nums"
                  :class="form.empresaPie ? 'text-surface-900 dark:text-surface-100' : 'texto-secundario'"
                >
                  {{ comoPorcentaje(base.pie[0]) }} – {{ comoPorcentaje(base.pie[1]) }}
                </td>
                <td
                  class="py-1 px-2 tabular-nums"
                  :class="!form.empresaPie ? 'text-surface-900 dark:text-surface-100' : 'texto-secundario'"
                >
                  {{ comoPorcentaje(base.noPie[0]) }} – {{ comoPorcentaje(base.noPie[1]) }}
                </td>
              </tr>
            </tbody>
          </table>
          <p class="mt-2 text-xs texto-secundario">
            Sobre la base elegida se aplica el % seleccionado, que tiene que caer dentro de su rango. Son
            sugerencias: el rango se puede ajustar.
          </p>
        </details>

        <form class="flex flex-col gap-6 mt-2" @submit.prevent="guardarFormulario()">
          <!-- ---------- Paso 1: materialidad global ---------- -->
          <section class="flex flex-col gap-4">
            <h3 class="paso-materialidad"><span class="numero-fase" data-numero="1" aria-hidden="true" />Materialidad global</h3>

            <div class="opcion-pie" :class="{ 'opcion-marcada': form.empresaPie }">
              <Checkbox
                v-model="form.empresaPie"
                input-id="empresaPie"
                binary
                :disabled="soloLectura"
              />
              <label for="empresaPie" class="text-sm">
                Empresa PIE o listada en bolsa
                <span class="texto-secundario">
                  (decide qué columna de la tabla de rangos aplica)</span
                >
              </label>
            </div>

            <div class="grid gap-4 sm:grid-cols-2">
              <div class="flex flex-col gap-1.5">
                <label for="puntoReferencia" :class="claseLabel">Punto de referencia</label>
                <InputText
                  id="puntoReferencia"
                  v-model="form.puntoReferencia"
                  fluid
                  placeholder="Utilidad antes de impuestos, ingresos…"
                  :disabled="soloLectura"
                />
                <Message
                  v-if="errores.puntoReferencia"
                  severity="error"
                  size="small"
                  variant="simple"
                >
                  {{ errores.puntoReferencia }}
                </Message>
                <!-- Atajos a las cuatro bases de la tabla: escriben el nombre y traen su rango. -->
                <div v-if="!soloLectura" class="flex flex-wrap items-center gap-1.5" data-testid="bases">
                  <span class="text-xs texto-secundario">Bases habituales:</span>
                  <button
                    v-for="base in BASES_REFERENCIA"
                    :key="base.clave"
                    type="button"
                    class="base-pildora"
                    :aria-pressed="baseDetectada?.clave === base.clave"
                    :data-testid="`base-${base.clave}`"
                    @click="usarBase(base)"
                  >
                    {{ base.nombre }}
                  </button>
                </div>
              </div>

              <div class="flex flex-col gap-1.5">
                <label for="valorBase" :class="claseLabel">Valor base</label>
                <CampoNumero
                  input-id="valorBase"
                  v-model="form.valorBase"
                  :disabled="soloLectura"
                />
                <Message v-if="errores.valorBase" severity="error" size="small" variant="simple">
                  {{ errores.valorBase }}
                </Message>
                <p v-else class="text-xs texto-secundario">
                  Si esta magnitud es negativa (por ejemplo, una pérdida), elige otra base.
                </p>
              </div>

              <!--
                Un solo rótulo con dos campos, como en el mockup. Cada input
                lleva su propio `aria-label` porque "Rango PIE %" no alcanza
                para saber cuál es el mínimo y cuál el máximo sin ver la
                pantalla.
              -->
              <div class="flex flex-col gap-1.5">
                <span :class="claseLabel">Rango PIE % (min–max)</span>
                <div class="flex items-center gap-2">
                  <CampoNumero
                    input-id="rangoPieMin"
                    v-model="form.rangoPieMin"
                    unidad="porcentaje"
                    aria-label="Rango PIE, mínimo"
                    :disabled="soloLectura"
                  />
                  <span class="texto-secundario">–</span>
                  <CampoNumero
                    input-id="rangoPieMax"
                    v-model="form.rangoPieMax"
                    unidad="porcentaje"
                    aria-label="Rango PIE, máximo"
                    :disabled="soloLectura"
                  />
                </div>
                <!--
                  Debajo de la fila y no al lado de un input: los dos campos
                  comparten rótulo, y el error del rango invertido es de la
                  pareja, no de uno solo.
                -->
                <Message
                  v-if="errores.rangoPieMin || errores.rangoPieMax"
                  severity="error"
                  size="small"
                  variant="simple"
                >
                  {{ errores.rangoPieMin ?? errores.rangoPieMax }}
                </Message>
                <!--
                  El rango no coincide con el que la tabla da para esta base y este tipo de entidad. Se
                  ofrece, no se aplica: el caso que importa es marcar "Empresa PIE" con el rango ya
                  cargado, pero el auditor también puede haberlo movido a propósito.
                -->
                <p
                  v-else-if="rangoSugerido && !soloLectura"
                  class="text-xs texto-secundario"
                  data-testid="rango-sugerido"
                >
                  Para {{ baseDetectada?.nombre }}, la tabla da
                  {{ comoPorcentaje(rangoSugerido[0]) }} – {{ comoPorcentaje(rangoSugerido[1]) }}
                  <Button
                    label="Usar ese rango"
                    size="small"
                    text
                    class="!py-0 !px-1 !text-xs"
                    data-testid="usar-rango"
                    @click="aplicarRangoSugerido"
                  />
                </p>
              </div>

              <div class="flex flex-col gap-1.5">
                <label for="porcentajeSeleccionado" :class="claseLabel">% seleccionado</label>
                <CampoNumero
                  input-id="porcentajeSeleccionado"
                  v-model="form.porcentajeSeleccionado"
                  :max-fraction-digits="DECIMALES_PORCENTAJE"
                  unidad="porcentaje"
                  :disabled="soloLectura"
                  :invalid="!!(errores.porcentajeSeleccionado || motivoPorcentaje)"
                />
                <Message
                  v-if="errores.porcentajeSeleccionado || motivoPorcentaje"
                  severity="error"
                  size="small"
                  variant="simple"
                >
                  {{ errores.porcentajeSeleccionado || motivoPorcentaje }}
                </Message>
              </div>
            </div>

            <!--
              El número calculado a la vista ANTES de pedir el redondeo: es lo
              que el auditor está confirmando o ajustando.
            -->
            <div class="resultado-materialidad">
              <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <span class="text-sm font-semibold text-surface-800 dark:text-surface-100">Valor calculado</span>
                <span class="formula-materialidad">valor base × % seleccionado</span>
              </div>
              <strong class="resultado-cifra">{{ monto(calculado) }}</strong>
              <BarraCriterio
                :minimo="criterioMin"
                :maximo="criterioMax"
                :valor="form.valorRedondeado ?? calculado"
                :etiqueta="form.valorRedondeado != null ? 'redondeo' : 'valor calculado'"
                :formato="monto"
              />
            </div>

            <div class="flex flex-col gap-1.5 sm:max-w-xs">
              <label for="valorRedondeado" :class="claseLabel">Redondeo</label>
              <CampoNumero
                input-id="valorRedondeado"
                v-model="form.valorRedondeado"
                :disabled="soloLectura"
              />
              <Message
                v-if="errores.valorRedondeado"
                severity="error"
                size="small"
                variant="simple"
              >
                {{ errores.valorRedondeado }}
              </Message>
              <p class="text-xs texto-secundario">
                Lo defines tú: el redondeo es criterio profesional, no una fórmula.
                <span v-if="difGlobal" class="block">
                  Diferencia con lo calculado: {{ monto(difGlobal) }}
                </span>
              </p>
            </div>

            <div class="flex flex-col gap-1.5 sm:max-w-xs">
              <label for="resultadoNormalizado" :class="claseLabel">Resultado normalizado</label>
              <CampoNumero
                input-id="resultadoNormalizado"
                v-model="form.resultadoNormalizado"
                permitir-negativos
                placeholder="Opcional"
                :disabled="soloLectura"
              />
              <p class="text-xs texto-secundario">
                Lo escribes tú. No cambia ningún cálculo.
              </p>
            </div>

            <Message v-if="avisoFueraDelCriterio" severity="warn" size="small" :closable="false">
              El valor redondeado queda fuera del rango del criterio. Puede estar bien si lo
              justificas, pero conviene revisarlo.
            </Message>

          </section>

          <!-- ---------- Paso 2: materialidad de desempeño ---------- -->
          <section
            class="flex flex-col gap-4 border-t border-surface-200 dark:border-surface-700 pt-5"
          >
            <h3 class="paso-materialidad"><span class="numero-fase" data-numero="2" aria-hidden="true" />Materialidad de desempeño</h3>
            <p class="text-xs texto-secundario -mt-2">
              Se calcula sobre la materialidad global <strong>ya redondeada</strong>; si no la
              redondeaste, sobre el valor calculado.
            </p>

            <!--
              El rango va **antes** que el % usado: primero se elige el umbral y después cuál se usa dentro
              de él. Lo dice el ejemplo de la cátedra ("Rango % para no PIE" 70 %–80 %, "% elegido" 75 %).
              Los números no están en el código: el rango lo elige el auditor, como el rango PIE.
            -->
            <div class="flex flex-col gap-1.5 sm:max-w-md">
              <span :class="claseLabel">Rango de desempeño % (min–max)</span>
              <div class="flex items-center gap-2">
                <CampoNumero
                  input-id="rangoDesempenoMin"
                  v-model="form.rangoDesempenoMin"
                  unidad="porcentaje"
                  aria-label="Rango de desempeño, mínimo"
                  :disabled="soloLectura"
                />
                <span class="texto-secundario">–</span>
                <CampoNumero
                  input-id="rangoDesempenoMax"
                  v-model="form.rangoDesempenoMax"
                  unidad="porcentaje"
                  aria-label="Rango de desempeño, máximo"
                  :disabled="soloLectura"
                />
              </div>
              <Message
                v-if="errores.rangoDesempenoMin || errores.rangoDesempenoMax"
                severity="error"
                size="small"
                variant="simple"
              >
                {{ errores.rangoDesempenoMin ?? errores.rangoDesempenoMax }}
              </Message>
              <p
                v-else-if="!rangoDesempenoCompleto && !soloLectura"
                class="text-xs texto-secundario"
              >
                Elige el rango antes de indicar el % usado.
              </p>
            </div>

            <div class="flex flex-col gap-1.5 sm:max-w-xs">
              <label for="porcentajeDesempeno" :class="claseLabel">% desempeño</label>
              <CampoNumero
                input-id="porcentajeDesempeno"
                v-model="form.porcentajeDesempeno"
                :max-fraction-digits="DECIMALES_PORCENTAJE"
                unidad="porcentaje"
                :disabled="porcentajeDesempenoBloqueado"
                :invalid="!!(errores.porcentajeDesempeno || motivoDesempeno)"
              />
              <Message
                v-if="errores.porcentajeDesempeno || motivoDesempeno"
                severity="error"
                size="small"
                variant="simple"
              >
                {{ errores.porcentajeDesempeno || motivoDesempeno }}
              </Message>
            </div>

            <div class="resultado-materialidad">
              <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <span class="text-sm font-semibold text-surface-800 dark:text-surface-100">Valor calculado</span>
                <span class="formula-materialidad">materialidad global × % desempeño</span>
              </div>
              <strong class="resultado-cifra">{{ monto(desempenoCalculado) }}</strong>
            </div>

            <div class="flex flex-col gap-1.5 sm:max-w-xs">
              <label for="valorDesempenoRedondeado" :class="claseLabel">Redondeo</label>
              <CampoNumero
                input-id="valorDesempenoRedondeado"
                v-model="form.valorDesempenoRedondeado"
                :disabled="soloLectura"
              />
              <Message
                v-if="errores.valorDesempenoRedondeado"
                severity="error"
                size="small"
                variant="simple"
              >
                {{ errores.valorDesempenoRedondeado }}
              </Message>
              <p v-if="difDesempeno" class="text-xs texto-secundario">
                Diferencia con lo calculado: {{ monto(difDesempeno) }}
              </p>
            </div>

            <div class="flex flex-col gap-1.5 sm:max-w-xs">
              <label for="resultadoNormalizadoDesempeno" :class="claseLabel">Resultado normalizado</label>
              <CampoNumero
                input-id="resultadoNormalizadoDesempeno"
                v-model="form.resultadoNormalizadoDesempeno"
                permitir-negativos
                placeholder="Opcional"
                :disabled="soloLectura"
              />
            </div>
          </section>

          <!-- ---------- Paso 3: materialidad específica por cuenta ---------- -->
          <!--
            Del papel de la cátedra (2026-09-23). Son VARIAS cuentas, no una: el caso de BEBA lista cuatro.
            El monto no se escribe, se deriva: materialidad de desempeño × √(saldo ÷ base). La base la elige
            el auditor —ingresos o total del activo— porque los dos casos usan una distinta.
          -->
          <section class="flex flex-col gap-4 border-t border-surface-200 dark:border-surface-700 pt-5">
            <h3 class="paso-materialidad"><span class="numero-fase" data-numero="3" aria-hidden="true" />Materialidad específica por cuenta</h3>
            <p class="text-xs texto-secundario -mt-2">
              Para las cuentas que llevan una materialidad propia. Se calcula
              <strong>materialidad de desempeño × √(saldo de la cuenta ÷ base)</strong>.
            </p>

            <div class="flex flex-col gap-1.5 sm:max-w-xs">
              <label for="baseMaterialidadEspecifica" :class="claseLabel">
                Base (ingresos o total del activo)
              </label>
              <CampoNumero
                input-id="baseMaterialidadEspecifica"
                v-model="form.baseMaterialidadEspecifica"
                :disabled="soloLectura"
              />
              <Message
                v-if="errores.baseMaterialidadEspecifica"
                severity="error"
                size="small"
                variant="simple"
              >
                {{ errores.baseMaterialidadEspecifica }}
              </Message>
              <p v-else class="text-xs texto-secundario">
                El denominador de la raíz. Es la misma para todas las cuentas.
              </p>
            </div>

            <p
              v-if="!form.especificas.length"
              class="text-sm texto-secundario"
              data-testid="sin-especificas"
            >
              Todavía no hay cuentas con materialidad específica.
            </p>

            <div v-else class="flex flex-col gap-2" data-testid="especificas">
              <div
                v-for="(fila, i) in form.especificas"
                :key="fila.claveLocal"
                class="fila-especifica grid gap-2 sm:grid-cols-[1.6fr_1fr_1fr_auto_auto] items-start"
              >
                <div class="flex flex-col gap-1">
                  <InputText
                    v-model="fila.cuenta"
                    placeholder="Cuenta"
                    fluid
                    :disabled="soloLectura"
                    :invalid="!!errores[`especificas.${i}.cuenta`]"
                    :aria-label="`Cuenta ${i + 1}`"
                  />
                  <Message
                    v-if="errores[`especificas.${i}.cuenta`]"
                    severity="error"
                    size="small"
                    variant="simple"
                  >
                    {{ errores[`especificas.${i}.cuenta`] }}
                  </Message>
                </div>

                <div class="flex flex-col gap-1">
                  <CampoNumero
                    v-model="fila.saldo"
                    placeholder="Saldo"
                    :disabled="soloLectura"
                    :invalid="!!errores[`especificas.${i}.saldo`]"
                    :aria-label="`Saldo de la cuenta ${i + 1}`"
                  />
                  <Message
                    v-if="errores[`especificas.${i}.saldo`]"
                    severity="error"
                    size="small"
                    variant="simple"
                  >
                    {{ errores[`especificas.${i}.saldo`] }}
                  </Message>
                </div>

                <CampoNumero
                  v-model="fila.resultadoNormalizado"
                  permitir-negativos
                  placeholder="Resultado normalizado"
                  :disabled="soloLectura"
                  :aria-label="`Resultado normalizado de la cuenta ${i + 1}`"
                />

                <p
                  class="monto-especifica self-center"
                  :data-testid="`especifica-${i}`"
                >
                  {{ monto(especificaDe(fila)) }}
                </p>

                <Button
                  v-if="!soloLectura"
                  type="button"
                  icon="pi pi-trash"
                  text
                  severity="danger"
                  :aria-label="`Quitar la cuenta ${i + 1}`"
                  @click="quitarEspecifica(i)"
                />
              </div>
            </div>

            <div v-if="!soloLectura">
              <Button
                type="button"
                label="Agregar cuenta"
                icon="pi pi-plus"
                text
                size="small"
                data-testid="agregar-especifica"
                @click="agregarEspecifica"
              />
            </div>
          </section>

          <!-- ---------- Paso 4: umbral y justificación (V68, NIA 450 y 320) ---------- -->
          <section class="flex flex-col gap-4 border-t border-surface-200 dark:border-surface-700 pt-5">
            <h3 class="paso-materialidad"><span class="numero-fase" data-numero="4" aria-hidden="true" />Umbral y justificación</h3>

            <div class="flex flex-col gap-1.5 sm:max-w-xs">
              <label for="porcentajeInsignificante" :class="claseLabel">% errores claramente insignificantes</label>
              <CampoNumero
                input-id="porcentajeInsignificante"
                v-model="form.porcentajeInsignificante"
                :max-fraction-digits="DECIMALES_PORCENTAJE"
                unidad="porcentaje"
                :disabled="soloLectura"
                :invalid="!!errores.porcentajeInsignificante"
              />
              <small class="text-xs texto-secundario">
                Porcentaje de la materialidad global, entre 1 % y 5 %, bajo el cual un error no se acumula.
              </small>
              <Message v-if="errores.porcentajeInsignificante" severity="error" size="small" variant="simple">
                {{ errores.porcentajeInsignificante }}
              </Message>
            </div>

            <div class="resultado-materialidad" data-testid="umbral-insignificante">
              <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <span class="text-sm font-semibold text-surface-800 dark:text-surface-100">Umbral</span>
                <span class="formula-materialidad">materialidad global × % errores claramente insignificantes</span>
              </div>
              <strong class="resultado-cifra">{{ monto(umbralInsignificante) }}</strong>
            </div>

            <div class="flex flex-col gap-1.5">
              <label for="justificacionMaterialidad" :class="claseLabel">
                Justificación del punto de referencia y del porcentaje
              </label>
              <Textarea
                id="justificacionMaterialidad"
                v-model="form.justificacion"
                rows="3"
                auto-resize
                fluid
                :disabled="soloLectura"
                :invalid="!!errores.justificacion"
              />
              <small class="text-xs texto-secundario">
                Por qué se eligieron ese punto de referencia y ese porcentaje para esta entidad.
              </small>
              <Message v-if="errores.justificacion" severity="error" size="small" variant="simple">
                {{ errores.justificacion }}
              </Message>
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
