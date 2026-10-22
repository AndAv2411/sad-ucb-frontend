/**
 * Reglas de la asistencia de IA que comparten los dos puntos del candado (4.3 y 5.3).
 *
 * Justificación de la aceptación (pedido del usuario, 2026-09-28): quien acepta una sugerencia de la IA tiene que
 * decir por qué. Espejo de `JustificacionAceptacion` del backend: mismo mínimo y mismo máximo, para que el botón no
 * se habilite con algo que el servidor va a rechazar.
 */
import { mensajeError } from '@/lib/errores'

/**
 * Si este despliegue ofrece la asistencia de IA (pedido del autor del 2026-10-20: la prueba piloto con estudiantes es
 * sin IA, y un botón que responde «no disponible» solo confunde). `VITE_IA_HABILITADA=false` oculta los tres botones de
 * sugerencias (4.3, 5.1 y 5.3); sin la variable, o con cualquier otro valor, se muestran. El backend sigue respondiendo
 * 503 si la IA no está configurada: esto es solo para no ofrecer lo que no hay.
 */
export function iaHabilitada(valor: string | undefined = import.meta.env.VITE_IA_HABILITADA): boolean {
  return (valor ?? '').trim().toLowerCase() !== 'false'
}

export const MINIMO_JUSTIFICACION = 10
export const MAXIMO_JUSTIFICACION = 2000

export function justificacionValida(texto: string | null | undefined): boolean {
  const largo = (texto ?? '').trim().length
  return largo >= MINIMO_JUSTIFICACION && largo <= MAXIMO_JUSTIFICACION
}

/** El mensaje del campo mientras no alcanza, o `''` si ya está bien. */
export function avisoJustificacion(texto: string | null | undefined): string {
  const largo = (texto ?? '').trim().length
  if (largo > MAXIMO_JUSTIFICACION) return `Máximo ${MAXIMO_JUSTIFICACION} caracteres`
  if (largo < MINIMO_JUSTIFICACION) {
    return `Explica por qué la aceptas (al menos ${MINIMO_JUSTIFICACION} caracteres)`
  }
  return ''
}

/**
 * Cuánto respaldo normativo tuvo una consulta (2026-10-08). Desde ese día la IA sugiere también sin base de
 * conocimientos, con los datos del proyecto y sin citar normas: la pantalla lo avisa.
 */
export type RespaldoNormativo = 'NORMATIVO' | 'BASE_VACIA' | 'SIN_FRAGMENTOS_RELEVANTES'

/** El aviso de una consulta sin respaldo normativo, o `''` si lo tuvo. */
export function avisoRespaldo(respaldo: RespaldoNormativo | undefined): string {
  if (respaldo === 'BASE_VACIA') {
    return 'La base de conocimientos de la IA está vacía: estas sugerencias salen solo de los datos del proyecto y no citan fuentes. Revísalas con más cuidado.'
  }
  if (respaldo === 'SIN_FRAGMENTOS_RELEVANTES') {
    return 'Ningún documento de la base de conocimientos tiene que ver con esta consulta: las sugerencias salen solo de los datos del proyecto y no citan fuentes.'
  }
  return ''
}

/**
 * Si la sugerencia, tal como la dio la IA, no trae una norma de la base (V54). Se mira la sugerencia y no lo que el
 * estudiante escriba después en «Editar y aceptar»: escribir una referencia no hace que la IA la haya respaldado.
 */
export function sinRespaldoNormativo(sugerencia: { referenciaNia: string | null }): boolean {
  return !sugerencia.referenciaNia?.trim()
}

/**
 * El error de aceptar una sugerencia, en palabras. Las sugerencias se guardan durante la sesión: si mientras tanto se
 * borró el riesgo o el ciclo al que apuntaban, el backend responde 400 «riesgoId: …» o «cicloId: …», que no le dice
 * nada al estudiante.
 */
export function mensajeAlAceptar(error: unknown): string {
  const mensaje = mensajeError(error)
  if (mensaje.startsWith('riesgoId:')) {
    return 'El riesgo de esta sugerencia ya no está en la matriz de 4.3. Usa «Editar y aceptar» para elegir otro, o vuelve a consultar.'
  }
  if (mensaje.startsWith('cicloId:')) {
    return 'El ciclo de esta sugerencia ya no existe en el proyecto. Usa «Editar y aceptar» para elegir otro, o vuelve a consultar.'
  }
  return mensaje
}
