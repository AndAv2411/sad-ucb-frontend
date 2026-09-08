import { http } from '@/api/http'

/**
 * Ciclos de auditoría: catálogo **por proyecto** (Compras, Ventas, Nómina…).
 *
 * Sirven para emparejar evidencias entre sub-fases: un cuestionario de control
 * interno (3.1) y su flujograma (3.2) del mismo ciclo se relacionan por
 * `evidencia.cicloId`. Por eso el catálogo es uno solo del proyecto y **no** uno
 * por pantalla: si cada sub-fase tuviera el suyo, ese emparejamiento se
 * rompería.
 *
 * El nombre es único dentro del proyecto: repetirlo devuelve **409**
 * (`CicloAuditoriaYaExisteException`).
 */

export interface CicloAuditoria {
  id: number
  proyectoId: number
  nombre: string
  descripcion: string | null
  creadoEn: string
}

export interface CicloAuditoriaCreate {
  nombre: string
  descripcion?: string | null
}

/** Cualquier miembro del proyecto puede listarlos y crearlos. */
export function listarCiclos(proyectoId: number) {
  return http.get<CicloAuditoria[]>(`/proyectos/${proyectoId}/ciclos`).then((r) => r.data)
}

export function crearCiclo(proyectoId: number, body: CicloAuditoriaCreate) {
  return http.post<CicloAuditoria>(`/proyectos/${proyectoId}/ciclos`, body).then((r) => r.data)
}

/** Editar y borrar cuelgan del id del ciclo, no del proyecto: es otra jerarquía. */
export function actualizarCiclo(cicloId: number, body: CicloAuditoriaCreate) {
  return http.put<CicloAuditoria>(`/ciclos/${cicloId}`, body).then((r) => r.data)
}

export function borrarCiclo(cicloId: number) {
  return http.delete(`/ciclos/${cicloId}`).then(() => undefined)
}
