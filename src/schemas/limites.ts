/**
 * Largos máximos que impone la **base de datos** del backend.
 *
 * Existen porque varias columnas son `VARCHAR(n)` con `n` chico, y **Postgres
 * no recorta: rechaza**. Cuando el DTO del backend no tiene `@Size` —les falta
 * en las fases 1 y 2—, ese rechazo sale como un `500 "Ocurrió un error
 * inesperado"` que no le dice nada a nadie. Verificado el 2026-09-08: 61
 * caracteres en "estructura de propiedad" bastan para provocarlo.
 *
 * El caso feo es justamente ese: **60 caracteres es menos que una frase**.
 * "Sociedad anónima con capital dividido en acciones ordinarias" son exactamente
 * 60. Cualquiera que conteste ese campo con honestidad se pasa.
 *
 * Están todos juntos acá, y no repartidos por los esquemas, por dos razones:
 *
 * 1. Es un **acoplamiento con el esquema de la base**, no una regla de negocio
 *    del frontend. Conviene que se vea como lo que es y que se pueda auditar de
 *    un vistazo contra `V1__baseline.sql`.
 * 2. Antes estaban implícitos —o directamente mal: el esquema de 1.2 permitía
 *    5000 caracteres para una columna de 60— y nadie lo notó hasta sembrar
 *    datos realistas. Un solo lugar que se pueda comparar con el DDL hace que
 *    la próxima discrepancia salte.
 *
 * ⚠️ Si el backend agranda una columna, hay que actualizarlo acá también. Lo
 * ideal sería que el backend expusiera estos límites, o al menos que tuviera
 * `@Size` en todos los DTO para que el error fuese un 400 con su motivo — está
 * pedido.
 */

/** `entorno_externo_competidor.razon_social` */
export const MAX_RAZON_SOCIAL_COMPETIDOR = 200

/*
 * `naturaleza_entidad.estructura_propiedad` era `VARCHAR(60)` y ya no: el
 * backend la pasó a `TEXT` (migración V16, 2026-09-09) para igualarla a sus dos
 * hermanas de la misma tabla. Por eso no aparece acá — su tope volvió a ser el
 * de cordura de la UI, `MAX_TEXTO_LARGO`.
 */

/** `equipo_encargo.nombre` / `.cargo` / `.responsabilidad` */
export const MAX_EQUIPO_NOMBRE = 150
export const MAX_EQUIPO_CARGO = 100
export const MAX_EQUIPO_RESPONSABILIDAD = 255

/** `tiempo_recurso_sucursal.nombre_sucursal` */
export const MAX_NOMBRE_SUCURSAL = 150

/**
 * Decimales que la base conserva de un **porcentaje** de materialidad.
 *
 * `materialidad.porcentaje_seleccionado` y `.porcentaje_desempeno` son
 * `NUMERIC(5,4)` desde la migración V15, y el valor viaja en **fracción**: 4
 * decimales de fracción son **2 decimales de porcentaje**. O sea que 1,5 % y
 * 0,75 % entran exactos, pero 0,125 % se guardaría como 0,13 %.
 *
 * Los `InputNumber` de esos dos campos usan este número como
 * `max-fraction-digits`, para no ofrecer una precisión que no se puede guardar.
 * Antes de V15 la columna era `NUMERIC(5,2)` y **solo entraban porcentajes
 * enteros**: 1,5 % se guardaba como 2 %.
 */
export const DECIMALES_PORCENTAJE = 2

/** `materialidad.punto_referencia` */
export const MAX_PUNTO_REFERENCIA = 60

/** `muestreo.*` — la configuración del muestreo (4.2). */
export const MAX_POBLACION_NOMBRE = 150
export const MAX_FACTOR_CONFIANZA = 20
export const MAX_DESVIACIONES_ESPERADAS = 60
export const MAX_REDUCCION_RIESGO = 60

/** `riesgo.categoria` / `.referencia_nia` — ya estaban bien en `schemas/riesgo`. */
export const MAX_CATEGORIA_RIESGO = 60
export const MAX_REFERENCIA_NIA = 50

/**
 * Tope de los campos de texto libre que sí son `TEXT` en la base.
 *
 * Acá el número **no** sale del esquema: es criterio de la UI, para que nadie
 * pegue un documento entero en un campo de formulario. Se distingue de los de
 * arriba a propósito — aflojar este no rompe nada, aflojar uno de los otros
 * produce un 500.
 */
export const MAX_TEXTO_LARGO = 5000

/** Mensaje uniforme, para no escribir el número dos veces. */
export function maximo(n: number): string {
  return `Máximo ${n} caracteres`
}
