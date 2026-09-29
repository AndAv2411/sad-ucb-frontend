import { http, TIMEOUT_ARCHIVOS_MS } from '@/api/http'
import type { PageQuery } from '@/types/api'
import type { NivelRiesgo, TipoElementoMuestra } from '@/types/domain'
import type { FilaPreview, MapeoColumnas } from '@/lib/muestreo'

/**
 * Muestreo de auditoría (sub-fase 4.2, Figuras 31-33).
 *
 * Es el flujo más largo del sistema, en tres pasos: **población → configuración
 * → resultado**. Todo cuelga de `/fases/{id}/muestreo`, salvo lo que se indica.
 *
 * Solo acepta **.xlsx**. La importación es de **reemplazo completo**: vuelve a
 * cero la población, las partidas específicas y cualquier muestra ya calculada.
 */

export interface PoblacionElemento {
  id: number
  numeroFila: number | null
  codigo: string | null
  cliente: string | null
  saldo: number | null
  /** Marcado como partida específica. */
  seleccionado: boolean
}

export interface PoblacionPaginada {
  elementos: PoblacionElemento[]
  pagina: number
  totalPaginas: number
  totalElementos: number
  poblacionNombre: string | null
  totalRegistrosPoblacion: number | null
  totalMontoPoblacion: number | null
}

export interface PoblacionResumen {
  poblacionNombre: string | null
  totalRegistrosPoblacion: number | null
  totalMontoPoblacion: number | null
}

/** Un cliente que no se importó por no tener saldo. */
export interface FilaOmitida {
  filaExcel: number
  numeroRegistro: number | null
  cliente: string | null
}

/**
 * Lo que devuelve la importación (2026-09-22): el resumen más lo que quedó
 * afuera o no entra a la muestra. No se guarda: se muestra una vez, al importar.
 */
export interface ResumenImportacion extends PoblacionResumen {
  omitidasSinSaldo: FilaOmitida[]
  /** Filas del Excel sin número, código ni cliente: totales o subtotales. */
  filasNoDatos: number[]
  /** Se importan y suman al total, pero no entran a la muestra (ni sorteo ni partida específica). */
  saldosNegativos: number
  saldosEnCero: number
}

/**
 * El cuestionario de muestreo (NIA 530), desde el 2026-09-22: cuatro decisiones del auditor y la
 * justificación. Todo lo demás —el factor de confiabilidad, el intervalo, el tamaño, el valor de la
 * población— lo deriva el backend y llega en `calculo`. **El factor ya no se teclea.**
 */
export interface ConfiguracionMuestreo {
  /** El error tolerable. Normalmente la global calculada de 4.1. Tiene que ser > 0. */
  materialidadEjecucion: number | null
  /** Monto que se espera encontrar mal. Vacío = esperar cero errores. */
  incorreccionEsperada: number | null
  /** Normalmente el que sale de la matriz de 4.3. */
  riesgoIncorreccionMaterial: NivelRiesgo | null
  /** ¿Hay una revisión analítica u otra prueba sustantiva sobre la misma afirmación? */
  otrosProcedimientosSustantivos: boolean
  /**
   * La ficha de la prueba (2026-09-23): las siete respuestas del papel de trabajo que describen **qué
   * prueba es**. No entran en ningún cálculo — son lo que un revisor necesita para saber qué se probó.
   * Antes caían todas en `justificacion`, que quedó de cajón de sastre.
   */
  finalidadPrueba: string | null
  cuentaExaminada: string | null
  objetivoPrueba: string | null
  poblacionProbada: string | null
  unidadMuestreo: string | null
  procedimiento: string | null
  definicionError: string | null
  justificacion: string | null
  /**
   * Bloqueo optimista (desde el 2026-09-16): la que vino al cargar, devuelta tal
   * cual; si no coincide → 409 "Conflicto de edición". Ojo: la fila también
   * cambia al subir la población o ejecutar, así que eso hecho por otra persona
   * cuenta como conflicto — a propósito, cambian los datos de base.
   */
  version: string | null
}

/**
 * Cómo sale el tamaño de la muestra, paso por paso. Se calcula al vuelo en el backend; es `null`
 * mientras falte la materialidad de ejecución o el riesgo.
 */
export interface CalculoMuestreo {
  /** En tanto por uno: 0,05 es un 5 %. */
  riesgoAceptacionIncorrecta: number
  factorConfiabilidad: number
  /** `null` si no se espera ninguna incorrección: no hay nada que ampliar. */
  factorExpansion: number | null
  incorreccionEsperadaAjustada: number | null
  intervalo: number
  /** Unidades monetarias a seleccionar; las filas que salen pueden ser menos. */
  tamanoMuestra: number
}

