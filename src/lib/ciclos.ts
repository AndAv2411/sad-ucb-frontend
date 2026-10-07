import type { CicloAuditoria } from '@/api/ciclos'
import type { Evidencia } from '@/api/evidencias'
import type { ContextoEvidencia } from '@/types/domain'

/**
 * Los ciclos de negocio del proyecto con lo que tiene cada uno, para las sub-fases 3.1
 * (cuestionarios de control interno) y 3.2 (flujogramas).
 *
 * Esas dos pantallas se emparejan por `evidencia.cicloId`: el cuestionario y el flujograma de
 * "Ventas" son del mismo ciclo. Hasta el 2026-09-17 la pantalla se organizaba por archivo, con un
 * desplegable que a la vez filtraba la lista y etiquetaba lo que se subía; ahora la unidad es el
 * ciclo, así que hay que cruzar tres listas: el catálogo, los archivos de esta sub-fase y los de la
 * otra.
 */

export type EstadoCiclo = 'COMPLETO' | 'SOLO_PROPIA' | 'SOLO_AJENA' | 'VACIO'

export interface CicloConEstado {
  ciclo: CicloAuditoria
  /** Archivos de la sub-fase que se está mirando. */
  propias: Evidencia[]
  /** Los de la otra sub-fase del par, de solo lectura. */
  ajenas: Evidencia[]
  /** Las preguntas aprobadas del cuestionario de la 3.1 (B4, V48), que cuentan como su cuestionario. */
  preguntasAprobadas: number
  estado: EstadoCiclo
}

/**
 * Las preguntas aprobadas de la 3.1 por ciclo, y de qué lado del par está el cuestionario: `propias` mirando la 3.1,
 * `ajenas` mirando la 3.2.
 */
export interface PreguntasDelPar {
  lado: 'propias' | 'ajenas'
  aprobadasPorCiclo: ReadonlyMap<number, number>
}

export interface ResumenCiclos {
  ciclos: CicloConEstado[]
  /**
   * Archivos propios sin ciclo, o con uno que ya no está en el catálogo (al borrar un ciclo el
   * backend deja `ciclo_id` en null, pero la caché puede ir un paso atrás). No se pierden de vista.
   */
  sinCiclo: Evidencia[]
  completos: number
  total: number
}

/** El contexto que le corresponde a la otra sub-fase del par. */
export const CONTEXTO_PAR: Partial<Record<ContextoEvidencia, ContextoEvidencia>> = {
  CUESTIONARIO_CI: 'FLUJOGRAMA',
  FLUJOGRAMA: 'CUESTIONARIO_CI',
}

/**
 * Cruza catálogo y archivos. Tolera `undefined` en los tres para poder dibujar mientras cargan, y
 * **no toca las listas que recibe**: vienen de la caché de las consultas.
 *
 * Conserva el orden del catálogo (el backend lo ordena por nombre): reordenar acá haría que los
 * ciclos se muevan de lugar al renombrar uno.
 *
 * Desde el 2026-10-06 (decisión del autor, B4) un ciclo **tiene cuestionario** si tiene un archivo de cuestionario **o
 * al menos una pregunta aprobada** en la 3.1: las aprobadas ya son el cuestionario, revisado. Las pendientes y las
 * rechazadas no cuentan hasta que se aprueben.
 */
export function armarCiclosConEmparejamiento(
  ciclos: readonly CicloAuditoria[] | undefined,
  propias: readonly Evidencia[] | undefined,
  ajenas: readonly Evidencia[] | undefined,
  preguntas?: PreguntasDelPar,
): ResumenCiclos {
  const porCiclo = (lista: readonly Evidencia[] | undefined) => {
    const mapa = new Map<number, Evidencia[]>()
    for (const e of lista ?? []) {
      if (e.cicloId == null) continue
      const actuales = mapa.get(e.cicloId)
      if (actuales) actuales.push(e)
      else mapa.set(e.cicloId, [e])
    }
    return mapa
  }

  const propiasPorCiclo = porCiclo(propias)
  const ajenasPorCiclo = porCiclo(ajenas)
  const idsDelCatalogo = new Set((ciclos ?? []).map((c) => c.id))

  const conEstado = (ciclos ?? []).map<CicloConEstado>((ciclo) => {
    const suyas = propiasPorCiclo.get(ciclo.id) ?? []
    const delPar = ajenasPorCiclo.get(ciclo.id) ?? []
    const aprobadas = preguntas?.aprobadasPorCiclo.get(ciclo.id) ?? 0
    const enPropias = preguntas?.lado === 'propias' ? aprobadas : 0
    const enAjenas = preguntas?.lado === 'ajenas' ? aprobadas : 0
    return {
      ciclo,
      propias: suyas,
      ajenas: delPar,
      preguntasAprobadas: aprobadas,
      estado: estadoDe(suyas.length + enPropias, delPar.length + enAjenas),
    }
  })

  return {
    ciclos: conEstado,
    sinCiclo: (propias ?? []).filter((e) => e.cicloId == null || !idsDelCatalogo.has(e.cicloId)),
    completos: conEstado.filter((c) => c.estado === 'COMPLETO').length,
    total: conEstado.length,
  }
}

function estadoDe(propias: number, ajenas: number): EstadoCiclo {
  if (propias && ajenas) return 'COMPLETO'
  if (propias) return 'SOLO_PROPIA'
  if (ajenas) return 'SOLO_AJENA'
  return 'VACIO'
}

/**
 * La forma de un nombre de ciclo para compararlo: sin mayúsculas, tildes ni espacios de más (2026-10-01). Espejo de
 * `NombreComparable` del backend, que rechaza con 409 un ciclo que solo difiere en eso de otro del proyecto.
 */
export function nombreComparable(nombre: string): string {
  return nombre.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

/** El ciclo del proyecto que ya se llama igual (en ese sentido), sin contar `excepto`; `undefined` si no hay. */
export function cicloConElMismoNombre(
  ciclos: readonly CicloAuditoria[],
  nombre: string,
  excepto?: number,
): CicloAuditoria | undefined {
  const buscado = nombreComparable(nombre)
  return ciclos.find((c) => c.id !== excepto && nombreComparable(c.nombre) === buscado)
}
