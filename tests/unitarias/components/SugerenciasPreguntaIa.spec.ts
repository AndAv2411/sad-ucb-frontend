import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import type { PreguntaAlta, SeccionCuestionario, SugerenciasPregunta } from '@/api/preguntasCuestionario'

/**
 * Preguntas de control interno sugeridas por la IA para la 3.1 (V74), vistas desde la pantalla.
 *
 * Lo que se fija: la consulta es del ciclo y no guarda nada; cada sugerencia muestra su fuente y su porqué; agregarla
 * pide la justificación y la manda con su procedencia al ciclo (o sin ciclo); la consulta de cada ciclo va aparte; y el
 * 409 de un proyecto sin datos se lee tal cual.
 */
const refrescarUso = vi.fn<() => void>()
const agotadas = ref(false)
const uso = ref<{ usadas: number; limite: number; restantes: number } | undefined>(undefined)
const sugerir = vi.fn<(faseId: number, cicloId: number | null) => Promise<SugerenciasPregunta>>()
const crear = vi.fn<(body: PreguntaAlta) => Promise<unknown>>()
const secciones = ref<SeccionCuestionario[]>([])

vi.mock('@/composables/usePreguntasCuestionario', () => ({
  useCrearPregunta: () => ({ mutateAsync: crear, isPending: ref(false) }),
  useSeccionesCuestionario: () => ({ data: secciones }),
}))
vi.mock('@/api/preguntasCuestionario', () => ({
  sugerirPreguntas: (faseId: number, cicloId: number | null) => sugerir(faseId, cicloId),
}))
vi.mock('@/composables/useConsultasIa', () => ({
  useUsoConsultasIa: () => ({ uso, agotadas, refrescar: refrescarUso }),
}))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>() }))

const SugerenciasPreguntaIa = (await import('@/components/fase/SugerenciasPreguntaIa.vue')).default
const Select = (await import('primevue/select')).default
const { limpiarConsultasIa } = await import('@/lib/consultasIa')

const RESPUESTA: SugerenciasPregunta = {
  sugerencias: [
    {
      pregunta: '¿Se aprueban por escrito las órdenes de compra?',
      fuente: 'NIA 315',
      justificacion: 'Las compras las decide una sola persona (entendimiento del ciclo).',
    },
    { pregunta: '¿Se concilian los pagos con las facturas recibidas?', fuente: null, justificacion: null },
  ],
  fuentesConsultadas: ['Perfil de la entidad de 1.1 y 1.2', 'Entendimiento del ciclo en 3.2'],
  normasConsultadas: ['NIA 315'],
  respaldo: 'NORMATIVO',
  modelo: 'gemini/gemini-3.5-flash-lite',
}

const COMPRAS = { id: 7, nombre: 'Compras' }

async function abrir(
  respuesta: SugerenciasPregunta | Error = RESPUESTA,
  ciclo: { id: number; nombre: string } | null = COMPRAS,
  confirmar = true,
) {
  if (respuesta instanceof Error) sugerir.mockRejectedValue(respuesta)
  else sugerir.mockResolvedValue(respuesta)
  const w = mount(SugerenciasPreguntaIa, {
    props: { faseId: 31, ciclo, visible: false, 'onUpdate:visible': (v: boolean) => w.setProps({ visible: v }) },
    attachTo: document.body,
  })
  montados.push(w)
  await w.setProps({ visible: true })
  await flushPromises()
  await nextTick()
  // Desde el 2026-11-30 se confirma antes de consultar: cada consulta gasta una de las del proyecto.
  const confirmacion = $('[data-testid="confirmar-consulta"]')
  if (confirmar && confirmacion) await click(confirmacion)
  return w
}

const $ = (sel: string) => document.body.querySelector(sel)
const $$ = (sel: string) => [...document.body.querySelectorAll(sel)]
const click = async (el: Element | null | undefined) => {
  ;(el as HTMLElement).click()
  await flushPromises()
}

async function escribir(texto: string) {
  const campo = $('[data-testid="campo-justificacion"]') as HTMLTextAreaElement
  campo.value = texto
  campo.dispatchEvent(new Event('input'))
  await flushPromises()
}

/** Se desmontan antes de vaciar el documento: con el Select de las secciones vivo, vaciarlo rompía la prueba siguiente. */
const montados: { unmount: () => void }[] = []

