import type { EntradaBitacora } from '@/api/auditoria'

/**
 * Traducción de la bitácora a algo que se pueda leer sin conocer el código.
 *
 * El backend guarda `accion` como una constante (`USUARIO_ROL_CAMBIADO`) y
 * `detalle` como JSON crudo. Mostrarlos tal cual convertiría la pantalla en un
 * volcado de base de datos: quien la abre quiere saber *qué pasó*, no cómo se
 * llama la constante.
 *
 * **Lo desconocido no se oculta.** Si el backend registra una acción que este
 * archivo no conoce, se muestra el nombre crudo legible en vez de "—": una
 * bitácora que esconde lo que no sabe explicar es peor que una fea.
 */

const ACCIONES: Record<string, { etiqueta: string; descripcion?: string }> = {
  FASE_PREPARADA: { etiqueta: 'Fase preparada' },
  FASE_RETIRADA: {
    etiqueta: 'Fase retirada de revisión',
    descripcion: 'Quien la preparó la devolvió al estado anterior antes de que la revisaran.',
  },
  FASE_REVISADA: {
    etiqueta: 'Fase revisada',
    descripcion: 'Un gerente, un supervisor o el socio la revisó; queda esperando la aprobación del socio.',
  },
  REVISION_DESHECHA: {
    etiqueta: 'Revisión deshecha',
    descripcion: 'El revisor devolvió la fase a "Preparado" antes de que el socio la aprobara.',
  },
  FASE_APROBADA: { etiqueta: 'Fase aprobada' },
  RECORDATORIO_ENVIADO: {
    etiqueta: 'Recordatorio enviado',
    descripcion: 'Se avisó al equipo operativo de las sub-fases que faltaba preparar.',
  },
  FASE_OBSERVADA: { etiqueta: 'Fase observada' },
  PROYECTO_ELIMINADO: {
    etiqueta: 'Proyecto eliminado',
    descripcion: 'El borrado es físico y en cascada: esta fila es lo único que queda.',
  },
  EVIDENCIA_ELIMINADA: {
    etiqueta: 'Evidencia eliminada',
    descripcion:
      'Borrado lógico: el archivo sigue en el storage, solo deja de listarse y de poder descargarse.',
  },
  EVIDENCIA_NUEVA_VERSION: {
    etiqueta: 'Versión nueva de un archivo',
    descripcion: 'La versión anterior sigue en el historial del archivo y se puede descargar.',
  },
  // El banco de preguntas de la 3.1 (V57): no es de ningún proyecto, así que va acá (decisión del autor, 2026-10-09).
  // Lo que los equipos hacen con las preguntas en sus proyectos va a la bitácora de cada proyecto, no a esta.
  BANCO_PREGUNTA_CREADA: { etiqueta: 'Pregunta agregada al banco' },
  BANCO_PREGUNTA_EDITADA: { etiqueta: 'Pregunta del banco editada' },
  BANCO_PREGUNTA_BORRADA: {
    etiqueta: 'Pregunta del banco borrada',
    descripcion: 'Las copias que los proyectos ya agregaron a su 3.1 no se tocan.',
  },
  BANCO_PREGUNTAS_CARGADAS: { etiqueta: 'Preguntas cargadas al banco' },
  USUARIO_CREADO: { etiqueta: 'Usuario creado' },
  USUARIO_ROL_CAMBIADO: { etiqueta: 'Rol cambiado' },
  USUARIO_DESACTIVADO: { etiqueta: 'Usuario suspendido' },
  USUARIO_REACTIVADO: { etiqueta: 'Usuario reactivado' },
  USUARIO_PASSWORD_RESETEADO: {
    etiqueta: 'Contraseña restablecida',
    descripcion:
      'Un administrador le generó una contraseña temporal. La contraseña en sí nunca se registra.',
  },
  USUARIO_PASSWORD_DEFINIDA: {
    etiqueta: 'Contraseña definida',
    descripcion: 'La persona eligió su propia contraseña. Cierra un restablecimiento anterior.',
  },
  USUARIO_GOOGLE_VINCULADO: {
    etiqueta: 'Cuenta vinculada a Google',
    descripcion:
      'Una cuenta que ya existía empezó a entrar con Google: desde entonces tiene dos formas de entrar.',
  },
}

