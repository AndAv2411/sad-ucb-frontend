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

export interface ConfiguracionMuestreo {
  valorMonetarioPoblacion: number | null
  materialidadEjecucion: number | null
  factorConfianza: string | null
  justificacionFactorConfianza: string | null
  desviacionesEsperadas: string | null
  riesgoIncorreccionMaterial: NivelRiesgo | null
  reduccionRiesgoPruebasControles: string | null
  reduccionRiesgoOtrosProcedimientos: string | null
  /**
   * Bloqueo optimista (desde el 2026-09-16): la que vino al cargar, devuelta tal
   * cual; si no coincide → 409 "Conflicto de edición". Ojo: la fila también
   * cambia al subir la población o ejecutar, así que eso hecho por otra persona
   * cuenta como conflicto — a propósito, cambian los datos de base.
   */
  version: string | null
}

export interface ConfiguracionMuestreoCompleta extends ConfiguracionMuestreo {
  /** Resumen de la población, de solo lectura. */
  poblacionNombre: string | null
  totalRegistrosPoblacion: number | null
  totalMontoPoblacion: number | null
  /** Calculados por `POST /ejecutar`; nulos hasta entonces. */
  intervaloMuestreoCalculado: number | null
  tamanoMuestra: number | null
}

export interface ElementoMuestra {
  id: number
  tipo: TipoElementoMuestra
  numeroRegistro: number | null
  cliente: string | null
  saldo: number | null
}

/**
 * Paso 1: lee las primeras filas **sin persistir nada**, para que el usuario
 * vea el archivo crudo y diga dónde está la cabecera y qué es cada columna.
 */
export function vistaPreviaPoblacion(faseId: number, archivo: File) {
  const form = new FormData()
  form.append('archivo', archivo)
  return http
    .post<{ filas: FilaPreview[] }>(`/fases/${faseId}/muestreo/poblacion/vista-previa`, form, {
      timeout: TIMEOUT_ARCHIVOS_MS,
    })
    .then((r) => r.data.filas)
}

export interface ImportarPoblacionArgs extends MapeoColumnas {
  archivo: File
  /** Índice base 0 de la primera fila de datos — ver `lib/muestreo.ts`. */
  filaHeader: number
  nombrePoblacion?: string | null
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
    .post<PoblacionResumen>(`/fases/${faseId}/muestreo/poblacion`, form, {
      params: {
        filaHeader: args.filaHeader,
        colNumeroFila: args.colNumeroFila,
        colCodigo: args.colCodigo,
        colCliente: args.colCliente,
        colSaldo: args.colSaldo,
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
