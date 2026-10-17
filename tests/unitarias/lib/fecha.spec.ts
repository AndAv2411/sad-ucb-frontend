import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  aFechaIso,
  deFechaIso,
  diaEnBolivia,
  finDelDiaEnBolivia,
  haceCuanto,
  inicioDelDiaEnBolivia,
  nombreDelDia,
  duracionEntre,
  errorDuracion,
  errorFechaFueraDeRango,
  formatearFecha,
  formatearFechaHora,
  formatearHora,
  topesDeRango,
  errorFechaLimiteAnterior,
} from '@/lib/fecha'

/**
 * Formateo de fechas.
 *
 * El backend manda DOS cosas que parecen iguales pero no lo son:
 *
 * - **Instantes** (`TIMESTAMPTZ`: `creadoEn`, `preparadoEn`, `subidoEn`) — un
 *   momento exacto en el tiempo, en UTC. Sí hay que convertirlos a la hora de
 *   Bolivia (UTC-4) para mostrarlos.
 * - **Fechas de calendario** (`LocalDate`: `fechaInicio`, `fechaFin`) — un día
 *   del almanaque, sin hora ni zona. NO se convierten: el 1 de enero es el 1 de
 *   enero en cualquier huso.
 *
 * Confundirlas es el origen del bug de "un día menos" que estos tests protegen.
 */
