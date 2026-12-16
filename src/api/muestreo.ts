import { http, TIMEOUT_ARCHIVOS_MS } from '@/api/http'
import { descargarArchivo } from '@/api/descargas'
import type { TipoElementoMuestra } from '@/types/domain'
import type { FilaPreview, MapeoColumnas } from '@/lib/muestreo'

/**
 * Sub-fase 4.2 — Muestreo (backend V39, 2026-09-30).
 *
 * **Muestreo aleatorio simple de registros**, reproducible por semilla, como el "Random Record
 * Sampling" de CaseWare IDEA que usa el equipo de auditoría. Sin cálculo detrás: el tamaño lo
 * escribe el auditor. Con la misma población, las mismas partidas específicas, el mismo tamaño, el
 * mismo rango y la misma semilla, sale exactamente la misma muestra.
 *
 * Una sub-fase tiene **varios muestreos**, uno por población (`/fases/{id}/muestreos`), y cada uno
 * cuelga de su id (`/muestreos/{id}/…`).
 */

/** Un muestreo en la lista de la sub-fase. */
export interface MuestreoResumen {
  id: number
  nombre: string
  poblacionNombre: string | null
  totalRegistrosPoblacion: number | null
  totalMontoPoblacion: number | null
  tamanoMuestra: number | null
  /** No nulo si hay un sorteo vigente. */
  ejecutadoEn: string | null
}

/** Lo que decide el auditor: nombre, ficha de la prueba y parámetros del sorteo (los de IDEA). */
export interface MuestreoCampos {
  nombre: string
  finalidadPrueba: string | null
  cuentaExaminada: string | null
  objetivoPrueba: string | null
  poblacionProbada: string | null
  unidadMuestreo: string | null
  procedimiento: string | null
  definicionError: string | null
  justificacion: string | null
  /** Cuántos registros sortear. */
  tamanoMuestra: number | null
  /** `null`: el sistema genera una al sortear, y la guarda. */
  semilla: number | null
  /** Primer y último número de registro que entran al sorteo; `null` = desde el primero / hasta el último. */
  registroDesde: number | null
  registroHasta: number | null
  permitirDuplicados: boolean
}

export interface MuestreoGuardar extends MuestreoCampos {
  /** La del último GET/PUT: si no coincide, 409 sin escribir nada. */
  version: string | null
}

export interface Muestreo extends MuestreoCampos {
  id: number
  faseId: number
  poblacionNombre: string | null
  totalRegistrosPoblacion: number | null
  totalMontoPoblacion: number | null
  /** Cuántos marcó el auditor: se examinan enteros y no entran al sorteo. */
  partidasEspecificas: number
  /** Cuántos pueden salir con el rango actual, sin las partidas específicas. */
  registrosElegibles: number
  /** Las posiciones («Reg.») de las partidas específicas: para estimar con un rango que todavía no se guardó. */
  posicionesPartidas: number[]
  ejecutadoEn: string | null
  elementosSorteados: number
  version: string
}

/**
 * Un valor de la fila original del Excel (2026-10-01, V42): número (salvo fechas) o texto tal como se ve; `null` si la
 * celda estaba vacía.
 */
export type ValorCelda = number | string | null

/**
 * Cómo se llaman, en el Excel de la población, las columnas que usa el sistema: «Valor total» donde se decía «Saldo»,
 * «Artículo» donde se decía «Cliente». `null` la que no se eligió. Toda la etiqueta es `null` en las poblaciones
 * importadas antes de V42: se usan las de siempre.
 */
export interface EtiquetasPoblacion {
  numero: string | null
  codigo: string | null
  descripcion: string | null
  importe: string | null
  /** Qué columna de `columnas` es el importe, para darle formato de monto; `null` si no hay. */
  indiceImporte: number | null
}

export interface PoblacionElemento {
  id: number
  /** El número de registro (1..N, en el orden del archivo): el del rango y el del sorteo. */
  posicion: number
  /** El n.º que traía el Excel (su columna de número, o la fila de la hoja). */
  numeroFila: number | null
  codigo: string | null
  cliente: string | null
  /** Opcional: no todos los registros tienen saldo. */
  saldo: number | null
  seleccionado: boolean
  /** La fila completa del Excel, una entrada por cada nombre de `columnas` (V42); `null` si se importó antes. */
  datos: ValorCelda[] | null
}

