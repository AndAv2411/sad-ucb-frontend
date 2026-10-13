import { describe, expect, it } from 'vitest'
import {
  CONTENIDO_SUBFASE,
  avisoArchivosBloqueados,
  contenidoBloqueado,
  contenidoDe,
  sinImplementar,
  transicionesDisponibles,
  estadoAlRetirar,
} from '@/lib/fases'
import { CATALOGO_SUBFASES, type EstadoFase } from '@/types/domain'

/**
 * Reglas de las sub-fases: qué contenido tiene cada una y qué transiciones de
 * estado admite.
 *
 * Estas funciones son puras a propósito. La máquina de estados es la lógica de
 * negocio más delicada del sistema —una fase aprobada no vuelve atrás por
 * ninguna vía— así que vive fuera del componente, donde se puede probar sin
 * montar nada y sin depender de PrimeVue.
 */
describe('lib/fases', () => {
  describe('contenidoDe', () => {
    /** 1.1 es la única sub-fase con formulario propio construido hasta ahora. */
    it('resuelve el formulario propio de 1.1', () => {
      expect(contenidoDe('1.1').formulario).toBe('entorno-externo')
    })

    /**
     * 3.1 y 3.2 no tienen formulario: son subida de archivos genérica. Lo único
     * que las distingue es el `contexto` de la evidencia, y confundirlos haría
     * que los cuestionarios aparecieran en la pantalla de flujogramas.
     */
    it('resuelve el contexto de evidencia de 3.1 y 3.2', () => {
      expect(contenidoDe('3.1').evidencia).toBe('CUESTIONARIO_CI')
      expect(contenidoDe('3.2').evidencia).toBe('FLUJOGRAMA')
    })

    /**
     * Un código desconocido no puede reventar: son 11 sub-fases y la mayoría
     * todavía no tiene pantalla. Devolver `{}` es lo que las deja navegables.
     */
    it('devuelve un objeto vacío para un código desconocido o ausente', () => {
      expect(contenidoDe('9.9')).toEqual({})
      expect(contenidoDe(undefined)).toEqual({})
    })

    /**
     * Guarda contra un typo silencioso: si alguien escribiera `'3.3'` en el mapa
     * de contenidos, esa entrada nunca se activaría (no existe esa sub-fase) y
     * el error pasaría desapercibido hasta que alguien abriera la pantalla.
     */
    it('solo declara códigos que existen en el catálogo real de sub-fases', () => {
      const codigos = CATALOGO_SUBFASES.map((f) => f.codigo)
      // Se recorre el mapa entero en vez de una lista escrita a mano: así cubre
      // también las sub-fases que se agreguen después, sin tener que tocar el test.
      for (const codigo of Object.keys(CONTENIDO_SUBFASE)) {
        expect(codigos).toContain(codigo)
      }
    })
  })

  /**
   * Estas dos se derivan del mapa en vez de nombrar códigos concretos. Antes
   * listaban a mano las implementadas y las pendientes, y había que editarlas
   * cada vez que se construía una sub-fase — ruido que no aportaba nada, porque
   * lo que interesa no es *cuáles* son sino que `sinImplementar` coincida con
   * el mapa para todas.
   */
  describe('sinImplementar', () => {
    /** Es lo que enciende el ícono de reloj en el índice de fases del proyecto. */
    it('marca como pendiente toda sub-fase que no esté en el mapa', () => {
      const pendientes = CATALOGO_SUBFASES.map((f) => f.codigo).filter(
        (codigo) => !(codigo in CONTENIDO_SUBFASE),
      )
      // Desde F7 ya no queda ninguna sub-fase sin pantalla, así que este caso
      // no tiene datos con los que probarse. Se comprueba con un código que no
      // existe en el catálogo, que es el otro camino que debe marcar pendiente.
      for (const codigo of [...pendientes, '9.9']) {
        expect(sinImplementar(codigo)).toBe(true)
      }
    })

    /** La 5.1 son los asuntos clave (B7, V53); el programa pasó a la 5.3 el 2026-09-30. */
    it('la 5.1 son los asuntos clave y el programa es la 5.3', () => {
      expect(sinImplementar('5.1')).toBe(false)
      expect(contenidoDe('5.1').formulario).toBe('asuntos-clave')
      expect(contenidoDe('5.3').formulario).toBe('programa-auditoria')
      expect(contenidoDe('5.2').formulario).toBe('mpa')
    })

    /**
     * El caso que de verdad protege: una sub-fase puede estar "implementada"
     * con solo `evidencia` y sin `formulario` (3.1 y 3.2). Si alguien
     * simplificara `sinImplementar` a mirar únicamente el formulario, esas dos
     * volverían a marcarse como pendientes.
     */
    it('no marca ninguna de las que están en el mapa, tengan formulario o solo subida', () => {
      for (const codigo of Object.keys(CONTENIDO_SUBFASE)) {
        expect(sinImplementar(codigo)).toBe(false)
      }
    })
  })

  /**
   * La máquina de estados, sin mirar el rol de quien pide la transición (eso lo
   * agrega `usePermisos` por separado). Es un espejo de lo que valida el
   * backend: si estas reglas se desalinean, la UI ofrece botones que terminan
   * en un 409.
   */
  describe('transicionesDisponibles', () => {
    /** `null` no es "sin dato": es el estado inicial, "Por iniciar". */
    it('desde "Por iniciar" (null) solo se puede preparar', () => {
      expect(transicionesDisponibles(null)).toEqual({
        preparar: true,
        retirar: false,
        revisar: false,
        deshacerRevision: false,
        aprobar: false,
        observar: false,
      })
    })

    /**
     * El circuito de corrección: el revisor observa, el operativo corrige y
     * vuelve a preparar. Es la única forma de salir de `OBSERVADO`.
     */
    it('desde OBSERVADO se vuelve a preparar', () => {
      expect(transicionesDisponibles('OBSERVADO').preparar).toBe(true)
    })

    /** "En proceso" (V41) es "Por iniciar" con algo guardado: lo único que sigue es prepararla. */
    it('desde EN_PROCESO, igual que desde "Por iniciar", solo se puede preparar', () => {
      expect(transicionesDisponibles('EN_PROCESO')).toEqual(transicionesDisponibles(null))
    })

    /**
     * Preparada, el revisor la revisa u observa, y quien la marcó por error puede retirarla
     * (2026-09-22). No se aprueba directo: desde el 2026-09-30 el socio aprueba lo revisado.
     */
    it('desde PREPARADO se revisa, se observa o se retira de revisión', () => {
      expect(transicionesDisponibles('PREPARADO')).toEqual({
        preparar: false,
        retirar: true,
        revisar: true,
        deshacerRevision: false,
        aprobar: false,
        observar: true,
      })
    })

    /** Revisada, el socio la aprueba u observa, o el revisor deshace su revisión (2026-09-30). */
    it('desde REVISADO se aprueba, se observa o se deshace la revisión', () => {
      expect(transicionesDisponibles('REVISADO')).toEqual({
        preparar: false,
        retirar: false,
        revisar: false,
        deshacerRevision: true,
        aprobar: true,
        observar: true,
      })
    })

    /**
     * `APROBADO` es TERMINAL: el backend no expone ningún endpoint para
     * desaprobar. Si alguna vez alguien agrega un botón de "revertir", este test
     * lo frena — sería una acción que la API no puede cumplir.
     */
    it('APROBADO es terminal: ninguna transición sale de ahí', () => {
      expect(transicionesDisponibles('APROBADO')).toEqual({
        preparar: false,
        retirar: false,
        revisar: false,
        deshacerRevision: false,
        aprobar: false,
        observar: false,
      })
    })
  })

  describe('estadoAlRetirar', () => {
    /**
     * El caso típico: la marcó por error recién terminada. Vuelve a "En proceso" y no a "Por iniciar" (desde el
     * 2026-09-30): ya se trabajó en ella.
     */
    it('sin observación vuelve a "En proceso"', () => {
      expect(estadoAlRetirar({ comentarioObservacion: null })).toBe('EN_PROCESO')
    })

    /**
     * Venía de una observación que todavía no se corrigió: volver a "Por
     * iniciar" escondería lo que el revisor pidió.
     */
    it('con observación vuelve a OBSERVADO', () => {
      expect(estadoAlRetirar({ comentarioObservacion: 'Falta el marco normativo' })).toBe(
        'OBSERVADO',
      )
    })
  })

  describe('contenidoBloqueado', () => {
    /**
     * Con la fase aprobada, TODOS los endpoints de contenido (guardar el
     * formulario, subir o borrar evidencia) responden 409. La UI se bloquea
     * antes de intentarlo: es mejor no ofrecer el botón que mostrar un error
     * después de que el usuario escribió media pantalla.
     */
    it('bloquea el contenido con la fase revisada o aprobada', () => {
      const estados: EstadoFase[] = [null, 'PREPARADO', 'OBSERVADO']
      for (const estado of estados) expect(contenidoBloqueado(estado)).toBe(false)
      // Revisada también (2026-09-30): el socio aprueba lo mismo que el revisor revisó.
      expect(contenidoBloqueado('REVISADO')).toBe(true)
      expect(contenidoBloqueado('APROBADO')).toBe(true)
    })
  })

  describe('avisoArchivosBloqueados', () => {
    it('dice el estado real: revisada o aprobada', () => {
      expect(avisoArchivosBloqueados('APROBADO', false)).toContain('está aprobada')
      expect(avisoArchivosBloqueados('REVISADO', false)).toContain('está revisada')
    })

    it('sin bloqueo no hay aviso', () => {
      const estados: EstadoFase[] = [null, 'EN_PROCESO', 'PREPARADO', 'OBSERVADO']
      for (const estado of estados) expect(avisoArchivosBloqueados(estado, false)).toBeNull()
    })

    /** Al administrador que mira sin ser del equipo ya se lo explica el aviso de solo lectura de arriba. */
    it('al administrador que solo mira no le dice nada, en ningún estado', () => {
      const estados: EstadoFase[] = [null, 'EN_PROCESO', 'REVISADO', 'APROBADO']
      for (const estado of estados) expect(avisoArchivosBloqueados(estado, true)).toBeNull()
    })
  })
})
