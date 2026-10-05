import { http } from '@/api/http'

/**
 * Las marcas de «Completo» de los apartados de las fichas de texto (1.1, 1.2 y 2.1; backend V46, 2026-10-04).
 *
 * Un apartado se da por completo cuando lo marca una persona, no cuando la pantalla deduce que tiene algo escrito.
 * La marca lleva quién la puso y cuándo, y la **huella** del contenido en ese momento (`lib/ficha`): si el contenido
 * cambia después, deja de coincidir y la pantalla lo vuelve a mostrar «En redacción». Para el backend la huella es
 * opaca.
 *
 * Marcar o desmarcar en una sub-fase revisada o aprobada responde 409, como editar su contenido; una clave que la
 * sub-fase no tiene, 400.
 */
export interface MarcaApartado {
  /** El campo o la lista del formulario: `sectorEconomico`, `competidores`… */
  clave: string
  huella: string
  marcadoPor: number
  marcadoPorNombre: string | null
  /** Instante ISO (TIMESTAMPTZ). */
  marcadoEn: string
}

export function getMarcasApartados(faseId: number) {
  return http.get<MarcaApartado[]>(`/fases/${faseId}/apartados`).then((r) => r.data)
}

export function marcarApartado(faseId: number, clave: string, huella: string) {
  return http.put<MarcaApartado>(`/fases/${faseId}/apartados/${clave}`, { huella }).then((r) => r.data)
}

export function desmarcarApartado(faseId: number, clave: string) {
  return http.delete(`/fases/${faseId}/apartados/${clave}`).then(() => undefined)
}
