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

/**
 * Una cuenta con materialidad específica (2026-09-23). Son **varias**: el caso de la cátedra lista cuatro.
 *
 * `materialidad` **solo viene de vuelta** — la calcula el backend con
 * `materialidad de desempeño × √(saldo ÷ base)` y lo que mande el cliente se ignora. Es `null` mientras
 * falte el desempeño o la base.
 */
export interface MaterialidadEspecificaCampos {
  cuenta: string
  saldo: number
  orden: number
  /** Un dato que escribe el auditor (2026-09-30). Puede ser negativo y no entra en el cálculo. */
  resultadoNormalizado?: number | null
}

export interface MaterialidadEspecifica extends MaterialidadEspecificaCampos {
  materialidad: number | null
}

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
   * «Resultado normalizado» (auditoría, 2026-09-30): un dato que escribe el auditor junto a la materialidad
   * global y a la de desempeño. Puede ser negativo (una pérdida) y no entra en ningún cálculo.
   */
  resultadoNormalizado?: number | null
  resultadoNormalizadoDesempeno?: number | null
  /**
   * El denominador de la materialidad específica: ingresos o total del activo, **lo elige el auditor**.
   * El papel de la cátedra rotula esa columna "INGRESO /ACTIVO" — BEBA usa los ingresos y MACOFI el
   * activo, cuyo punto de referencia era otro. Es una sola base para todas las cuentas.
   */
  baseMaterialidadEspecifica: number | null
  /** V68 (NIA 320): por qué ese punto de referencia y ese porcentaje. */
  justificacion?: string | null
  /** V68 (NIA 450): en **fracción** de la materialidad global, entre 0,01 y 0,05. */
  porcentajeInsignificante?: number | null
  /** Reemplazo completo: llega la lista entera. Omitirla (`undefined`) deja la guardada. */
  materialidadesEspecificas?: MaterialidadEspecificaCampos[]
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
  /** V68: el umbral de errores claramente insignificantes, sobre la materialidad global. */
  valorInsignificante: number | null
  /** Siempre viene, aunque sea vacía: quien la recorra no tiene que preguntar. */
  materialidadesEspecificas: MaterialidadEspecifica[]
}

export function getMaterialidad(faseId: number) {
  return http.get<Materialidad>(`/fases/${faseId}/materialidad`).then((r) => r.data)
}

export function guardarMaterialidad(faseId: number, body: MaterialidadCampos) {
  return http.put<Materialidad>(`/fases/${faseId}/materialidad`, body).then((r) => r.data)
}
