/**
 * El modelo de riesgo de auditoría de la 4.3, y las bandas del mapa de calor de las que arranca.
 *
 * ```
 * impacto × probabilidad → riesgo inherente        (las bandas de acá abajo)
 * riesgo de control      → lo valora el auditor
 * inherente × control    → riesgo de incorrección material
 * incorrección material  → riesgo de detección aceptable (inverso, solo sugerido)
 * ```
 *
 * **La banda del mapa es el riesgo inherente.** La NIA 315 lo valora por la verosimilitud del hecho
 * y la magnitud de su efecto, que es lo que la matriz ya pedía: no se pregunta dos veces lo mismo, y
 * la pantalla queda con una sola escala en vez de dos que puedan contradecirse.
 *
 * La tabla de 3×3 está **duplicada** en `ModeloRiesgoAuditoria.java` del backend, que la necesita
 * para el documento del MPA; acá vive porque el diálogo la muestra en vivo mientras se elige. Los
 * mismos nueve pares están pinchados en un test de cada repositorio: si una cambia sin la otra,
 * falla una de las dos suites.
 *
 * ---
 *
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

import type { NivelRiesgo } from '@/types/domain'

/**
 * Alias de `NivelRiesgo`: la banda del mapa y los niveles del modelo de riesgo son el mismo
 * vocabulario, así que se etiquetan y colorean con los mismos mapas de abajo.
 */
export type BandaRiesgo = NivelRiesgo

export const LIMITE_BAJO = 5
export const LIMITE_MODERADO = 12

/** La banda de la puntuación, que es el **riesgo inherente** del riesgo. */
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

// --- Modelo de riesgo de auditoría ----------------------------------------

/** El riesgo inherente de un riesgo ya puntuado; `null` mientras falte impacto o probabilidad. */
export function riesgoInherente(
  impacto: number | null,
  probabilidad: number | null,
): NivelRiesgo | null {
  if (!impacto || !probabilidad) return null
  return bandaDeRiesgo(impacto * probabilidad)
}

/**
 * Riesgo de incorrección material = inherente × control.
 *
 * La tabla va escrita con sus nueve casos, no como fórmula: es criterio profesional que alguien
 * puede revisar y afinar. Es **simétrica** (inherente y control pesan igual) y **prudente**: un
 * control fuerte sobre un riesgo inherente alto baja un escalón, no dos, porque el control nunca
 * elimina el riesgo inherente (NIA 315) y un riesgo significativo exige respuesta sustantiva aunque
 * los controles operen (NIA 330). Mismo criterio que las bandas: ante la duda, hacia arriba.
 */
export const MATRIZ_INCORRECCION: Record<NivelRiesgo, Record<NivelRiesgo, NivelRiesgo>> = {
  ALTO: { ALTO: 'ALTO', MODERADO: 'ALTO', BAJO: 'MODERADO' },
  MODERADO: { ALTO: 'ALTO', MODERADO: 'MODERADO', BAJO: 'MODERADO' },
  BAJO: { ALTO: 'MODERADO', MODERADO: 'MODERADO', BAJO: 'BAJO' },
}

export function incorreccionMaterial(
  inherente: NivelRiesgo | null,
  control: NivelRiesgo | null,
): NivelRiesgo | null {
  if (!inherente || !control) return null
  return MATRIZ_INCORRECCION[inherente][control]
}

/**
 * Riesgo de detección aceptable sugerido: el inverso del de incorrección material. Cuanto más alto
 * es el riesgo de que la incorrección exista, menos riesgo se puede aceptar de no detectarla — o
 * sea, más pruebas sustantivas. Es una sugerencia: lo que se guarda es lo que decide el auditor.
 */
export function deteccionSugerida(incorreccion: NivelRiesgo | null): NivelRiesgo | null {
  if (!incorreccion) return null
  return { ALTO: 'BAJO', MODERADO: 'MODERADO', BAJO: 'ALTO' }[incorreccion] as NivelRiesgo
}