beforeEach(() => {
  for (const w of montados.splice(0)) w.unmount()
  limpiarConsultasIa()
  document.body.innerHTML = ''
  agotadas.value = false
  uso.value = undefined
  refrescarUso.mockReset()
  sugerir.mockReset()
  crear.mockReset()
  crear.mockResolvedValue({})
  secciones.value = []
})

const seccion = (id: number, nombre: string, cicloId: number | null = 7): SeccionCuestionario => ({
  id,
  faseId: 31,
  cicloId,
  nombre,
  orden: id,
  version: '2026-11-30T10:00:00Z',
})

describe('SugerenciasPreguntaIa', { timeout: 20_000 }, () => {
  it('no consulta hasta que se confirma, y dice cuántas consultas le quedan al proyecto', async () => {
    uso.value = { usadas: 3, limite: 10, restantes: 7 }
    await abrir(RESPUESTA, COMPRAS, false)
    expect(sugerir).not.toHaveBeenCalled()
    const confirmacion = $('[data-testid="confirmar-consulta-ia"]')!.textContent!
    expect(confirmacion).toContain('La IA va a proponer preguntas de control interno del ciclo Compras')
    expect(confirmacion).toContain('Esta consulta usa 1 de las 7 consultas que le quedan a este proyecto (de 10)')
    await click($('[data-testid="confirmar-consulta"]'))
    expect(sugerir).toHaveBeenCalledTimes(1)
  })

  it('al confirmar consulta para su ciclo, y no guarda nada por consultar', async () => {
    await abrir()
    expect(sugerir).toHaveBeenCalledExactlyOnceWith(31, 7)
    expect($('[data-testid="candado"]')?.textContent).toContain('Nada se guarda hasta que agregues')
    expect($('.p-dialog-title')?.textContent).toContain('del ciclo Compras')
    expect($$('[data-testid="sugerencia"]')).toHaveLength(2)
    expect(crear).not.toHaveBeenCalled()
  })

  it('muestra la pregunta, su fuente y su porqué', async () => {
    await abrir()
    const [primera, segunda] = $$('[data-testid="sugerencia"]')
    expect(primera!.querySelector('[data-testid="texto-sugerido"]')?.textContent).toContain('órdenes de compra')
    expect(primera!.querySelector('[data-testid="referencia"]')?.textContent).toContain('Fuente: NIA 315')
    expect(primera!.querySelector('[data-testid="justificacion"]')?.textContent).toContain('una sola persona')
    expect(segunda!.querySelector('[data-testid="referencia"]')).toBeNull()
    expect(segunda!.querySelector('[data-testid="justificacion"]')).toBeNull()
  })

  it('agregar pide la justificación y manda la pregunta al ciclo con su procedencia', async () => {
    await abrir()
    await click($$('[data-testid="aceptar"]')[0])
    await escribir('Las compras grandes no tienen otro control.')
    await click($('[data-testid="confirmar-aceptacion"]'))
    expect(crear).toHaveBeenCalledWith({
      cicloId: 7,
      seccionId: null,
      texto: '¿Se aprueban por escrito las órdenes de compra?',
      sugeridoPorIa: true,
      fuente: 'NIA 315',
      sinRespaldoNormativo: false,
      justificacionAceptacion: 'Las compras grandes no tienen otro control.',
    })
    expect($$('[data-testid="sugerencia"]')).toHaveLength(1)
    expect($('[data-testid="balance"]')?.textContent).toContain('1 agregada')
  })

  it('sin secciones en el ciclo no pregunta a qué sección va', async () => {
    secciones.value = [seccion(20, 'De otro ciclo', 8)]
    await abrir()
    expect($('[data-testid="destino-seccion"]')).toBeNull()
  })

  it('con secciones, quien agrega elige a cuál va (por defecto, sin sección)', async () => {
    secciones.value = [seccion(11, 'Autorizaciones'), seccion(12, 'Recepción'), seccion(20, 'De otro ciclo', 8)]
    const w = await abrir()
    expect($('[data-testid="destino-seccion"] label')?.textContent).toBe('Agregar a')
    const selector = w.findComponent(Select)
    expect(selector.props('options')).toEqual([
      { valor: 'sin-seccion', etiqueta: 'Sin sección' },
      { valor: 11, etiqueta: 'Autorizaciones' },
      { valor: 12, etiqueta: 'Recepción' },
    ])
    expect(selector.props('modelValue')).toBe('sin-seccion')

    selector.vm.$emit('update:modelValue', 12)
    await flushPromises()
    await click($$('[data-testid="aceptar"]')[0])
    await escribir('Las compras grandes no tienen otro control.')
    await click($('[data-testid="confirmar-aceptacion"]'))
    expect(crear).toHaveBeenCalledWith(expect.objectContaining({ cicloId: 7, seccionId: 12 }))
  })

  it('sin consultas disponibles lo dice y no deja consultar', async () => {
    uso.value = { usadas: 10, limite: 10, restantes: 0 }
    agotadas.value = true
    await abrir(RESPUESTA, COMPRAS, false)
    expect($('[data-testid="sin-consultas"]')?.textContent).toContain('ya usó sus 10 consultas a la IA')
    expect(($('[data-testid="confirmar-consulta"]') as HTMLButtonElement).disabled).toBe(true)
    expect(sugerir).not.toHaveBeenCalled()
  })

  it('una sección que otro borró se explica sin hablar de «Editar y aceptar»', async () => {
    const { AxiosError } = await import('axios')
    crear.mockRejectedValue(
      new AxiosError('400', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 400,
        data: { title: 'Datos inválidos', detail: 'seccionId: no es una sección de este ciclo' },
      } as never),
    )
    await abrir()
    await click($$('[data-testid="aceptar"]')[0])
    await escribir('Las compras grandes no tienen otro control.')
    await click($('[data-testid="confirmar-aceptacion"]'))
    const texto = document.body.textContent ?? ''
    expect(texto).toContain('La sección elegida ya no existe en este ciclo')
    expect(texto).not.toContain('Editar y aceptar')
  })

  it('sin ciclo pide y agrega las preguntas de la entidad, y una sin fuente va sin respaldo', async () => {
    await abrir(RESPUESTA, null)
    expect(sugerir).toHaveBeenCalledExactlyOnceWith(31, null)
    expect($('.p-dialog-title')?.textContent).toContain('sin ciclo')
    await click($$('[data-testid="aceptar"]')[1])
    await escribir('No hay conciliación de pagos.')
    await click($('[data-testid="confirmar-aceptacion"]'))
    expect(crear).toHaveBeenCalledWith(
      expect.objectContaining({ cicloId: null, fuente: null, sinRespaldoNormativo: true }),
    )
  })

  it('descartar la saca de la lista sin guardar nada', async () => {
    await abrir()
    await click($$('[data-testid="descartar"]')[0])
    expect($$('[data-testid="sugerencia"]')).toHaveLength(1)
    expect($('[data-testid="balance"]')?.textContent).toContain('1 descartada')
    expect(crear).not.toHaveBeenCalled()
  })

  it('dice qué consultó la IA', async () => {
    await abrir()
    const contexto = $('[data-testid="contexto"]')!.textContent!
    expect(contexto).toContain('Entendimiento del ciclo en 3.2.')
    expect(contexto).toContain('Fuentes de la base de conocimientos: NIA 315.')
    expect(contexto).toContain('gemini/gemini-3.5-flash-lite')
  })

  it('un proyecto sin datos muestra el motivo del backend y deja escribir a mano', async () => {
    const { AxiosError } = await import('axios')
    await abrir(
      new AxiosError('409', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 409,
        data: {
          title: 'Sin datos del proyecto',
          detail: 'La IA todavía no tiene datos del proyecto para sugerir preguntas.',
        },
      } as never),
    )
    expect($('[data-testid="error-consulta"]')?.textContent).toContain('todavía no tiene datos del proyecto')
    expect($('[data-testid="error-consulta"]')?.textContent).toContain('a mano')
  })

  it('al terminar una consulta actualiza las que le quedan al proyecto, y sin ellas no deja reconsultar', async () => {
    await abrir()
    expect(refrescarUso).toHaveBeenCalledTimes(1)
    agotadas.value = true
    await nextTick()
    expect(($('[data-testid="reconsultar"]') as HTMLButtonElement).disabled).toBe(true)
  })
})
