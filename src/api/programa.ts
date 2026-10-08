import type { RespaldoNormativo } from '@/lib/ia'
import { http, TIMEOUT_IA_MS } from '@/api/http'

/**
 * Programa de auditoría de la sub-fase 5.3 (Figura 35): cada procedimiento responde, normalmente, a un
 * riesgo evaluado en 4.3 (NIA 330). Un CRUD de filas como la matriz de riesgos: listar y crear cuelgan
 * de la fase; editar y borrar, del procedimiento.
 */

/** Las afirmaciones de la NIA 315, en una sola lista (transacciones y saldos). */
export type Asercion =
  | 'EXISTENCIA'
  | 'OCURRENCIA'
  | 'INTEGRIDAD'
  | 'EXACTITUD'
  | 'VALORACION'
  | 'CORTE'
  | 'CLASIFICACION'
  | 'DERECHOS_OBLIGACIONES'
  | 'PRESENTACION'

export const ETIQUETA_ASERCION: Record<Asercion, string> = {
  EXISTENCIA: 'Existencia',
  OCURRENCIA: 'Ocurrencia',
  INTEGRIDAD: 'Integridad',
  EXACTITUD: 'Exactitud',
  VALORACION: 'Valoración',
  CORTE: 'Corte',
  CLASIFICACION: 'Clasificación',
  DERECHOS_OBLIGACIONES: 'Derechos y obligaciones',
  PRESENTACION: 'Presentación',
}

export const ASERCIONES_OPCIONES = (Object.keys(ETIQUETA_ASERCION) as Asercion[]).map((valor) => ({
  valor,
  etiqueta: ETIQUETA_ASERCION[valor],
}))

export interface Procedimiento {
  id: number
  faseId: number
  /** El riesgo de 4.3 al que responde. `null` si es general o si el riesgo se borró. */
  riesgoId: number | null
  riesgoDescripcion: string | null
  /** El ciclo o la cuenta, exactamente uno (V52, B7). Los dos en `null` solo si es anterior a V52 o se borró el ciclo. */
  cicloId: number | null
  cicloNombre: string | null
  cuenta: string | null
  procedimiento: string
  /** Un procedimiento puede probar más de una (auditoría, 2026-09-30). En el orden del catálogo. */
  aserciones: Asercion[]
  /**
   * Texto, tal como se eligió ("Luis Quispe · Auditor junior"). Normalmente alguien del equipo del encargo de 2.1,
   * que puede no tener cuenta en el sistema (V34, 2026-09-29).
   */
  responsable: string | null
  /** Referencia al papel de trabajo donde se documenta ("C-1"). */
  referenciaPapelTrabajo: string | null
  referenciaNia: string | null
  /** Procedencia, no aceptación: queda aunque se edite. */
  sugeridoPorIa: boolean
  /** Aceptado de una sugerencia sin una norma de la base (V54). Procedencia: no cambia al editar. */
  sinRespaldoNormativo: boolean
  justificacionAceptacion: string | null
  creadoEn: string
  version: string
}

export interface ProcedimientoCreate {
  procedimiento: string
  riesgoId: number | null
  /** Uno de los dos (V52): sin ninguno, 400 en `cicloId`; con los dos, 400 en `cuenta`. */
  cicloId: number | null
  cuenta: string | null
  /** Un procedimiento puede probar más de una (auditoría, 2026-09-30). En el orden del catálogo. */
  aserciones: Asercion[]
  responsable: string | null
  referenciaPapelTrabajo: string | null
  referenciaNia: string | null
  /** Solo al editar: 409 si alguien lo cambió mientras tanto. */
  version?: string | null
  /** Solo al crear, al aceptar una sugerencia de la IA. */
  sugeridoPorIa?: boolean
  /** Solo al crear, con `sugeridoPorIa` (V54): la sugerencia no traía una norma de la base. */
  sinRespaldoNormativo?: boolean
  /** Obligatoria con `sugeridoPorIa` (ver `lib/ia.ts`). */
  justificacionAceptacion?: string | null
}

export interface SugerenciaProcedimiento {
  riesgoId: number
  riesgoDescripcion: string
  /** El ciclo del riesgo: el procedimiento aceptado cae en el mismo grupo del programa. */
  cicloId: number | null
  /** Para un riesgo sin ciclo, la cuenta que propuso la IA (V52); `null` con ciclo o si no la dio. */
  cuenta: string | null
  procedimiento: string
  /** Vacía si el modelo no dio una de las aserciones válidas. */
  aserciones: Asercion[]
  referenciaNia: string | null
  justificacion: string | null
}

export interface SugerenciasProcedimiento {
  sugerencias: SugerenciaProcedimiento[]
  /** Los riesgos para los que se pidieron: primero los sin procedimientos, luego por puntuación. */
  riesgosConsultados: { id: number; descripcion: string }[]
  /** Los que quedaron fuera por el tope de la consulta. */
  riesgosSinConsultar: number
  normasConsultadas: string[]
  /** Cuánto respaldo normativo tuvo la consulta (2026-10-08): sin base, la IA sugiere igual y no cita. */
  respaldo: RespaldoNormativo
  /**
   * Lo demás que la IA leyó del proyecto, en palabras (2026-09-29): «Materialidad de 4.1, con 4 cuentas»,
   * «Alcance y objetivos de 2.1», «2 hallazgos del proyecto», «1 observación del revisor»…
   */
  fuentesConsultadas: string[]
  modelo: string
}

export function listarProcedimientos(faseId: number) {
  return http.get<Procedimiento[]>(`/fases/${faseId}/procedimientos`).then((r) => r.data)
}

export function crearProcedimiento(faseId: number, body: ProcedimientoCreate) {
  return http.post<Procedimiento>(`/fases/${faseId}/procedimientos`, body).then((r) => r.data)
}

export function actualizarProcedimiento(id: number, body: ProcedimientoCreate) {
  return http.put<Procedimiento>(`/procedimientos/${id}`, body).then((r) => r.data)
}

export function borrarProcedimiento(id: number) {
  return http.delete(`/procedimientos/${id}`).then(() => undefined)
}

/** Punto 2 del candado. No guarda nada; ~1 minuto con el modelo local, de ahí el tope largo. */
export function sugerirProcedimientos(faseId: number) {
  return http
    .post<SugerenciasProcedimiento>(`/fases/${faseId}/procedimientos/sugerencias-ia`, undefined, {
      timeout: TIMEOUT_IA_MS,
    })
    .then((r) => r.data)
}
