import { describe, expect, it } from 'vitest'
import { correoAdmitido, dominiosParaMostrar, dominiosRegistro } from '@/lib/dominiosRegistro'
import { registroSchema } from '@/schemas/auth'

/** Solo correos institucionales crean cuenta (2026-10-16), espejo de sad-ucb.registro.dominios-permitidos. */
describe('lib/dominiosRegistro', () => {
  it('sin la variable, ucb.edu.bo; vacía, cualquiera; con espacios y mayúsculas, normalizada', () => {
    expect(dominiosRegistro(undefined)).toEqual(['ucb.edu.bo'])
    expect(dominiosRegistro('')).toEqual([])
    expect(dominiosRegistro(' UCB.edu.bo , otra.edu.bo,')).toEqual(['ucb.edu.bo', 'otra.edu.bo'])
  })

  it('el dominio exacto, sin subdominios, como el backend', () => {
    const ucb = ['ucb.edu.bo']
    expect(correoAdmitido('ana@ucb.edu.bo', ucb)).toBe(true)
    expect(correoAdmitido('Ana@UCB.edu.bo', ucb)).toBe(true)
    expect(correoAdmitido('ana@gmail.com', ucb)).toBe(false)
    expect(correoAdmitido('ana@est.ucb.edu.bo', ucb)).toBe(false)
    expect(correoAdmitido('ana@gmail.com', [])).toBe(true)
  })

  it('se muestran como en el mensaje del backend', () => {
    expect(dominiosParaMostrar(['ucb.edu.bo', 'otra.edu.bo'])).toBe('@ucb.edu.bo o @otra.edu.bo')
  })

  it('el registro avisa al instante con un correo que no es institucional', () => {
    const base = { nombre: 'Ana', password: 'clave1234', confirmarPassword: 'clave1234' }
    expect(registroSchema.safeParse({ ...base, email: 'ana@ucb.edu.bo' }).success).toBe(true)
    const r = registroSchema.safeParse({ ...base, email: 'ana@gmail.com' })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0]?.message).toBe('Usa tu correo institucional (@ucb.edu.bo)')
  })
})
