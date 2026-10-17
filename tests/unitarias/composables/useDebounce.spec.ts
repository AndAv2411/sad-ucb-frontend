import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useDebounce } from '@/composables/useDebounce'

/**
 * Retardo del buscador de usuarios.
 *
 * Lo que se verifica no es "espera un rato", sino la propiedad que lo hace
 * útil: mientras el usuario siga escribiendo, el valor NO se propaga. Sin eso,
 * escribir "estudiante" dispararía diez peticiones al backend.
 *
 * Se usan timers falsos porque, con los reales, el test tendría que dormir de
 * verdad y quedaría lento y frágil.
 */
describe('useDebounce', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('arranca con el valor inicial, sin esperar', () => {
    const origen = ref('inicial')
    expect(useDebounce(origen, 300).value).toBe('inicial')
  })

  it('no propaga el cambio antes de que pase el tiempo', async () => {
    const origen = ref('')
    const salida = useDebounce(origen, 300)

    origen.value = 'a'
    await nextTick()
    vi.advanceTimersByTime(299)
    expect(salida.value).toBe('')

    vi.advanceTimersByTime(1)
    expect(salida.value).toBe('a')
  })

  /**
   * La propiedad central: cada cambio REINICIA la espera. Diez teclas seguidas
   * producen una sola propagación, con el último valor — no diez, ni el primero.
   */
  it('con cambios seguidos propaga una sola vez, y el último valor', async () => {
    const origen = ref('')
    const salida = useDebounce(origen, 300)

    for (const texto of ['e', 'es', 'est', 'estu', 'estudiante']) {
      origen.value = texto
      await nextTick()
      vi.advanceTimersByTime(100) // menos que el retardo: nunca llega a disparar
    }
    expect(salida.value).toBe('')

    vi.advanceTimersByTime(300)
    expect(salida.value).toBe('estudiante')
  })

  /**
   * Si el componente se desmonta con un temporizador pendiente, escribir en el
   * ref después sería trabajo sobre algo que ya no existe. Vue avisa de esto en
   * consola, y en tests se ve como un warning suelto difícil de rastrear.
   */
  it('cancela el temporizador pendiente al destruirse el scope', async () => {
    const origen = ref('')
    let salida!: ReturnType<typeof useDebounce<string>>
    const scope = effectScope()
    scope.run(() => {
      salida = useDebounce(origen, 300)
    })

    origen.value = 'tarde'
    await nextTick()
    scope.stop()
    vi.advanceTimersByTime(1000)

    expect(salida.value).toBe('')
  })
})