describe('lib/fecha', () => {
  describe('formatearFecha', () => {
    /** Instante que cae en otro día al pasarlo a hora boliviana: la conversión es correcta acá. */
    it('formatea un ISO UTC a dd/mm/aaaa en hora de Bolivia', () => {
      // 2026-09-03T02:00:00Z → 2026-09-02 22:00 en La Paz (UTC-4)
      expect(formatearFecha('2026-09-03T02:00:00Z')).toBe('02/09/2026')
    })

    /** Mediodía UTC: la conversión no cruza de día, para contrastar con el caso anterior. */
    it('formatea una fecha del mismo día sin cruce de zona', () => {
      expect(formatearFecha('2026-01-15T12:00:00Z')).toBe('15/01/2026')
    })

    /**
     * Muchos campos de fecha del backend son opcionales. Se muestra un guion en
     * vez de "Invalid Date" o una celda vacía que parece un error de carga.
     */
    it('devuelve "—" para null, undefined o vacío', () => {
      expect(formatearFecha(null)).toBe('—')
      expect(formatearFecha(undefined)).toBe('—')
      expect(formatearFecha('')).toBe('—')
    })

    it('devuelve "—" para una fecha inválida', () => {
      expect(formatearFecha('no-es-fecha')).toBe('—')
    })

    /**
     * Test de REGRESIÓN de un bug real, encontrado verificando la app en el
     * navegador: un proyecto creado con fecha de inicio `2026-01-01` se mostraba
     * como `31/12/2025`.
     *
     * Causa: `new Date("2026-01-01")` no es medianoche local, es medianoche
     * **UTC**. Al formatear eso en `America/La_Paz` (UTC-4) daban las 20:00 del
     * día anterior. Con fechas de auditoría esto no es cosmético: cambia el
     * período que el usuario cree haber cargado.
     *
     * La solución fue no pasar por `Date` cuando el valor es un `LocalDate`
     * puro, sino armar la salida con los componentes del string.
     */
    it('no corre un día los LocalDate del backend (regresión)', () => {
      expect(formatearFecha('2026-01-01')).toBe('01/01/2026')
      expect(formatearFecha('2026-06-30')).toBe('30/06/2026')
      expect(formatearFecha('2025-12-31')).toBe('31/12/2025')
    })

    /**
     * La otra mitad del arreglo: al saltear la conversión para los `LocalDate`
     * no había que romper la de los instantes. Este valor SÍ debe correrse de
     * día, porque es un momento exacto y en Bolivia todavía era 31 de diciembre.
     */
    it('sigue convirtiendo de zona los instantes con hora', () => {
      expect(formatearFecha('2026-01-01T02:00:00Z')).toBe('31/12/2025')
    })

    /**
     * Ciclo completo tal como ocurre en la app: el usuario elige un día en el
     * DatePicker → `aFechaIso` lo serializa para el backend → vuelve y se
     * muestra. Tiene que ser el mismo día en las dos puntas.
     */
    it('ida y vuelta con aFechaIso conserva el día', () => {
      const iso = aFechaIso(new Date(2026, 0, 1))
      expect(formatearFecha(iso)).toBe('01/01/2026')
    })

    /**
     * REGRESIÓN (integración continua, 2026-10-02): un `Date` es una fecha de calendario (medianoche local, como la
     * del DatePicker) y se muestra tal cual. Antes se pasaba por la zona de Bolivia y, con el reloj en UTC, el
     * 01/01/2000 salía como 31/12/1999. En la máquina del autor pasaba igual, porque ya está en hora boliviana: para
     * verlo fallar hay que correr la suite con `TZ=UTC`.
     */
    it('un Date se muestra con su día de calendario, en cualquier zona', () => {
      expect(formatearFecha(new Date(2000, 0, 1))).toBe('01/01/2000')
      expect(formatearFecha(new Date(2025, 11, 31))).toBe('31/12/2025')
      expect(formatearFecha(new Date(Number.NaN))).toBe('—')
    })
  })

  describe('formatearFechaHora', () => {
    /**
     * Para instantes (quién preparó una fase y cuándo, cuándo se subió un
     * archivo) la hora importa, y tiene que verse en hora local boliviana.
     */
    it('incluye hora y minutos en zona de Bolivia', () => {
      const salida = formatearFechaHora('2026-09-03T15:30:00Z')
      expect(salida).toContain('03/09/2026')
      expect(salida).toMatch(/11:30/) // 15:30Z - 4h
    })

    it('devuelve "—" para valores nulos', () => {
      expect(formatearFechaHora(null)).toBe('—')
    })
  })

  /** Solo la hora, para las firmas de la sub-fase (2026-10-02): la fecha va en otro renglón. */
  describe('formatearHora', () => {
    it('da la hora en zona de Bolivia, sin la fecha', () => {
      const salida = formatearHora('2026-09-03T15:30:00Z')
      expect(salida).toMatch(/11:30/)
      expect(salida).not.toContain('2026')
    })

    it('devuelve "—" para valores nulos', () => {
      expect(formatearHora(undefined)).toBe('—')
    })
  })

  describe('aFechaIso', () => {
    /**
     * Convierte lo que devuelve el DatePicker al `"YYYY-MM-DD"` que espera el
     * backend. Usa los componentes LOCALES del `Date` (no `toISOString()`, que
     * pasaría a UTC y volvería a correr el día).
     */
    it('convierte un Date a "aaaa-mm-dd" con ceros a la izquierda', () => {
      expect(aFechaIso(new Date(2026, 0, 5))).toBe('2026-01-05')
      expect(aFechaIso(new Date(2026, 11, 31))).toBe('2026-12-31')
    })

    /** Un campo de fecha sin completar debe viajar como `null`, no como basura. */
    it('devuelve null para null o Date inválido', () => {
      expect(aFechaIso(null)).toBeNull()
      expect(aFechaIso(new Date('x'))).toBeNull()
    })
  })
})

/**
 * `deFechaIso` es la inversa de `aFechaIso`, para sembrar un DatePicker al
 * editar. Es el mismo bug de zona horaria que ya mordió una vez, pero al revés:
 * `new Date("2026-01-01")` da medianoche UTC y en UTC-4 devuelve el 31/12.
 */
