import { describe, expect, it } from 'vitest'
import {
  admiteVersiones,
  esAutorDeEvidencia,
  mensajeBorrarEvidencia,
  validarArchivoEvidencia,
} from '@/lib/evidencias'

describe('esAutorDeEvidencia', () => {
  it('es autor cuando el id coincide', () => {
    expect(esAutorDeEvidencia({ subidoPor: 7 }, 7)).toBe(true)
  })

  it('no es autor cuando el id no coincide', () => {
    expect(esAutorDeEvidencia({ subidoPor: 7 }, 8)).toBe(false)
  })

  // El perfil todavía no cargó (useAuthStore().usuario arranca en null): no se
  // es autor de nada mientras no se sepa quién sos, no se compara "null === null".
  it('no es autor mientras no se conoce el usuario actual', () => {
    expect(esAutorDeEvidencia({ subidoPor: 7 }, null)).toBe(false)
    expect(esAutorDeEvidencia({ subidoPor: 7 }, undefined)).toBe(false)
  })
})

/** Versiones de archivos (pedido de auditoría, 2026-09-30). */
describe('versiones de evidencias', () => {
  it('la población del muestreo y el MPA no ofrecen versión nueva: tienen su propio flujo', () => {
    expect(admiteVersiones('OTRO')).toBe(true)
    expect(admiteVersiones('CUESTIONARIO_CI')).toBe(true)
    expect(admiteVersiones('POBLACION_MUESTREO')).toBe(false)
    expect(admiteVersiones('MPA_FINAL')).toBe(false)
  })

  it('al borrar una versión posterior, avisa que vuelve la anterior', () => {
    expect(mensajeBorrarEvidencia({ nombreArchivo: 'acta.pdf', version: 3 })).toBe(
      '¿Eliminar la versión 3 de "acta.pdf"? La versión 2 vuelve a quedar vigente.',
    )
    expect(mensajeBorrarEvidencia({ nombreArchivo: 'acta.pdf', version: 1 })).toMatch(/No se puede deshacer/)
  })

  it('valida tamaño y formato como el backend', () => {
    expect(validarArchivoEvidencia({ size: 26 * 1024 * 1024, type: 'application/pdf' })).toMatch(/25 MB/)
    expect(validarArchivoEvidencia({ size: 10, type: 'application/zip' })).toMatch(/Formato no permitido/)
    expect(validarArchivoEvidencia({ size: 10, type: 'application/pdf' })).toBeNull()
  })
})
