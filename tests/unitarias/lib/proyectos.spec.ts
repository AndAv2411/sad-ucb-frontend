import { describe, expect, it } from 'vitest'
import {
  avisosDelEquipo,
  avisosDelEquipoConRotulo,
  tramosDeAvance,
  faltantesDelEquipo,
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
      expect(motivoBloqueoCambiarRol('JUNIOR', false)).toMatch(/socio, un gerente o un supervisor/i)
      expect(motivoBloqueoCambiarRol('SENIOR', false)).toMatch(/socio, un gerente o un supervisor/i)
    })

    it('un revisor sí, sobre otra persona', () => {
      expect(motivoBloqueoCambiarRol('GERENTE', false)).toBeNull()
      expect(motivoBloqueoCambiarRol('SUPERVISOR', false)).toBeNull()
      // El socio también reparte roles (2026-09-30).
      expect(motivoBloqueoCambiarRol('SOCIO', false)).toBeNull()
    })

    it('quien no es miembro tampoco', () => {
      expect(motivoBloqueoCambiarRol(null, false)).toMatch(/socio, un gerente o un supervisor/i)
    })

    /**
     * Hasta el 2026-09-20 el ADMINISTRADOR podía repartir roles sin ser miembro,
     * por su pase libre sobre cualquier proyecto. Con la separación de funciones
     * ese pase quedó en solo lectura y el backend responde 403 a este PUT, así
     * que el helper ya no lo distingue de cualquier otro no miembro: armar el
     * equipo es del equipo.
     */
    it('el ADMINISTRADOR que no es miembro tampoco reparte roles', () => {
      expect(motivoBloqueoCambiarRol(null, false)).toMatch(/socio, un gerente o un supervisor/i)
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
    it('no deja degradar al único que puede revisar', () => {
      expect(motivoRolDejariaSinCobertura('GERENTE', 'JUNIOR', ['SENIOR'])).toMatch(/nadie podría revisarlas/i)
      // Desde el 2026-09-30 el socio también revisa: si es el único que puede, tampoco se lo degrada…
      expect(motivoRolDejariaSinCobertura('SOCIO', 'SENIOR', ['JUNIOR'])).toMatch(/nadie podría revisarlas/i)
    })

    it('el socio cubre la revisión: con uno en el equipo, el gerente puede dejar de serlo', () => {
      // …y si hay un socio, el único gerente puede pasar a otro rol, o el gerente pasar a socio.
      expect(motivoRolDejariaSinCobertura('GERENTE', 'JUNIOR', ['SOCIO', 'SENIOR'])).toBeNull()
      expect(motivoRolDejariaSinCobertura('GERENTE', 'SOCIO', ['SENIOR'])).toBeNull()
    })

    /** Desde el 2026-09-30 cualquier miembro elabora: quedarse sin operativos ya no traba nada. */
    it('deja ascender al único operativo', () => {
      expect(motivoRolDejariaSinCobertura('JUNIOR', 'GERENTE', ['SUPERVISOR'])).toBeNull()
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

describe('avisos del equipo (2026-09-30)', () => {
  it('sin gerente, supervisor ni socio nadie revisa, y sin socio nadie aprueba', () => {
    expect(faltantesDelEquipo(['SENIOR'])).toEqual({ faltaSocio: true, faltaRevisor: true })
    expect(faltantesDelEquipo(['SOCIO', 'SUPERVISOR'])).toEqual({
      faltaSocio: false,
      faltaRevisor: false,
    })
    expect(avisosDelEquipo({ faltaSocio: true, faltaRevisor: true })).toEqual([
      'No tiene gerente, supervisor ni socio: nadie puede revisar sus sub-fases.',
      'No tiene socio: nadie puede aprobar sus sub-fases.',
    ])
    expect(avisosDelEquipo({ faltaSocio: false, faltaRevisor: false })).toEqual([])
  })

  // Desde que el socio revisa (2026-09-30): sin gerente ni supervisor no se traba nada, pero se avisa igual, porque las
  // dos firmas quedan a nombre del socio.
  it('sin gerente ni supervisor pero con socio, avisa que el socio revisa y aprueba', () => {
    expect(avisosDelEquipo({ faltaSocio: false, faltaRevisor: true })).toEqual([
      'No tiene gerente ni supervisor: el socio tendrá que revisar y también aprobar sus sub-fases.',
    ])
  })

  /** En el listado va el rótulo corto, con la frase entera a mano (2026-10-02). */
  it('cada aviso trae un rótulo corto para el listado', () => {
    expect(avisosDelEquipoConRotulo({ faltaSocio: true, faltaRevisor: true }).map((a) => a.rotulo)).toEqual([
      'Sin revisor',
      'Sin socio',
    ])
    expect(avisosDelEquipoConRotulo({ faltaSocio: false, faltaRevisor: true })).toEqual([
      {
        rotulo: 'Sin gerente ni supervisor',
        aviso: 'No tiene gerente ni supervisor: el socio tendrá que revisar y también aprobar sus sub-fases.',
      },
    ])
    expect(avisosDelEquipoConRotulo({ faltaSocio: false, faltaRevisor: false })).toEqual([])
  })
})

/** El anillo de avance del detalle del proyecto (2026-10-02). */
describe('tramosDeAvance', () => {
  it('cuenta por estado, de lo más avanzado a lo que falta empezar, sin los vacíos', () => {
    const fases = [
      { estado: null },
      { estado: 'APROBADO' as const },
      { estado: 'EN_PROCESO' as const },
      { estado: null },
      { estado: 'OBSERVADO' as const },
    ]
    expect(tramosDeAvance(fases)).toEqual([
      { estado: 'APROBADO', etiqueta: 'Aprobado', cantidad: 1 },
      { estado: 'OBSERVADO', etiqueta: 'Observado', cantidad: 1 },
      { estado: 'EN_PROCESO', etiqueta: 'En proceso', cantidad: 1 },
      { estado: null, etiqueta: 'Por iniciar', cantidad: 2 },
    ])
    expect(tramosDeAvance([])).toEqual([])
  })
})

describe('estadoIndependencia (V71)', () => {
  it('pendiente, declarada o con una situación informada, en palabras y con ícono', async () => {
    const { estadoIndependencia } = await import('@/lib/proyectos')
    expect(estadoIndependencia({ independenciaDeclaradaEn: null })).toEqual({
      texto: 'Independencia pendiente',
      icono: 'pi pi-clock',
    })
    expect(estadoIndependencia({ independenciaDeclaradaEn: '2026-11-07T10:00:00Z', independenciaConSituacion: false }).texto).toBe(
      'Independencia declarada',
    )
    expect(estadoIndependencia({ independenciaDeclaradaEn: '2026-11-07T10:00:00Z', independenciaConSituacion: true }).texto).toBe(
      'Informó una situación',
    )
    // Un miembro sin los campos (respuesta de antes de V71) cuenta como pendiente.
    expect(estadoIndependencia({}).texto).toBe('Independencia pendiente')
  })
})