describe('deFechaIso', () => {
  it('interpreta la fecha como local, no como UTC', () => {
    const d = deFechaIso('2026-01-01')!
    expect(d.getFullYear()).toBe(2026)
    expect(d.getMonth()).toBe(0)
    expect(d.getDate()).toBe(1)
  })

  /** La vuelta completa no debe cambiar el día: es la garantía que importa. */
  it('va y vuelve con aFechaIso sin desplazarse un día', () => {
    for (const iso of ['2026-01-01', '2026-07-15', '2026-12-31', '2025-02-28']) {
      expect(aFechaIso(deFechaIso(iso))).toBe(iso)
    }
  })

  it('devuelve null ante algo que no es una fecha de calendario', () => {
    expect(deFechaIso(null)).toBeNull()
    expect(deFechaIso(undefined)).toBeNull()
    expect(deFechaIso('')).toBeNull()
    expect(deFechaIso('2026-01-01T10:00:00Z')).toBeNull()
  })
})

/** Piso, techo y duración máxima (pedido del autor, 2026-10-01). "Hoy" fijo: el techo depende de la fecha. */
describe('fechas razonables', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 9, 1, 12, 0))
  })
  afterEach(() => vi.useRealTimers())

  it('ninguna fecha antes del 01/01/2000 ni después de diez años desde hoy', () => {
    expect(errorFechaFueraDeRango(new Date(2000, 0, 1))).toBeNull()
    expect(errorFechaFueraDeRango(new Date(1999, 11, 31))).toBe(
      'No puede ser anterior al 01/01/2000',
    )
    expect(errorFechaFueraDeRango(new Date(2036, 9, 1))).toBeNull()
    expect(errorFechaFueraDeRango(new Date(2036, 9, 2))).toBe(
      'No puede ser posterior al 01/10/2036',
    )
    expect(errorFechaFueraDeRango(null)).toBeNull()
  })

  it('un rango dura hasta cinco años justos', () => {
    expect(errorDuracion(new Date(2026, 0, 1), new Date(2031, 0, 1))).toBeNull()
    expect(errorDuracion(new Date(2026, 0, 1), new Date(2031, 0, 2))).toBe(
      'No puede durar más de 5 años',
    )
    expect(errorDuracion(new Date(2026, 0, 1), null)).toBeNull()
  })

  it('los topes del calendario combinan la otra punta, el piso, el techo y la duración', () => {
    const t = topesDeRango(new Date(2033, 0, 1), null)
    expect(t.finMin).toEqual(new Date(2033, 0, 1))
    // Cinco años después del inicio sería 2038: manda el techo.
    expect(t.finMax).toEqual(new Date(2036, 9, 1))
    expect(t.inicioMin).toEqual(new Date(2000, 0, 1))

    const u = topesDeRango(null, new Date(2030, 5, 30), new Date(2026, 9, 1))
    // Cinco años antes del fin sería 2025: manda el mínimo propio (hoy).
    expect(u.inicioMin).toEqual(new Date(2026, 9, 1))
    expect(u.inicioMax).toEqual(new Date(2030, 5, 30))
  })
})

/** La duración del encargo en el resumen de «Nuevo proyecto» (2026-10-04), contando los dos días. */
describe('duracionEntre', () => {
  const d = (a: number, m: number, dia: number) => new Date(a, m - 1, dia)

  it('en meses y años, con los días que sobran', () => {
    expect(duracionEntre(d(2026, 3, 1), d(2026, 11, 30))).toBe('9 meses')
    expect(duracionEntre(d(2026, 1, 1), d(2026, 12, 31))).toBe('1 año')
    expect(duracionEntre(d(2026, 1, 1), d(2027, 2, 28))).toBe('1 año y 2 meses')
    expect(duracionEntre(d(2026, 3, 1), d(2026, 4, 15))).toBe('1 mes y 15 días')
    expect(duracionEntre(d(2026, 1, 1), d(2027, 2, 14))).toBe('1 año, 1 mes y 14 días')
  })

  it('menos de un mes, en días; sin fechas o al revés, nada', () => {
    expect(duracionEntre(d(2026, 3, 1), d(2026, 3, 1))).toBe('1 día')
    expect(duracionEntre(d(2026, 3, 1), d(2026, 3, 20))).toBe('20 días')
    expect(duracionEntre(null, d(2026, 3, 1))).toBeNull()
    expect(duracionEntre(d(2026, 3, 2), d(2026, 3, 1))).toBeNull()
  })
})

