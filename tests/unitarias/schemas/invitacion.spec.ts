import { describe, expect, it } from 'vitest'
import { invitacionSchema } from '@/schemas/invitacion'

/**
 * Validación de la invitación a un proyecto (correo + rol propuesto).
 *
 * Sumar gente se hace por invitación y no agregándola directo, porque el
 * frontend no tiene forma de resolver el `usuarioId` de un colega
 * (`GET /usuarios` es exclusivo de ADMINISTRADOR). El backend resuelve el correo
 * por dentro sin exponer el padrón de usuarios.
 */
describe('schemas/invitacion', () => {
  it('acepta correo válido y rol del enum', () => {
    expect(invitacionSchema.safeParse({ email: 'ana@ucb.edu.bo', rol: 'SENIOR' }).success).toBe(
      true,
    )
  })

  /**
   * El correo es la clave con la que el backend busca la cuenta. Un formato
   * inválido es un 404 seguro, así que se corta antes.
   */
  it('rechaza un correo mal formado', () => {
    const r = invitacionSchema.safeParse({ email: 'no-es-correo', rol: 'SENIOR' })
    expect(r.success).toBe(false)
  })

  /**
   * El rol no puede quedar vacío y no es un detalle menor: queda FIJO al
   * aceptar la invitación. Si se propone mal, no se puede corregir — hay que
   * rechazar y volver a invitar.
   */
  it('exige elegir un rol: sin rol no se puede invitar', () => {
    const r = invitacionSchema.safeParse({ email: 'ana@ucb.edu.bo', rol: null })
    expect(r.success).toBe(false)
    expect(r.success === false && r.error.issues[0]?.message).toMatch(/rol/i)
  })

  /** Solo existen los 4 roles de proyecto; cualquier otro string sería un 400. */
  it('rechaza un rol que no existe en el backend', () => {
    expect(invitacionSchema.safeParse({ email: 'a@b.co', rol: 'AUDITOR' }).success).toBe(false)
  })
})