export interface PoblacionPaginada {
  elementos: PoblacionElemento[]
  pagina: number
  totalPaginas: number
  totalElementos: number
  poblacionNombre: string | null
  totalRegistrosPoblacion: number | null
  totalMontoPoblacion: number | null
  /** Los nombres de las columnas del Excel (V42); `null` si la población se importó antes. */
  columnas: string[] | null
  etiquetas: EtiquetasPoblacion | null
  /** Cuántas partidas específicas hay guardadas en toda la población, con o sin filtro (2026-10-02). */
  partidasEspecificas: number
  /**
   * Cuáles de `columnas` son numéricas (V45): al menos un número y ningún texto. Decide qué condiciones se ofrecen al
   * filtrar cada una. `null` en las poblaciones anteriores a V42.
   */
  columnasNumericas: boolean[] | null
}

/**
 * Cómo se compara una columna al filtrarla (backend `ModoFiltroPoblacion`, 2026-10-02). Los de texto valen en cualquier
 * columna y comparan sin distinguir mayúsculas; los numéricos, solo en las numéricas. `IGUAL` vale en las dos.
 */
export type ModoFiltro =
  | 'CONTIENE'
  | 'EMPIEZA'
  | 'NO_CONTIENE'
  | 'IGUAL'
  | 'MAYOR'
  | 'MAYOR_O_IGUAL'
  | 'MENOR'
  | 'MENOR_O_IGUAL'

/**
 * Un filtro de una columna. `columna` es la clave: `posicion` (el n.º de registro), `c0`, `c1`… (las del Excel) o, en
 * una población anterior a V42, `numero`, `codigo`, `cliente` o `saldo`. `valor` va como texto; un número, con punto
 * decimal.
 */
export interface FiltroColumna {
  columna: string
  modo: ModoFiltro
  valor: string
}

/** Qué parte de la población se pide y cómo (2026-10-02, B6). */
export interface VistaPoblacion {
  page: number
  size: number
  /** En el código y la descripción; si es un número, también el registro con ese número. */
  buscar?: string
  /** Solo las partidas específicas **guardadas**. */
  soloPartidas?: boolean
  /** La clave de la columna por la que se ordena; sin ella, por número de registro. */
  ordenarPor?: string | null
  direccion?: 'ASC' | 'DESC'
  /** Se combinan todos con Y: dos sobre la misma columna arman un rango. */
  filtros?: FiltroColumna[]
}

/** Lo que se sabe del archivo recién importado. Se muestra una vez; el detalle está en las observaciones. */
export interface ResumenImportacion {
  poblacionNombre: string | null
  totalRegistrosPoblacion: number | null
  totalMontoPoblacion: number | null
  sinSaldo: number
  filasNoDatos: number[]
  saldosNegativos: number
  saldosEnCero: number
  /** Filas saltadas porque decían «total» o «subtotal» donde iría la identificación (V42). */
  filasTotales: number[]
  /** Filas que estaban ocultas (o filtradas) en el Excel y se importaron igual. */
  filasOcultas: number[]
  /** Códigos o descripciones más largos que lo que se guarda para el sorteo, recortados (la fila completa queda). */
  valoresRecortados: number
  /** Celdas vacías por estar combinadas con la de arriba, completadas con su valor. */
  celdasCompletadas: number
  /** Filas saltadas por ser notas o firmas al pie de la tabla, no registros (2026-10-08). */
  filasNotas: number[]
  /**
   * Saldos que no son un monto («N/A», «s/d», «#DIV/0!»), con su fila del Excel y lo que decían: esos registros entraron
   * sin saldo (2026-10-09; antes rechazaban el archivo). También cuentan en `sinSaldo`.
   */
  saldosIlegibles: SaldoIlegible[]
}

export interface SaldoIlegible {
  fila: number
  valor: string
}

/** Una regla de las observaciones y cuántos registros la cumplen. */
export interface GrupoObservacion {
  clave: 'SOBRE_MATERIALIDAD' | 'SIN_SALDO' | 'NEGATIVO' | 'CERO' | 'CODIGO_REPETIDO'
  titulo: string
  sugerencia: string
  cantidad: number
  /** Cuántos de esos ya están marcados como partida específica. */
  yaEspecificas: number
}

export interface ObservacionesPoblacion {
  /** La de 4.1 que usó la regla de materialidad; `null` si no está (y la regla no se aplicó). */
  materialidadEjecucion: number | null
  registros: number
  grupos: GrupoObservacion[]
  importesSinCentavos: number
}

export interface ElementoMuestra {
  id: number
  tipo: TipoElementoMuestra
  /** El número de registro. */
  posicion: number | null
  /** El n.º del Excel. */
  numeroRegistro: number | null
  codigo: string | null
  cliente: string | null
  saldo: number | null
  /** La fila completa del Excel de este registro (V42); `null` si la población se importó antes. */
  datos: ValorCelda[] | null
}

