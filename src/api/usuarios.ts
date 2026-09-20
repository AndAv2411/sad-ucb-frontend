import { http } from '@/api/http'
import type { Page, PageQuery } from '@/types/api'
import type { RolSistema } from '@/types/domain'

/**
 * Gestión de usuarios del sistema (GUIA_FRONTEND.md, Figura 27).
 *
 * Todo el módulo es **exclusivo de ADMINISTRADOR**, gateado en el `SecurityConfig`
 * del backend (`/api/v1/usuarios/**` → `hasRole("ADMINISTRADOR")`), no con un
 * `@PreAuthorize` por endpoint: cualquier otro rol recibe 403 en todos.
 */

export interface Usuario {
  id: number
  nombre: string
  email: string
  rolSistema: RolSistema
  activo: boolean
}

export interface UsuarioCreate {
  nombre: string
  email: string
  password: string
  rolSistema: RolSistema
}

/**
 * `PUT` reemplaza los cuatro campos juntos — no hay PATCH parcial, así que el
 * formulario de edición tiene que mandar también los valores que no se tocaron.
 * Ojo: **no** incluye `password`; el backend no ofrece forma de resetear la
 * contraseña de otro usuario.
 */
export interface UsuarioUpdate {
  nombre: string
  email: string
  rolSistema: RolSistema
  activo: boolean
}

export interface FiltrosUsuarios extends PageQuery {
  /**
   * Texto libre: matchea **nombre o email**, parcial y sin distinguir
   * mayúsculas. **No ignora acentos** — buscar "Perez" no encuentra a "Pérez".
   * Es una decisión asumida del backend (descartaron la extensión `unaccent`
   * de Postgres por desproporcionada para una tabla administrativa), así que
   * la UI no debe prometer lo contrario.
   */
  q?: string
  /** Filtra por estado. `null`/ausente = todos. */
  activo?: boolean | null
}

export function listarUsuarios({ page, size, q, activo }: FiltrosUsuarios = {}) {
  const texto = q?.trim()
  return http
    .get<Page<Usuario>>('/usuarios', {
      params: {
        ...(page != null ? { page } : {}),
        ...(size != null ? { size } : {}),
        // Vacío o solo espacios equivale a no filtrar. El backend lo normaliza
        // igual, pero mandarlo de todos modos ensuciaría la clave de caché.
        ...(texto ? { q: texto } : {}),
        // `activo: false` es un filtro legítimo ("mostrar solo inactivos"), así
        // que se compara contra null/undefined y NO por falsedad: un `if
        // (activo)` haría desaparecer justamente ese filtro.
        ...(activo != null ? { activo } : {}),
      },
    })
    .then((r) => r.data)
}

/**
 * Única forma de crear a alguien con rol `ADMINISTRADOR`: el registro público
 * (`POST /auth/register`) siempre da `USUARIO`.
 */
export function crearUsuario(body: UsuarioCreate) {
  return http.post<Usuario>('/usuarios', body).then((r) => r.data)
}

export function actualizarUsuario(id: number, body: UsuarioUpdate) {
  return http.put<Usuario>(`/usuarios/${id}`, body).then((r) => r.data)
}

/**
 * Borrado **lógico**: pone `activo = false`, no borra la fila. El usuario deja
 * de poder loguearse y sus tokens vigentes mueren en el request siguiente.
 * Para reactivarlo se usa `actualizarUsuario` con `activo: true`.
 */
export function desactivarUsuario(id: number) {
  return http.delete(`/usuarios/${id}`).then(() => undefined)
}
