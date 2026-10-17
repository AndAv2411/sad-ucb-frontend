import { describe, expect, it } from 'vitest'
import { documentoDiccionarioSchema } from '@/schemas/diccionario'

const base = { categoria: 'DOCUMENTO' as const, nombre: 'Plantilla MPA', descripcion: '', url: '' }

describe('schemas/diccionario', () => {
  it('un DOCUMENTO no necesita url', () => {
    const r = documentoDiccionarioSchema.safeParse(base)
    expect(r.success).toBe(true)
    expect(r.data!.url).toBeNull()
  })

  it('la descripción es opcional y vacía queda en null', () => {
    expect(documentoDiccionarioSchema.parse(base).detalle).toBeNull()
    expect(documentoDiccionarioSchema.parse({ ...base, detalle: '   ' }).detalle).toBeNull()
  })

  it('la descripción acepta 5000 caracteres y ni uno más', () => {
    expect(documentoDiccionarioSchema.safeParse({ ...base, detalle: 'd'.repeat(5000) }).success).toBe(true)
    const r = documentoDiccionarioSchema.safeParse({ ...base, detalle: 'd'.repeat(5001) })
    expect(r.success).toBe(false)
    expect(r.error!.issues[0]!.path).toEqual(['detalle'])
  })

  it('un VIDEO sin enlace no pasa', () => {
    const r = documentoDiccionarioSchema.safeParse({ ...base, categoria: 'VIDEO' })
    expect(r.success).toBe(false)
    expect(r.error!.issues[0]!.path).toEqual(['url'])
  })

  it('un VIDEO con enlace válido pasa', () => {
    const r = documentoDiccionarioSchema.safeParse({
      ...base,
      categoria: 'VIDEO',
      url: 'https://www.youtube.com/watch?v=abc',
    })
    expect(r.success).toBe(true)
    expect(r.data!.url).toBe('https://www.youtube.com/watch?v=abc')
  })

  /** Es la url que después se abre o se incrusta: tiene que ser absoluta. */
  it('rechaza un enlace relativo o sin esquema http', () => {
    for (const url of ['www.youtube.com/watch?v=abc', '/videos/1', 'javascript:alert(1)']) {
      const r = documentoDiccionarioSchema.safeParse({ ...base, categoria: 'VIDEO', url })
      expect(r.success, `debería rechazar ${url}`).toBe(false)
    }
  })

  it('exige nombre', () => {
    expect(documentoDiccionarioSchema.safeParse({ ...base, nombre: '  ' }).success).toBe(false)
  })

  /** `nombre VARCHAR(200)` y `url_storage VARCHAR(500)` en la tabla. */
  it('respeta los largos de columna', () => {
    expect(documentoDiccionarioSchema.safeParse({ ...base, nombre: 'x'.repeat(200) }).success).toBe(
      true,
    )
    expect(documentoDiccionarioSchema.safeParse({ ...base, nombre: 'x'.repeat(201) }).success).toBe(
      false,
    )
    const larga = 'https://ejemplo.edu.bo/' + 'x'.repeat(500)
    expect(
      documentoDiccionarioSchema.safeParse({ ...base, categoria: 'VIDEO', url: larga }).success,
    ).toBe(false)
  })

  it('manda la descripción vacía como null', () => {
    expect(documentoDiccionarioSchema.safeParse(base).data!.descripcion).toBeNull()
  })
})
