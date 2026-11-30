import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import type { AsuntoClaveAlta, SugerenciasAsunto } from '@/api/asuntosClave'

/**
 * Sugerencias de asuntos clave con IA (5.1, B7c): el punto 3 del candado visto desde la pantalla.
 *
 * Lo que se fija: la consulta no guarda nada; cada sugerencia muestra sus tres campos (el vacío, dicho en palabras),
 * su fuente y su porqué; aceptarla pide la justificación y la manda con su procedencia; y el 409 de un proyecto sin
 * datos se lee tal cual.
 */
const refrescarUso = vi.fn<() => void>()
const agotadas = ref(false)
const sugerir = vi.fn<() => Promise<SugerenciasAsunto>>()
const crear = vi.fn<(body: AsuntoClaveAlta) => Promise<unknown>>()

vi.mock('@/composables/useAsuntosClave', () => ({
  useCrearAsuntoClave: () => ({ mutateAsync: crear, isPending: ref(false) }),
}))
vi.mock('@/api/asuntosClave', () => ({ sugerirAsuntosClave: () => sugerir() }))
vi.mock('@/composables/useConsultasIa', () => ({
  useUsoConsultasIa: () => ({ uso: ref(undefined), agotadas, refrescar: refrescarUso }),
}))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>() }))

const SugerenciasAsuntoIa = (await import('@/components/fase/SugerenciasAsuntoIa.vue')).default
const { limpiarConsultasIa } = await import('@/lib/consultasIa')

const RESPUESTA: SugerenciasAsunto = {
  sugerencias: [
    {
      titulo: 'Ingresos de contratos a largo plazo',
      practicaEmpresa: 'La entidad reconoce el ingreso al facturar.',
      criterioNormativo: 'El ingreso se reconoce a medida que avanza la obra.',
      respuestaAuditor: 'Se revisará el avance de una muestra de contratos.',
      fuente: 'Asuntos Clave de Auditoria',
      justificacion: 'Es el riesgo más alto de la matriz (riesgo).',
    },
    {
      titulo: 'Provisiones por juicios',
      practicaEmpresa: 'No provisiona los juicios laborales.',
      criterioNormativo: null,
      respuestaAuditor: null,
      fuente: null,
      justificacion: null,
    },
  ],
  fuentesConsultadas: ['Perfil de la entidad de 1.1 y 1.2', '2 riesgos de 4.3, los de mayor nivel'],
  normasConsultadas: ['NIA 701', 'Asuntos Clave de Auditoria'],
  respaldo: 'NORMATIVO',
  modelo: 'ollama/llama3.1:8b',
}

async function abrir(respuesta: SugerenciasAsunto | Error = RESPUESTA, confirmar = true) {
  if (respuesta instanceof Error) sugerir.mockRejectedValue(respuesta)
  else sugerir.mockResolvedValue(respuesta)
  const w = mount(SugerenciasAsuntoIa, {
    props: { faseId: 51, visible: false, 'onUpdate:visible': (v: boolean) => w.setProps({ visible: v }) },
    attachTo: document.body,
  })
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

beforeEach(() => {
  limpiarConsultasIa()
  document.body.innerHTML = ''
  agotadas.value = false
  refrescarUso.mockReset()
  sugerir.mockReset()
  crear.mockReset()
  crear.mockResolvedValue({})
})

describe('SugerenciasAsuntoIa', { timeout: 20_000 }, () => {
  it('no consulta hasta que se confirma', async () => {
    await abrir(RESPUESTA, false)
    expect(sugerir).not.toHaveBeenCalled()
    expect($('[data-testid="confirmar-consulta-ia"]')?.textContent).toContain('La IA va a proponer los asuntos clave')
  })

  it('al confirmar consulta, y no guarda nada por consultar', async () => {
    await abrir()
    expect(sugerir).toHaveBeenCalledTimes(1)
    expect($('[data-testid="candado"]')?.textContent).toContain('Nada se guarda hasta que aceptes')
    expect($$('[data-testid="sugerencia"]')).toHaveLength(2)
    expect(crear).not.toHaveBeenCalled()
  })

  it('muestra los tres campos, la fuente y el porqué; el campo vacío lo dice en palabras', async () => {
    await abrir()
    const [primera, segunda] = $$('[data-testid="sugerencia"]')
    expect(primera!.textContent).toContain('Ingresos de contratos a largo plazo')
    expect(primera!.querySelector('[data-testid="sugerido-criterioNormativo"]')?.textContent).toContain(
      'a medida que avanza la obra',
    )
    expect(primera!.querySelector('[data-testid="referencia"]')?.textContent).toContain(
      'Fuente: Asuntos Clave de Auditoria',
    )
    expect(primera!.querySelector('[data-testid="justificacion"]')?.textContent).toContain('riesgo más alto')
    expect(segunda!.querySelector('[data-testid="sugerido-criterioNormativo"]')?.textContent).toContain(
      'Sin escribir: complétalo al editar',
    )
    expect(segunda!.querySelector('[data-testid="referencia"]')).toBeNull()
  })

  it('aceptar pide la justificación y manda la procedencia de la sugerencia', async () => {
    await abrir()
    await click($$('[data-testid="aceptar"]')[1])
    await escribir('Los juicios superan la materialidad.')
    await click($('[data-testid="confirmar-aceptacion"]'))
    expect(crear).toHaveBeenCalledWith({
      titulo: 'Provisiones por juicios',
      practicaEmpresa: 'No provisiona los juicios laborales.',
      criterioNormativo: null,
      respuestaAuditor: null,
      fuente: null,
      sugeridoPorIa: true,
      sinRespaldoNormativo: true,
      justificacionAceptacion: 'Los juicios superan la materialidad.',
    })
    expect($$('[data-testid="sugerencia"]')).toHaveLength(1)
    expect($('[data-testid="balance"]')?.textContent).toContain('1 aceptada')
  })

  it('«Editar y aceptar» la pasa a la 5.1 sin guardarla', async () => {
    const w = await abrir()
    await click($$('[data-testid="editar"]')[0])
    expect(w.emitted('editar')?.[0]).toEqual([RESPUESTA.sugerencias[0], 0])
    expect(crear).not.toHaveBeenCalled()
  })

  it('dice qué consultó la IA', async () => {
    await abrir()
    const contexto = $('[data-testid="contexto"]')!.textContent!
    expect(contexto).toContain('Perfil de la entidad de 1.1 y 1.2.')
    expect(contexto).toContain('Fuentes de la base de conocimientos: NIA 701, Asuntos Clave de Auditoria.')
    expect(contexto).toContain('ollama/llama3.1:8b')
  })

  it('un proyecto sin datos muestra el motivo del backend y deja reintentar', async () => {
    const { AxiosError } = await import('axios')
    await abrir(
      new AxiosError('409', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 409,
        data: {
          title: 'Sin datos del proyecto',
          detail: 'La IA todavía no tiene datos del proyecto para sugerir asuntos clave.',
        },
      } as never),
    )
    expect($('[data-testid="error-consulta"]')?.textContent).toContain('todavía no tiene datos del proyecto')
    expect($('[data-testid="error-consulta"]')?.textContent).toContain('a mano')
  })

  it('al terminar una consulta actualiza las que le quedan al proyecto', async () => {
    await abrir()
    expect(refrescarUso).toHaveBeenCalledTimes(1)
  })

  it('sin consultas disponibles no deja volver a consultar', async () => {
    await abrir()
    agotadas.value = true
    await nextTick()
    expect(($('[data-testid="reconsultar"]') as HTMLButtonElement).disabled).toBe(true)
  })
})
