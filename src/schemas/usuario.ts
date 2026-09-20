import { z } from 'zod'
import { passwordNueva } from '@/schemas/auth'
import type { RolSistema } from '@/types/domain'

/**
 * Alta y edición de usuarios (Figura 27), espejo de `UsuarioCreateRequest` y
 * `UsuarioUpdateRequest` del backend.
 *
 * La diferencia entre los dos esquemas es la contraseña: se fija **solo al
 * crear**. El backend no tiene forma de cambiar la contraseña de otro usuario,
 * así que el formulario de edición ni siquiera muestra el campo.
 */

// Array mutable a propósito: el prop `options` de PrimeVue rechaza `readonly`.
export const ROLES_SISTEMA: { valor: RolSistema; etiqueta: string; ayuda: string }[] = [
  { valor: 'USUARIO', etiqueta: 'Usuario', ayuda: 'Acceso normal, según sus proyectos' },
  {
    valor: 'ADMINISTRADOR',
    etiqueta: 'Administrador',
    ayuda: 'Gestiona usuarios y ve todos los proyectos',
  },
]

const nombre = z.string().trim().min(1, 'Ingresa el nombre').max(150, 'Máximo 150 caracteres')
const email = z.email('Correo inválido').max(150, 'Máximo 150 caracteres')
const rolSistema = z.enum(['ADMINISTRADOR', 'USUARIO'], { error: 'Selecciona un rol' })

export const usuarioCrearSchema = z.object({
  nombre,
  email,
  // Misma regla que el registro público: importada, no copiada.
  password: passwordNueva,
  rolSistema,
})
export type UsuarioCrearForm = z.infer<typeof usuarioCrearSchema>

export const usuarioEditarSchema = z.object({
  nombre,
  email,
  rolSistema,
  activo: z.boolean(),
})
export type UsuarioEditarForm = z.infer<typeof usuarioEditarSchema>
