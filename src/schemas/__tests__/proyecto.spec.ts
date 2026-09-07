import { describe, expect, it } from 'vitest'
import { MONEDAS, ROLES_PROYECTO, proyectoSchema } from '@/schemas/proyecto'
import { ROLES_OPERATIVO, ROLES_REVISOR } from '@/types/domain'

/**
 * Validación del formulario de alta de proyecto (Figura 16).
 *
 * El esquema es espejo del `ProyectoCreateRequest` del backend: los límites de
 * longitud, los enums y la regla de fechas son los mismos. Si el backend los
 * cambia y esto no, el usuario llena el formulario entero y recién ahí recibe
 * un 400.
 *
 * Las fechas se manejan como `Date` (lo que devuelve el DatePicker) y se
 * serializan a "YYYY-MM-DD" recién al enviar.
 */
const base = {
  nombre: 'Auditoría 2026',
  razonSocial: 'Empresa S.A.',
  fechaInicio: new Date(2026, 0, 1),
  fechaFin: new Date(2026, 5, 30),
  horasPresupuestadas: 120,
  moneda: 'BOB',
  periodo: '2026-2',
  rolCreador: 'GERENTE',
}

function errorDe(data: unknown, campo: string): string | undefined {
  const r = proyectoSchema.safeParse(data)
  if (r.success) return undefined
  return r.error.issues.find((i) => i.path[0] === campo)?.message
}

describe('schemas/proyecto', () => {
  it('acepta un proyecto válido', () => {
    expect(proyectoSchema.safeParse(base).success).toBe(true)
  })

  /**
   * El período (la cohorte) es obligatorio y con formato canónico `AAAA-N`.
   * El backend lo valida con un `@Pattern` y un `CHECK` de columna, y rechaza
   * todo lo demás con un 400 — hasta un espacio al final. Acá es una red: la
   * UI lo arma con dos selectores, así que el usuario no puede escribirlo mal.
   */
  it('exige un período con formato AAAA-N', () => {
    for (const malo of ['2026-I', '1/2026', '2026-3', '26-1', '2026-1 ', '']) {
      expect(errorDe({ ...base, periodo: malo }, 'periodo')).toBeDefined()
    }
    for (const bueno of ['2026-1', '2026-2', '2025-1']) {
      expect(proyectoSchema.safeParse({ ...base, periodo: bueno }).success).toBe(true)
    }
  })

  /** Los dos identificadores del encargo: cómo se llama y a quién se audita. */
  it('exige nombre y razón social', () => {
    expect(errorDe({ ...base, nombre: '   ' }, 'nombre')).toBeDefined()
    expect(errorDe({ ...base, razonSocial: '' }, 'razonSocial')).toBeDefined()
  })

  /** 200 es el `@Size(max=200)` del backend; se comprueba que 200 exactos pasen. */
  it('respeta el límite de 200 caracteres del backend', () => {
    const largo = 'a'.repeat(201)
    expect(errorDe({ ...base, nombre: largo }, 'nombre')).toMatch(/200/)
    expect(proyectoSchema.safeParse({ ...base, nombre: 'a'.repeat(200) }).success).toBe(true)
  })

  /** Ambas son obligatorias en el backend: sin ellas el proyecto no tiene período. */
  it('exige ambas fechas', () => {
    expect(errorDe({ ...base, fechaInicio: null }, 'fechaInicio')).toBeDefined()
    expect(errorDe({ ...base, fechaFin: null }, 'fechaFin')).toBeDefined()
  })

  /**
   * El backend responde 400 ante `fechaFin < fechaInicio`. Validarlo acá evita
   * ese viaje, y además el error se muestra sobre el campo "Fecha de fin" (por
   * el `path` del `.refine`) en vez de como un toast suelto.
   */
  it('rechaza una fecha de fin anterior a la de inicio', () => {
    const r = errorDe(
      { ...base, fechaInicio: new Date(2026, 5, 30), fechaFin: new Date(2026, 0, 1) },
      'fechaFin',
    )
    expect(r).toMatch(/anterior/)
  })

  /** Borde de la regla anterior: un encargo de un solo día es legítimo, no un error. */
  it('acepta que inicio y fin sean el mismo día', () => {
    const dia = new Date(2026, 2, 15)
    expect(proyectoSchema.safeParse({ ...base, fechaInicio: dia, fechaFin: dia }).success).toBe(
      true,
    )
  })

  /** Las horas no están en la lista de campos requeridos del backend; el signo sí importa. */
  it('acepta horas nulas (el campo es opcional) pero no negativas', () => {
    expect(proyectoSchema.safeParse({ ...base, horasPresupuestadas: null }).success).toBe(true)
    expect(errorDe({ ...base, horasPresupuestadas: -1 }, 'horasPresupuestadas')).toBeDefined()
  })

  /** El backend solo conoce BOB y USD: cualquier otra cosa sería un 400. */
  it('solo admite las monedas del enum del backend', () => {
    expect(proyectoSchema.safeParse({ ...base, moneda: 'EUR' }).success).toBe(false)
    for (const m of MONEDAS) {
      expect(proyectoSchema.safeParse({ ...base, moneda: m.valor }).success).toBe(true)
    }
  })

  /**
   * `rolCreador` es el rol que quien crea el proyecto va a tener EN ESE
   * proyecto — no se hereda de ningún rol global. Es obligatorio porque define
   * si esa persona podrá preparar fases o aprobarlas.
   */
  it('exige elegir rol y acepta los 4 roles de proyecto', () => {
    expect(errorDe({ ...base, rolCreador: null }, 'rolCreador')).toBeDefined()
    for (const rol of ROLES_PROYECTO) {
      expect(proyectoSchema.safeParse({ ...base, rolCreador: rol.valor }).success).toBe(true)
    }
  })

  /**
   * Las opciones del desplegable se definen aparte de los grupos de rol del
   * dominio. Este test las ata: si mañana se agrega un quinto rol al backend y
   * al dominio pero no al select, el formulario quedaría sin poder elegirlo.
   */
  it('las opciones de rol cubren exactamente revisores y operativos', () => {
    const valores = ROLES_PROYECTO.map((r) => r.valor).sort()
    expect(valores).toEqual([...ROLES_REVISOR, ...ROLES_OPERATIVO].sort())
  })
})
