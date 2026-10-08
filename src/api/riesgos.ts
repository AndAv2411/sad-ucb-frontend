import type { RespaldoNormativo } from '@/lib/ia'
import { http, TIMEOUT_IA_MS } from '@/api/http'
import type { ManejoRiesgo, NivelRiesgo } from '@/types/domain'

/**
 * Matriz de riesgos de la sub-fase 4.3 (Figura 29) y su mapa de calor.
 *
 * A diferencia del resto de la fase 4, acá no hay un único formulario: es un
 * CRUD de filas. Por eso el recurso cuelga de la fase para listar y crear, y
 * del propio riesgo para editar y borrar.
 */

export interface Riesgo {
  id: number
  faseId: number
  descripcion: string
  /** El ciclo de auditoría del proyecto (2026-09-30; antes era una categoría de texto libre). */
  cicloId: number | null
  cicloNombre: string | null
  manejoRiesgo: ManejoRiesgo | null
  impacto: number | null
  probabilidad: number | null
  /**
   * `impacto × probabilidad`, **calculada por el backend** (columna generada en
   * la base). Se muestra, nunca se envía.
   */
  puntuacion: number | null
  /**
   * Modelo de riesgo de auditoría (2026-09-17). `riesgoInherente` y
   * `riesgoIncorreccionMaterial` los **deriva el backend** —como `puntuacion`—: se muestran, nunca
   * se envían. La regla también vive en `lib/riesgo.ts`, que es la que usa el diálogo en vivo.
   */
  riesgoInherente: NivelRiesgo | null
  riesgoControl: NivelRiesgo | null
  riesgoIncorreccionMaterial: NivelRiesgo | null
  riesgoDeteccion: NivelRiesgo | null
  /** «Estrategia de auditoría» en la pantalla desde el 2026-10-01; el campo de la API conserva su nombre. */
  estrategiaControl: string | null
  comentarios: string | null
  /** Por qué ese impacto y esa probabilidad (V43, pedido del Dr. Mendoza). */
  justificacionNivel: string | null
  /**
   * Procedencia, no aceptación: `true` si el riesgo entró aceptando una sugerencia de la IA, aunque
   * después se haya editado. El backend la conserva para siempre (trazabilidad pedagógica).
   */
  sugeridoPorIa: boolean
  /** Aceptado de una sugerencia que la IA no apoyó en una norma de la base (V54). Procedencia: no cambia al editar. */
  sinRespaldoNormativo: boolean
  /** Por qué el equipo aceptó la sugerencia de la IA. Solo en riesgos con `sugeridoPorIa`. */
  justificacionAceptacion: string | null
  referenciaNia: string | null
  creadoEn: string
  /** Para el bloqueo optimista al editar (ver `RiesgoCreate.version`). */
  version: string
}

/** Lo que acepta el `POST`/`PUT`. Sin `puntuacion`: la deriva el backend. */
export interface RiesgoCreate {
  descripcion: string
  /** Un ciclo del mismo proyecto: si no, 400 `cicloId: …`. */
  cicloId: number | null
  manejoRiesgo: ManejoRiesgo | null
  impacto: number | null
  probabilidad: number | null
  estrategiaControl: string | null
  comentarios: string | null
  justificacionNivel: string | null
  referenciaNia: string | null
  /** Lo único valorable a mano del modelo de riesgo: el resto se deriva. */
  riesgoControl: NivelRiesgo | null
  riesgoDeteccion: NivelRiesgo | null
  /**
   * Solo al editar (desde el 2026-09-16): la versión de la fila tal como estaba
   * al abrir el diálogo. Si alguien la editó mientras tanto → 409 "Conflicto de
   * edición" y no se escribe nada. Al crear se ignora.
   */
  version?: string | null
  /** Solo al crear: `true` al aceptar una sugerencia de la IA. Al editar el backend lo ignora. */
  sugeridoPorIa?: boolean
  /** Solo al crear, con `sugeridoPorIa` (V54): la sugerencia no traía una norma de la base (`sinRespaldoNormativo`). */
  sinRespaldoNormativo?: boolean
  /**
   * Obligatoria al crear con `sugeridoPorIa` (al menos 10 caracteres, `lib/ia.ts`). Al editar un riesgo de la IA
   * corrige la que había; `null` o ausente la deja como estaba.
   */
  justificacionAceptacion?: string | null
}

