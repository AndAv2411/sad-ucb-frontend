import { z } from 'zod'

/**
 * Esquemas de validación de los formularios de autenticación.
 *
 * `LoginRequest` / `RegisterRequest` del backend solo exigen `password` 8–100,
 * `email` válido y `nombre` ≤ 150. La política de complejidad (al menos 1 letra
 * y 1 número) es **solo del frontend** por ahora — para que sea un control de
 * seguridad real hay que replicarla en el backend (ver NEXT_STEPS, deuda técnica).
 *
 * Se evita exigir mayúsculas/símbolos a propósito: NIST 800-63B recomienda
 * priorizar longitud y no imponer reglas de composición rígidas.
 */

/** Regla de contraseña para el REGISTRO (no para el login). */
const passwordNueva = z
  .string()
  .min(8, 'Mínimo 8 caracteres')
  .max(100, 'Máximo 100 caracteres')
  .regex(/[a-zA-Z]/, 'Debe incluir al menos una letra')
  .regex(/\d/, 'Debe incluir al menos un número')

export const loginSchema = z.object({
  email: z.string().min(1, 'Ingresa tu correo'),
  password: z.string().min(1, 'Ingresa tu contraseña'),
})
export type LoginForm = z.infer<typeof loginSchema>

export const registroSchema = z
  .object({
    nombre: z.string().trim().min(1, 'Ingresa tu nombre').max(150, 'Máximo 150 caracteres'),
    email: z.email('Correo inválido').max(150, 'Máximo 150 caracteres'),
    password: passwordNueva,
    confirmarPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmarPassword, {
    message: 'Las contraseñas no coinciden',
    path: ['confirmarPassword'],
  })
export type RegistroForm = z.infer<typeof registroSchema>
