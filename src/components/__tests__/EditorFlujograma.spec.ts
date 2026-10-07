import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { AxiosError, type AxiosResponse } from 'axios'
import type { Evidencia } from '@/api/evidencias'

/**
 * El editor de flujogramas de la 3.2 (B4b): lo que se fija es el protocolo con draw.io —qué se le manda y qué se le
 * acepta—, que un dibujo nuevo se sube como flujograma del ciclo y uno abierto como versión, y que el dibujo no se
 * pierde: ni si la subida falla, ni si se sigue dibujando mientras sube. Los casos de la revisión de código del
 * 2026-10-06 tienen su test: sin cambios no se sube, subidas en fila, versión que subió otro, espera del editor.
 *
 * La ventana del editor es la del iframe de verdad (jsdom la crea sin cargar draw.io): se espía su `postMessage` y los
 * mensajes «de draw.io» se despachan con ella como `source`, como en el navegador.
 */
const traerEvidencia = vi.fn<(id: number) => Promise<Blob>>()
vi.mock('@/api/evidencias', () => ({ traerEvidencia: (id: number) => traerEvidencia(id) }))
const subir = vi.fn<(args: Record<string, unknown>) => Promise<unknown>>()
const nuevaVersion = vi.fn<(args: { id: number; archivo: File }) => Promise<unknown>>()
vi.mock('@/composables/useEvidencias', () => ({
  useSubirEvidencia: () => ({ mutateAsync: (a: Record<string, unknown>) => subir(a), isPending: ref(false) }),
  useNuevaVersionEvidencia: () => ({ mutateAsync: (a: { id: number; archivo: File }) => nuevaVersion(a), isPending: ref(false) }),
}))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>() }))
const confirmar = vi.fn<(opciones: unknown) => void>()
vi.mock('primevue/useconfirm', () => ({ useConfirm: () => ({ require: confirmar }) }))

const EditorFlujograma = (await import('@/components/fase/EditorFlujograma.vue')).default
const { ESPERA_EDITOR_MS } = await import('@/lib/drawio')

/** `FileReader` responde en una tarea posterior: `flushPromises` solo no alcanza para que llegue el PNG. */
async function esperar() {
  for (let i = 0; i < 6; i++) {
    await flushPromises()
    await new Promise((r) => setTimeout(r, 0))
  }
}

const ORIGEN = 'http://localhost:8090'
const PNG = `data:image/png;base64,${btoa('\x89PNG\r\n\x1a\n')}`
type EnviarMensaje = (mensaje: string, origen: string) => void
let postMessage = vi.fn<EnviarMensaje>()

/** La ventana del iframe del editor que está montado. */
function ventanaDelEditor(): Window {
  const iframe = document.body.querySelector<HTMLIFrameElement>('[data-testid="iframe-drawio"]')
  if (!iframe?.contentWindow) throw new Error('No hay iframe del editor')
  return iframe.contentWindow
}

/** Un mensaje como los de draw.io; `origen` y `fuente` se pueden cambiar para probar los ajenos. */
function desdeDrawio(datos: object, origen = ORIGEN, fuente: unknown = ventanaDelEditor()) {
  const e = new MessageEvent('message', { data: JSON.stringify(datos), origin: origen })
  Object.defineProperty(e, 'source', { value: fuente })
  window.dispatchEvent(e)
}
const enviados = () =>
  postMessage.mock.calls.map(([m, origen]) => ({ ...(JSON.parse(m as string) as object), origen }))

/** Un PNG con el bloque de texto `mxfile` de draw.io. */
function pngDeDrawio(): Blob {
  const texto = '\x89PNG\r\n\x1a\n\0\0\0\x14tEXtmxfile\0%3Cmxfile%3E'
  return new Blob([Uint8Array.from([...texto].map((c) => c.charCodeAt(0)))], { type: 'image/png' })
}

/** Una promesa que se resuelve cuando el test lo dice: para dejar una subida «en curso». */
function diferida<T>() {
  let resolver!: (v: T) => void
  const promesa = new Promise<T>((r) => (resolver = r))
  return { promesa, resolver }
}

function conflictoDeVersion() {
  return new AxiosError('409', 'ERR_BAD_REQUEST', undefined, undefined, {
    status: 409,
    data: { title: 'Versión no disponible', detail: 'Ya la reemplazó otra.' },
  } as AxiosResponse)
}

const evidencia = { id: 41, nombreArchivo: 'flujograma-ventas.drawio.png', tipoMime: 'image/png' } as Evidencia

