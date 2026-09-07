import { describe, expect, it } from 'vitest'
import { motivoBloqueoBorrarProyecto, resumenDeLoQueSeBorra } from '@/lib/proyectos'
import type { FaseParaBorrado } from '@/lib/proyectos'

/**
 * Reglas de borrado de proyecto.
 *
 * El backend deja borrar a cualquier revisor (SUPERADMIN, GERENTE o SUPERVISOR)
 * mientras no haya fases aprobadas — verificado el 2026-09-07: un proyecto con
 * evidencias e historial se borra con 204, y uno con una fase APROBADO devuelve
 * 409. La UI es **más estricta a propósito** y solo se lo ofrece al SUPERADMIN;
 * el porqué está en `lib/proyectos.ts`.
 */
const fases = (...estados: FaseParaBorrado['estado'][]): FaseParaBorrado[] =>
  estados.map((estado) => ({ estado }))

describe('lib/proyectos', () => {
  describe('motivoBloqueoBorrarProyecto', () => {
    it('deja borrar a un SUPERADMIN si no hay fases aprobadas', () => {
      expect(motivoBloqueoBorrarProyecto(true, fases(null, 'PREPARADO', 'OBSERVADO'))).toBeNull()
    })

    /**
     * La restricción a SUPERADMIN es de la UI, no del servidor: los roles de
     * proyecto los tienen estudiantes, y el guard del backend solo protege el
     * trabajo *aprobado*. Un equipo con ocho fases preparadas y ninguna
     * aprobada podría perderlo entero por un clic de su propio gerente.
     */
    it('no se lo ofrece a quien no es SUPERADMIN, aunque el backend se lo permitiría', () => {
      expect(motivoBloqueoBorrarProyecto(false, fases(null, null))).toMatch(/administrador/i)
    })

    /** Espejo del 409 del backend, para no hacer viajar al usuario en vano. */
    it('bloquea si alguna fase está aprobada', () => {
      expect(motivoBloqueoBorrarProyecto(true, fases('PREPARADO', 'APROBADO'))).toMatch(
        /fases aprobadas/i,
      )
    })

    /**
     * Mientras el índice carga NO se puede afirmar que no haya aprobadas. Se
     * bloquea por precaución: asumir lo permisivo abriría una ventana en la que
     * el botón está activo justo antes de saber si debía estarlo.
     */
    it('bloquea mientras el índice de fases todavía no cargó', () => {
      expect(motivoBloqueoBorrarProyecto(true, undefined)).toBeDefined()
      expect(motivoBloqueoBorrarProyecto(true, undefined)).not.toBeNull()
    })

    /** Un proyecto recién creado (las 11 en null) es justo el caso legítimo. */
    it('deja borrar un proyecto sin nada trabajado', () => {
      expect(motivoBloqueoBorrarProyecto(true, fases(null, null, null))).toBeNull()
    })
  })

  describe('resumenDeLoQueSeBorra', () => {
    /** Decirlo con números pesa más que un "esta acción no se puede deshacer". */
    it('cuenta solo las sub-fases con contenido cargado', () => {
      expect(resumenDeLoQueSeBorra(fases(null, 'PREPARADO', 'OBSERVADO', null))).toMatch(
        /2 sub-fases/,
      )
    })

    it('usa singular cuando es una sola', () => {
      expect(resumenDeLoQueSeBorra(fases(null, 'PREPARADO'))).toMatch(/1 sub-fase\b/)
    })

    it('avisa cuando no hay nada trabajado', () => {
      expect(resumenDeLoQueSeBorra(fases(null, null))).toMatch(/no tiene ninguna/i)
      expect(resumenDeLoQueSeBorra(undefined)).toMatch(/no tiene ninguna/i)
    })
  })
})
