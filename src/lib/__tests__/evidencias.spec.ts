import { describe, expect, it } from 'vitest'
import { esAutorDeEvidencia } from '@/lib/evidencias'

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