/** Nombre legible de la acción; si no se conoce, el crudo con los guiones bajos deshechos. */
export function etiquetaAccion(accion: string): string {
  const conocida = ACCIONES[accion]
  if (conocida) return conocida.etiqueta
  // `replace` con regex global y no `replaceAll`: el target de TS del proyecto
  // es anterior a ES2021 y no lo declara.
  const texto = accion.replace(/_/g, ' ').toLowerCase()
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

/** Aclaración opcional bajo el detalle. La mayoría de las acciones no necesita ninguna. */
export function descripcionAccion(accion: string): string | null {
  return ACCIONES[accion]?.descripcion ?? null
}

/**
 * Color de la etiqueta. Solo se destaca lo que **quita** acceso o borra cosas:
 * si todo tuviera color, el color dejaría de señalar nada.
 */
export function severidadAccion(accion: string): 'danger' | 'warn' | 'info' | 'secondary' {
  if (
    accion === 'PROYECTO_ELIMINADO' ||
    accion === 'EVIDENCIA_ELIMINADA' ||
    accion === 'BANCO_PREGUNTA_BORRADA' ||
    accion === 'USUARIO_DESACTIVADO'
  )
    return 'danger'
  // Restablecer la contraseña de alguien es poder entrar a su cuenta, así que va
  // destacada como el cambio de rol y no con el resto de las USUARIO_*, que caen
  // en `info` por el `startsWith` de abajo. Definir la propia, en cambio, es lo
  // que se espera que pase: no hay nada que mirar dos veces.
  if (accion === 'USUARIO_ROL_CAMBIADO' || accion === 'USUARIO_PASSWORD_RESETEADO') return 'warn'
  if (accion.startsWith('USUARIO_')) return 'info'
  return 'secondary'
}

/**
 * El detalle en una frase. Cada acción sabe qué campos trae, y lo que no se
 * reconoce cae en una lista `clave: valor` legible en vez de perderse.
 */
export function resumirDetalle(entrada: EntradaBitacora): string {
  const datos = parsear(entrada.detalle)
  if (!datos) {
    return entrada.proyectoId ? `Proyecto #${entrada.proyectoId}` : '—'
  }

  const quien = texto(datos.email) ?? (datos.usuarioId != null ? `#${datos.usuarioId}` : null)

  switch (entrada.accion) {
    case 'USUARIO_CREADO':
      return `${quien ?? 'Un usuario'}, con rol ${rol(datos.rol)}`
    case 'USUARIO_ROL_CAMBIADO':
      return `${quien ?? 'Un usuario'}: de ${rol(datos.de)} a ${rol(datos.a)}`
    case 'USUARIO_DESACTIVADO':
    case 'USUARIO_REACTIVADO':
    case 'USUARIO_PASSWORD_RESETEADO':
      return quien ?? 'Un usuario'
    // La escribe el propio interesado, así que no hay email en el detalle: la
    // columna "Quién" ya dice de quién se trata. Lo que aporta esta fila es si
    // cierra un restablecimiento o si fue un cambio por voluntad propia.
    case 'USUARIO_PASSWORD_DEFINIDA':
      if (datos.conGoogle === true) return 'En una cuenta que solo entraba con Google'
      return datos.trasReseteo === true
        ? 'Tras un restablecimiento hecho por un administrador'
        : 'Cambio por decisión propia'
    case 'USUARIO_GOOGLE_VINCULADO':
      return quien ?? 'Un usuario'
    // El aspecto solo captura los parámetros del método (`id` de la evidencia, `usuarioId`), no el
    // nombre del archivo: no hay forma de decir más sin ir a buscarlo, y para entonces la fila ya
    // no está en el listado normal. Caso propio, no genérico: en `generico()`, la clave `id` se
    // muestra como "Proyecto" (es lo que significa en PROYECTO_ELIMINADO), y acá significaría otra
    // cosa por completo.
    case 'EVIDENCIA_ELIMINADA':
    case 'EVIDENCIA_NUEVA_VERSION':
      return datos.id != null ? `Archivo #${datos.id}` : 'Un archivo'
    case 'BANCO_PREGUNTA_CREADA':
    case 'BANCO_PREGUNTA_EDITADA':
    case 'BANCO_PREGUNTA_BORRADA':
      return `${texto(datos.categoria) ?? 'Sin categoría'}: ${texto(datos.texto) ?? '—'}`
    case 'BANCO_PREGUNTAS_CARGADAS': {
      const creadas = typeof datos.creadas === 'number' ? datos.creadas : 0
      const omitidas = typeof datos.omitidas === 'number' ? datos.omitidas : 0
      const categorias = texto(datos.categorias)
      return (
        `${creadas} ${creadas === 1 ? 'nueva' : 'nuevas'}` +
        (omitidas ? `, ${omitidas} ${omitidas === 1 ? 'repetida' : 'repetidas'}` : '') +
        (categorias ? ` · ${categorias}` : '')
      )
    }
    default:
      return generico(entrada, datos)
  }
}

/**
 * Detalle de una acción sin traducción propia (hoy, las de fase y el borrado de
 * proyecto, que el aspecto registra con los parámetros del método).
 *
 * Se omiten dos claves: `usuarioId`, porque la columna "Quién" ya lo dice con
 * nombre y apellido, y repetirlo como número no agrega nada; y `proyectoId`,
 * que viaja en su propia columna de la tabla. Lo que quede se muestra tal cual:
 * preferible un `faseId: 1696` feo a esconder una acción que nadie anticipó.
 */
function generico(entrada: EntradaBitacora, datos: Record<string, unknown>): string {
  const pares = Object.entries(datos)
    .filter(([clave]) => clave !== 'usuarioId' && clave !== 'proyectoId')
    .map(([clave, valor]) => `${etiquetaClave(clave)}: ${valor}`)
  if (!pares.length) {
    return entrada.proyectoId ? `Proyecto #${entrada.proyectoId}` : '—'
  }
  return pares.join(' · ')
}

/** Las claves que se repiten en varias acciones tienen nombre en castellano. */
function etiquetaClave(clave: string): string {
  if (clave === 'faseId') return 'Sub-fase'
  if (clave === 'id') return 'Proyecto'
  if (clave === 'comentario') return 'Comentario'
  return clave
}

/** ADMINISTRADOR / USUARIO en la misma forma en que se muestran en la pantalla de usuarios. */
function rol(valor: unknown): string {
  if (valor === 'ADMINISTRADOR') return 'Administrador'
  if (valor === 'USUARIO') return 'Usuario'
  return texto(valor) ?? '¿?'
}

function texto(valor: unknown): string | null {
  return typeof valor === 'string' && valor.trim() !== '' ? valor : null
}

/**
 * El detalle llega como texto JSON desde una columna `JSONB`. Si alguna fila
 * vieja tuviera algo que no parsea, la pantalla no puede romperse por eso: la
 * bitácora tiene que poder mostrarse entera aunque una entrada esté mal.
 */
function parsear(detalle: string | null): Record<string, unknown> | null {
  if (!detalle) return null
  try {
    const datos: unknown = JSON.parse(detalle)
    return datos && typeof datos === 'object' ? (datos as Record<string, unknown>) : null
  } catch {
    return null
  }
}
