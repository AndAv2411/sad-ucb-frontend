/**
 * Largos máximos que impone la **base de datos** del backend.
 *
 * Existen porque varias columnas son `VARCHAR(n)` con `n` chico, y **Postgres
 * no recorta: rechaza**.
 *
 * **[2026-09-21] El backend ya valida estos largos.** Hasta esta fecha los DTO
 * de las fases 1 y 2 no tenían `@Size`, así que pasarse salía como un `500
 * "Ocurrió un error inesperado"` que no le decía nada a nadie. Ahora responde
 * 400 nombrando el campo. Estos topes **siguen haciendo falta acá**: avisan
 * mientras se escribe, en vez de después de pulsar Guardar. Lo que cambió es
 * que ya no son la única defensa.
 *
 * De paso se descubrió algo peor en el mismo lugar: las listas anidadas
 * (competidores, equipo, sucursales) se declaraban sin `@Valid`, así que sus
 * `@NotBlank` **nunca se estaban evaluando** — se podía guardar un competidor
 * sin nombre.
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
 * ⚠️ Si el backend agranda una columna, hay que actualizarlo acá también: son
 * dos listas que hay que mantener a mano en sincronía. Del lado del backend, el
 * tope de los campos `TEXT` vive en `common/Limites.java`; los de columna van
 * como literal en el `@Size` de cada campo, al lado de su nombre.
 */

/** `entorno_externo_competidor.razon_social` */
export const MAX_RAZON_SOCIAL_COMPETIDOR = 200

/*
 * `naturaleza_entidad.estructura_propiedad` era `VARCHAR(60)` y ya no: el
 * backend la pasó a `TEXT` (migración V16, 2026-09-09) para igualarla a sus dos
 * hermanas de la misma tabla. Por eso no aparece acá — su tope volvió a ser el
 * de cordura de la UI, `MAX_TEXTO_LARGO`.
 */

/** `usuario.nombre` (el registro con contraseña lo valida en `schemas/auth`; la cuenta con Google, en su diálogo) */
export const MAX_NOMBRE_USUARIO = 150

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

/** `materialidad_ejecucion` e `incorreccion_esperada` son `NUMERIC(14,2)`: doce cifras enteras. */
export const MAX_MONTO_MUESTREO = 999_999_999_999.99

/** `proyecto.horas_presupuestadas` es `NUMERIC(8,2)`: seis cifras enteras. Pasarse daba un 500. */
export const MAX_HORAS_PRESUPUESTADAS = 999_999.99

/** `tiempo_recurso.presupuesto` es `NUMERIC(12,2)`: diez cifras enteras. */
export const MAX_PRESUPUESTO = 9_999_999_999.99

/**
 * `materialidad_especifica.saldo` es `NUMERIC(16,2)`: catorce cifras enteras. Con centavos no se puede escribir
 * exacto en un `number` (pasa de 15 cifras significativas), así que el tope de la UI es el entero.
 */
export const MAX_SALDO_ESPECIFICO = 99_999_999_999_999

/** `ciclo_auditoria.nombre` es `VARCHAR(150)`. */
export const MAX_NOMBRE_CICLO = 150

/** `materialidad_especifica.cuenta` (V30, 2026-09-23): el nombre de la cuenta con materialidad propia. */
export const MAX_CUENTA_ESPECIFICA = 200

/** `procedimiento_auditoria.cuenta` (V52, B7): la cuenta de un procedimiento del programa que no va en un ciclo. */
export const MAX_CUENTA_PROCEDIMIENTO = 200

/** `asunto_clave.titulo` (V53, B7): el título de un asunto clave de la 5.1. */
export const MAX_TITULO_ASUNTO_CLAVE = 200

/** `asunto_clave.fuente` (V56, B7c): la norma o el documento del diccionario que respalda un asunto clave. */
export const MAX_FUENTE_ASUNTO_CLAVE = 200

/** `banco_pregunta.categoria` (V57, V58): la categoría de una pregunta del banco de control interno. */
export const MAX_CATEGORIA_BANCO = 200

/** `evidencia.descripcion` (V24, 2026-09-22): la línea opcional que acompaña a un archivo subido. */
export const MAX_DESCRIPCION_EVIDENCIA = 500

/**
 * `riesgo.referencia_nia` y `procedimiento_auditoria.referencia_nia`: la fuente (V55, 2026-10-08). Desde ese día la
 * IA cita el nombre del documento del diccionario cuando no es una norma, y ese nombre llega a 200.
 */
export const MAX_REFERENCIA_NIA = 200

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
