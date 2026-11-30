import type { EntradaActividad, GrupoActividad } from '@/api/actividad'
import { ETIQUETA_ROL_PROYECTO, type RolProyecto } from '@/types/domain'

/**
 * La bitácora del proyecto en frases (backend V59). El backend guarda el tipo (`PREGUNTA_RECHAZADA`) y un detalle con
 * datos copiados en el momento; acá se arma lo que se lee: «Bruno Gerente **rechazó una pregunta de Ventas**», con la
 * pregunta citada y el motivo aparte. La sub-fase no va en la frase: la pantalla la muestra como enlace al lado.
 *
 * Lo desconocido no se oculta (como en `lib/auditoria`): un tipo que este archivo no conoce se muestra legible.
 */

export const GRUPOS_ACTIVIDAD: { valor: GrupoActividad; etiqueta: string; icono: string }[] = [
  { valor: 'FIRMAS', etiqueta: 'Firmas', icono: 'pi pi-verified' },
  { valor: 'PREGUNTAS', etiqueta: 'Preguntas de la 3.1', icono: 'pi pi-list-check' },
  { valor: 'ARCHIVOS', etiqueta: 'Archivos', icono: 'pi pi-file' },
  { valor: 'CICLOS', etiqueta: 'Ciclos', icono: 'pi pi-sitemap' },
  { valor: 'EQUIPO', etiqueta: 'Equipo', icono: 'pi pi-users' },
  { valor: 'IA', etiqueta: 'Sugerencias de la IA', icono: 'pi pi-sparkles' },
  { valor: 'MUESTREO', etiqueta: 'Muestreo', icono: 'pi pi-chart-bar' },
  { valor: 'HALLAZGOS', etiqueta: 'Hallazgos', icono: 'pi pi-flag' },
]

/** Color del ícono: lo que se aprueba, lo que pide volver atrás y lo que se borra se distinguen del resto. */
export type TonoActividad = 'exito' | 'aviso' | 'peligro' | 'marca' | 'neutro'

export interface Descripcion {
  /** Lo que hizo, después del nombre de quien lo hizo: «aprobó una pregunta de Ventas». */
  frase: string
  /** Lo citado, si hay: el texto de la pregunta, la condición del hallazgo, el comentario de la observación. */
  cita: string | null
  /** Un dato más, aparte: el motivo del rechazo, la justificación de lo aceptado de la IA. */
  nota: string | null
  icono: string
  tono: TonoActividad
}

const texto = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null)
const numero = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const rol = (v: unknown): string => {
  const r = texto(v)
  return r ? (ETIQUETA_ROL_PROYECTO[r as RolProyecto] ?? r) : 'otro rol'
}
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

/** «de Ventas» o «sin ciclo», para las preguntas (V58: pueden no tener ciclo). */
const deCiclo = (d: Record<string, unknown>) => (texto(d.ciclo) ? `de ${d.ciclo}` : 'sin ciclo')
const aCiclo = (d: Record<string, unknown>) => (texto(d.ciclo) ? `a ${d.ciclo}` : 'sin ciclo')

const QUE_IA: Record<string, string> = {
  RIESGO: 'un riesgo',
  PROCEDIMIENTO: 'un procedimiento',
  ASUNTO_CLAVE: 'un asunto clave',
  PREGUNTA_CONTROL: 'una pregunta del cuestionario de control interno',
}

/** El tipo crudo, legible: `ALGO_NUEVO` → «algo nuevo». */
function crudo(tipo: string) {
  return tipo.replace(/_/g, ' ').toLowerCase()
}

