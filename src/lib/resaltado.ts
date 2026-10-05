/**
 * Resaltar lo buscado dentro de un texto, sin `v-html` (2026-10-02): el diccionario y la población del muestreo.
 */

/** Un tramo de texto, y si coincide con lo buscado. */
export interface TramoTexto {
  texto: string
  coincide: boolean
}

/**
 * Parte un texto en tramos según dónde aparece lo buscado, para resaltarlo en la plantilla sin `v-html`. Sin
 * mayúsculas: «nia» resalta «NIA». Sin búsqueda, un solo tramo.
 */
export function partirPorCoincidencia(texto: string, busqueda: string): TramoTexto[] {
  const buscado = busqueda.trim().toLocaleLowerCase('es')
  if (!buscado) return [{ texto, coincide: false }]
  const minusculas = texto.toLocaleLowerCase('es')
  const tramos: TramoTexto[] = []
  let desde = 0
  for (let i = minusculas.indexOf(buscado); i !== -1; i = minusculas.indexOf(buscado, desde)) {
    if (i > desde) tramos.push({ texto: texto.slice(desde, i), coincide: false })
    tramos.push({ texto: texto.slice(i, i + buscado.length), coincide: true })
    desde = i + buscado.length
  }
  if (desde < texto.length) tramos.push({ texto: texto.slice(desde), coincide: false })
  return tramos
}
