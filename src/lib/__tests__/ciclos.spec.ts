import { describe, expect, it } from 'vitest'
import {
  armarCiclosConEmparejamiento,
  cicloConElMismoNombre,
  CONTEXTO_PAR,
  nombreComparable,
} from '@/lib/ciclos'
import type { CicloAuditoria } from '@/api/ciclos'
import type { Evidencia } from '@/api/evidencias'
import type { ContextoEvidencia } from '@/types/domain'

/** Las sub-fases 3.1 y 3.2 organizadas por ciclo (2026-09-17). */
const ciclo = (id: number, nombre: string): CicloAuditoria => ({
  id,
  proyectoId: 7,
  nombre,
  descripcion: null,
  creadoEn: '2026-09-01T10:00:00Z',
})

const archivo = (id: number, cicloId: number | null, contexto: ContextoEvidencia): Evidencia => ({
  id,
  proyectoId: 7,
  faseId: 70,
  cicloId,
  contexto,
  nombreArchivo: `archivo-${id}.pdf`,
  descripcion: null,
  tipoMime: 'application/pdf',
  tamanoBytes: 1024,
  subidoPor: 3,
  subidoEn: '2026-09-02T10:00:00Z',
  version: 1,
  anteriorId: null,
  reemplazadaEn: null,
})

const VENTAS = ciclo(1, 'Ventas')
const COMPRAS = ciclo(2, 'Compras')

describe('armarCiclosConEmparejamiento', () => {
  it('sin ciclos no hay nada que mostrar, pero los archivos sueltos no se pierden', () => {
    const r = armarCiclosConEmparejamiento([], [archivo(1, null, 'CUESTIONARIO_CI')], [])
    expect(r.total).toBe(0)
    expect(r.ciclos).toEqual([])
    expect(r.sinCiclo).toHaveLength(1)
  })

  it('un ciclo con archivo de las dos sub-fases está completo', () => {
    const r = armarCiclosConEmparejamiento(
      [VENTAS],
      [archivo(1, 1, 'CUESTIONARIO_CI')],
      [archivo(2, 1, 'FLUJOGRAMA')],
    )
    expect(r.ciclos[0]!.estado).toBe('COMPLETO')
    expect(r.completos).toBe(1)
  })

  it('con solo el archivo propio, falta el de la otra sub-fase', () => {
    const r = armarCiclosConEmparejamiento([VENTAS], [archivo(1, 1, 'CUESTIONARIO_CI')], [])
    expect(r.ciclos[0]!.estado).toBe('SOLO_PROPIA')
    expect(r.completos).toBe(0)
  })

  /** El caso que motiva la pantalla: el flujograma está y el cuestionario no. */
  it('con solo el archivo de la otra sub-fase, el trabajo pendiente es el de acá', () => {
    const r = armarCiclosConEmparejamiento([VENTAS], [], [archivo(2, 1, 'FLUJOGRAMA')])
    expect(r.ciclos[0]!.estado).toBe('SOLO_AJENA')
  })

  it('un ciclo recién creado está vacío', () => {
    const r = armarCiclosConEmparejamiento([VENTAS], [], [])
    expect(r.ciclos[0]!.estado).toBe('VACIO')
  })

  it('varios archivos en un ciclo se listan todos y el ciclo cuenta una vez', () => {
    const r = armarCiclosConEmparejamiento(
      [VENTAS],
      [archivo(1, 1, 'CUESTIONARIO_CI'), archivo(2, 1, 'CUESTIONARIO_CI')],
      [archivo(3, 1, 'FLUJOGRAMA')],
    )
    expect(r.ciclos[0]!.propias).toHaveLength(2)
    expect(r.completos).toBe(1)
  })

  it('los archivos sin ciclo quedan aparte, nunca dentro de uno', () => {
    const r = armarCiclosConEmparejamiento(
      [VENTAS],
      [archivo(1, null, 'CUESTIONARIO_CI'), archivo(2, 1, 'CUESTIONARIO_CI')],
      [],
    )
    expect(r.ciclos[0]!.propias).toHaveLength(1)
    expect(r.sinCiclo.map((e) => e.id)).toEqual([1])
  })

  /** Defensivo: tras borrar un ciclo la caché puede traer archivos apuntando a uno que ya no está. */
  it('un ciclo que ya no está en el catálogo no esconde sus archivos', () => {
    const r = armarCiclosConEmparejamiento([VENTAS], [archivo(9, 99, 'CUESTIONARIO_CI')], [])
    expect(r.sinCiclo.map((e) => e.id)).toEqual([9])
  })

  it('conserva el orden del catálogo', () => {
    const r = armarCiclosConEmparejamiento([VENTAS, COMPRAS], [], [])
    expect(r.ciclos.map((c) => c.ciclo.nombre)).toEqual(['Ventas', 'Compras'])
  })

  it('no toca las listas que recibe (vienen de la caché de queries)', () => {
    const propias = [archivo(1, 1, 'CUESTIONARIO_CI')]
    const copia = JSON.parse(JSON.stringify(propias))
    armarCiclosConEmparejamiento([VENTAS], propias, [])
    expect(propias).toEqual(copia)
  })

  it('tolera que las tres listas todavía no hayan cargado', () => {
    const r = armarCiclosConEmparejamiento(undefined, undefined, undefined)
    expect(r).toMatchObject({ total: 0, completos: 0, sinCiclo: [] })
  })
})

