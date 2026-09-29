<script setup lang="ts">
import InputNumber from 'primevue/inputnumber'
import { LOCALE_NUMEROS, bloquearSignoMenos } from '@/lib/formato'

/**
 * El campo numérico de la app (2026-09-24). Envuelve `InputNumber` de PrimeVue.
 *
 * **Por qué existe.** Dos motivos, y el segundo es el que lo hizo necesario:
 *
 * 1. Los cuatro ajustes que todo campo numérico necesita —`:locale`, bloquear
 *    el signo menos, los decimales y `fluid`— estaban copiados en 17 lugares.
 *    Había un test de invariantes leyendo los `.vue` justamente porque un
 *    archivo nuevo se podía olvidar de alguno. Acá el olvido es imposible.
 * 2. **Un campo numérico tiene que verse distinto de uno de texto.** Vacío, un
 *    `InputNumber` es idéntico a un `InputText`, y hasta ahora solo los
 *    porcentajes se distinguían (por su `%`). Los importes no se distinguían
 *    de nada.
 *
 * **Cómo se distingue.** Dos señales, las dos con significado, ninguna
 * decorativa:
 *
 * - **Alineado a la derecha, con cifras tabulares.** Es la convención contable,
 *   y acá gana doble: en 4.1 hay cuatro importes uno debajo del otro, y
 *   alineados se comparan de un vistazo. `tabular-nums` evita que el número
 *   "baile" mientras se escribe, porque en la tipografía por defecto los
 *   dígitos no tienen todos el mismo ancho.
 * - **La unidad, cuando existe.** Dice más que cualquier adorno: responde a la
 *   pregunta que el auditor se hace de verdad —en qué unidad va esto— y sigue
 *   visible después de escribir, cosa que un `placeholder` no hace.
 *
 * Lo que **no** hace: cambiar el color de fondo o del borde. En este diseño el
 * color ya significa error y deshabilitado; sumarle un tercer significado lo
 * volvería ruido.
 *
 * **La moneda no está acá a propósito.** Sería la unidad natural de los
 * importes, pero `Bs.` es directamente falso en un proyecto en dólares, y los
 * formularios de fase no tienen hoy la moneda del proyecto en alcance. Antes de
 * ponerla hay que bajarla hasta ellos; mientras tanto, el importe se distingue
 * por la alineación y no miente sobre su unidad.
 */
const UNIDADES = {
  porcentaje: ' %',
  horas: ' h',
} as const

const props = withDefaults(
  defineProps<{
    /** La unidad a mostrar dentro del campo. Sin ella el campo va sin sufijo. */
    unidad?: keyof typeof UNIDADES | null
    /** Decimales admitidos. Dos es lo que usan los importes y los porcentajes. */
    maxFractionDigits?: number
    /**
     * Solo para un campo donde un negativo sea legítimo. Hoy no hay ninguno:
     * todos los numéricos de la app son cantidades con `.min(0)` en su esquema,
     * así que bloquear el "-" convierte un error de validación en algo que
     * directamente no se puede tipear.
     *
     * Además resuelve un problema práctico: en un campo con sufijo, un "-"
     * suelto no se puede borrar con Backspace y lo que se escribe después se le
     * pega ("-25 %").
     */
    permitirNegativos?: boolean
  }>(),
  { unidad: null, maxFractionDigits: 2, permitirNegativos: false },
)

/**
 * Lo demás —`input-id`, `disabled`, `invalid`, `placeholder`, `aria-label`—
 * llega por herencia de atributos hasta el `InputNumber`. Declararlos como
 * props solo agregaría una lista que mantener sincronizada con PrimeVue.
 */
const modelo = defineModel<number | null>()

function alTeclear(evento: KeyboardEvent) {
  if (!props.permitirNegativos) bloquearSignoMenos(evento)
}
</script>

<template>
  <InputNumber
    v-model="modelo"
    :locale="LOCALE_NUMEROS"
    :max-fraction-digits="maxFractionDigits"
    :suffix="unidad ? UNIDADES[unidad] : undefined"
    input-class="text-right tabular-nums"
    fluid
    @keydown="alTeclear"
  />
</template>
