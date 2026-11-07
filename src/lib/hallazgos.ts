import type { EstadoHallazgo, Hallazgo, HallazgoCampos, ImpactoHallazgo } from '@/api/hallazgos'
import type { Evidencia } from '@/api/evidencias'
import type { FaseResumen } from '@/api/fases'
import { normalizar } from '@/lib/busquedaRapida'
import { CAMPOS_HALLAZGO } from '@/schemas/hallazgo'

/**
 * Cómo se presenta un hallazgo guardado (2026-10-02, pedido del autor: «tunear un poquito la forma en que se presentan
 * los hallazgos»). Reglas sin Vue, para la tarjeta de `PanelHallazgos`.
 */

/** Largo máximo del titular: una línea y algo, no el párrafo entero. */
const LARGO_TITULAR = 140

/**
 * El titular de la tarjeta: la primera línea de la **condición** (lo que se encontró), recortada. Si la condición está
 * vacía —el backend acepta cualquier combinación de los cinco—, la del primer atributo con contenido.
 */
export function titularDe(h: HallazgoCampos): string {
  const campo = CAMPOS_HALLAZGO.find((c) => h[c.clave]?.trim())
  const texto = (campo ? h[campo.clave] : '')?.trim().split('\n')[0]?.trim() ?? ''
  return texto.length > LARGO_TITULAR ? `${texto.slice(0, LARGO_TITULAR - 1).trimEnd()}…` : texto
}

/** Cuántos de los cinco atributos tienen contenido, y cuáles faltan (por su etiqueta). */
export function completitudDe(h: HallazgoCampos): { llenos: number; total: number; faltan: string[] } {
  const faltan = CAMPOS_HALLAZGO.filter((c) => !h[c.clave]?.trim()).map((c) => c.etiqueta)
  return { llenos: CAMPOS_HALLAZGO.length - faltan.length, total: CAMPOS_HALLAZGO.length, faltan }
}

/**
 * El número de cada hallazgo, por orden de creación (el id), para que no cambie según cómo se ordene la lista ni al
 * borrar o editar otro: «Hallazgo N° 2» sigue siendo el segundo que se registró de los que quedan.
 */
export function numerosDeHallazgo(hallazgos: Pick<Hallazgo, 'id'>[]): Map<number, number> {
  return new Map([...hallazgos].sort((a, b) => a.id - b.id).map((h, i) => [h.id, i + 1]))
}

/** La revisión (V64, P5), en palabras y con ícono, no solo en color. */
export const ESTADO_HALLAZGO: Record<EstadoHallazgo, { texto: string; icono: string; severidad: string }> = {
  PENDIENTE: { texto: 'Pendiente de revisión', icono: 'pi pi-clock', severidad: 'secondary' },
  ACEPTADO: { texto: 'Aceptado', icono: 'pi pi-check-circle', severidad: 'success' },
  RECHAZADO: { texto: 'Rechazado', icono: 'pi pi-times-circle', severidad: 'danger' },
}

/** El impacto (V67), en palabras y con el color de la escala de riesgos; en el orden en que se ofrece. */
export const IMPACTO_HALLAZGO: Record<ImpactoHallazgo, { texto: string; severidad: string }> = {
  BAJO: { texto: 'Impacto bajo', severidad: 'success' },
  MEDIO: { texto: 'Impacto medio', severidad: 'warn' },
  ALTO: { texto: 'Impacto alto', severidad: 'danger' },
}

/** Las opciones del selector de impacto, con «Sin definir» primero: el impacto es opcional. */
export const OPCIONES_IMPACTO: { valor: ImpactoHallazgo | null; etiqueta: string }[] = [
  { valor: null, etiqueta: 'Sin definir' },
  { valor: 'BAJO', etiqueta: 'Bajo' },
  { valor: 'MEDIO', etiqueta: 'Medio' },
  { valor: 'ALTO', etiqueta: 'Alto' },
]

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

/** «2 aceptados · 1 rechazado · 3 pendientes», sin los estados en cero; vacío sin hallazgos. */
export function resumenRevision(hallazgos: readonly Pick<Hallazgo, 'estado'>[]): string {
  const cuenta = (e: EstadoHallazgo) => hallazgos.filter((h) => h.estado === e).length
  return [
    [cuenta('ACEPTADO'), 'aceptado', 'aceptados'],
    [cuenta('RECHAZADO'), 'rechazado', 'rechazados'],
    [cuenta('PENDIENTE'), 'pendiente', 'pendientes'],
  ]
    .filter(([n]) => n)
    .map(([n, uno, varios]) => plural(n as number, uno as string, varios as string))
    .join(' · ')
}

/**
 * Lo que se puede vincular a un hallazgo (V65, P6): los archivos vigentes de las sub-fases, agrupados por sub-fase en
 * el orden del catálogo, sin los de otros hallazgos ni los que ya tiene, y filtrados por nombre (sin mayúsculas ni
 * tildes). Un archivo de una sub-fase que no está en el índice no se ofrece.
 */
export function archivosParaVincular(
  evidencias: readonly Evidencia[],
  fases: readonly FaseResumen[],
  yaVinculados: ReadonlySet<number>,
  filtro = '',
): { fase: FaseResumen; archivos: Evidencia[] }[] {
  const buscado = normalizar(filtro)
  return [...fases]
    .sort((a, b) => a.orden - b.orden)
    .map((fase) => ({
      fase,
      archivos: evidencias.filter(
        (e) =>
          e.faseId === fase.id &&
          e.contexto !== 'HALLAZGO' &&
          !yaVinculados.has(e.id) &&
          (!buscado || normalizar(e.nombreArchivo).includes(buscado)),
      ),
    }))
    .filter((g) => g.archivos.length)
}
