import { describe, expect, it } from 'vitest'
import { descripcionAccion, etiquetaAccion, resumirDetalle, severidadAccion } from '@/lib/auditoria'
import type { EntradaBitacora } from '@/api/auditoria'

/**
 * Traducción de la bitácora a lenguaje legible.
 *
 * Lo que más se prueba acá es el comportamiento ante lo **desconocido**: el
 * backend puede registrar una acción nueva o una fila vieja puede traer un
 * detalle raro, y en ninguno de los dos casos la pantalla puede quedarse muda o
 * romperse. Una bitácora que esconde lo que no sabe explicar no sirve como
 * prueba de nada.
 */
const base: EntradaBitacora = {
  id: 1,
  usuarioId: 7,
  usuarioEmail: 'admin@ucb.edu.bo',
  proyectoId: null,
  accion: 'USUARIO_CREADO',
  detalle: null,
  creadoEn: '2026-09-20T14:32:00-04:00',
}

describe('lib/auditoria · etiquetas', () => {
  it('traduce las acciones conocidas', () => {
    expect(etiquetaAccion('USUARIO_ROL_CAMBIADO')).toBe('Rol cambiado')
    expect(etiquetaAccion('FASE_APROBADA')).toBe('Fase aprobada')
  })

  /** Una acción que este archivo no conoce se muestra igual, legible. */
  it('no esconde una acción desconocida', () => {
    expect(etiquetaAccion('EVIDENCIA_BORRADA')).toBe('Evidencia borrada')
  })

  it('solo destaca lo que quita acceso o borra', () => {
    expect(severidadAccion('PROYECTO_ELIMINADO')).toBe('danger')
    expect(severidadAccion('EVIDENCIA_ELIMINADA')).toBe('danger')
    expect(severidadAccion('USUARIO_DESACTIVADO')).toBe('danger')
    expect(severidadAccion('USUARIO_ROL_CAMBIADO')).toBe('warn')
    expect(severidadAccion('FASE_PREPARADA')).toBe('secondary')
  })

  it('los borrados llevan aclaración de qué significa "borrado" acá', () => {
    expect(descripcionAccion('PROYECTO_ELIMINADO')).toMatch(/cascada/i)
    expect(descripcionAccion('EVIDENCIA_ELIMINADA')).toMatch(/lógico/i)
    expect(descripcionAccion('FASE_APROBADA')).toBeNull()
  })
})

describe('lib/auditoria · detalle', () => {
  it('cuenta el cambio de rol de dónde a dónde, con los nombres de la UI', () => {
    const texto = resumirDetalle({
      ...base,
      accion: 'USUARIO_ROL_CAMBIADO',
      detalle:
        '{"usuarioId": 12, "email": "juan@ucb.edu.bo", "de": "USUARIO", "a": "ADMINISTRADOR"}',
    })
    expect(texto).toContain('juan@ucb.edu.bo')
    expect(texto).toContain('de Usuario a Administrador')
  })

  it('nombra el rol con el que se creó la cuenta', () => {
    expect(
      resumirDetalle({
        ...base,
        detalle: '{"usuarioId": 3, "email": "ana@ucb.edu.bo", "rol": "USUARIO"}',
      }),
    ).toBe('ana@ucb.edu.bo, con rol Usuario')
  })

  /** Sin correo (cuenta borrada después) queda el id: la fila no pierde sentido. */
  it('cae en el id cuando el detalle no trae correo', () => {
    expect(
      resumirDetalle({ ...base, accion: 'USUARIO_DESACTIVADO', detalle: '{"usuarioId": 42}' }),
    ).toBe('#42')
  })

  it('una acción sin traducción muestra sus campos en vez de nada', () => {
    expect(
      resumirDetalle({ ...base, accion: 'ALGO_NUEVO', detalle: '{"faseId": 9, "motivo": "x"}' }),
    ).toBe('Sub-fase: 9 · motivo: x')
  })

  /**
   * La columna "Quién" ya muestra al autor con su correo, y el proyecto tiene
   * columna propia: repetirlos como números en el detalle es ruido.
   */
  it('no repite el autor ni el proyecto, que ya tienen su columna', () => {
    expect(
      resumirDetalle({
        ...base,
        accion: 'FASE_APROBADA',
        proyectoId: 12,
        detalle: '{"faseId": 1696, "usuarioId": 143}',
      }),
    ).toBe('Sub-fase: 1696')
  })

  /** Si al quitar esas claves no queda nada, el proyecto es lo único que se puede decir. */
  it('cae en el proyecto cuando el detalle solo traía al autor', () => {
    expect(
      resumirDetalle({
        ...base,
        accion: 'PROYECTO_ELIMINADO',
        proyectoId: 30,
        detalle: '{"usuarioId": 143}',
      }),
    ).toBe('Proyecto #30')
  })

  /**
   * `EVIDENCIA_ELIMINADA` tiene caso propio y no cae en `generico()` a propósito: ahí la clave
   * `id` se traduce como "Proyecto" (lo que significa en `PROYECTO_ELIMINADO`), y acá el `id` es
   * el de la evidencia borrada. Sin este caso, la fila diría "Proyecto: 55" sobre un archivo.
   */
  it('nombra el archivo por su id, sin confundirlo con el proyecto', () => {
    const texto = resumirDetalle({
      ...base,
      accion: 'EVIDENCIA_ELIMINADA',
      proyectoId: 30,
      detalle: '{"id": 55, "usuarioId": 143}',
    })
    expect(texto).toBe('Archivo #55')
    expect(texto).not.toContain('Proyecto')
  })

  /** Un JSON roto no puede tumbar la pantalla entera. */
  it('sobrevive a un detalle que no es JSON válido', () => {
    expect(resumirDetalle({ ...base, detalle: '{roto' })).toBe('—')
    expect(resumirDetalle({ ...base, detalle: null, proyectoId: 5 })).toBe('Proyecto #5')
  })
})

