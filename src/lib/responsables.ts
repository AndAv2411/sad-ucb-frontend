import type { MiembroEquipoEncargo } from '@/api/alcanceObjetivo'
import type { Miembro } from '@/api/proyectos'
import { ETIQUETA_ROL_PROYECTO } from '@/types/domain'

/**
 * Quién puede ser responsable de un procedimiento de 5.3 (2026-09-29).
 *
 * Primero el **equipo del encargo de 2.1** —el que figura en la sección 3 del MPA, y que puede incluir gente sin
 * cuenta en el sistema—; después los **miembros del proyecto**, por si 2.1 todavía no se llenó. El responsable se
 * guarda como texto ("Nombre · Cargo"), porque 2.1 rehace su lista cada vez que se guarda y un vínculo se perdería.
 */

export interface GrupoResponsables {
  grupo: string
  opciones: { valor: string; etiqueta: string }[]
}

export function etiquetasEquipo(equipo: MiembroEquipoEncargo[]): string[] {
  return equipo
    .filter((m) => m.nombre?.trim())
    .map((m) => (m.cargo?.trim() ? `${m.nombre.trim()} · ${m.cargo.trim()}` : m.nombre.trim()))
}

export function etiquetasMiembros(miembros: Miembro[]): string[] {
  return miembros.map((m) => `${m.nombre} · ${ETIQUETA_ROL_PROYECTO[m.rol]}`)
}

/** Si un responsable guardado ya no figura en ninguna lista (lo renombraron en 2.1, dejó el proyecto). */
export function fueraDeLasListas(responsable: string | null, equipo: string[], miembros: string[]): boolean {
  return !!responsable && !equipo.includes(responsable) && !miembros.includes(responsable)
}

/**
 * Los grupos del selector. Un miembro que ya está en 2.1 con la misma etiqueta no se repite, y el responsable que se
 * está editando se conserva aunque ya no figure: si no, el selector lo mostraría vacío y se perdería al guardar.
 */
export function gruposResponsables(
  equipo: string[],
  miembros: string[],
  actual: string | null,
): GrupoResponsables[] {
  const grupos: { grupo: string; opciones: string[] }[] = [
    { grupo: 'Equipo del encargo (2.1)', opciones: equipo },
    { grupo: 'Miembros del proyecto', opciones: miembros.filter((m) => !equipo.includes(m)) },
  ]
  if (actual && fueraDeLasListas(actual, equipo, miembros)) {
    grupos.push({ grupo: 'Asignado antes', opciones: [actual] })
  }
  return grupos
    .filter((g) => g.opciones.length)
    .map((g) => ({ grupo: g.grupo, opciones: g.opciones.map((o) => ({ valor: o, etiqueta: o })) }))
}