export function describirActividad(e: EntradaActividad): Descripcion {
  const d = e.detalle ?? {}
  const base = (frase: string, icono: string, tono: TonoActividad = 'neutro'): Descripcion => ({
    frase,
    cita: null,
    nota: null,
    icono,
    tono,
  })
  switch (e.tipo) {
    // --- Firmas -----------------------------------------------------------------------------------------------------
    case 'FASE_INICIADA':
      return base('empezó a trabajar en la sub-fase', 'pi pi-play')
    case 'FASE_PREPARADA':
      return base('marcó la sub-fase como Preparado', 'pi pi-check', 'marca')
    case 'FASE_REVISADA':
      return base('marcó la sub-fase como Revisado', 'pi pi-check-square', 'marca')
    case 'REVISION_DESHECHA':
      return base('deshizo la revisión de la sub-fase', 'pi pi-undo', 'aviso')
    case 'FASE_APROBADA':
      return base('aprobó la sub-fase', 'pi pi-verified', 'exito')
    case 'FASE_OBSERVADA':
      return { ...base('observó la sub-fase', 'pi pi-exclamation-circle', 'aviso'), cita: texto(d.comentario) }
    case 'FASE_RETIRADA':
      return base('retiró la sub-fase de revisión', 'pi pi-undo', 'aviso')
    case 'RECORDATORIO_ENVIADO': {
      const n = numero(d.subFases)
      return base(
        n ? `le recordó al equipo ${plural(n, 'sub-fase pendiente', 'sub-fases pendientes')}` : 'le recordó al equipo lo pendiente',
        'pi pi-bell',
        'aviso',
      )
    }

    // --- Preguntas de la 3.1 ----------------------------------------------------------------------------------------
    case 'PREGUNTA_ESCRITA':
      return {
        ...base(
          d.delBanco === true ? `agregó del banco una pregunta ${deCiclo(d)}` : `escribió una pregunta ${deCiclo(d)}`,
          'pi pi-plus',
        ),
        cita: texto(d.texto),
      }
    case 'PREGUNTAS_DESDE_BANCO': {
      const n = numero(d.cantidad) ?? 0
      const omitidas = numero(d.omitidas) ?? 0
      return base(
        `agregó ${plural(n, 'pregunta', 'preguntas')} del banco ${aCiclo(d)}` +
          (omitidas ? ` (${plural(omitidas, 'ya estaba', 'ya estaban')})` : ''),
        'pi pi-list-check',
      )
    }
    case 'PREGUNTA_EDITADA':
      return {
        ...base(
          `editó una pregunta ${deCiclo(d)}` + (d.volvioAPendiente === true ? ', que volvió a quedar pendiente' : ''),
          'pi pi-pencil',
        ),
        cita: texto(d.texto),
      }
    case 'PREGUNTA_BORRADA':
      return { ...base(`borró una pregunta ${deCiclo(d)}`, 'pi pi-trash', 'peligro'), cita: texto(d.texto) }
    case 'PREGUNTA_APROBADA':
      return { ...base(`aprobó una pregunta ${deCiclo(d)}`, 'pi pi-check-circle', 'exito'), cita: texto(d.texto) }
    case 'PREGUNTA_RECHAZADA':
      return {
        ...base(`rechazó una pregunta ${deCiclo(d)}`, 'pi pi-times-circle', 'aviso'),
        cita: texto(d.texto),
        nota: texto(d.motivo) ? `Motivo: ${d.motivo}` : null,
      }
    // Secciones del cuestionario (V61, P4).
    case 'SECCION_CREADA':
      return base(`creó la sección «${texto(d.nombre) ?? '—'}» ${deCiclo(d)}`, 'pi pi-folder-plus')
    case 'SECCION_RENOMBRADA':
      return base(`renombró la sección «${texto(d.de) ?? '—'}» a «${texto(d.a) ?? '—'}» ${deCiclo(d)}`, 'pi pi-pencil')
    case 'SECCION_BORRADA': {
      const n = numero(d.preguntas)
      return base(
        `borró la sección «${texto(d.nombre) ?? '—'}» ${deCiclo(d)}` +
          (n ? `; ${n === 1 ? 'su pregunta quedó' : `sus ${n} preguntas quedaron`} sin sección` : ''),
        'pi pi-trash',
        'peligro',
      )
    }

    // --- Archivos ---------------------------------------------------------------------------------------------------
    case 'ARCHIVO_SUBIDO':
      return base(
        `subió «${texto(d.nombre) ?? 'un archivo'}»` + (texto(d.ciclo) ? ` en ${d.ciclo}` : ''),
        'pi pi-upload',
      )
    case 'ARCHIVO_NUEVA_VERSION':
      return base(
        `subió ${numero(d.version) ? `la versión ${d.version}` : 'una versión nueva'} de «${texto(d.nombre) ?? 'un archivo'}»`,
        'pi pi-history',
      )
    case 'ARCHIVO_BORRADO':
      return base(`borró «${texto(d.nombre) ?? 'un archivo'}»`, 'pi pi-trash', 'peligro')
    // El flujograma de un ciclo de la 3.2 (V63, P8).
    case 'FLUJOGRAMA_APROBADO':
      return base(`aprobó el flujograma ${texto(d.ciclo) ? `de ${d.ciclo}` : 'de un ciclo'}`, 'pi pi-check-circle', 'exito')
    case 'FLUJOGRAMA_RECHAZADO':
      return {
        ...base(`rechazó el flujograma ${texto(d.ciclo) ? `de ${d.ciclo}` : 'de un ciclo'}`, 'pi pi-times-circle', 'aviso'),
        nota: texto(d.motivo) ? `Motivo: ${d.motivo}` : null,
      }

    // --- Ciclos -----------------------------------------------------------------------------------------------------
    case 'CICLO_CREADO':
      return base(`creó el ciclo «${texto(d.nombre) ?? '—'}»`, 'pi pi-sitemap')
    case 'CICLO_RENOMBRADO':
      return base(`renombró el ciclo «${texto(d.de) ?? '—'}» a «${texto(d.a) ?? '—'}»`, 'pi pi-pencil')
    case 'CICLO_BORRADO': {
      const n = numero(d.preguntas)
      return base(
        `borró el ciclo «${texto(d.nombre) ?? '—'}»` + (n ? ` con sus ${plural(n, 'pregunta', 'preguntas')}` : ''),
        'pi pi-trash',
        'peligro',
      )
    }

    // --- Equipo -----------------------------------------------------------------------------------------------------
    case 'PROYECTO_CREADO':
      return base('creó el proyecto', 'pi pi-briefcase', 'marca')
    case 'PROYECTO_EDITADO':
      return base('editó los datos del encargo', 'pi pi-pencil')
    case 'MIEMBRO_AGREGADO':
      return base(`agregó a ${texto(d.nombre) ?? 'alguien'} como ${rol(d.rol)}`, 'pi pi-user-plus')
    case 'MIEMBRO_ROL_CAMBIADO':
      return base(`cambió el rol de ${texto(d.nombre) ?? 'alguien'} de ${rol(d.de)} a ${rol(d.a)}`, 'pi pi-user-edit')
    case 'MIEMBRO_QUITADO':
      // Quien se quita a sí mismo, sale.
      return texto(d.nombre) && d.nombre === e.usuarioNombre
        ? base('salió del proyecto', 'pi pi-sign-out', 'peligro')
        : base(`quitó a ${texto(d.nombre) ?? 'alguien'} del equipo`, 'pi pi-user-minus', 'peligro')
    case 'INDEPENDENCIA_DECLARADA':
      // V71: sin el texto de la situación, que solo ve la dirección en el equipo.
      return d.conSituacion === true
        ? base('declaró su independencia e informó una situación', 'pi pi-exclamation-circle', 'aviso')
        : base('declaró su independencia', 'pi pi-shield')
    case 'INVITACION_ENVIADA':
      return base(`invitó a ${texto(d.nombre) ?? 'alguien'} como ${rol(d.rol)}`, 'pi pi-send')
    case 'INVITACION_ACEPTADA':
      return base(`se unió al equipo como ${rol(d.rol)}`, 'pi pi-user-plus', 'exito')
    case 'INVITACION_RECHAZADA':
      return base('rechazó la invitación al proyecto', 'pi pi-times')
    case 'INVITACION_CANCELADA':
      return base(`canceló la invitación a ${texto(d.nombre) ?? 'alguien'}`, 'pi pi-times')

    // --- IA ---------------------------------------------------------------------------------------------------------
    case 'SUGERENCIA_IA_ACEPTADA':
      return {
        ...base(
          // Las preguntas de la 3.1 (V74) dicen a qué ciclo fueron: «aceptó de la IA una pregunta … de Compras».
          (d.que === 'PREGUNTA_CONTROL'
            ? `aceptó de la IA ${QUE_IA.PREGUNTA_CONTROL} ${deCiclo(d)}`
            : `aceptó ${QUE_IA[texto(d.que) ?? ''] ?? 'una sugerencia'} de la IA`) +
            (d.sinRespaldo === true ? ', sin respaldo normativo' : ''),
          'pi pi-sparkles',
          'marca',
        ),
        // Las preguntas de la 3.1 (V74) traen su texto en `texto`; lo demás, en `titulo`.
        cita: texto(d.titulo) ?? texto(d.texto),
        nota: texto(d.justificacion) ? `Justificación: ${d.justificacion}` : null,
      }

    // --- Muestreo ---------------------------------------------------------------------------------------------------
    case 'POBLACION_IMPORTADA': {
      const n = numero(d.registros)
      return base(
        `importó la población de «${texto(d.muestreo) ?? 'un muestreo'}»` +
          (n != null ? ` (${plural(n, 'registro', 'registros')})` : ''),
        'pi pi-table',
      )
    }
    case 'MUESTRA_SORTEADA': {
      const n = numero(d.tamano)
      const semilla = numero(d.semilla)
      return base(
        `sorteó la muestra de «${texto(d.muestreo) ?? 'un muestreo'}»` +
          (n != null ? `: ${plural(n, 'registro', 'registros')}` : '') +
          (semilla != null ? `, semilla ${semilla}` : ''),
        'pi pi-chart-bar',
        'marca',
      )
    }
    case 'MUESTREO_BORRADO':
      return base(`borró el muestreo «${texto(d.muestreo) ?? '—'}»`, 'pi pi-trash', 'peligro')

    // --- Hallazgos --------------------------------------------------------------------------------------------------
    case 'HALLAZGO_CREADO':
      return { ...base('registró un hallazgo', 'pi pi-flag'), cita: texto(d.condicion) }
    case 'HALLAZGO_BORRADO':
      return { ...base('borró un hallazgo', 'pi pi-trash', 'peligro'), cita: texto(d.condicion) }
    // La revisión de los hallazgos (V64, P5).
    case 'HALLAZGO_ACEPTADO':
      return { ...base('aceptó un hallazgo', 'pi pi-check-circle', 'exito'), cita: texto(d.condicion) }
    case 'HALLAZGO_RECHAZADO':
      return {
        ...base('rechazó un hallazgo', 'pi pi-times-circle', 'aviso'),
        cita: texto(d.condicion),
        nota: texto(d.motivo) ? `Motivo: ${d.motivo}` : null,
      }
    // Sus archivos (V65, P6).
    case 'HALLAZGO_ARCHIVO_AGREGADO':
      return {
        ...base(
          texto(d.fase)
            ? `vinculó «${texto(d.nombre) ?? 'un archivo'}» de la ${d.fase} a un hallazgo`
            : `agregó «${texto(d.nombre) ?? 'un archivo'}» a un hallazgo`,
          'pi pi-paperclip',
        ),
        cita: texto(d.condicion),
      }
    case 'HALLAZGO_ARCHIVO_QUITADO':
      return {
        ...base(`quitó «${texto(d.nombre) ?? 'un archivo'}» de un hallazgo`, 'pi pi-times'),
        cita: texto(d.condicion),
      }

    default:
      return base(crudo(e.tipo), 'pi pi-circle')
  }
}

/** Las entradas agrupadas por día, en el orden en que llegan (lo más nuevo primero). */
export function porDia<T extends { creadoEn: string }>(entradas: readonly T[], dia: (creadoEn: string) => string | null) {
  const grupos: { dia: string; entradas: T[] }[] = []
  for (const entrada of entradas) {
    const clave = dia(entrada.creadoEn) ?? '—'
    const ultimo = grupos[grupos.length - 1]
    if (ultimo?.dia === clave) ultimo.entradas.push(entrada)
    else grupos.push({ dia: clave, entradas: [entrada] })
  }
  return grupos
}
