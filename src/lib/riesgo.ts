/**
 * Clasificación del riesgo en bandas de color para el mapa de calor.
 *
 * El backend devuelve el dato crudo (`impacto`, `probabilidad`, `puntuacion`,
 * `cantidadRiesgos`) y **no clasifica**: lo dice explícitamente el comentario de
 * `CeldaMapaCalor`. No hay norma que fije los cortes, así que son una decisión
 * de este frontend.
 *
 * **Cortes elegidos: 1–5 bajo · 6–12 moderado · 15–25 alto.** Dos motivos:
 *
 * 1. Caen en huecos reales de la tabla. La puntuación es un producto de dos
 *    números del 1 al 5, así que solo existen 1, 2, 3, 4, 5, 6, 8, 9, 10, 12,
 *    15, 16, 20 y 25 — entre 5 y 6, y entre 12 y 15, no hay nada. Los cortes no
 *    parten ningún grupo por la mitad.
 * 2. Es el criterio prudente: un riesgo de impacto máximo con probabilidad media
 *    (5 × 3 = 15) ya sale como alto. En una herramienta donde el alumno aprende
 *    a evaluar riesgos, es preferible que la duda empuje hacia arriba.
 *
 * Si algún día se quisiera afinar, el cambio vive **solo acá**: ni el backend ni
 * las pantallas saben de bandas.
 */

export type BandaRiesgo = 'BAJO' | 'MODERADO' | 'ALTO'

export const LIMITE_BAJO = 5
export const LIMITE_MODERADO = 12

export function bandaDeRiesgo(puntuacion: number): BandaRiesgo {
  if (puntuacion <= LIMITE_BAJO) return 'BAJO'
  if (puntuacion <= LIMITE_MODERADO) return 'MODERADO'
  return 'ALTO'
}

export const ETIQUETA_BANDA: Record<BandaRiesgo, string> = {
  BAJO: 'Bajo',
  MODERADO: 'Moderado',
  ALTO: 'Alto',
}

/**
 * Clases de fondo y texto por banda.
 *
 * El color **no va solo**: la celda muestra además la puntuación y el número de
 * riesgos, y la leyenda nombra cada banda. Quien no distinga rojo de verde
 * —entre un 5 y un 8 % de los hombres— tiene que poder leer el mapa igual.
 */
export const CLASES_BANDA: Record<BandaRiesgo, string> = {
  BAJO: 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200',
  MODERADO: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  ALTO: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200',
}

/**
 * Lo mismo, para las celdas **sin riesgos**.
 *
 * Estas celdas tienen que verse apagadas —si no, el mapa se lee como un
 * degradado y no se distingue dónde caen los riesgos—, pero la atenuación va
 * en **el fondo y no en el texto**.
 *
 * Antes se resolvía con un `opacity-35` sobre la celda entera, que además se
 * multiplicaba con el `opacity-70` de la puntuación: el número terminaba al
 * 24 % de opacidad, con 1,5:1 de contraste. O sea que la celda contradecía al
 * comentario de arriba — los números estaban ahí "para quien no distinga rojo
 * de verde" y no se podían leer. Bajando solo el fondo, la celda se sigue
 * viendo apagada y los dos números se leen.
 */
export const CLASES_BANDA_VACIA: Record<BandaRiesgo, string> = {
  BAJO: 'bg-green-100/40 text-green-900 dark:bg-green-950/40 dark:text-green-200',
  MODERADO: 'bg-amber-100/40 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200',
  ALTO: 'bg-red-100/40 text-red-900 dark:bg-red-950/40 dark:text-red-200',
}

/** Severidad de `Tag` de PrimeVue equivalente, para listados y badges. */
export const SEVERIDAD_BANDA: Record<BandaRiesgo, string> = {
  BAJO: 'success',
  MODERADO: 'warn',
  ALTO: 'danger',
}

export const NIVELES = [1, 2, 3, 4, 5] as const

/**
 * Grilla 5×5 lista para dibujar, de impacto 5 (arriba) a 1 (abajo).
 *
 * Hace tres cosas que el componente no debería hacer: ordenar las filas al
 * revés (así se lee una matriz de riesgos), calcular la banda de cada celda, y
 * **tolerar que falte alguna**.
 *
 * Sobre eso último: verificado el 2026-09-08, el backend devuelve **las 25
 * celdas**, también las que están en cero — no solo las ocupadas, como se
 * asumió al escribir esto por primera vez. El relleno se mantiene igual porque
 * es barato y evita que el mapa salga con agujeros si esa forma cambiara, pero
 * **no es lo que hoy sostiene la pantalla**.
 */
export interface CeldaMapa {
  impacto: number
  probabilidad: number
  puntuacion: number
  cantidadRiesgos: number
  banda: BandaRiesgo
}

export function construirGrilla(
  celdas: { impacto: number; probabilidad: number; cantidadRiesgos: number }[] | undefined,
): CeldaMapa[][] {
  const porClave = new Map<string, number>()
  for (const c of celdas ?? []) {
    porClave.set(`${c.impacto}-${c.probabilidad}`, c.cantidadRiesgos)
  }
  return [...NIVELES].reverse().map((impacto) =>
    NIVELES.map((probabilidad) => {
      const puntuacion = impacto * probabilidad
      return {
        impacto,
        probabilidad,
        puntuacion,
        cantidadRiesgos: porClave.get(`${impacto}-${probabilidad}`) ?? 0,
        banda: bandaDeRiesgo(puntuacion),
      }
    }),
  )
}

/**
 * Rango numérico real de cada banda, como texto para la leyenda.
 *
 * **Se calcula, no se escribe a mano.** Dos motivos: si algún día se mueven los
 * cortes, la leyenda no puede quedar mintiendo; y los extremos no son los
 * límites sin más. La puntuación es un producto de dos números del 1 al 5, así
 * que solo existen 1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 16, 20 y 25 — la banda
 * alta empieza en **15**, no en 13, porque 13 y 14 no pueden darse.
 */
export const PUNTUACIONES_POSIBLES: number[] = [
  ...new Set(NIVELES.flatMap((i) => NIVELES.map((p) => i * p))),
].sort((a, b) => a - b)

export const RANGO_BANDA: Record<BandaRiesgo, string> = (() => {
  const rangos = {} as Record<BandaRiesgo, string>
  for (const banda of ['BAJO', 'MODERADO', 'ALTO'] as BandaRiesgo[]) {
    const valores = PUNTUACIONES_POSIBLES.filter((p) => bandaDeRiesgo(p) === banda)
    rangos[banda] = `${valores[0]}–${valores[valores.length - 1]}`
  }
  return rangos
})()