/** Una sugerencia de la IA: los campos del alta de un riesgo, más el porqué, que no se guarda. */
export interface SugerenciaRiesgo {
  descripcion: string
  /** El ciclo del proyecto que eligió la IA; `null` si no eligió ninguno. */
  cicloId: number | null
  cicloNombre: string | null
  /** Puede venir vacío: si el modelo no dio una valoración, no se inventa. */
  impacto: number | null
  probabilidad: number | null
  /** Solo normas que la IA recuperó de la base de conocimientos: una cita inventada llega vacía. */
  referenciaNia: string | null
  /** De dónde sale el riesgo: se muestra y no se guarda. */
  justificacion: string | null
  /** Por qué ese impacto y esa probabilidad: si se acepta la sugerencia, se guarda con el riesgo. */
  justificacionNivel: string | null
}

export interface SugerenciasRiesgo {
  sugerencias: SugerenciaRiesgo[]
  /** Los archivos de 3.1 que la IA leyó. */
  cuestionariosLeidos: string[]
  /** Los que no pudo leer, con el motivo (una imagen, un PDF escaneado, un .xls viejo). */
  cuestionariosOmitidos: { nombreArchivo: string; motivo: string }[]
  normasConsultadas: string[]
  /** Cuánto respaldo normativo tuvo la consulta (2026-10-08): sin base, la IA sugiere igual y no cita. */
  respaldo: RespaldoNormativo
  /** El perfil o los cuestionarios no entraron enteros en lo que el modelo puede leer. */
  contextoRecortado: boolean
  /**
   * Lo demás que la IA leyó del proyecto, en palabras (2026-09-29): «Materialidad de 4.1, con 4 cuentas»,
   * «Alcance y objetivos de 2.1», «2 hallazgos del proyecto», «1 observación del revisor»…
   */
  fuentesConsultadas: string[]
  modelo: string
}

/**
 * Una celda de la grilla 5×5 con riesgos. **El backend solo devuelve las celdas
 * ocupadas**, así que hay que completar el resto antes de dibujar — lo hace
 * `construirGrilla` en `lib/riesgo.ts`. Tampoco clasifica en bandas: eso es
 * decisión del frontend.
 */
export interface CeldaMapaCalor {
  impacto: number
  probabilidad: number
  puntuacion: number
  cantidadRiesgos: number
}

export function listarRiesgos(faseId: number) {
  return http.get<Riesgo[]>(`/fases/${faseId}/riesgos`).then((r) => r.data)
}

export function crearRiesgo(faseId: number, body: RiesgoCreate) {
  return http.post<Riesgo>(`/fases/${faseId}/riesgos`, body).then((r) => r.data)
}

/** `cicloId`: solo los riesgos de ese ciclo; sin él, todos. */
export function getMapaCalor(faseId: number, cicloId?: number | null) {
  return http
    .get<CeldaMapaCalor[]>(`/fases/${faseId}/riesgos/mapa-calor`, {
      params: cicloId ? { cicloId } : undefined,
    })
    .then((r) => r.data)
}

/**
 * Sugerencias de la IA (punto 1 del candado pedagógico). **No guarda nada**: la sugerencia que el
 * usuario acepta entra por `crearRiesgo` con `sugeridoPorIa: true`. Con el modelo local tarda
 * alrededor de un minuto, así que usa el mismo tope largo que la base de conocimientos.
 */
export function sugerirRiesgos(faseId: number) {
  return http
    .post<SugerenciasRiesgo>(`/fases/${faseId}/riesgos/sugerencias-ia`, undefined, {
      timeout: TIMEOUT_IA_MS,
    })
    .then((r) => r.data)
}

/** Editar y borrar cuelgan del riesgo, no de la fase. */
export function actualizarRiesgo(riesgoId: number, body: RiesgoCreate) {
  return http.put<Riesgo>(`/riesgos/${riesgoId}`, body).then((r) => r.data)
}

export function borrarRiesgo(riesgoId: number) {
  return http.delete(`/riesgos/${riesgoId}`).then(() => undefined)
}
