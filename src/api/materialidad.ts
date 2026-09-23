import { http } from '@/api/http'

/**
 * Contenido de la sub-fase 4.1 — Materialidad (Figura 30).
 *
 * Como el resto de los formularios de fase, el `GET` responde 200 con todo en
 * `null` si no se llenó — nunca 404.
 *
 * **Los campos calculados solo vienen de vuelta, no se envían**:
 * `valorCalculado`, `valorDesempenoCalculado` y el rango del criterio los
 * deriva el backend. Lo que sí se manda es el **redondeo manual**, que es
 * criterio del auditor y no una fórmula.
 *
 * Ojo con las escalas de porcentaje: `porcentajeSeleccionado` y
 * `porcentajeDesempeno` van en **fracción** (0.05 = 5 %), mientras que
 * `rangoPieMin`/`rangoPieMax` van en **puntos** (3.00 = 3 %). La conversión
 * vive en `lib/materialidad.ts`.
 */

export interface MaterialidadCampos {
  /** Entidad de interés público: cambia el rango de criterio aplicable. */
  empresaPie: boolean
  puntoReferencia: string | null
  valorBase: number | null
  rangoPieMin: number | null
  rangoPieMax: number | null
  porcentajeSeleccionado: number | null
  valorRedondeado: number | null
  /**
   * El rango del % de desempeño, en **puntos porcentuales** como el rango PIE (2026-09-23): se elige primero y
   * el % usado tiene que caer dentro. `null` en filas guardadas antes de que existiera.
   */
  rangoDesempenoMin: number | null
  rangoDesempenoMax: number | null
  porcentajeDesempeno: number | null
  valorDesempenoRedondeado: number | null
  /**
   * Bloqueo optimista (desde el 2026-09-16, igual que 1.1–2.2): la que vino al
   * cargar, devuelta tal cual. Si alguien guardó mientras tanto → 409
   * "Conflicto de edición" y no se escribe nada. `null` no compara.
   */
  version: string | null
}

export interface Materialidad extends MaterialidadCampos {
  /** Calculados por el backend; se muestran, nunca se envían. */
  materialidadCriterioMin: number | null
  materialidadCriterioMax: number | null
  valorCalculado: number | null
  valorDesempenoCalculado: number | null
}

export function getMaterialidad(faseId: number) {
  return http.get<Materialidad>(`/fases/${faseId}/materialidad`).then((r) => r.data)
}

export function guardarMaterialidad(faseId: number, body: MaterialidadCampos) {
  return http.put<Materialidad>(`/fases/${faseId}/materialidad`, body).then((r) => r.data)
}
