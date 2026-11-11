import type { FactorFraude, GrupoFactorFraude, RespuestaFactor } from '@/api/fraude'
import type { Riesgo, RiesgoCreate } from '@/api/riesgos'

/** Las tres respuestas, en el orden en que se leen. */
export const OPCIONES_RESPUESTA_FACTOR: { valor: RespuestaFactor; etiqueta: string }[] = [
  { valor: 'SI', etiqueta: 'Sí' },
  { valor: 'NO', etiqueta: 'No' },
  { valor: 'NO_APLICA', etiqueta: 'No aplica' },
]

/** Qué abarca cada grupo de la NIA 240, en una frase (la de la propuesta aprobada). */
export const DESCRIPCION_GRUPO: Record<GrupoFactorFraude, string> = {
  INCENTIVOS: 'Lo que puede empujar a la gerencia o a los empleados a cometer fraude.',
  OPORTUNIDADES: 'Lo que hace posible cometer el fraude sin que se detecte.',
  ACTITUDES: 'Lo que permite justificar el fraude ante uno mismo.',
}

/** Los factores por grupo, en el orden del catálogo. */
export function porGrupo(factores: FactorFraude[]) {
  const grupos: { grupo: GrupoFactorFraude; nombre: string; factores: FactorFraude[] }[] = []
  for (const f of factores) {
    const ultimo = grupos[grupos.length - 1]
    if (ultimo?.grupo === f.grupo) ultimo.factores.push(f)
    else grupos.push({ grupo: f.grupo, nombre: f.grupoNombre, factores: [f] })
  }
  return grupos
}

/** Cuántos factores tienen respuesta y cuántos están presentes («Sí»). */
export function resumenFraude(factores: { respuesta: RespuestaFactor | null }[]) {
  return {
    respondidos: factores.filter((f) => f.respuesta !== null).length,
    presentes: factores.filter((f) => f.respuesta === 'SI').length,
    total: factores.length,
  }
}

const PREFIJO_RIESGO = 'Riesgo de fraude (NIA 240): '

/**
 * El riesgo que se agrega a la matriz desde un factor presente: su texto y la observación, sin valorar. Se valora
 * después en la matriz, como un riesgo anotado a mano.
 */
export function riesgoDesdeFactor(factor: { texto: string; observacion: string | null }): RiesgoCreate {
  const observacion = factor.observacion?.trim()
  return {
    descripcion: PREFIJO_RIESGO + factor.texto + (observacion ? ` ${observacion}` : ''),
    cicloId: null,
    manejoRiesgo: null,
    impacto: null,
    probabilidad: null,
    estrategiaControl: null,
    comentarios: null,
    justificacionNivel: null,
    referenciaNia: 'NIA 240',
    riesgoControl: null,
    riesgoDeteccion: null,
  }
}

/** Si la matriz ya tiene un riesgo registrado desde este factor (aunque después se haya editado su observación). */
export function yaEnLaMatriz(factor: { texto: string }, riesgos: Pick<Riesgo, 'descripcion'>[]): boolean {
  return riesgos.some((r) => r.descripcion.startsWith(PREFIJO_RIESGO + factor.texto))
}