let w: VueWrapper | null = null
async function montar(props: Record<string, unknown> = {}) {
  w = mount(EditorFlujograma, {
    props: { visible: true, faseId: 9, ciclo: { id: 3, nombre: 'Ventas' }, evidencia: null, ...props },
    attachTo: document.body,
  })
  await nextTick()
  const iframe = document.body.querySelector<HTMLIFrameElement>('[data-testid="iframe-drawio"]')
  if (iframe?.contentWindow) {
    postMessage = vi.fn<EnviarMensaje>()
    iframe.contentWindow.postMessage = postMessage as unknown as Window['postMessage']
  }
  return w
}

/** Abre, dibuja algo (un `autosave`) y pide «Guardar y salir» o «Guardar». */
async function dibujarYGuardar(salir: boolean) {
  desdeDrawio({ event: 'init' })
  desdeDrawio({ event: 'autosave', xml: '<mxfile/>' })
  desdeDrawio({ event: 'save', xml: '<mxfile/>', exit: salir })
  await esperar()
}

beforeEach(() => {
  postMessage = vi.fn<EnviarMensaje>()
  subir.mockReset().mockResolvedValue({ id: 50 })
  nuevaVersion.mockReset().mockResolvedValue({ id: 51 })
  traerEvidencia.mockReset()
  confirmar.mockReset()
})
afterEach(() => {
  w?.unmount()
  w = null
  vi.useRealTimers()
})

