import { describe, expect, it } from 'vitest'
import { CAMPOS_HALLAZGO, hallazgoSchema } from '@/schemas/hallazgo'

const vacio = { condicion: '', criterio: '', causa: '', efecto: '', recomendacion: '' }

describe('schemas/hallazgo', () => {
  /**
   * El backend acepta `POST {}` y crea un hallazgo con los cinco campos en
   * `null`. Esta es la única guarda contra llenar la tabla compartida de filas
   * en blanco, así que si se cae este test, se cae la protección.
   */
  it('rechaza el hallazgo completamente vacío', () => {
    const r = hallazgoSchema.safeParse(vacio)
    expect(r.success).toBe(false)
    expect(r.error!.issues[0]!.path).toEqual(['condicion'])
  })

  it('rechaza también el que solo tiene espacios', () => {
    expect(hallazgoSchema.safeParse({ ...vacio, condicion: '   ' }).success).toBe(false)
  })

  it('acepta que se llene uno solo, cualquiera de los cinco', () => {
    for (const campo of CAMPOS_HALLAZGO) {
      const r = hallazgoSchema.safeParse({ ...vacio, [campo.clave]: 'algo' })
      expect(r.success, `debería aceptar solo ${campo.clave}`).toBe(true)
    }
  })

  /** Guardar `""` haría que la fila se vea llena en la lista sin decir nada. */
  it('convierte los campos vacíos en null, no en cadena vacía', () => {
    const r = hallazgoSchema.safeParse({ ...vacio, condicion: 'Faltan conciliaciones' })
    expect(r.success).toBe(true)
    expect(r.data).toEqual({
      condicion: 'Faltan conciliaciones',
      criterio: null,
      causa: null,
      efecto: null,
      recomendacion: null,
    })
  })

  it('recorta los espacios de los extremos', () => {
    const r = hallazgoSchema.safeParse({ ...vacio, criterio: '  NIA 500  ' })
    expect(r.data!.criterio).toBe('NIA 500')
  })

  it('corta en 5000 caracteres', () => {
    const r = hallazgoSchema.safeParse({ ...vacio, efecto: 'x'.repeat(5001) })
    expect(r.success).toBe(false)
  })

  it('el catálogo de campos cubre exactamente las claves del esquema', () => {
    const r = hallazgoSchema.safeParse({ ...vacio, causa: 'x' })
    expect(CAMPOS_HALLAZGO.map((c) => c.clave).sort()).toEqual(Object.keys(r.data!).sort())
  })
})
