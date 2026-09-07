import { describe, expect, it } from 'vitest'
import { aFechaIso, deFechaIso, formatearFecha, formatearFechaHora } from '@/lib/fecha'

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
