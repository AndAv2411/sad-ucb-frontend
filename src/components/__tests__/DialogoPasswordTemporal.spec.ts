import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import DialogoPasswordTemporal from '@/components/usuario/DialogoPasswordTemporal.vue'
import * as toast from '@/lib/toast'

/**
 * El diálogo que muestra la contraseña temporal recién generada.
 *
 * Lo que se prueba acá no es cosmético: cuando este diálogo aparece, del lado
 * del servidor ya solo queda el hash. Si se cierra sin copiar, o si el
 * portapapeles falla en silencio, esa contraseña se pierde y hay que generar
 * otra — con el usuario esperando del otro lado del teléfono.
 *
 * **Todo se busca en `document.body` y no en el wrapper**: el `Dialog` de
 * PrimeVue se renderiza en un teleport, así que su contenido nunca está dentro
 * del componente montado y `wrapper.find` devuelve vacío.
 */
const PASSWORD = 'kfru-3mqp-7xtz'

let montado: VueWrapper | null = null

/**
 * Es `async` porque el contenido del `Dialog` no está en el DOM al volver de
 * `mount`: el teleport lo escribe en el tick siguiente. Sin la espera,
 * `document.body` se lee vacío y todas las aserciones fallan sin que haya nada
 * roto en el componente.
 */
async function montar(password: string | null = PASSWORD) {
  montado = mount(DialogoPasswordTemporal, {
    props: { password, nombre: 'Ana Pérez' },
    attachTo: document.body,
  })
  await nextTick()
  return montado
}

/**
 * Sin esto los tests se contaminan entre sí: lo que el teleport escribe en
 * `document.body` sobrevive al final del test, así que el siguiente encontraría
 * el diálogo anterior y sus botones. El síntoma era un test de "no muestra
 * nada" que veía la contraseña del test de más arriba.
 *
 * Se desmonta y punto: vaciar `document.body` a mano rompe el teleport para los
 * montajes siguientes — probado, dejaba de renderizar el diálogo entero.
 */
afterEach(() => {
  montado?.unmount()
  montado = null
})

function boton(marca: string): HTMLElement {
  const elemento = document.body.querySelector<HTMLElement>(`[data-test="${marca}"]`)
  if (!elemento) throw new Error(`No se encontró el botón ${marca}`)
  return elemento
}

/** jsdom no trae `navigator.clipboard`: se define por test según lo que se quiera probar. */
function conPortapapeles(writeText: (texto: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
    writable: true,
  })
}

describe('DialogoPasswordTemporal', () => {
  it('muestra la contraseña generada', async () => {
    await montar()
    expect(document.body.textContent).toContain(PASSWORD)
  })

  /** `null` es "no hay nada que mostrar": el diálogo no debe existir. */
  it('no muestra nada sin contraseña', async () => {
    await montar(null)
    expect(document.body.textContent).not.toContain(PASSWORD)
  })

  /**
   * El aviso de que no se vuelve a mostrar y de que el remedio es generar otra.
   * Es lo que evita que alguien cierre el diálogo pensando que podrá volver.
   */
  it('avisa que no se vuelve a mostrar y cuál es el remedio', async () => {
    await montar()
    expect(document.body.textContent).toMatch(/no se vuelve a mostrar/i)
    expect(document.body.textContent).toMatch(/genera otra/i)
  })

  it('copia la contraseña al portapapeles', async () => {
    const writeText = vi.fn<(texto: string) => Promise<void>>().mockResolvedValue(undefined)
    conPortapapeles(writeText)
    await montar()

    boton('copiar-password').click()
    await new Promise((r) => setTimeout(r, 0))

    expect(writeText).toHaveBeenCalledWith(PASSWORD)
  })

  /** La única salida del diálogo, y dice explícitamente que ya la copiaste. */
  it('solo se cierra con el botón de acuse', async () => {
    conPortapapeles(() => Promise.resolve())
    const w = await montar()

    boton('cerrar-password').click()
    await new Promise((r) => setTimeout(r, 0))

    expect(w.emitted('cerrar')).toHaveLength(1)
  })

  /**
   * **El test que justifica el try/catch.** `navigator.clipboard` exige contexto
   * seguro y puede rechazarse por permisos. Si fallara sin avisar, el
   * administrador cerraría el diálogo convencido de haber copiado, y la
   * contraseña se perdería. Tiene que avisar, no fallar callado.
   */
  it('si el portapapeles falla, avisa en vez de fallar en silencio', async () => {
    const advertencia = vi.spyOn(toast, 'toastAdvertencia').mockImplementation(() => {})
    conPortapapeles(() => Promise.reject(new Error('sin permiso')))
    await montar()

    boton('copiar-password').click()
    await new Promise((r) => setTimeout(r, 0))

    expect(advertencia).toHaveBeenCalled()
    expect(advertencia.mock.calls[0]![0]).toMatch(/a mano/i)
    // Y la contraseña sigue en pantalla, para copiarla seleccionándola.
    expect(document.body.textContent).toContain(PASSWORD)
  })
})
