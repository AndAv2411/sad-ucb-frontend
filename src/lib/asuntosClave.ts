import type { AsuntoClave } from '@/api/asuntosClave'

/**
 * Los tres campos de un asunto clave de la 5.1 (B7 del Dr. Mendoza, V53), con los nombres que les dieron los docentes.
 * `clase` reusa el color de los atributos del hallazgo que cumplen el mismo papel: lo que es (la condición), lo que
 * debería ser (el criterio) y la respuesta (la recomendación).
 */
export const CAMPOS_ASUNTO = [
  {
    clave: 'practicaEmpresa',
    etiqueta: 'Lo que hace la empresa',
    ayuda: 'Cómo trata la entidad este asunto en sus registros y estados financieros.',
    clase: 'atributo-condicion',
    icono: 'pi pi-building',
  },
  {
    clave: 'criterioNormativo',
    etiqueta: 'Lo que dice la norma',
    ayuda: 'Qué exige el marco normativo aplicable sobre este asunto.',
    clase: 'atributo-criterio',
    icono: 'pi pi-book',
  },
  {
    clave: 'respuestaAuditor',
    etiqueta: 'Lo que hace el auditor',
    ayuda: 'Cómo responde la auditoría a este asunto.',
    clase: 'atributo-recomendacion',
    icono: 'pi pi-search',
  },
] as const

export type CampoAsunto = (typeof CAMPOS_ASUNTO)[number]['clave']

/** Cuántos de los tres campos tiene escritos y, en palabras, cuáles faltan: el estado nunca va solo en color. */
export function completitudAsunto(a: Pick<AsuntoClave, CampoAsunto>) {
  const faltan = CAMPOS_ASUNTO.filter((c) => !a[c.clave]?.trim()).map((c) => c.etiqueta)
  return { llenos: CAMPOS_ASUNTO.length - faltan.length, faltan }
}

/**
 * «2 de 3 campos · falta lo que hace el auditor», o «Los tres campos escritos». No dice «Completo» a propósito: en el
 * sistema, «Completo» lo marca una persona (V46), nunca un conteo.
 */
export function textoCompletitud(a: Pick<AsuntoClave, CampoAsunto>): string {
  const { llenos, faltan } = completitudAsunto(a)
  if (!faltan.length) return 'Los tres campos escritos'
  const lista = faltan.map((f) => f.toLocaleLowerCase('es'))
  const ultima = lista.pop()!
  return `${llenos} de ${CAMPOS_ASUNTO.length} campos · falta ${lista.length ? `${lista.join(', ')} y ${ultima}` : ultima}`
}
