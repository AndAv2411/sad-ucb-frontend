/**
 * Formato de error del backend: siempre ProblemDetail RFC 7807.
 * Ver CLAUDE.md ("Errores: siempre ProblemDetail").
 */
export interface ProblemDetail {
  type?: string
  title?: string
  status?: number
  detail?: string
  instance?: string
  /** Errores de validacion campo -> mensaje, cuando el backend los incluye. */
  errors?: Record<string, string | string[]>
  [key: string]: unknown
}

/** Respuesta paginada (Spring PagedModel / Page). */
export interface Page<T> {
  content: T[]
  page: {
    size: number
    number: number
    totalElements: number
    totalPages: number
  }
}

export interface PageQuery {
  page?: number
  size?: number
  sort?: string
}
