import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MONEDAS, ROLES_PROYECTO, proyectoEditarSchema, proyectoSchema } from '@/schemas/proyecto'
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

// "Hoy" fijo antes del inicio de `base`: el alta no acepta un inicio anterior a hoy.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2025, 11, 15, 10, 0))
})
afterEach(() => vi.useRealTimers())

describe('schemas/proyecto', () => {
  it('acepta un proyecto válido', () => {
    expect(proyectoSchema.safeParse(base).success).toBe(true)
  })

  /** Pedido del autor (2026-10-01): lo que se planifica empieza de hoy en adelante. */
  it('rechaza un inicio anterior a hoy, pero acepta que sea hoy', () => {
    expect(errorDe({ ...base, fechaInicio: new Date(2025, 11, 14) }, 'fechaInicio')).toBe(
      'La fecha de inicio no puede ser anterior a hoy',
    )
    expect(errorDe({ ...base, fechaInicio: new Date(2025, 11, 15) }, 'fechaInicio')).toBeUndefined()
  })

  /** Al editar, la regla la aplica el diálogo con la fecha que el proyecto ya tenía (`minimoParaInicio`). */
  it('la edición no rechaza por sí sola un inicio pasado', () => {
    const { rolCreador: _, ...edicion } = base
    expect(
      proyectoEditarSchema.safeParse({ ...edicion, fechaInicio: new Date(2025, 0, 1) }).success,
    ).toBe(true)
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
  it('las opciones de rol cubren exactamente socio, revisores y operativos', () => {
    const valores = ROLES_PROYECTO.map((r) => r.valor).sort()
    expect(valores).toEqual(['SOCIO', ...ROLES_REVISOR, ...ROLES_OPERATIVO].sort())
  })
})

/**
 * Edición de datos generales. La diferencia que importa es el período: al
 * crear es obligatorio, al editar puede ser `null` porque los proyectos
 * anteriores al campo no tienen cohorte y deben poder editarse igual.
 *
 * Y hay una trampa del backend detrás: `ProyectoService.actualizar` hace
 * `setPeriodo(request.periodo())` sin condición, así que un cuerpo sin
 * `periodo` **borra** la cohorte en vez de conservarla. Por eso el formulario
 * manda siempre un valor explícito y el esquema exige que la clave esté.
 */
describe('proyectoEditarSchema', () => {
  const edicion = {
    nombre: 'Auditoría 2026',
    razonSocial: 'Empresa S.A.',
    fechaInicio: new Date(2026, 0, 1),
    fechaFin: new Date(2026, 5, 30),
    horasPresupuestadas: 120,
    moneda: 'BOB',
    periodo: '2026-2',
  }

  it('acepta una edición con período', () => {
    expect(proyectoEditarSchema.safeParse(edicion).success).toBe(true)
  })

  /** El caso de un proyecto anterior al campo: sin cohorte, y así se queda. */
  it('acepta período null', () => {
    expect(proyectoEditarSchema.safeParse({ ...edicion, periodo: null }).success).toBe(true)
  })

  /** Pero si viene un valor, tiene que cumplir el formato igual que al crear. */
  it('rechaza un período con formato inválido', () => {
    expect(proyectoEditarSchema.safeParse({ ...edicion, periodo: '2026-I' }).success).toBe(false)
  })

  /** No lleva rolCreador: el rol se cambia por el módulo de miembros. */
  it('ignora rolCreador', () => {
    const r = proyectoEditarSchema.safeParse({ ...edicion, rolCreador: 'GERENTE' })
    expect(r.success && 'rolCreador' in r.data).toBe(false)
  })

  /** La regla de fechas se comparte con el alta, no se duplicó. */
  it('mantiene la validación de fechas', () => {
    const r = proyectoEditarSchema.safeParse({
      ...edicion,
      fechaInicio: new Date(2026, 5, 30),
      fechaFin: new Date(2026, 0, 1),
    })
    expect(r.success).toBe(false)
  })
})
