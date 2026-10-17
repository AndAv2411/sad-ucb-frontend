import { describe, expect, it } from 'vitest'
import {
  etiquetasEquipo,
  etiquetasMiembros,
  fueraDeLasListas,
  gruposResponsables,
} from '@/lib/responsables'

/**
 * El responsable de un procedimiento de 5.3 (2026-09-29): el equipo de 2.1 primero —puede incluir gente sin cuenta
 * en el sistema—, después los miembros del proyecto, y guardado como texto.
 */
const EQUIPO = etiquetasEquipo([
  { nombre: 'Luis Quispe', cargo: 'Auditor junior', responsabilidad: null, orden: 1 },
  { nombre: ' María Rojas ', cargo: null, responsabilidad: null, orden: 2 },
  { nombre: '   ', cargo: 'Sin nombre', responsabilidad: null, orden: 3 },
])
const MIEMBROS = etiquetasMiembros([
  { usuarioId: 1, nombre: 'Ana Pérez', email: 'a@ucb.edu.bo', rol: 'SENIOR' },
  { usuarioId: 2, nombre: 'Luis Quispe', email: 'l@ucb.edu.bo', rol: 'JUNIOR' },
])

describe('responsables de 5.3', () => {
  it('del equipo de 2.1 arma "Nombre · Cargo", o solo el nombre, y salta las filas sin nombre', () => {
    expect(EQUIPO).toEqual(['Luis Quispe · Auditor junior', 'María Rojas'])
  })

  it('de los miembros arma "Nombre · Rol"', () => {
    expect(MIEMBROS).toEqual(['Ana Pérez · Senior', 'Luis Quispe · Junior'])
  })

  it('el equipo de 2.1 va primero y los miembros después', () => {
    const grupos = gruposResponsables(EQUIPO, MIEMBROS, null)
    expect(grupos.map((g) => g.grupo)).toEqual(['Equipo del encargo (2.1)', 'Miembros del proyecto'])
    expect(grupos[0]!.opciones.map((o) => o.valor)).toEqual(EQUIPO)
  })

  it('sin equipo en 2.1, quedan solo los miembros', () => {
    expect(gruposResponsables([], MIEMBROS, null).map((g) => g.grupo)).toEqual(['Miembros del proyecto'])
  })

  it('un miembro con la misma etiqueta que alguien de 2.1 no se repite', () => {
    const grupos = gruposResponsables(['Ana Pérez · Senior'], MIEMBROS, null)
    expect(grupos[1]!.opciones.map((o) => o.valor)).toEqual(['Luis Quispe · Junior'])
  })

  /** Si no, al editar un procedimiento cuyo responsable se renombró en 2.1, el selector lo borraría sin avisar. */
  it('conserva el responsable que se está editando aunque ya no figure en ninguna lista', () => {
    const grupos = gruposResponsables(EQUIPO, MIEMBROS, 'Pedro Mamani · Senior')
    expect(grupos[grupos.length - 1]).toEqual({
      grupo: 'Asignado antes',
      opciones: [{ valor: 'Pedro Mamani · Senior', etiqueta: 'Pedro Mamani · Senior' }],
    })
    expect(gruposResponsables(EQUIPO, MIEMBROS, 'María Rojas')).toHaveLength(2)
  })

  it('reconoce lo que ya no figura en ninguna lista', () => {
    expect(fueraDeLasListas('Pedro Mamani · Senior', EQUIPO, MIEMBROS)).toBe(true)
    expect(fueraDeLasListas('Luis Quispe · Auditor junior', EQUIPO, MIEMBROS)).toBe(false)
    expect(fueraDeLasListas('Ana Pérez · Senior', EQUIPO, MIEMBROS)).toBe(false)
    expect(fueraDeLasListas(null, EQUIPO, MIEMBROS)).toBe(false)
  })
})
