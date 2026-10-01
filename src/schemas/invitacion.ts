import { z } from 'zod'

/**
 * Invitar a alguien a un proyecto por email (GUIA_FRONTEND.md §3.2).
 * El rol propuesto queda fijo al aceptar — no se puede ajustar después,
 * hay que rechazar y volver a invitar.
 */
export const invitacionSchema = z.object({
  email: z.email('Correo inválido').max(150, 'Máximo 150 caracteres'),
  rol: z.enum(['SOCIO', 'GERENTE', 'SUPERVISOR', 'SENIOR', 'JUNIOR'], {
    error: 'Selecciona el rol que tendrá en el proyecto',
  }),
})

export type InvitacionForm = z.infer<typeof invitacionSchema>