/** La corrida ya ejecutada. Con el arranque y el intervalo, la muestra se reconstruye (NIA 230). */
export interface EjecucionMuestreo {
  arranqueAleatorio: number
  elementosSeleccionados: number
}

export interface ConfiguracionMuestreoCompleta extends ConfiguracionMuestreo {
  /** Resumen de la población, de solo lectura. */
  poblacionNombre: string | null
  totalRegistrosPoblacion: number | null
  totalMontoPoblacion: number | null
  /** Saldos positivos marcados como partida específica: se examinan al 100 %, no son muestreo. */
  valorPartidasEspecificas: number | null
  /** El resto de los saldos positivos: la población que sí se sortea. Sobre ella sale el tamaño. */
  valorPoblacionSujetaAMuestreo: number | null
  calculo: CalculoMuestreo | null
  /** `null` si todavía no se ejecutó, o si algo cambió después (cuestionario, población, partidas). */
  ejecucion: EjecucionMuestreo | null
}

export interface ElementoMuestra {
  id: number
  tipo: TipoElementoMuestra
  numeroRegistro: number | null
  cliente: string | null
  saldo: number | null
}

/** Una hoja visible del Excel. `indice` es su posición en el libro, contando las ocultas. */
export interface HojaExcel {
  indice: number
  nombre: string
}

export interface VistaPreviaPoblacion {
  /** Solo las visibles: una oculta suele ser una tabla auxiliar, no la población. */
  hojas: HojaExcel[]
  /** La que se previsualizó; hay que mandar la misma al importar. */
  hoja: number
  filas: FilaPreview[]
  /** Primera fila de la tanda devuelta, 1-based (2026-09-24). */
  desdeFila: number
  /** Última fila de la tanda, 1-based. */
  hastaFila: number
  /** Cuántas filas tiene la hoja: con `hastaFila`, dice si quedan más por mirar. */
  totalFilas: number
}

/**
 * Paso 1: lee una tanda de filas **sin persistir nada**, para que el usuario
 * vea el archivo crudo y diga dónde está la cabecera y qué es cada columna.
 *
 * `hoja` (2026-09-22) es opcional: sin ella el backend usa la primera hoja
 * visible, y la respuesta dice cuáles hay para poder elegir otra.
 *
 * `desdeFila` (2026-09-24, 1-based) pide la tanda que empieza ahí. Sirve para
 * seguir buscando la cabecera en una planilla con carátula: antes la vista
 * previa llegaba hasta la fila 15 y no había forma de ver más abajo.
 */
export function vistaPreviaPoblacion(
  faseId: number,
  archivo: File,
  hoja?: number | null,
  desdeFila?: number | null,
) {
  const form = new FormData()
  form.append('archivo', archivo)
  // `!= null` y no un `if (hoja)`: la hoja 0 es una hoja.
  const params = {
    ...(hoja != null ? { hoja } : {}),
    ...(desdeFila != null ? { desdeFila } : {}),
  }
  return http
    .post<VistaPreviaPoblacion>(`/fases/${faseId}/muestreo/poblacion/vista-previa`, form, {
      params,
      timeout: TIMEOUT_ARCHIVOS_MS,
    })
    .then((r) => r.data)
}

export interface ImportarPoblacionArgs extends MapeoColumnas {
  archivo: File
  /** Índice base 0 de la primera fila de datos — ver `lib/muestreo.ts`. */
  filaHeader: number
  nombrePoblacion?: string | null
  /** La misma hoja que se previsualizó. Sin ella, la primera visible. */
  hoja?: number | null
}

/**
 * Paso 2: importa de verdad. Los parámetros van como **query params** (el
 * backend los declara con `@RequestParam`, igual que en `POST /evidencias`), y
 * el multipart lleva solo el archivo.
 *
 * Además de cargar la población, **guarda el Excel como evidencia**
 * (`contexto=POBLACION_MUESTREO`), así que no hace falta subirlo aparte.
 */
export function importarPoblacion(faseId: number, args: ImportarPoblacionArgs) {
  const form = new FormData()
  form.append('archivo', args.archivo)
  return http
    .post<ResumenImportacion>(`/fases/${faseId}/muestreo/poblacion`, form, {
      params: {
        filaHeader: args.filaHeader,
        // Sin columna no se manda: el backend las declara opcionales. `!= null`
        // y no un `if`: la columna A es el índice 0.
        ...(args.colNumeroFila != null ? { colNumeroFila: args.colNumeroFila } : {}),
        ...(args.colCodigo != null ? { colCodigo: args.colCodigo } : {}),
        ...(args.colCliente != null ? { colCliente: args.colCliente } : {}),
        colSaldo: args.colSaldo,
        ...(args.hoja != null ? { hoja: args.hoja } : {}),
        ...(args.nombrePoblacion ? { nombrePoblacion: args.nombrePoblacion } : {}),
      },
      // Una población real puede traer decenas de miles de filas: subirla y
      // parsearla no entra en el tope general.
      timeout: TIMEOUT_ARCHIVOS_MS,
    })
    .then((r) => r.data)
}

