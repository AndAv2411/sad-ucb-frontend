import { describe, expect, it } from 'vitest'
import {
  motivoBloqueoBorrarProyecto,
  motivoBloqueoCambiarRol,
  motivoRolDejariaSinCobertura,
  resumenDeLoQueSeBorra,
} from '@/lib/proyectos'
import type { FaseParaBorrado } from '@/lib/proyectos'

/**
 * Reglas de borrado de proyecto.
 *
 * El backend deja borrar a cualquier revisor (ADMINISTRADOR, GERENTE o SUPERVISOR)
 * mientras no haya fases aprobadas — verificado el 2026-09-07: un proyecto con
 * evidencias e historial se borra con 204, y uno con una fase APROBADO devuelve
 * 409. La UI es **más estricta a propósito** y solo se lo ofrece al ADMINISTRADOR;
 * el porqué está en `lib/proyectos.ts`.
 */
const fases = (...estados: FaseParaBorrado['estado'][]): FaseParaBorrado[] =>
  estados.map((estado) => ({ estado }))

describe('lib/proyectos', () => {
  describe('motivoBloqueoBorrarProyecto', () => {
    it('deja borrar a un ADMINISTRADOR si no hay fases aprobadas', () => {
      expect(motivoBloqueoBorrarProyecto(true, fases(null, 'PREPARADO', 'OBSERVADO'))).toBeNull()
    })

    /**
     * La restricción a ADMINISTRADOR es de la UI, no del servidor: los roles de
     * proyecto los tienen estudiantes, y el guard del backend solo protege el
     * trabajo *aprobado*. Un equipo con ocho fases preparadas y ninguna
     * aprobada podría perderlo entero por un clic de su propio gerente.
     */
    it('no se lo ofrece a quien no es ADMINISTRADOR, aunque el backend se lo permitiría', () => {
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

  describe('motivoBloqueoCambiarRol', () => {
    /**
     * El caso que motiva la guarda entera. El backend solo pide `esMiembro`
     * para `PUT /proyectos/{id}/miembros/{usuarioId}`, así que sin esto un
     * estudiante se asciende a gerente y aprueba su propio trabajo.
     */
    it('ningún miembro se cambia el rol a sí mismo, ni siquiera un GERENTE', () => {
      expect(motivoBloqueoCambiarRol('JUNIOR', true)).toMatch(/a ti mismo/i)
      expect(motivoBloqueoCambiarRol('GERENTE', true)).toMatch(/a ti mismo/i)
    })

    /**
     * Un supervisor y un gerente son el mismo grupo (`esRevisor`) para el
     * backend, así que acá tampoco se los distingue.
     */
    it('un SUPERVISOR puede cambiarle el rol a un GERENTE', () => {
      expect(motivoBloqueoCambiarRol('SUPERVISOR', false)).toBeNull()
    })

    it('un operativo no reparte roles', () => {
      expect(motivoBloqueoCambiarRol('JUNIOR', false)).toMatch(/revisor/i)
      expect(motivoBloqueoCambiarRol('SENIOR', false)).toMatch(/revisor/i)
    })

    it('un revisor sí, sobre otra persona', () => {
      expect(motivoBloqueoCambiarRol('GERENTE', false)).toBeNull()
      expect(motivoBloqueoCambiarRol('SUPERVISOR', false)).toBeNull()
    })

    it('quien no es miembro tampoco', () => {
      expect(motivoBloqueoCambiarRol(null, false)).toMatch(/revisor/i)
    })

    /**
     * Hasta el 2026-09-20 el ADMINISTRADOR podía repartir roles sin ser miembro,
     * por su pase libre sobre cualquier proyecto. Con la separación de funciones
     * ese pase quedó en solo lectura y el backend responde 403 a este PUT, así
     * que el helper ya no lo distingue de cualquier otro no miembro: armar el
     * equipo es del equipo.
     */
    it('el ADMINISTRADOR que no es miembro tampoco reparte roles', () => {
      expect(motivoBloqueoCambiarRol(null, false)).toMatch(/revisor/i)
    })

    /**
     * La regla del propio rol **no exceptúa a nadie**: el backend responde 409
     * igual a cualquiera (verificado el 2026-09-08 con un ADMINISTRADOR que
     * además era miembro del proyecto). Se comprueba también sin rol de
     * proyecto, que es el caso de quien solo administra el sistema.
     */
    it('nadie se cambia el rol a sí mismo, tenga el rol de sistema que tenga', () => {
      expect(motivoBloqueoCambiarRol('GERENTE', true)).toMatch(/a ti mismo/i)
      expect(motivoBloqueoCambiarRol(null, true)).toMatch(/a ti mismo/i)
    })
  })

  describe('motivoRolDejariaSinCobertura', () => {
    /** Espeja el `validarBalanceMinimo` del backend, que responde 409. */
    it('no deja degradar al único revisor', () => {
      expect(motivoRolDejariaSinCobertura('GERENTE', 'JUNIOR', ['SENIOR'])).toMatch(/único revisor/i)
    })

    it('no deja ascender al único operativo', () => {
      expect(motivoRolDejariaSinCobertura('JUNIOR', 'GERENTE', ['SUPERVISOR'])).toMatch(
        /único operativo/i,
      )
    })

    it('deja hacerlo si otro cubre el grupo que se vacía', () => {
      expect(motivoRolDejariaSinCobertura('GERENTE', 'JUNIOR', ['SUPERVISOR', 'SENIOR'])).toBeNull()
      expect(motivoRolDejariaSinCobertura('JUNIOR', 'GERENTE', ['SENIOR'])).toBeNull()
    })

    /** Moverse dentro del mismo grupo no cambia la cobertura de nadie. */
    it('permite cambiar de rol dentro del mismo grupo aunque sea el único', () => {
      expect(motivoRolDejariaSinCobertura('GERENTE', 'SUPERVISOR', ['JUNIOR'])).toBeNull()
      expect(motivoRolDejariaSinCobertura('JUNIOR', 'SENIOR', ['GERENTE'])).toBeNull()
    })

    it('el rol que ya tiene nunca se marca como inviable', () => {
      expect(motivoRolDejariaSinCobertura('GERENTE', 'GERENTE', [])).toBeNull()
    })
  })
})
