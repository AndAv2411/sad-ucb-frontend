import { onScopeDispose, ref, type Ref } from 'vue'
import { hoy } from '@/lib/fecha'

/**
 * Hoy a medianoche local, **que cambia solo a la medianoche** (revisión de código, 2026-10-06): calcularlo una vez al
 * montar dejaba «Vence hoy» y los colores de vencimiento viejos si la pantalla quedaba abierta de un día para otro.
 * Se vuelve a programar cada noche y se limpia al desmontar.
 */
export function useHoy(): Readonly<Ref<Date>> {
  const valor = ref(hoy())
  let temporizador: ReturnType<typeof setTimeout> | undefined

  function programar() {
    const ahora = new Date()
    const manana = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1)
    // Un segundo de margen: el reloj del temporizador no es exacto y conviene caer ya en el día nuevo.
    temporizador = setTimeout(() => {
      valor.value = hoy()
      programar()
    }, manana.getTime() - ahora.getTime() + 1000)
  }

  programar()
  onScopeDispose(() => clearTimeout(temporizador))
  return valor
}
