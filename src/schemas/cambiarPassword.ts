import { z } from 'zod'
import { passwordNueva } from '@/schemas/auth'

/**
 * Cambio de contraseña propio (pantalla de perfil).
 *
 * La contraseña nueva usa exactamente la misma regla que el registro y el alta
 * de usuarios — importada, no copiada. La actual solo se comprueba que no esté
 * vacía: quién dice si es correcta es el backend, y una cuenta vieja podría
 * tener una que hoy no cumpliría la política.
 */
export const cambiarPasswordSchema = z
  .object({
    passwordActual: z.string().min(1, 'Ingresa tu contraseña actual'),
    passwordNueva,
    confirmarPassword: z.string(),
  })
  .refine((d) => d.passwordNueva === d.confirmarPassword, {
    message: 'Las contraseñas no coinciden',
    path: ['confirmarPassword'],
  })
  // El backend también lo rechaza (400); avisarlo acá evita el viaje y, sobre
  // todo, evita que el usuario pierda la sesión para nada.
  .refine((d) => d.passwordNueva !== d.passwordActual, {
    message: 'La contraseña nueva debe ser distinta de la actual',
    path: ['passwordNueva'],
  })

export type CambiarPasswordForm = z.infer<typeof cambiarPasswordSchema>

/**
 * Definir una contraseña en una cuenta que solo entra con Google. No hay "actual": lo que la reemplaza es confirmar con
 * Google en el momento (ver `definirPassword` en `api/auth`).
 */
export const definirPasswordSchema = z
  .object({ passwordNueva, confirmarPassword: z.string() })
  .refine((d) => d.passwordNueva === d.confirmarPassword, {
    message: 'Las contraseñas no coinciden',
    path: ['confirmarPassword'],
  })

export type DefinirPasswordForm = z.infer<typeof definirPasswordSchema>
