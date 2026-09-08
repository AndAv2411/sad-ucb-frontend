import { describe, expect, it } from 'vitest'
import {
  bandaDeRiesgo,
  construirGrilla,
  NIVELES,
  PUNTUACIONES_POSIBLES,
  RANGO_BANDA,
} from '@/lib/riesgo'

/**
 * Bandas del mapa de calor.
 *
 * El backend devuelve el dato crudo y **no clasifica** (lo dice el comentario de
 * `CeldaMapaCalor`), así que los cortes son una decisión de este frontend:
 * 1–5 bajo, 6–12 moderado, 15–25 alto. Elegidos por el usuario el 2026-09-08.
 */
describe('lib/riesgo', () => {
  describe('bandaDeRiesgo', () => {
    /**
     * Los bordes exactos, que es donde se rompen estas funciones. 5 es el
     * último bajo y 12 el último moderado; entre 5 y 6, y entre 12 y 15, no
     * existe ninguna puntuación posible (son productos de 1–5 × 1–5).
     */
    it('respeta los cortes elegidos, incluidos los bordes', () => {
      expect(bandaDeRiesgo(1)).toBe('BAJO')
      expect(bandaDeRiesgo(5)).toBe('BAJO')
      expect(bandaDeRiesgo(6)).toBe('MODERADO')
      expect(bandaDeRiesgo(12)).toBe('MODERADO')
      expect(bandaDeRiesgo(15)).toBe('ALTO')
      expect(bandaDeRiesgo(25)).toBe('ALTO')
    })

    /** El caso que motivó el criterio prudente: impacto máximo, probabilidad media. */
    it('marca como alto un impacto 5 con probabilidad 3', () => {
      expect(bandaDeRiesgo(5 * 3)).toBe('ALTO')
    })

    /** Toda la fila de impacto 1 es baja, por más probable que sea. */
    it('deja en bajo toda la fila de impacto mínimo', () => {
      for (const probabilidad of NIVELES) {
        expect(bandaDeRiesgo(1 * probabilidad)).toBe('BAJO')
      }
    })
  })

  describe('construirGrilla', () => {
    /**
     * Hoy el backend manda las 25 celdas (verificado el 2026-09-08), pero la
     * grilla se completa igual: es barato y significa que el mapa no puede
     * salir con agujeros si esa forma cambiara.
     */
    it('completa las 25 celdas aunque el backend mande pocas', () => {
      const grilla = construirGrilla([{ impacto: 5, probabilidad: 5, cantidadRiesgos: 2 }])
      expect(grilla).toHaveLength(5)
      expect(grilla.every((fila) => fila.length === 5)).toBe(true)
      expect(grilla.flat()).toHaveLength(25)
    })

    it('coloca la cantidad en su celda y deja el resto en cero', () => {
      const grilla = construirGrilla([{ impacto: 4, probabilidad: 2, cantidadRiesgos: 3 }])
      const celda = grilla.flat().find((c) => c.impacto === 4 && c.probabilidad === 2)!
      expect(celda.cantidadRiesgos).toBe(3)
      expect(grilla.flat().filter((c) => c.cantidadRiesgos > 0)).toHaveLength(1)
    })

    /** Impacto 5 arriba: es como se lee una matriz de riesgos, no al revés. */
    it('ordena de impacto 5 arriba a 1 abajo, y probabilidad 1 a 5 de izquierda a derecha', () => {
      const grilla = construirGrilla([])
      expect(grilla[0]![0]!.impacto).toBe(5)
      expect(grilla[4]![0]!.impacto).toBe(1)
      expect(grilla[0]!.map((c) => c.probabilidad)).toEqual([1, 2, 3, 4, 5])
    })

    it('calcula la puntuación y la banda de cada celda', () => {
      const grilla = construirGrilla([])
      const esquina = grilla[0]![4]!
      expect(esquina.puntuacion).toBe(25)
      expect(esquina.banda).toBe('ALTO')
    })

    it('no rompe si el backend no devuelve nada', () => {
      expect(construirGrilla(undefined).flat()).toHaveLength(25)
    })
  })

  /**
   * La leyenda de la pantalla muestra estos rangos para que los cortes se
   * expliquen solos, sin tener que buscarlos en el código. Por eso se calculan
   * a partir de los límites en vez de escribirse a mano: si alguien mueve un
   * corte, la leyenda no puede quedar mintiendo.
   */
  describe('RANGO_BANDA', () => {
    it('describe los cortes elegidos', () => {
      expect(RANGO_BANDA.BAJO).toBe('1–5')
      expect(RANGO_BANDA.MODERADO).toBe('6–12')
      expect(RANGO_BANDA.ALTO).toBe('15–25')
    })

    /**
     * El detalle que justifica calcularlos: la banda alta empieza en **15**, no
     * en 13. La puntuación es un producto de dos números del 1 al 5, así que 13
     * y 14 no pueden darse — escribir "13–25" a mano sería incorrecto.
     */
    it('usa el primer valor que existe de verdad, no el límite + 1', () => {
      expect(PUNTUACIONES_POSIBLES).not.toContain(13)
      expect(PUNTUACIONES_POSIBLES).not.toContain(14)
      expect(RANGO_BANDA.ALTO.startsWith('15')).toBe(true)
    })

    it('cubre todas las puntuaciones posibles entre las tres bandas', () => {
      const cubiertas = PUNTUACIONES_POSIBLES.filter((p) =>
        ['BAJO', 'MODERADO', 'ALTO'].includes(bandaDeRiesgo(p)),
      )
      expect(cubiertas).toHaveLength(PUNTUACIONES_POSIBLES.length)
    })
  })
})
