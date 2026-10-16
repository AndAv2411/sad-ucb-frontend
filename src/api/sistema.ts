import { http, httpAuth, CABECERAS_DEL_TUNEL } from '@/api/http'
import { getAccessToken } from '@/api/session'
import type { Page } from '@/types/api'

/**
 * «Estado del sistema» (backend V66, pedido del panelista del 2026-10-16): la salud de cada servicio y los errores
 * técnicos recientes, para quien quede a cargo de IT. Solo ADMINISTRADOR (403 para el resto), salvo el reporte de
 * errores del navegador, que lo usa cualquiera con sesión.
 */

/** `APAGADA` solo la IA: desactivada en la configuración, no caída. */
export type EstadoServicio = 'FUNCIONANDO' | 'SIN_RESPUESTA' | 'APAGADA'

export interface Servicio {
  estado: EstadoServicio
  /** Una frase para la persona de IT. */
  detalle: string
  latenciaMs: number | null
  /** Versión, inicio, migración…, en el orden en que se muestran. */
  datos: Record<string, string>
}

export type OrigenRegistro = 'BACKEND' | 'FRONTEND' | 'IA'
export type NivelRegistro = 'ERROR' | 'ADVERTENCIA'

export interface EstadoSistema {
  consultadoEn: string
  backend: Servicio
  baseDeDatos: Servicio
  ia: Servicio
  /** Por origen; vacío si la base no responde. */
  errores24h: Partial<Record<OrigenRegistro, number>>
  consultasIa24h: number | null
  /** Los registros completos (Cloud Logging en producción), o null si no está configurado. */
  enlaceRegistros: string | null
}

export interface RegistroSistema {
  id: number
  creadoEn: string
  origen: OrigenRegistro
  nivel: NivelRegistro
  /** La que vio el usuario con el error y la que va en la cabecera X-Referencia. */
  referencia: string | null
  mensaje: string
  detalle: string | null
  ruta: string | null
  estadoHttp: number | null
  usuarioId: number | null
  usuarioNombre: string | null
  navegador: string | null
}

export interface FiltrosRegistros {
  page?: number
  size?: number
  origen?: OrigenRegistro | null
  /** Texto en el mensaje o la ruta, o la referencia exacta. */
  q?: string | null
  desde?: string | null
  hasta?: string | null
}

export function getEstadoSistema() {
  return http.get<EstadoSistema>('/sistema/estado').then((r) => r.data)
}

export function listarRegistros({ page, size, origen, q, desde, hasta }: FiltrosRegistros = {}) {
  const texto = q?.trim()
  return http
    .get<Page<RegistroSistema>>('/sistema/registros', {
      params: {
        ...(page != null ? { page } : {}),
        ...(size != null ? { size } : {}),
        ...(origen ? { origen } : {}),
        ...(texto ? { q: texto } : {}),
        ...(desde ? { desde } : {}),
        ...(hasta ? { hasta } : {}),
      },
    })
    .then((r) => r.data)
}

/**
 * Reporta un error del navegador. Va por el cliente **sin interceptores** a propósito: un 401 acá no debe disparar el
 * refresco de la sesión ni cerrarla, y un fallo de este envío no tiene que generar otro reporte. Sin sesión no se manda
 * (el backend respondería 401 igual). Nunca lanza.
 */
export async function reportarErrorCliente(error: { mensaje: string; detalle: string | null; ruta: string }) {
  const token = getAccessToken()
  if (!token) return
  try {
    await httpAuth.post('/sistema/errores-cliente', error, {
      headers: { Authorization: `Bearer ${token}`, ...CABECERAS_DEL_TUNEL },
      timeout: 10_000,
    })
  } catch {
    // Si no se pudo reportar, no hay a quién avisarle: el usuario ya vio (o no) el error original.
  }
}
