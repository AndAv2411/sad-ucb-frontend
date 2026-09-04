import { onScopeDispose, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'

/**
 * Copia de un valor que solo se actualiza cuando deja de cambiar durante `ms`.
 *
 * Para el buscador de usuarios: sin esto, cada tecla dispararía una petición y
 * escribir "estudiante" mandaría diez. Lo que se enlaza al input es el ref
 * inmediato (para que se vea lo que uno escribe sin retraso) y lo que alimenta
 * la query es este.
 *
 * No hay dependencia instalada para esto y es media docena de líneas, así que
 * se escribe acá en vez de sumar VueUse entero.
 */
export function useDebounce<T>(origen: MaybeRefOrGetter<T>, ms = 300): Ref<T> {
  const salida = ref(toValue(origen)) as Ref<T>
  let temporizador: ReturnType<typeof setTimeout> | undefined

  watch(
    () => toValue(origen),
    (valor) => {
      clearTimeout(temporizador)
      temporizador = setTimeout(() => {
        salida.value = valor
      }, ms)
    },
  )

  // Sin esto, un temporizador pendiente escribiría en un ref de un componente
  // ya desmontado.
  onScopeDispose(() => clearTimeout(temporizador))

  return salida
}
