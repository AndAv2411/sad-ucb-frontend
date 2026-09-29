import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import type { RiesgoCreate, SugerenciasRiesgo } from '@/api/riesgos'

/**
 * Sugerencias de riesgos con IA (4.3): el candado pedagógico visto desde la pantalla.
 *
 * Lo que se fija: la consulta no guarda nada; cada sugerencia se acepta (y entra con la marca «IA»),
 * se edita antes de aceptarla o se descarta; y la pantalla dice qué leyó la IA y qué no, para que una
 * sugerencia floja se pueda distinguir de un contexto pobre.
 */
const sugerir = vi.fn<() => Promise<SugerenciasRiesgo>>()
const crear = vi.fn<(body: RiesgoCreate) => Promise<unknown>>()

vi.mock('@/composables/useRiesgos', () => ({
  useSugerirRiesgos: () => ({ mutateAsync: sugerir, isPending: ref(false) }),
  useCrearRiesgo: () => ({ mutateAsync: crear, isPending: ref(false) }),
}))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>() }))

const SugerenciasRiesgoIa = (await import('@/components/fase/SugerenciasRiesgoIa.vue')).default

const RESPUESTA: SugerenciasRiesgo = {
  sugerencias: [
    {
      descripcion: 'Ventas registradas sin documento de respaldo',
      categoria: 'Ingresos',
      impacto: 4,
      probabilidad: 3,
      referenciaNia: 'NIA 240',
      justificacion: 'El cuestionario indica que no se concilian las ventas.',
    },
    {
      descripcion: 'Inventario sin conteo físico confiable',
      categoria: 'Inventarios',
      impacto: null,
      probabilidad: null,
      referenciaNia: null,
      justificacion: null,
    },
  ],
  cuestionariosLeidos: ['ventas.pdf'],
  cuestionariosOmitidos: [],
  normasConsultadas: ['NIA 240', 'NIA 315'],
  contextoRecortado: false,
  modelo: 'ollama/llama3.1:8b',
}

/** Monta cerrado y lo abre, que es lo que dispara la consulta. `attachTo` porque el Dialog se teletransporta. */
async function abrir(respuesta: SugerenciasRiesgo | Error = RESPUESTA) {
  if (respuesta instanceof Error) sugerir.mockRejectedValue(respuesta)
  else sugerir.mockResolvedValue(respuesta)
  const w = mount(SugerenciasRiesgoIa, {
    props: { faseId: 7, visible: false, 'onUpdate:visible': (v: boolean) => w.setProps({ visible: v }) },
    attachTo: document.body,
  })
  await w.setProps({ visible: true })
  await flushPromises()
  await nextTick()
  return w
}

const $ = (sel: string) => document.body.querySelector(sel)
const $$ = (sel: string) => [...document.body.querySelectorAll(sel)]
const click = async (el: Element | null | undefined) => {
  ;(el as HTMLElement).click()
  await flushPromises()
}

beforeEach(() => {
  document.body.innerHTML = ''
  sugerir.mockReset()
  crear.mockReset()
  crear.mockResolvedValue({})
})

