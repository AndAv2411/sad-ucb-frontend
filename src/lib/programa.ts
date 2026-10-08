import { nombreComparable } from '@/lib/ciclos'
import type { Procedimiento, SugerenciaProcedimiento } from '@/api/programa'

/**
 * El programa de auditoría de la 5.3 en grupos, y lo que hace falta para el ciclo o la cuenta (B7 del Dr. Mendoza,
 * backend V52): cada procedimiento va en un ciclo o en una cuenta, exactamente uno de los dos.
 */

export type TipoGrupo = 'ciclo' | 'cuenta' | 'ninguno'

export interface GrupoProcedimientos {
  clave: string
  tipo: TipoGrupo
  titulo: string
  procedimientos: Procedimiento[]
}

const ORDEN: Record<TipoGrupo, number> = { ciclo: 0, cuenta: 1, ninguno: 2 }

function tipoDe(p: Pick<Procedimiento, 'cicloNombre' | 'cuenta'>): TipoGrupo {
  return p.cicloNombre ? 'ciclo' : p.cuenta ? 'cuenta' : 'ninguno'
}

/**
 * Primero los ciclos, después las cuentas, cada uno en orden alfabético, y al final los que no tienen ninguno (los
 * anteriores a V52, o los de un ciclo que se borró). Una cuenta escrita de dos formas («Clientes», «clientes») es un
 * solo grupo, con el nombre de la primera: igual que en el borrador del MPA.
 */
export function agruparProcedimientos(procedimientos: readonly Procedimiento[]): GrupoProcedimientos[] {
  const grupos = new Map<string, GrupoProcedimientos & { orden: string }>()
  for (const p of procedimientos) {
    const tipo = tipoDe(p)
    const nombre = p.cicloNombre ?? p.cuenta ?? ''
    const orden = nombreComparable(nombre)
    const clave = `${tipo}:${orden}`
    const grupo = grupos.get(clave)
    if (grupo) grupo.procedimientos.push(p)
    else
      grupos.set(clave, {
        clave,
        tipo,
        orden,
        titulo: tipo === 'ciclo' ? `Ciclo: ${nombre}` : tipo === 'cuenta' ? `Cuenta: ${nombre}` : 'Sin ciclo ni cuenta',
        procedimientos: [p],
      })
  }
  return [...grupos.values()]
    .sort((a, b) => ORDEN[a.tipo] - ORDEN[b.tipo] || a.orden.localeCompare(b.orden, 'es'))
    .map(({ orden: _orden, ...grupo }) => grupo)
}

/**
 * Las cuentas que se ofrecen al escribir: las específicas de la 4.1 y las que ya usa el programa, sin repetir (en el
 * sentido de `nombreComparable`) y en orden alfabético. Ayudan a escribir la misma cuenta siempre igual.
 */
export function cuentasConocidas(especificas: readonly string[], usadas: readonly (string | null)[]): string[] {
  const vistas = new Map<string, string>()
  for (const cuenta of [...especificas, ...usadas]) {
    const limpia = cuenta?.replace(/\s+/g, ' ').trim()
    if (limpia && !vistas.has(nombreComparable(limpia))) vistas.set(nombreComparable(limpia), limpia)
  }
  return [...vistas.values()].sort((a, b) => a.localeCompare(b, 'es'))
}

/**
 * Una sugerencia de la IA se puede aceptar tal cual solo si ya trae su ciclo (el de su riesgo) o una cuenta; si no,
 * hay que pasar por «Editar y aceptar» para elegir uno, o el backend respondería 400.
 */
export function sugerenciaUbicada(s: Pick<SugerenciaProcedimiento, 'cicloId' | 'cuenta'>): boolean {
  return s.cicloId != null || !!s.cuenta?.trim()
}