/** El sorteo vigente, con los parámetros que lo reproducen. `elementos` vacío sin sorteo. */
export interface ResultadoMuestreo {
  ejecutadoEn: string | null
  semilla: number | null
  tamanoMuestra: number | null
  registroDesde: number
  registroHasta: number
  permitirDuplicados: boolean
  partidasEspecificas: number
  sorteados: number
  elementos: ElementoMuestra[]
  columnas: string[] | null
  etiquetas: EtiquetasPoblacion | null
}

export interface HojaExcel {
  indice: number
  nombre: string
}

export interface VistaPreviaPoblacion {
  hojas: HojaExcel[]
  hoja: number
  filas: FilaPreview[]
  desdeFila: number
  hastaFila: number
  totalFilas: number
}

// --- Los muestreos de la sub-fase ---------------------------------------------------------------

export function listarMuestreos(faseId: number) {
  return http.get<MuestreoResumen[]>(`/fases/${faseId}/muestreos`).then((r) => r.data)
}

export function crearMuestreo(faseId: number, nombre: string) {
  return http.post<Muestreo>(`/fases/${faseId}/muestreos`, { nombre }).then((r) => r.data)
}

export function getMuestreo(id: number) {
  return http.get<Muestreo>(`/muestreos/${id}`).then((r) => r.data)
}

export function guardarMuestreo(id: number, body: MuestreoGuardar) {
  return http.put<Muestreo>(`/muestreos/${id}`, body).then((r) => r.data)
}

export function borrarMuestreo(id: number) {
  return http.delete(`/muestreos/${id}`).then(() => undefined)
}

// --- Población ----------------------------------------------------------------------------------

/** No guarda nada: es por sub-fase, para elegir la cabecera y las columnas antes de importar. */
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
    .post<VistaPreviaPoblacion>(`/fases/${faseId}/muestreos/vista-previa`, form, {
      params,
      timeout: TIMEOUT_ARCHIVOS_MS,
    })
    .then((r) => r.data)
}

export interface ImportarPoblacionArgs extends MapeoColumnas {
  archivo: File
  filaHeader: number
  nombrePoblacion?: string | null
  hoja?: number | null
}

/** Reemplazo completo: la población anterior, las partidas específicas y el sorteo se van. */
export function importarPoblacion(muestreoId: number, args: ImportarPoblacionArgs) {
  const form = new FormData()
  form.append('archivo', args.archivo)
  return http
    .post<ResumenImportacion>(`/muestreos/${muestreoId}/poblacion`, form, {
      params: {
        filaHeader: args.filaHeader,
        // Sin columna no se manda. `!= null` y no un `if`: la columna A es el índice 0.
        ...(args.colNumeroFila != null ? { colNumeroFila: args.colNumeroFila } : {}),
        ...(args.colCodigo != null ? { colCodigo: args.colCodigo } : {}),
        ...(args.colCliente != null ? { colCliente: args.colCliente } : {}),
        ...(args.colSaldo != null ? { colSaldo: args.colSaldo } : {}),
        ...(args.hoja != null ? { hoja: args.hoja } : {}),
        ...(args.nombrePoblacion ? { nombrePoblacion: args.nombrePoblacion } : {}),
      },
      // Una población real puede traer decenas de miles de filas.
      timeout: TIMEOUT_ARCHIVOS_MS,
    })
    .then((r) => r.data)
}

/**
 * Los filtros van solo si están puestos: sin ellos, la misma petición de siempre. Cada filtro viaja como
 * `filtro=columna:modo:valor`, repetido una vez por filtro y **sin corchetes** (`indexes: null`): axios, por defecto,
 * manda `filtro[]=…`, y Spring no lo reconoce como el parámetro `filtro`.
 */
export function getPoblacion(muestreoId: number, vista: Partial<VistaPoblacion> = {}) {
  const buscar = vista.buscar?.trim()
  const filtros = vista.filtros ?? []
  return http
    .get<PoblacionPaginada>(`/muestreos/${muestreoId}/poblacion`, {
      params: {
        page: vista.page ?? 0,
        size: vista.size ?? 20,
        ...(buscar ? { buscar } : {}),
        ...(vista.soloPartidas ? { soloPartidas: true } : {}),
        ...(vista.ordenarPor ? { ordenarPor: vista.ordenarPor, direccion: vista.direccion ?? 'ASC' } : {}),
        ...(filtros.length ? { filtro: filtros.map((f) => `${f.columna}:${f.modo}:${f.valor}`) } : {}),
      },
      ...(filtros.length ? { paramsSerializer: { indexes: null } } : {}),
    })
    .then((r) => r.data)
}