export interface ResumenIncorreccion {
  /** Cuántos riesgos valorados hay en cada nivel. */
  conteo: Record<NivelRiesgo, number>
  valorados: number
  sinValorar: number
  /** El nivel **más alto** presente, para sugerirlo en el muestreo (4.2). */
  sugerido: NivelRiesgo | null
}

/**
 * Resumen del riesgo de incorrección material de una fase, para ofrecérselo al cuestionario de
 * muestreo (4.2).
 *
 * **Se sugiere el nivel más alto, no el más frecuente.** Ese campo dimensiona la muestra de toda la
 * población: un solo riesgo alto ya obliga a un alcance mayor, y promediarlo con riesgos bajos lo
 * escondería. Como "predominante" es ambiguo, la pantalla muestra además el desglose completo para
 * que se vea de dónde sale.
 */
export function resumenIncorreccionMaterial(
  riesgos: readonly {
    impacto: number | null
    probabilidad: number | null
    riesgoControl: NivelRiesgo | null
  }[],
): ResumenIncorreccion {
  const conteo: Record<NivelRiesgo, number> = { ALTO: 0, MODERADO: 0, BAJO: 0 }
  let valorados = 0
  for (const r of riesgos) {
    const nivel = incorreccionMaterial(
      riesgoInherente(r.impacto, r.probabilidad),
      r.riesgoControl,
    )
    if (!nivel) continue
    conteo[nivel] += 1
    valorados += 1
  }
  const sugerido = (['ALTO', 'MODERADO', 'BAJO'] as NivelRiesgo[]).find((n) => conteo[n] > 0) ?? null
  return { conteo, valorados, sinValorar: riesgos.length - valorados, sugerido }
}

export const RANGO_BANDA: Record<BandaRiesgo, string> = (() => {
  const rangos = {} as Record<BandaRiesgo, string>
  for (const banda of ['BAJO', 'MODERADO', 'ALTO'] as BandaRiesgo[]) {
    const valores = PUNTUACIONES_POSIBLES.filter((p) => bandaDeRiesgo(p) === banda)
    rangos[banda] = `${valores[0]}–${valores[valores.length - 1]}`
  }
  return rangos
})()

/**
 * Los textos libres de un riesgo que la tabla de la 4.3 despliega debajo de cada fila (2026-10-13). Antes solo se
 * leían abriendo «Editar», que en solo lectura ni aparece. `clase` e `icono` reusan los bloques de color de los
 * hallazgos y los asuntos clave; `marca` es el rótulo corto de la fila plegada.
 */
export const TEXTOS_RIESGO = [
  {
    clave: 'justificacionNivel',
    etiqueta: 'Por qué ese nivel',
    marca: 'Nivel justificado',
    clase: 'atributo-criterio',
    icono: 'pi pi-sliders-h',
  },
  {
    clave: 'estrategiaControl',
    etiqueta: 'Estrategia de auditoría',
    marca: 'Estrategia',
    clase: 'atributo-recomendacion',
    icono: 'pi pi-search',
  },
  {
    clave: 'comentarios',
    etiqueta: 'Comentarios',
    marca: 'Comentarios',
    clase: 'atributo-condicion',
    icono: 'pi pi-comment',
  },
] as const

type TextosRiesgo = Record<(typeof TEXTOS_RIESGO)[number]['clave'], string | null>

/** Los textos escritos de un riesgo, en el orden de la tabla; los vacíos o en blanco no cuentan. */
export function textosDelRiesgo(r: TextosRiesgo) {
  return TEXTOS_RIESGO.filter((t) => r[t.clave]?.trim()).map((t) => ({ ...t, valor: r[t.clave]!.trim() }))
}

/**
 * Un riesgo ya puntuado sin la justificación de su nivel (pedido del Dr. Mendoza): se marca para quien revisa. Uno
 * sin impacto ni probabilidad todavía no tiene nivel que justificar.
 */
export function faltaJustificarNivel(r: { impacto: number | null; probabilidad: number | null; justificacionNivel: string | null }) {
  return r.impacto != null && r.probabilidad != null && !r.justificacionNivel?.trim()
}