/** Paginado: una población real puede tener decenas de miles de filas. */
export function getPoblacion(faseId: number, query: PageQuery = {}) {
  return http
    .get<PoblacionPaginada>(`/fases/${faseId}/muestreo/poblacion`, {
      params: { page: query.page ?? 0, size: query.size ?? 20 },
    })
    .then((r) => r.data)
}

/**
 * Partidas específicas: los saldos que el auditor elige a mano por anómalos o
 * grandes. Es **reemplazo completo del conjunto** — los ids enviados quedan
 * seleccionados y los demás dejan de estarlo, así que hay que mandar la lista
 * entera y no solo lo que cambió.
 */
export function guardarPartidasEspecificas(faseId: number, poblacionElementoIds: number[]) {
  return http
    .post(`/fases/${faseId}/muestreo/partidas-especificas`, { poblacionElementoIds })
    .then(() => undefined)
}

/**
 * Un elemento que la revisión aritmética señala, con el motivo. **No es la IA**: son seis reglas y
 * ninguna inventa un umbral — las dos que tienen uno lo toman del modelo (el intervalo de muestreo, la
 * materialidad de ejecución) y, si el cuestionario está incompleto, no se aplican.
 */
export interface CandidatoRevision {
  poblacionElementoId: number
  numeroFila: number | null
  codigo: string | null
  cliente: string | null
  saldo: number | null
  /** Si el auditor ya lo marcó como partida específica. */
  yaSeleccionado: boolean
  /** Puede tener varios: grande y además repetido. */
  motivos: string[]
}

export interface RevisionPoblacion {
  /** Contra qué se comparó. `null` si el cuestionario está incompleto y esa regla no se aplicó. */
  intervalo: number | null
  materialidadEjecucion: number | null
  /** Cuántos elementos se miraron, para que "3 candidatos" tenga denominador. */
  revisados: number
  /**
   * Observación agregada, no un motivo por elemento. Se probó como motivo contra la planilla real de la
   * cátedra y marcaba 93 de 462 filas —el 20 % de esa cartera no tiene centavos—, ahogando a los 11
   * candidatos de verdad: un importe redondo solo dice algo cuando los redondos son raros.
   */
  importesSinCentavos: number
  candidatos: CandidatoRevision[]
}

/**
 * Qué conviene revisar de la población antes de sortear. Se calcula al vuelo en el backend y no se
 * guarda: si cambia la materialidad, los candidatos cambian solos.
 *
 * **Señala, no marca**: confirmar una partida específica sigue siendo `guardarPartidasEspecificas`.
 */
export function getRevisionPoblacion(faseId: number) {
  return http.get<RevisionPoblacion>(`/fases/${faseId}/muestreo/revision`).then((r) => r.data)
}

export function getConfiguracion(faseId: number) {
  return http.get<ConfiguracionMuestreoCompleta>(`/fases/${faseId}/muestreo`).then((r) => r.data)
}

export function guardarConfiguracion(faseId: number, body: ConfiguracionMuestreo) {
  return http
    .put<ConfiguracionMuestreoCompleta>(`/fases/${faseId}/muestreo`, body)
    .then((r) => r.data)
}

/**
 * Calcula intervalo y tamaño de muestra y corre la selección sistemática.
 * Devuelve los elementos seleccionados. Responde **400** si la configuración
 * está incompleta, el factor no es numérico o la población está vacía.
 */
export function ejecutarMuestreo(faseId: number) {
  return http.post<ElementoMuestra[]>(`/fases/${faseId}/muestreo/ejecutar`).then((r) => r.data)
}

export function getResultado(faseId: number) {
  return http.get<ElementoMuestra[]>(`/fases/${faseId}/muestreo/resultado`).then((r) => r.data)
}

/**
 * Confirma la muestra. **No cambia el estado de la fase**: solo valida que
 * `ejecutar` haya corrido. Mandar la fase a revisión es una acción aparte, la
 * del encabezado.
 */
export function confirmarMuestreo(faseId: number) {
  return http.post<ElementoMuestra[]>(`/fases/${faseId}/muestreo/confirmar`).then((r) => r.data)
}