/**
 * Las dos acciones del restablecimiento de contraseña. Sin entrada propia
 * caerían en el nombre crudo de la constante y en el volcado genérico del
 * detalle — que es exactamente lo que esta capa existe para evitar.
 */
describe('las acciones de contraseña', () => {
  it('traduce las dos acciones', () => {
    expect(etiquetaAccion('USUARIO_PASSWORD_RESETEADO')).toBe('Contraseña restablecida')
    expect(etiquetaAccion('USUARIO_PASSWORD_DEFINIDA')).toBe('Contraseña definida')
  })

  /**
   * Restablecer la de otro es poder entrar a su cuenta, así que se destaca como
   * el cambio de rol. Definir la propia es lo que se espera que pase.
   */
  it('destaca el restablecimiento y no el cambio voluntario', () => {
    expect(severidadAccion('USUARIO_PASSWORD_RESETEADO')).toBe('warn')
    expect(severidadAccion('USUARIO_PASSWORD_DEFINIDA')).toBe('info')
  })

  it('resume el restablecimiento con el correo del afectado', () => {
    expect(
      resumirDetalle({
        ...base,
        accion: 'USUARIO_PASSWORD_RESETEADO',
        detalle: '{"usuarioId": 12, "email": "ana@ucb.edu.bo"}',
      }),
    ).toBe('ana@ucb.edu.bo')
  })

  /**
   * Esta la escribe el propio interesado, así que no hay correo en el detalle:
   * lo que aporta la fila es si cierra un restablecimiento o fue voluntario.
   */
  it('distingue si la contraseña se definió tras un restablecimiento', () => {
    expect(
      resumirDetalle({
        ...base,
        accion: 'USUARIO_PASSWORD_DEFINIDA',
        detalle: '{"usuarioId": 12, "trasReseteo": true}',
      }),
    ).toMatch(/tras un restablecimiento/i)
    expect(
      resumirDetalle({
        ...base,
        accion: 'USUARIO_PASSWORD_DEFINIDA',
        detalle: '{"usuarioId": 12, "trasReseteo": false}',
      }),
    ).toMatch(/decisión propia/i)
  })
})

/** El banco de preguntas de la 3.1 va a esta bitácora: no es de ningún proyecto (decisión del autor, 2026-10-09). */
describe('lib/auditoria · banco de preguntas', () => {
  it('la pregunta con su categoría, y la carga con lo nuevo, lo repetido y las categorías', () => {
    expect(etiquetaAccion('BANCO_PREGUNTA_BORRADA')).toBe('Pregunta del banco borrada')
    expect(severidadAccion('BANCO_PREGUNTA_BORRADA')).toBe('danger')
    expect(severidadAccion('BANCO_PREGUNTA_CREADA')).toBe('secondary')
    expect(
      resumirDetalle({
        ...base,
        accion: 'BANCO_PREGUNTA_CREADA',
        detalle: '{"preguntaId": 4, "categoria": "Compras", "texto": "¿Toda compra tiene orden?"}',
      }),
    ).toBe('Compras: ¿Toda compra tiene orden?')
    expect(
      resumirDetalle({
        ...base,
        accion: 'BANCO_PREGUNTAS_CARGADAS',
        detalle: '{"creadas": 3, "omitidas": 1, "categorias": "Compras, Nómina"}',
      }),
    ).toBe('3 nuevas, 1 repetida · Compras, Nómina')
  })
})