describe('SugerenciasRiesgoIa', () => {
  it('consulta sola al abrirse, y una sola vez aunque se cierre y se reabra', async () => {
    const w = await abrir()
    expect(sugerir).toHaveBeenCalledTimes(1)
    await w.setProps({ visible: false })
    await w.setProps({ visible: true })
    await flushPromises()
    expect(sugerir).toHaveBeenCalledTimes(1)
    expect($$('[data-testid="sugerencia"]')).toHaveLength(2)
  })

  it('dice el candado antes que nada, y no guarda nada por consultar', async () => {
    await abrir()
    expect($('[data-testid="candado"]')?.textContent).toContain('Nada se guarda hasta que aceptes')
    expect(crear).not.toHaveBeenCalled()
  })

  it('muestra el porqué, la norma y la valoración de cada sugerencia', async () => {
    await abrir()
    const primera = $$('[data-testid="sugerencia"]')[0]!.textContent!
    expect(primera).toContain('Ventas registradas sin documento de respaldo')
    expect(primera).toContain('NIA 240')
    expect(primera).toContain('12 · Moderado')
    expect(primera).toContain('no se concilian las ventas')
    // Sin impacto ni probabilidad, lo dice: no inventa una valoración.
    expect($$('[data-testid="sugerencia"]')[1]!.textContent).toContain('Sin valorar')
  })

  it('aceptar agrega el riesgo con la marca de IA y lo saca de la lista', async () => {
    await abrir()
    await click($$('[data-testid="aceptar"]')[0])

    expect(crear).toHaveBeenCalledTimes(1)
    expect(crear.mock.calls[0]![0]).toMatchObject({
      descripcion: 'Ventas registradas sin documento de respaldo',
      categoria: 'Ingresos',
      impacto: 4,
      probabilidad: 3,
      referenciaNia: 'NIA 240',
      sugeridoPorIa: true,
    })
    expect($$('[data-testid="sugerencia"]')).toHaveLength(1)
    expect($('[data-testid="balance"]')?.textContent).toContain('1 aceptada')
  })

  it('descartar no llama al servidor', async () => {
    await abrir()
    await click($$('[data-testid="descartar"]')[1])
    expect(crear).not.toHaveBeenCalled()
    expect($$('[data-testid="sugerencia"]')).toHaveLength(1)
    expect($('[data-testid="balance"]')?.textContent).toContain('1 descartada')
  })

  it('editar entrega la sugerencia a la matriz, y la matriz la marca aceptada al guardarla', async () => {
    const w = await abrir()
    await click($$('[data-testid="editar"]')[0])
    const [sugerencia, clave] = w.emitted('editar')![0] as [unknown, number]
    expect(sugerencia).toMatchObject({ descripcion: 'Ventas registradas sin documento de respaldo' })
    expect(crear).not.toHaveBeenCalled()

    ;(w.vm as unknown as { marcarAceptada: (c: number) => void }).marcarAceptada(clave)
    await nextTick()
    expect($$('[data-testid="sugerencia"]')).toHaveLength(1)
  })

  it('si la IA no está disponible, lo dice y deja seguir a mano', async () => {
    await abrir(new Error('El servicio de IA no está disponible en este momento.'))
    const texto = $('[data-testid="error-consulta"]')?.textContent ?? ''
    expect(texto).toContain('no está disponible')
    expect(texto).toContain('seguir registrando los riesgos a mano')
  })

  it('avisa qué cuestionarios no pudo leer y por qué', async () => {
    await abrir({
      ...RESPUESTA,
      cuestionariosLeidos: [],
      cuestionariosOmitidos: [{ nombreArchivo: 'foto.png', motivo: 'Es una imagen.' }],
    })
    const aviso = $('[data-testid="omitidos"]')?.textContent ?? ''
    expect(aviso).toContain('foto.png')
    expect(aviso).toContain('Es una imagen.')
  })

  it('sin cuestionarios, avisa que las sugerencias salen solo del perfil', async () => {
    await abrir({ ...RESPUESTA, cuestionariosLeidos: [] })
    expect($('[data-testid="sin-cuestionarios"]')).not.toBeNull()
  })

  it('sin sugerencias, lo dice en vez de mostrar una lista vacía', async () => {
    await abrir({ ...RESPUESTA, sugerencias: [] })
    expect($('[data-testid="sin-sugerencias"]')).not.toBeNull()
  })

  it('volver a consultar reemplaza las sugerencias', async () => {
    await abrir()
    sugerir.mockResolvedValue({ ...RESPUESTA, sugerencias: [RESPUESTA.sugerencias[1]!] })
    await click($('[data-testid="reconsultar"]'))
    expect(sugerir).toHaveBeenCalledTimes(2)
    expect($$('[data-testid="sugerencia"]')).toHaveLength(1)
  })
})