describe('EditorFlujograma', () => {
  it('a un flujograma nuevo le carga un diagrama vacío, siempre al origen de draw.io', async () => {
    await montar()
    desdeDrawio({ event: 'init' })
    await esperar()
    expect(enviados()).toEqual([
      expect.objectContaining({ action: 'load', xml: '', autosave: 1, title: 'Flujograma de Ventas', origen: ORIGEN }),
    ])
  })

  it('ignora mensajes de otro origen o de otra ventana', async () => {
    await montar()
    desdeDrawio({ event: 'init' }, 'http://malo.example')
    desdeDrawio({ event: 'init' }, ORIGEN, {})
    await esperar()
    expect(postMessage).not.toHaveBeenCalled()
  })

  it('«Guardar y salir» pide el PNG con el diagrama, lo sube como flujograma del ciclo y cierra', async () => {
    const wr = await montar()
    await dibujarYGuardar(true)
    const mandados = enviados()
    expect(mandados[mandados.length - 1]).toEqual(expect.objectContaining({ action: 'export', format: 'xmlpng' }))

    desdeDrawio({ event: 'export', data: PNG, format: 'xmlpng' })
    await esperar()
    expect(subir).toHaveBeenCalledWith(
      expect.objectContaining({ faseId: 9, contexto: 'FLUJOGRAMA', cicloId: 3, archivo: expect.any(File) }),
    )
    const archivo = subir.mock.calls[0]![0].archivo as File
    expect(archivo.name).toBe('flujograma-ventas.drawio.png')
    expect(archivo.type).toBe('image/png')
    const cambios = wr.emitted('update:visible') ?? []
    expect(cambios[cambios.length - 1]).toEqual([false])
  })

  it('sin cambios no sube nada: «Guardar y salir» cierra, y un diagrama nuevo no se sube en blanco', async () => {
    const wr = await montar()
    desdeDrawio({ event: 'init' })
    desdeDrawio({ event: 'save', xml: '<mxfile/>', exit: true })
    await esperar()
    expect(enviados().some((m) => (m as { action?: string }).action === 'export')).toBe(false)
    expect(subir).not.toHaveBeenCalled()
    expect(wr.emitted('update:visible')?.[0]).toEqual([false])
  })

  it('uno ya subido se abre con su PNG y se guarda como versión nueva de ese archivo', async () => {
    traerEvidencia.mockResolvedValue(pngDeDrawio())
    await montar({ evidencia })
    desdeDrawio({ event: 'init' })
    await esperar()
    const carga = enviados().find((m) => (m as { action?: string }).action === 'load') as { xmlpng?: string }
    expect(carga.xmlpng).toMatch(/^data:image\/png;base64,/)

    desdeDrawio({ event: 'autosave', xml: '<mxfile/>' })
    desdeDrawio({ event: 'save', xml: '<mxfile/>', exit: false })
    desdeDrawio({ event: 'export', data: PNG, format: 'xmlpng' })
    await esperar()
    expect(nuevaVersion).toHaveBeenCalledWith(expect.objectContaining({ id: 41 }))
    expect(subir).not.toHaveBeenCalled()
  })

  it('un PNG que no salió del editor no se abre en blanco: lo dice', async () => {
    traerEvidencia.mockResolvedValue(new Blob([Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0])], { type: 'image/png' }))
    await montar({ evidencia })
    await esperar()
    expect(document.body.querySelector('[data-testid="no-editable"]')?.textContent).toContain('no lleva el diagrama adentro')
    expect(document.body.querySelector('[data-testid="iframe-drawio"]')).toBeNull()
  })

  it('si la subida falla, el dibujo sigue abierto, se baja por un enlace blob: y el reintento también cierra', async () => {
    subir.mockRejectedValueOnce(new Error('Sin conexión.'))
    const wr = await montar()
    await dibujarYGuardar(true)
    desdeDrawio({ event: 'export', data: PNG, format: 'xmlpng' })
    await esperar()
    const error = document.body.querySelector('[data-testid="error-guardar"]')
    expect(error?.textContent).toContain('Sin conexión.')
    expect(document.body.querySelector('[data-testid="descargar-png"]')?.getAttribute('href')).toMatch(/^blob:/)
    expect(wr.emitted('update:visible')).toBeUndefined()

    document.body.querySelector<HTMLButtonElement>('[data-testid="reintentar-flujograma"]')!.click()
    await esperar()
    expect(subir).toHaveBeenCalledTimes(2)
    expect(document.body.querySelector('[data-testid="error-guardar"]')).toBeNull()
    // Era «Guardar y salir»: al salir bien el reintento, se cierra.
    expect(wr.emitted('update:visible')?.[0]).toEqual([false])
  })

  it('no sube algo que no sea un PNG', async () => {
    await montar()
    await dibujarYGuardar(false)
    desdeDrawio({ event: 'export', data: 'data:text/html;base64,PGgxPg==', format: 'xmlpng' })
    await esperar()
    expect(subir).not.toHaveBeenCalled()
    expect(document.body.querySelector('[data-testid="error-guardar"]')?.textContent).toContain('PNG')
  })

  it('dos guardados seguidos no crean dos archivos: el segundo espera y sube como versión del primero', async () => {
    const primera = diferida<unknown>()
    subir.mockReturnValueOnce(primera.promesa)
    await montar()
    await dibujarYGuardar(false)
    desdeDrawio({ event: 'export', data: PNG, format: 'xmlpng' })
    await esperar()
    desdeDrawio({ event: 'autosave', xml: '<mxfile/>' })
    desdeDrawio({ event: 'export', data: PNG, format: 'xmlpng' })
    await esperar()
    expect(subir).toHaveBeenCalledTimes(1)
    expect(nuevaVersion).not.toHaveBeenCalled()

    primera.resolver({ id: 50 })
    await esperar()
    expect(subir).toHaveBeenCalledTimes(1)
    expect(nuevaVersion).toHaveBeenCalledWith(expect.objectContaining({ id: 50 }))
  })

  it('lo que se dibuja mientras sube sigue «sin guardar»: cerrar pide confirmación', async () => {
    const subida = diferida<unknown>()
    subir.mockReturnValueOnce(subida.promesa)
    const wr = await montar()
    await dibujarYGuardar(false)
    desdeDrawio({ event: 'export', data: PNG, format: 'xmlpng' })
    await esperar()
    desdeDrawio({ event: 'autosave', xml: '<mxfile/>' })
    subida.resolver({ id: 50 })
    await esperar()

    desdeDrawio({ event: 'exit', modified: true })
    await esperar()
    expect(confirmar).toHaveBeenCalledTimes(1)
    expect(wr.emitted('update:visible')).toBeUndefined()
  })

  it('si otra persona subió una versión, ofrece guardar el dibujo como archivo aparte', async () => {
    traerEvidencia.mockResolvedValue(pngDeDrawio())
    nuevaVersion.mockRejectedValueOnce(conflictoDeVersion())
    await montar({ evidencia })
    await dibujarYGuardar(false)
    desdeDrawio({ event: 'export', data: PNG, format: 'xmlpng' })
    await esperar()
    const boton = document.body.querySelector<HTMLButtonElement>('[data-testid="reintentar-flujograma"]')!
    expect(boton.textContent).toContain('Guardar como archivo nuevo')
    expect(document.body.querySelector('[data-testid="error-guardar"]')?.textContent).toContain('Otra persona subió')

    boton.click()
    await esperar()
    expect(nuevaVersion).toHaveBeenCalledTimes(1)
    expect(subir).toHaveBeenCalledWith(expect.objectContaining({ contexto: 'FLUJOGRAMA', cicloId: 3 }))
  })

  it('si draw.io no responde, lo dice y deja reintentar en vez de quedarse «abriendo»', async () => {
    vi.useFakeTimers()
    await montar()
    vi.advanceTimersByTime(ESPERA_EDITOR_MS + 1)
    await nextTick()
    const error = document.body.querySelector('[data-testid="error-editor"]')
    expect(error?.textContent).toContain('El editor de flujogramas no respondió')
    expect(error?.textContent).toContain('Reintentar')
    expect(document.body.querySelector('[data-testid="iframe-drawio"]')).toBeNull()
  })
})
