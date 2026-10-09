import { http } from '@/api/http'

/**
 * El banco de preguntas de control interno (backend V57, pedido de auditoría del 2026-10-08): preguntas que el
 * administrador mantiene, agrupadas por categoría (V58), y que cualquier miembro copia a la 3.1, al ciclo que elija o
 * sin ciclo (`agregarDesdeBanco` en `api/preguntasCuestionario`). Lo lee cualquiera; lo escribe solo el administrador
 * (403 a los demás).
 */
export interface BancoPregunta {
  id: number
  /** La categoría que le pone el administrador («Ventas y cuentas por cobrar»), texto libre (V58). */
  categoria: string
  texto: string
  creadoEn: string
  /** Va en el próximo `PUT`; si no coincide, 409 «Conflicto de edición». */
  version: string
}

export interface PreguntaDelBanco {
  /** Hasta 200 caracteres. Una categoría escrita de otra forma se une a la existente. */
  categoria: string
  /** Hasta 5000 caracteres. */
  texto: string
}

/** Lo que entró de una carga, y cuántas se saltaron por estar ya en su categoría (o repetidas en la carga). */
export interface ResultadoCarga {
  creadas: BancoPregunta[]
  omitidas: number
}

/** Por categoría y, dentro de cada una, en el orden en que se cargaron. */
export function listarBanco() {
  return http.get<BancoPregunta[]>('/banco-preguntas').then((r) => r.data)
}

/** 400 `texto: …` si ya está en esa categoría (sin mirar mayúsculas, tildes ni signos de los bordes). */
export function crearEnBanco(body: PreguntaDelBanco) {
  return http.post<BancoPregunta>('/banco-preguntas', body).then((r) => r.data)
}

export function editarEnBanco(id: number, body: PreguntaDelBanco & { version: string }) {
  return http.put<BancoPregunta>(`/banco-preguntas/${id}`, body).then((r) => r.data)
}

/** Las copias ya agregadas a proyectos se quedan. */
export function borrarDelBanco(id: number) {
  return http.delete(`/banco-preguntas/${id}`).then(() => undefined)
}

/** Hasta 500 de una vez, cada una con su categoría (lo que se cargó de un .txt o un .csv, ya revisado). */
export function cargarEnBanco(preguntas: PreguntaDelBanco[]) {
  return http.post<ResultadoCarga>('/banco-preguntas/lote', { preguntas }).then((r) => r.data)
}
