import { computed, ref, type MaybeRefOrGetter } from 'vue'
import type { MarcaApartado } from '@/api/apartados'
import { useCambiarMarcaApartado, useMarcasApartados } from '@/composables/useMarcasApartados'
import { mostrarError } from '@/lib/errores'
import {
  apartadoDe,
  contenidoDe,
  estadoApartado,
  huellaDe,
  idApartado,
  type ApartadoDeFicha,
} from '@/lib/ficha'

/** Lo que cada formulario dice de uno de sus apartados. */
export interface DefinicionApartado {
  /** El campo o la lista del formulario, con el nombre del backend: `sectorEconomico`, `competidores`… */
  clave: string
  titulo: string
  icono: string
  /** El control que toma el foco al elegir el apartado en el índice. */
  destino?: string
  /** Si tiene algo escrito (en una lista: alguna fila tiene lo que la identifica). */
  conTexto: boolean
  /** El contenido, en partes (un texto, o una parte por fila), para la huella: ver `contenidoDe`. */
  partes: readonly (string | null | undefined)[]
}

export interface ApartadoEnFicha extends ApartadoDeFicha {
  clave: string
  marca: MarcaApartado | null
  /** Estaba marcado como completo y el contenido cambió desde entonces. */
  cambiado: boolean
  huella: string
}

/**
 * Todo lo de una ficha por apartados (2026-10-04): el estado de cada apartado, marcarlo y desmarcarlo, y el foco.
 *
 * - **Marcar como completo** lo hace una persona con el botón del apartado (ver `lib/ficha`). Antes de marcar se
 *   guarda el formulario si tiene cambios (`antesDeMarcar`): lo que se marca es lo que queda guardado. Si no se pudo
 *   guardar, no se marca, y el formulario ya muestra por qué.
 * - **El foco**: en qué apartado se está escribiendo (los puntos de «En redacción») y el último visitado (resaltado
 *   en el índice). Se engancha al `<form>` con `@focusin="alEntrar"` y `@focusout="alSalir"`.
 * - **`celebrarTodo`** sube en uno cuando una marca deja **todos** los apartados completos: el índice lo mira para
 *   lanzar el confeti. Al cargar una ficha ya completa no sube.
 */
export function useFichaPorApartados(
  faseId: MaybeRefOrGetter<number>,
  definiciones: () => DefinicionApartado[],
  antesDeMarcar: () => Promise<boolean>,
) {
  const marcas = useMarcasApartados(faseId)
  const { marcar: mutMarcar, desmarcar: mutDesmarcar } = useCambiarMarcaApartado(faseId)

  /** El último apartado que tuvo el foco; se queda aunque el foco salga del formulario. */
  const activo = ref<string | null>(null)
  /** El apartado que tiene el foco ahora mismo. */
  const escribiendo = ref<string | null>(null)
  const celebrarTodo = ref(0)

  const apartados = computed<ApartadoEnFicha[]>(() => {
    const porClave = new Map((marcas.data.value ?? []).map((m) => [m.clave, m]))
    return definiciones().map((d) => {
      const huella = huellaDe(contenidoDe(d.partes))
      const marca = porClave.get(d.clave) ?? null
      return {
        id: idApartado(d.clave),
        clave: d.clave,
        titulo: d.titulo,
        icono: d.icono,
        destino: d.destino,
        huella,
        marca,
        ...estadoApartado(d.conTexto, marca, huella),
      }
    })
  })

  const apartado = (clave: string) => apartados.value.find((a) => a.clave === clave)

  async function marcar(clave: string): Promise<boolean> {
    if (!(await antesDeMarcar())) return false
    const a = apartado(clave)
    if (!a || a.estado === 'pendiente') return false
    try {
      await mutMarcar.mutateAsync({ clave, huella: a.huella })
      if (apartados.value.every((x) => x.clave === clave || x.estado === 'completo')) celebrarTodo.value++
      return true
    } catch (e) {
      mostrarError(e)
      return false
    }
  }

  async function reabrir(clave: string): Promise<boolean> {
    try {
      await mutDesmarcar.mutateAsync(clave)
      return true
    } catch (e) {
      mostrarError(e)
      return false
    }
  }

  /** Lo que `ApartadoFicha` necesita de un apartado, para pasarlo con `v-bind`. */
  function propsDe(clave: string) {
    const a = apartado(clave)
    return {
      estado: a?.estado,
      cambiado: a?.cambiado ?? false,
      marca: a?.marca ?? null,
      escribiendo: escribiendo.value === idApartado(clave),
      alMarcar: () => marcar(clave),
      alReabrir: () => reabrir(clave),
    }
  }

  function alEntrar(evento: FocusEvent) {
    const id = apartadoDe(evento.target)
    activo.value = id
    escribiendo.value = id
  }

  function alSalir(evento: FocusEvent) {
    const hacia = apartadoDe(evento.relatedTarget)
    if (hacia !== escribiendo.value) escribiendo.value = hacia
  }

  return {
    apartados,
    propsDe,
    marcar,
    reabrir,
    activo,
    alEntrar,
    alSalir,
    celebrarTodo,
    /** Mientras llegan las marcas, el formulario sigue con su esqueleto: si no, «Completo» aparecería un instante después. */
    cargandoMarcas: computed(() => marcas.isPending.value),
  }
}
