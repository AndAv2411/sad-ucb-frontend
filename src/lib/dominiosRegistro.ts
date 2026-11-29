/**
 * Con qué correos se puede crear una cuenta (pedido del autor del 2026-10-16: solo institucionales). Espejo de
 * `sad-ucb.registro.dominios-permitidos` del backend, que es el control real; acá es para avisar al instante.
 * `VITE_DOMINIOS_REGISTRO`: separados por coma; sin la variable, `ucb.edu.bo`; vacía, cualquiera.
 */
export function dominiosRegistro(valor: string | undefined = import.meta.env.VITE_DOMINIOS_REGISTRO): string[] {
  return (valor ?? 'ucb.edu.bo')
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean)
}

/** El dominio exacto, como el backend: un subdominio no vale. Sin dominios, cualquiera. */
export function correoAdmitido(email: string, dominios: string[]): boolean {
  if (!dominios.length) return true
  return dominios.includes(email.slice(email.lastIndexOf('@') + 1).trim().toLowerCase())
}

/**
 * Si se ofrece el registro con correo y contraseña (revisión del 2026-11-29). No comprobaba que la persona fuera dueña
 * del correo: cualquiera registraba un @ucb.edu.bo ajeno y recibía sus invitaciones. Mientras no haya verificación por
 * correo, las cuentas nuevas se crean con Google. Espejo de `sad-ucb.registro.con-password` del backend, que responde
 * 403 «Registro con Google»; solo `VITE_REGISTRO_CON_PASSWORD=true` lo vuelve a mostrar.
 */
export function registroConPassword(valor: string | undefined = import.meta.env.VITE_REGISTRO_CON_PASSWORD): boolean {
  return (valor ?? '').trim().toLowerCase() === 'true'
}

/** «@ucb.edu.bo» o «@ucb.edu.bo o @otra.edu.bo», como en el mensaje del backend. */
export function dominiosParaMostrar(dominios: string[]): string {
  return dominios.map((d) => '@' + d).join(' o ')
}
