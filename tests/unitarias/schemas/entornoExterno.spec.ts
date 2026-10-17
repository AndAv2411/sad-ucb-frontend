import { describe, expect, it } from 'vitest'
import { entornoExternoSchema } from '@/schemas/entornoExterno'

/**
 * Validación del contenido de la sub-fase 1.1 — Entorno externo (Figura 21).
 *
 * Es deliberadamente permisivo: el backend no marca ningún campo de texto como
 * obligatorio. Tiene sentido en el flujo real de trabajo — el operativo va
 * llenando la fase de a poco y la manda a revisión cuando cree que está lista;
 * si falta algo, el revisor la observa. La validación fuerte la hace una
 * persona, no el formulario.
 */
const vacio = {
  sectorEconomico: '',
  marcoRegulatorio: '',
  marcoNormativo: '',
  factoresEconomicosActuales: '',
  objetivosEstrategias: '',
  competidores: [],
}

describe('schemas/entornoExterno', () => {
  /** Guardar a medias tiene que funcionar: es el modo normal de trabajar. */
  it('acepta el formulario completamente vacío (los textos son opcionales)', () => {
    expect(entornoExternoSchema.safeParse(vacio).success).toBe(true)
  })

  it('recorta espacios de los campos de texto', () => {
    const r = entornoExternoSchema.safeParse({ ...vacio, sectorEconomico: '  Minería  ' })
    expect(r.success && r.data.sectorEconomico).toBe('Minería')
  })

  /**
   * El marco regulatorio (leyes y entes que rigen a la entidad) y el normativo
   * (normas contables y de auditoría) son campos distintos desde el 2026-09-19.
   * Los valores son distintos a propósito: con el mismo texto en los dos, un
   * copy-paste que dejara ambas claves apuntando al mismo campo pasaría igual.
   */
  it('mantiene separados el marco regulatorio y el normativo', () => {
    const r = entornoExternoSchema.safeParse({
      ...vacio,
      marcoRegulatorio: 'Ley 393 y circulares de ASFI',
      marcoNormativo: 'NIIF para las PYMES; auditoría bajo NIA',
      objetivosEstrategias: 'Crecer en cartera PYME',
    })
    expect(r.success && r.data.marcoRegulatorio).toBe('Ley 393 y circulares de ASFI')
    expect(r.success && r.data.marcoNormativo).toBe('NIIF para las PYMES; auditoría bajo NIA')
    expect(r.success && r.data.objetivosEstrategias).toBe('Crecer en cartera PYME')
  })

  /**
   * La única regla dura, y es la del backend (`@NotBlank`): una fila de
   * competidor que existe tiene que tener razón social. No agregar competidores
   * está bien; agregar uno en blanco, no.
   *
   * Se verifica el `path` completo porque de él depende que el error se pinte
   * debajo de la fila correcta cuando hay varios competidores cargados.
   */
  it('exige la razón social de un competidor que sí está en la lista', () => {
    const r = entornoExternoSchema.safeParse({
      ...vacio,
      competidores: [{ razonSocial: '   ', orden: 1 }],
    })
    expect(r.success).toBe(false)
    expect(r.success === false && r.error.issues[0]?.path).toEqual([
      'competidores',
      0,
      'razonSocial',
    ])
  })

  /**
   * La lista se guarda por REEMPLAZO COMPLETO (no hay CRUD por competidor: el
   * backend borra e inserta todo de nuevo), y el `orden` se deriva de la
   * posición en la lista. Por eso importa que acepte varios y los conserve.
   */
  it('acepta varios competidores con su orden', () => {
    const r = entornoExternoSchema.safeParse({
      ...vacio,
      competidores: [
        { razonSocial: 'Competidor A', orden: 1 },
        { razonSocial: 'Competidor B', orden: 2 },
      ],
    })
    expect(r.success && r.data.competidores).toHaveLength(2)
  })
})
