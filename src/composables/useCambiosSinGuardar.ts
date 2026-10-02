import { computed, inject, onBeforeUnmount, provide, ref, shallowReactive, type InjectionKey } from 'vue'

/**
 * Cambios sin guardar en los formularios de una sub-fase (pedido del usuario,
 * 2026-09-16: si no se pulsaba "Guardar", lo escrito se perdía sin aviso).
 *
 * Dos piezas que se encuentran por `provide`/`inject`:
 *
 * - `FaseView` **provee** el registro (`proveerFormulariosDeFase`). Con él
 *   avisa antes de salir de la página y guarda lo pendiente antes de preparar.
 * - Cada formulario se **registra** (`useCambiosSinGuardar`) diciendo cómo saber
 *   si tiene cambios y cómo guardarlos.
 *
 * Así el encabezado no necesita saber qué formulario hay debajo, y un
 * formulario montado fuera de `FaseView` (en un test, por ejemplo) sigue
 * funcionando: simplemente no se registra en nada.
 */

export interface FormularioRegistrado {
  hayCambios: () => boolean
  /** Guarda sin toast de éxito; `false` si no se pudo (validación, conflicto, red). */
  guardar: () => Promise<boolean>
  /**
   * Hay algo en pantalla que no está guardado pero **no** cuenta como cambio para avisar al salir: valores que el
   * formulario propuso solo (2.2 trae las fechas del proyecto). Se guarda igual antes de preparar, para que lo que se
   * firma sea lo que se veía.
   */
  guardarAlPreparar?: () => boolean
}

/** Resultado de guardar lo pendiente antes de preparar. */
export type ResultadoGuardarPendientes = 'sin-cambios' | 'guardado' | 'fallo'

export interface RegistroFormularios {
  registrar: (formulario: FormularioRegistrado) => () => void
  hayCambios: () => boolean
  guardarPendientes: () => Promise<ResultadoGuardarPendientes>
}

const CLAVE: InjectionKey<RegistroFormularios> = Symbol('formulariosDeFase')

export function crearRegistroFormularios(): RegistroFormularios {
  /*
   * Reactivo (2026-10-02): el aviso flotante de cambios sin guardar (`BarraCambiosSinGuardar`) pregunta
   * `hayCambios()` dentro de un `computed`, y tiene que enterarse también de los formularios que se registran después.
   * `shallowReactive` sigue altas, bajas e iteración sin envolver los formularios en proxies.
   */
  const formularios = shallowReactive(new Set<FormularioRegistrado>())
  return {
    registrar(formulario) {
      formularios.add(formulario)
      return () => formularios.delete(formulario)
    },
    hayCambios: () => [...formularios].some((f) => f.hayCambios()),
    async guardarPendientes() {
      const pendientes = [...formularios].filter((f) => f.hayCambios() || f.guardarAlPreparar?.())
      if (!pendientes.length) return 'sin-cambios'
      // Uno por uno y cortando en el primer fallo: si uno no se pudo guardar,
      // no hay que preparar, y seguir guardando los demás no cambia eso.
      for (const f of pendientes) if (!(await f.guardar())) return 'fallo'
      return 'guardado'
    },
  }
}

/**
 * El registro de la sub-fase, para quien necesite preguntarle algo sin ser un
 * formulario. Devuelve `null` fuera de `FaseView` (en un test, por ejemplo).
 *
 * Lo usa `MuestreoPanel` para no descartar en silencio lo escrito al cambiar de
 * paso: sus tres pasos se montan con `v-if`, así que salir de la configuración
 * desmonta el formulario. El aviso de `FaseView` no cubría ese caso porque no
 * se sale de la página.
 */
export function usarRegistroFormularios(): RegistroFormularios | null {
  return inject(CLAVE, null)
}

export function proveerFormulariosDeFase(): RegistroFormularios {
  const registro = crearRegistroFormularios()
  provide(CLAVE, registro)
  return registro
}

/**
 * Registra un formulario y compara lo que tiene con lo último sembrado o
 * guardado.
 *
 * Se compara el contenido serializado y no un "se tocó algún campo": escribir
 * algo y borrarlo no cuenta como cambio, y agregar una fila vacía sí.
 *
 * Hay que llamar a `marcarGuardado()` en dos momentos: **al sembrar** el
 * formulario con lo que llegó del servidor y **después de guardar bien**. El
 * segundo no sobra: cuando lo guardado es igual a lo que ya había en caché,
 * TanStack Query conserva el mismo objeto y el `watch` de sembrado no vuelve a
 * dispararse.
 *
 * Se llama **antes** del `watch` de sembrado: ese `watch` es `immediate` y usa
 * `marcarGuardado`.
 */
export function useCambiosSinGuardar(
  form: object,
  guardar: () => Promise<boolean>,
  opciones: { guardarAlPreparar?: () => boolean } = {},
) {
  const serializar = () => JSON.stringify(form)
  const instantanea = ref(serializar())
  const hayCambios = computed(() => serializar() !== instantanea.value)

  function marcarGuardado() {
    instantanea.value = serializar()
  }

  const registro = inject(CLAVE, null)
  if (registro) {
    const quitar = registro.registrar({
      hayCambios: () => hayCambios.value,
      guardar,
      guardarAlPreparar: opciones.guardarAlPreparar,
    })
    onBeforeUnmount(quitar)
  }

  return { hayCambios, marcarGuardado }
}