describe('CONTEXTO_PAR', () => {
  it('empareja cuestionarios con flujogramas en los dos sentidos', () => {
    expect(CONTEXTO_PAR.CUESTIONARIO_CI).toBe('FLUJOGRAMA')
    expect(CONTEXTO_PAR.FLUJOGRAMA).toBe('CUESTIONARIO_CI')
  })
})

/** «Compras», «compras » y «Cómpras» son el mismo ciclo (2026-10-01), igual que en el backend. */
describe('nombres de ciclo', () => {
  it('compara sin mayúsculas, tildes ni espacios de más', () => {
    expect(nombreComparable('  Cómpras   y  Págos ')).toBe('compras y pagos')
    expect(nombreComparable('Nómina')).toBe(nombreComparable('NOMINA'))
  })

  const ciclos = [
    { id: 1, proyectoId: 9, nombre: 'Compras', descripcion: null },
    { id: 2, proyectoId: 9, nombre: 'Ventas', descripcion: null },
  ] as CicloAuditoria[]

  it('encuentra el ciclo que ya se llama igual, y lo devuelve tal como está escrito', () => {
    expect(cicloConElMismoNombre(ciclos, 'cómpras ')?.nombre).toBe('Compras')
    expect(cicloConElMismoNombre(ciclos, 'Inventarios')).toBeUndefined()
  })

  it('renombrar un ciclo a una variante de sí mismo no choca consigo', () => {
    expect(cicloConElMismoNombre(ciclos, 'COMPRAS', 1)).toBeUndefined()
    expect(cicloConElMismoNombre(ciclos, 'compras', 2)?.id).toBe(1)
  })
})

/** Desde el 2026-10-06 (decisión del autor, B4): las preguntas aprobadas de la 3.1 cuentan como el cuestionario del ciclo. */
describe('armarCiclosConEmparejamiento · preguntas aprobadas', () => {
  const aprobadas = (n: number) => new Map([[1, n]])

  it('en la 3.1, con preguntas aprobadas y el flujograma, el ciclo está completo aunque no haya archivo', () => {
    const r = armarCiclosConEmparejamiento([VENTAS], [], [archivo(2, 1, 'FLUJOGRAMA')], {
      lado: 'propias',
      aprobadasPorCiclo: aprobadas(3),
    })
    expect(r.ciclos[0]!.estado).toBe('COMPLETO')
    expect(r.ciclos[0]!.preguntasAprobadas).toBe(3)
    expect(r.completos).toBe(1)
  })

  it('en la 3.2, las aprobadas de la 3.1 son el cuestionario del otro lado', () => {
    const conFlujograma = armarCiclosConEmparejamiento([VENTAS], [archivo(2, 1, 'FLUJOGRAMA')], [], {
      lado: 'ajenas',
      aprobadasPorCiclo: aprobadas(2),
    })
    expect(conFlujograma.ciclos[0]!.estado).toBe('COMPLETO')
    const sinFlujograma = armarCiclosConEmparejamiento([VENTAS], [], [], { lado: 'ajenas', aprobadasPorCiclo: aprobadas(2) })
    expect(sinFlujograma.ciclos[0]!.estado).toBe('SOLO_AJENA')
  })

  it('sin aprobadas (pendientes o rechazadas no se cuentan), el ciclo sigue como antes', () => {
    const r = armarCiclosConEmparejamiento([VENTAS, COMPRAS], [], [archivo(2, 1, 'FLUJOGRAMA')], {
      lado: 'propias',
      aprobadasPorCiclo: new Map(),
    })
    expect(r.ciclos[0]!.estado).toBe('SOLO_AJENA')
    expect(r.ciclos[1]!.estado).toBe('VACIO')
    expect(r.ciclos[1]!.preguntasAprobadas).toBe(0)
  })
})