/** Reemplazo completo del conjunto. Deja sin efecto el sorteo vigente. */
export function guardarPartidasEspecificas(muestreoId: number, poblacionElementoIds: number[]) {
  return http
    .post(`/muestreos/${muestreoId}/partidas-especificas`, { poblacionElementoIds })
    .then(() => undefined)
}

// --- Observaciones ------------------------------------------------------------------------------

export function getObservaciones(muestreoId: number) {
  return http
    .get<ObservacionesPoblacion>(`/muestreos/${muestreoId}/observaciones`)
    .then((r) => r.data)
}

/** El detalle registro por registro, en .txt (pedido de auditoría: mejor un archivo que una lista larga). */
export function descargarObservaciones(muestreoId: number, nombreMuestreo: string) {
  return descargarArchivo(
    `/muestreos/${muestreoId}/observaciones.txt`,
    `observaciones-${nombreMuestreo}.txt`,
  )
}

/**
 * El resultado del sorteo vigente como papel de trabajo en Excel (2026-09-30): la muestra con los parámetros que la
 * reproducen y las firmas de la 4.2, la ficha de la prueba y la población con lo que salió marcado. El nombre lo pone
 * el backend («Muestreo - <nombre>.xlsx»). 409 «Sin sorteo» si todavía no se sorteó.
 */
export function descargarResultado(muestreoId: number, nombreMuestreo: string) {
  return descargarArchivo(`/muestreos/${muestreoId}/resultado.xlsx`, `Muestreo - ${nombreMuestreo}.xlsx`)
}

// --- Sorteo -------------------------------------------------------------------------------------

export function ejecutarMuestreo(muestreoId: number) {
  return http.post<ResultadoMuestreo>(`/muestreos/${muestreoId}/ejecutar`).then((r) => r.data)
}

export function getResultado(muestreoId: number) {
  return http.get<ResultadoMuestreo>(`/muestreos/${muestreoId}/resultado`).then((r) => r.data)
}

/**
 * El sorteo de prueba de un muestreo (B6 del Dr. Mendoza, backend V47): los mismos parámetros que la muestra con otra
 * semilla —o la principal, para comprobar que se reproduce—, **sin tocar la muestra** ni la versión del muestreo. Se
 * guarda uno por muestreo, y la siguiente prueba lo reemplaza. `ejecutadoEn` en `null` si no hay (o si un cambio de
 * parámetros lo dejó sin efecto, como a la muestra).
 */
export interface PruebaMuestreo {
  ejecutadoEn: string | null
  semilla: number | null
  semillaPrincipal: number | null
  /** La prueba se hizo con la semilla principal: con los mismos parámetros, tiene que coincidir entera. */
  mismaSemilla: boolean
  tamanoMuestra: number | null
  partidasEspecificas: number
  /** Solo los sorteados por la prueba: las partidas específicas son las mismas que en la muestra. */
  elementos: ElementoMuestra[]
  /** Cuántos de la prueba están también en la muestra (contando repeticiones); `null` sin muestra. */
  coincidenConLaMuestra: number | null
  sorteadosEnLaMuestra: number
  columnas: string[] | null
  etiquetas: EtiquetasPoblacion | null
}

export function getPrueba(muestreoId: number) {
  return http.get<PruebaMuestreo>(`/muestreos/${muestreoId}/prueba`).then((r) => r.data)
}

/** Sin semilla, la genera el backend. Mismas validaciones que el sorteo (400) y 409 en una sub-fase revisada o aprobada. */
export function ejecutarPrueba(muestreoId: number, semilla: number | null) {
  return http.post<PruebaMuestreo>(`/muestreos/${muestreoId}/prueba`, { semilla }).then((r) => r.data)
}

/**
 * Un sorteo del historial (V75, sugerencia del tribunal, 2026-12-10): cada «Sortear» (`MUESTRA`) y cada sorteo de
 * prueba (`PRUEBA`), con quién, cuándo y los parámetros tal como estaban. No se borran al volver a sortear: el revisor
 * ve cuántas veces se sorteó y con qué semillas. `vigente`: el que dio la muestra que está en pie.
 */
export interface SorteoHistorial {
  id: number
  tipo: 'MUESTRA' | 'PRUEBA'
  vigente: boolean
  ejecutadoEn: string
  usuarioNombre: string | null
  semilla: number
  tamanoMuestra: number
  registroDesde: number
  registroHasta: number
  permitirDuplicados: boolean
  partidasEspecificas: number
  registrosPoblacion: number
  /** Los números de registro sorteados, en el orden del resultado. */
  posiciones: number[]
  justificacion: string | null
}

/** Del más reciente al más antiguo. */
export function getHistorialSorteos(muestreoId: number) {
  return http.get<SorteoHistorial[]>(`/muestreos/${muestreoId}/sorteos`).then((r) => r.data)
}
