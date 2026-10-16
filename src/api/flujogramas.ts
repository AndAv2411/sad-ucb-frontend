import { http } from '@/api/http'

/**
 * El flujograma de cada ciclo de la 3.2 (backend V63, pedido P8 de la presentación del 2026-10-13): gerente, supervisor
 * o socio lo aprueban o lo rechazan con motivo, como las preguntas de la 3.1. `PENDIENTE` es no tener decisión o tenerla
 * sobre otros archivos: subir otro, una versión nueva (también desde el editor) o borrar uno lo vuelve pendiente.
 */
export type EstadoFlujograma = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO'

export interface FlujogramaCiclo {
  cicloId: number
  cicloNombre: string
  /** Los flujogramas vigentes del ciclo en la 3.2. */
  evidenciaIds: number[]
  estado: EstadoFlujograma
  /** La revisión, solo si sigue valiendo; pendiente, en `null`. */
  motivo: string | null
  revisadoPor: number | null
  revisadoPorNombre: string | null
  revisadoEn: string | null
}

/** Solo los ciclos con flujogramas en la 3.2, por nombre. Los archivos sin ciclo no entran. */
export function listarFlujogramas(faseId: number) {
  return http.get<FlujogramaCiclo[]>(`/fases/${faseId}/flujogramas`).then((r) => r.data)
}

/**
 * `evidenciaIds`: los flujogramas del ciclo que se tienen a la vista. Si ya no son los vigentes, 409 «Flujograma
 * desactualizado» y hay que recargar. 409 con la 3.2 revisada o aprobada; 403 si no se es gerente, supervisor o socio.
 */
export function aprobarFlujograma(faseId: number, cicloId: number, evidenciaIds: number[]) {
  return http
    .post<FlujogramaCiclo>(`/fases/${faseId}/flujogramas/${cicloId}/aprobar`, { evidenciaIds })
    .then((r) => r.data)
}

/** El motivo es obligatorio (400 sin él). Le llega un aviso a quien subió los archivos. */
export function rechazarFlujograma(faseId: number, cicloId: number, evidenciaIds: number[], motivo: string) {
  return http
    .post<FlujogramaCiclo>(`/fases/${faseId}/flujogramas/${cicloId}/rechazar`, { evidenciaIds, motivo })
    .then((r) => r.data)
}
