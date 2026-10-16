import { z } from 'zod'
import { correoAdmitido, dominiosParaMostrar, dominiosRegistro } from '@/lib/dominiosRegistro'

/**
 * Esquemas de validación de los formularios de autenticación.
 *
 * La política de contraseña (8–72, al menos 1 letra y 1 número) es espejo de
 * `@PasswordSegura` del backend, que la aplica en `RegisterRequest` y
 * `UsuarioCreateRequest`. Acá es comodidad —el error se ve al instante, sin
 * viaje al servidor—; el control de seguridad real es el del backend.
 *
 * Se evita exigir mayúsculas/símbolos a propósito: NIST 800-63B recomienda
 * priorizar longitud y no imponer reglas de composición rígidas.
 */

/**
 * Regla para una contraseña NUEVA (registro y alta de usuario por ADMINISTRADOR),
 * no para el login. Se exporta para que el alta de usuarios reuse exactamente
 * esta regla: son el mismo `@PasswordSegura` del lado del backend, y dos copias
 * acabarían divergiendo.
 */
export const passwordNueva = z
  .string()
  .min(8, 'Mínimo 8 caracteres')
  // 72 y no 100: es el límite duro de bcrypt, que el backend hereda.
  .max(72, 'Máximo 72 caracteres')
  .regex(/[a-zA-Z]/, 'Debe incluir al menos una letra')
  .regex(/\d/, 'Debe incluir al menos un número')
  // bcrypt mide BYTES, no caracteres: 72 caracteres acentuados pesan el doble en
  // UTF-8 y no entran. El backend valida igual por bytes desde el 2026-09-07
  // (antes contaba caracteres y devolvía un 500 en ese caso); esto es el espejo
  // de esa regla, para que el error se vea al instante y no tras un viaje al
  // servidor.
  .refine((v) => new TextEncoder().encode(v).length <= 72, {
    message: 'Demasiado larga: usa menos caracteres acentuados o especiales',
  })

export const loginSchema = z.object({
  email: z.string().min(1, 'Ingresa tu correo'),
  password: z.string().min(1, 'Ingresa tu contraseña'),
})
export type LoginForm = z.infer<typeof loginSchema>

const DOMINIOS_REGISTRO = dominiosRegistro()

export const registroSchema = z
  .object({
    nombre: z.string().trim().min(1, 'Ingresa tu nombre').max(150, 'Máximo 150 caracteres'),
    email: z
      .email('Correo inválido')
      .max(150, 'Máximo 150 caracteres')
      .refine((v) => correoAdmitido(v, DOMINIOS_REGISTRO), {
        message: `Usa tu correo institucional (${dominiosParaMostrar(DOMINIOS_REGISTRO)})`,
      }),
    password: passwordNueva,
    confirmarPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmarPassword, {
    message: 'Las contraseñas no coinciden',
    path: ['confirmarPassword'],
  })
export type RegistroForm = z.infer<typeof registroSchema>
