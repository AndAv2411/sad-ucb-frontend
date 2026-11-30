import { reactive } from 'vue'
import { mensajeError } from '@/lib/errores'

/**
 * El estado de las consultas a la IA (sugerencias de 4.3, 5.3 y 5.1), fuera de los componentes (2026-09-29).
 *
 * Antes vivía dentro del diálogo, y una consulta dura uno o dos minutos: si el usuario la pedía, cerraba el diálogo
 * y se iba a otra sub-fase, el componente se desmontaba y **el resultado se perdía**, aunque el backend y el modelo
 * terminaran el trabajo. Al volver, el diálogo pedía una consulta nueva que quedaba en cola detrás de la anterior.
 *
 * Ahora cada consulta se identifica por tipo y sub-fase, y vive acá mientras dure la sesión:
 *
 * - si se vuelve a la sub-fase mientras sigue en curso, se ve el progreso real (desde cuándo corre);
 * - si ya terminó, se ven las sugerencias, con las que ya se aceptaron o descartaron;
 * - nunca hay dos consultas a la vez para la misma sub-fase desde el mismo navegador (el backend, además, rechaza la
 *   segunda si viene de otro lado).
 *
 * No se guarda en `localStorage`: son sugerencias sobre datos de un proyecto, y al cerrar la sesión se borran
 * ({@link limpiarConsultasIa}, que llama el store de sesión junto con `queryClient.clear()`).
 */

export type TipoConsultaIa = 'riesgos' | 'procedimientos' | 'asuntos' | 'preguntas'
export type DecisionSugerencia = 'pendiente' | 'aceptada' | 'descartada'

export interface ConsultaIa<T> {
  consultando: boolean
  /** `Date.now()` de cuando empezó la consulta en curso, para mostrar cuánto lleva aunque se haya salido y vuelto. */
  iniciadaEn: number | null
  /** El último resultado. Se conserva mientras corre una consulta nueva o si esa falla. */
  resultado: T | null
  /**
   * `Date.now()` de cuando llegó el resultado (2026-10-08): las sugerencias se guardan toda la sesión, y la pantalla
   * dice de cuándo son, porque los datos del proyecto pueden haber cambiado después.
   */
  obtenidaEn: number | null
  error: string
  /** Lo que el usuario ya decidió sobre cada sugerencia del resultado, por su posición. */
  decisiones: Record<number, DecisionSugerencia>
}

const consultas = reactive(new Map<string, ConsultaIa<unknown>>())

export function claveConsulta(tipo: TipoConsultaIa, faseId: number): string {
  return `${tipo}:${faseId}`
}

/** La consulta de esa clave (la crea vacía si no existe). Es reactiva: el componente la lee directo. */
export function consultaIa<T>(clave: string): ConsultaIa<T> {
  if (!consultas.has(clave)) {
    consultas.set(clave, {
      consultando: false,
      iniciadaEn: null,
      resultado: null,
      obtenidaEn: null,
      error: '',
      decisiones: {},
    })
  }
  // Se lee de vuelta del Map reactivo para devolver el proxy, no el objeto crudo: escribir en el crudo no avisaría
  // a la pantalla.
  return consultas.get(clave) as ConsultaIa<T>
}

/** Lanza la consulta, salvo que ya haya una en curso para esa clave: en ese caso no hace nada. */
export async function consultar<T>(clave: string, pedir: () => Promise<T>): Promise<void> {
  const c = consultaIa<T>(clave)
  if (c.consultando) return
  c.consultando = true
  c.iniciadaEn = Date.now()
  c.error = ''
  try {
    const resultado = await pedir()
    c.resultado = resultado
    c.obtenidaEn = Date.now()
    c.decisiones = {}
  } catch (e) {
    c.error = mensajeError(e)
  } finally {
    c.consultando = false
    c.iniciadaEn = null
  }
}

/**
 * Si alguna consulta cuya clave empieza con `prefijo` está en curso. Para las preguntas de la 3.1 (V74): el frontend
 * guarda una consulta por ciclo, pero el backend admite una sola a la vez por sub-fase.
 */
export function hayConsultando(prefijo: string): boolean {
  for (const [clave, c] of consultas) {
    if (clave.startsWith(prefijo) && c.consultando) return true
  }
  return false
}

export function decidirSugerencia(clave: string, indice: number, decision: DecisionSugerencia): void {
  consultaIa(clave).decisiones[indice] = decision
}

/**
 * Al cerrar o expirar la sesión, y al iniciar una nueva.
 *
 * Una consulta que seguía en curso termina igual, pero escribe en su propio objeto, que ya no está en el Map: la
 * sesión siguiente, aunque abra la misma sub-fase, recibe uno nuevo y vacío. Así el resultado de una persona no
 * aparece en la sesión de otra en el mismo navegador (lo fija un test de `consultasIa.spec.ts`).
 */
export function limpiarConsultasIa(): void {
  consultas.clear()
}