/**
 * La bitácora del proyecto (V59) agrupa por día y dice «hace cuánto» en el calendario de Bolivia, no en el del
 * navegador: la integración continua corre en UTC y estos tests tienen que dar lo mismo ahí (`ahora` se inyecta).
 */
describe('días de la bitácora, en Bolivia', () => {
  // Las 12:00 del 9 de octubre en La Paz.
  const ahora = new Date('2026-10-09T16:00:00Z')

  it('el día de un instante es el de La Paz, aunque en UTC ya sea otro', () => {
    expect(diaEnBolivia('2026-10-09T02:00:00Z')).toBe('2026-10-08')
    expect(diaEnBolivia('2026-10-09T05:00:00Z')).toBe('2026-10-09')
    expect(diaEnBolivia(null)).toBeNull()
  })

  it('«Hoy», «Ayer» o el día con su mes, y el año solo si es otro', () => {
    expect(nombreDelDia('2026-10-09T13:00:00Z', ahora)).toBe('Hoy')
    expect(nombreDelDia('2026-10-09T02:00:00Z', ahora)).toBe('Ayer')
    expect(nombreDelDia('2026-10-05T15:00:00Z', ahora)).toBe('5 de octubre')
    expect(nombreDelDia('2025-12-31T15:00:00Z', ahora)).toBe('31 de diciembre de 2025')
  })

  it('hace cuánto: minutos, horas si fue hoy, ayer, y después la fecha', () => {
    expect(haceCuanto('2026-10-09T15:59:40Z', ahora)).toBe('hace un momento')
    expect(haceCuanto('2026-10-09T15:55:00Z', ahora)).toBe('hace 5 min')
    expect(haceCuanto('2026-10-09T13:00:00Z', ahora)).toBe('hace 3 h')
    expect(haceCuanto('2026-10-09T02:00:00Z', ahora)).toBe('ayer')
    expect(haceCuanto('2026-10-05T15:00:00Z', ahora)).toMatch(/^5 oct/)
    expect(haceCuanto('2025-12-31T15:00:00Z', ahora)).toBe('31/12/2025')
  })

  it('el día elegido en el filtro va al backend como el día entero de La Paz', () => {
    expect(inicioDelDiaEnBolivia(new Date(2026, 9, 8))).toBe('2026-10-08T00:00:00-04:00')
    expect(finDelDiaEnBolivia(new Date(2026, 9, 8))).toBe('2026-10-08T23:59:59.999-04:00')
    expect(inicioDelDiaEnBolivia(null)).toBeNull()
  })
})

/** La fecha límite de una nota, de hoy en adelante (2026-10-13), la misma regla que el backend. */
describe('errorFechaLimiteAnterior', () => {
  const hoyDia = new Date(2026, 9, 13)
  it('acepta hoy y después, y sin fecha', () => {
    expect(errorFechaLimiteAnterior(new Date(2026, 9, 13), null, hoyDia)).toBeNull()
    expect(errorFechaLimiteAnterior(new Date(2026, 9, 20), null, hoyDia)).toBeNull()
    expect(errorFechaLimiteAnterior(null, null, hoyDia)).toBeNull()
  })

  it('rechaza una fecha pasada', () => {
    expect(errorFechaLimiteAnterior(new Date(2026, 9, 12), null, hoyDia)).toBe('La fecha límite no puede ser anterior a hoy.')
  })

  it('una nota vencida conserva su fecha, pero no se le pone otra pasada', () => {
    const vencida = new Date(2026, 9, 10)
    expect(errorFechaLimiteAnterior(new Date(2026, 9, 10), vencida, hoyDia)).toBeNull()
    expect(errorFechaLimiteAnterior(new Date(2026, 9, 11), vencida, hoyDia)).not.toBeNull()
  })
})
