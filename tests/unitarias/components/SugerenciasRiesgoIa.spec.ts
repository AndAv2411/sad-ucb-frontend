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
const refrescarUso = vi.fn<() => void>()
const agotadas = ref(false)
const sugerir = vi.fn<() => Promise<SugerenciasRiesgo>>()
const crear = vi.fn<(body: RiesgoCreate) => Promise<unknown>>()

vi.mock('@/composables/useRiesgos', () => ({
  useCrearRiesgo: () => ({ mutateAsync: crear, isPending: ref(false) }),
}))
vi.mock('@/api/riesgos', () => ({ sugerirRiesgos: () => sugerir() }))
vi.mock('@/composables/useConsultasIa', () => ({
  useUsoConsultasIa: () => ({ uso: ref(undefined), agotadas, refrescar: refrescarUso }),
}))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>() }))

const SugerenciasRiesgoIa = (await import('@/components/fase/SugerenciasRiesgoIa.vue')).default
const { limpiarConsultasIa } = await import('@/lib/consultasIa')

const RESPUESTA: SugerenciasRiesgo = {
  sugerencias: [
    {
      descripcion: 'Ventas registradas sin documento de respaldo',
      cicloId: 5,
      cicloNombre: 'Ingresos',
      impacto: 4,
      probabilidad: 3,
      referenciaNia: 'NIA 240',
      justificacion: 'El cuestionario indica que no se concilian las ventas.',
      justificacionNivel: 'Las ventas son la cuenta más grande del balance.',
    },
    {
      descripcion: 'Inventario sin conteo físico confiable',
      cicloId: null,
      cicloNombre: null,
      impacto: null,
      probabilidad: null,
      referenciaNia: null,
      justificacion: null,
      justificacionNivel: null,
    },
  ],
  cuestionariosLeidos: ['ventas.pdf'],
  cuestionariosOmitidos: [],
  normasConsultadas: ['NIA 240', 'NIA 315'],
  respaldo: 'NORMATIVO',
  contextoRecortado: false,
  fuentesConsultadas: ['Materialidad de 4.1, con 2 cuentas', '1 hallazgo del proyecto'],
  modelo: 'ollama/llama3.1:8b',
}

/** Monta cerrado y lo abre, que es lo que dispara la consulta. `attachTo` porque el Dialog se teletransporta. */
async function abrir(respuesta: SugerenciasRiesgo | Error = RESPUESTA, confirmar = true) {
  if (respuesta instanceof Error) sugerir.mockRejectedValue(respuesta)
  else sugerir.mockResolvedValue(respuesta)
  const w = mount(SugerenciasRiesgoIa, {
    props: { faseId: 7, visible: false, 'onUpdate:visible': (v: boolean) => w.setProps({ visible: v }) },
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

/** Escribe en el campo de la justificación como lo haría el teclado (valor + evento `input`). */
async function escribir(texto: string) {
  const campo = $('[data-testid="campo-justificacion"]') as HTMLTextAreaElement
  campo.value = texto
  campo.dispatchEvent(new Event('input'))
  await flushPromises()
}

beforeEach(() => {
  // El estado de las consultas vive fuera del componente: sin esto, un test vería el resultado del anterior.
  limpiarConsultasIa()
  document.body.innerHTML = ''
  agotadas.value = false
  refrescarUso.mockReset()
  sugerir.mockReset()
  crear.mockReset()
  crear.mockResolvedValue({})
})

/**
 * 20 s y no los 5 por defecto, como en `ProgramaAuditoria.spec.ts`: cada test monta el diálogo de PrimeVue (a
 * veces dos veces, para probar que el resultado sobrevive al desmontaje) y con la suite completa en paralelo el
 * montaje en frío llegó a pasar de 5 s. Solo, el archivo entero tarda unos 3 s.
 */
describe('SugerenciasRiesgoIa', { timeout: 20_000 }, () => {
  it('no consulta hasta que se confirma: dice qué hará la IA', async () => {
    await abrir(RESPUESTA, false)
    expect(sugerir).not.toHaveBeenCalled()
    expect($('[data-testid="confirmar-consulta-ia"]')?.textContent).toContain('La IA va a proponer riesgos')
    await click($('[data-testid="confirmar-consulta"]'))
    expect(sugerir).toHaveBeenCalledTimes(1)
    expect($('[data-testid="confirmar-consulta-ia"]')).toBeNull()
  })

  it('consulta una sola vez aunque se cierre y se reabra', async () => {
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
    // Por qué ese impacto y esa probabilidad (2026-10-01), aparte de por qué existe el riesgo.
    expect(primera).toContain('Por qué ese nivel: Las ventas son la cuenta más grande del balance.')
    expect($$('[data-testid="sugerencia"]')[1]!.querySelector('[data-testid="justificacion-nivel"]')).toBeNull()
    // Sin impacto ni probabilidad, lo dice: no inventa una valoración.
    expect($$('[data-testid="sugerencia"]')[1]!.textContent).toContain('Sin valorar')
  })

  /**
   * Pedido del usuario (2026-09-28): aceptar exige decir por qué. El botón no guarda: abre el campo
   * de la justificación, y confirmar no se habilita hasta que dice algo.
   */
  it('aceptar pide la justificación antes de agregar el riesgo con la marca de IA', async () => {
    await abrir()
    await click($$('[data-testid="aceptar"]')[0])
    expect(crear).not.toHaveBeenCalled()
    const confirmar = () => $('[data-testid="confirmar-aceptacion"]') as HTMLButtonElement

    await escribir('ok')
    expect(confirmar().disabled).toBe(true)
    expect($('[data-testid="justificar"]')?.textContent).toContain('Faltan 8 caracteres')

    await escribir('  El cuestionario de ventas lo confirma.  ')
    expect(confirmar().disabled).toBe(false)
    await click(confirmar())

    expect(crear).toHaveBeenCalledTimes(1)
    expect(crear.mock.calls[0]![0]).toMatchObject({
      descripcion: 'Ventas registradas sin documento de respaldo',
      cicloId: 5,
      impacto: 4,
      probabilidad: 3,
      referenciaNia: 'NIA 240',
      // La justificación del nivel que propuso la IA se guarda con el riesgo.
      justificacionNivel: 'Las ventas son la cuenta más grande del balance.',
      sugeridoPorIa: true,
      justificacionAceptacion: 'El cuestionario de ventas lo confirma.',
    })
    expect($$('[data-testid="sugerencia"]')).toHaveLength(1)
    expect($('[data-testid="balance"]')?.textContent).toContain('1 aceptada')
  })

  it('cancelar la justificación vuelve a los botones sin guardar nada', async () => {
    await abrir()
    await click($$('[data-testid="aceptar"]')[0])
    const cancelar = [...$('[data-testid="justificar"]')!.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Cancelar'),
    )
    await click(cancelar)
    expect($('[data-testid="justificar"]')).toBeNull()
    expect($$('[data-testid="sugerencia"]')).toHaveLength(2)
    expect(crear).not.toHaveBeenCalled()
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

  it('dice qué más leyó del proyecto', async () => {
    await abrir()
    const fuentes = [...document.body.querySelectorAll('[data-testid="fuente"]')].map((f) =>
      f.textContent?.trim(),
    )
    expect(fuentes).toEqual(['Materialidad de 4.1, con 2 cuentas.', '1 hallazgo del proyecto.'])
  })

  it('sin cuestionarios, avisa que las sugerencias salen solo del perfil', async () => {
    await abrir({ ...RESPUESTA, cuestionariosLeidos: [] })
    expect($('[data-testid="sin-cuestionarios"]')).not.toBeNull()
  })

  it('sin sugerencias, lo dice en vez de mostrar una lista vacía', async () => {
    await abrir({ ...RESPUESTA, sugerencias: [] })
    expect($('[data-testid="sin-sugerencias"]')).not.toBeNull()
  })

  /**
   * Lo que motivó sacar el estado del componente (2026-09-29): cerrar el diálogo y salir de la
   * sub-fase desmontaba el componente y el resultado se perdía. Ahora, al volver, está.
   */
  it('si el componente se desmonta y vuelve, el resultado y las decisiones siguen ahí', async () => {
    const w = await abrir()
    await click($$('[data-testid="descartar"]')[0])
    w.unmount()
    document.body.innerHTML = ''

    await abrir()
    expect(sugerir).toHaveBeenCalledTimes(1)
    expect($$('[data-testid="sugerencia"]')).toHaveLength(1)
    expect($('[data-testid="balance"]')?.textContent).toContain('1 descartada')
  })

  it('si se vuelve mientras la consulta sigue, no lanza otra: muestra la que está en curso', async () => {
    let terminar: (r: SugerenciasRiesgo) => void = () => {}
    sugerir.mockImplementation(() => new Promise((r) => (terminar = r)))
    const w = mount(SugerenciasRiesgoIa, {
      props: { faseId: 7, visible: true },
      attachTo: document.body,
    })
    await flushPromises()
    await click($('[data-testid="confirmar-consulta"]'))
    await w.setProps({ visible: false })
    await w.setProps({ visible: true })
    await flushPromises()
    w.unmount()
    document.body.innerHTML = ''

    const otra = mount(SugerenciasRiesgoIa, {
      props: { faseId: 7, visible: false, 'onUpdate:visible': (v: boolean) => otra.setProps({ visible: v }) },
      attachTo: document.body,
    })
    await otra.setProps({ visible: true })
    await flushPromises()
    expect(sugerir).toHaveBeenCalledTimes(1)
    expect($('[data-testid="consultando"]')).not.toBeNull()

    terminar(RESPUESTA)
    await flushPromises()
    await nextTick()
    expect($$('[data-testid="sugerencia"]')).toHaveLength(2)
  })

  /** 2026-10-08: sin base de conocimientos la IA sugiere igual, y la pantalla lo dice. */
  it('sin base normativa lo avisa, y con normas no', async () => {
    await abrir({ ...RESPUESTA, respaldo: 'BASE_VACIA', normasConsultadas: [] })
    expect($('[data-testid="aviso-respaldo"]')?.textContent).toContain('base de conocimientos de la IA está vacía')
    expect($('[data-testid="contexto"]')?.textContent).toContain('Fuentes de la base de conocimientos: ninguna.')
  })

  it('con normas no hay aviso de respaldo, y dice de cuándo son las sugerencias', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-10-08T14:05:00Z'))
    try {
      await abrir()
    } finally {
      vi.useRealTimers()
    }
    expect($('[data-testid="aviso-respaldo"]')).toBeNull()
    // 10:05 en Bolivia (UTC-4): la hora se muestra en la zona del sistema, no en la del navegador.
    expect($('[data-testid="hora-consulta"]')?.textContent).toContain('10:05')
  })

  /** V54: lo aceptado sin una norma de la base queda marcado; se mira la sugerencia, no el formulario. */
  it('aceptar marca sin respaldo normativo solo a la sugerencia que no trae norma', async () => {
    await abrir()
    for (const [indice, justificacion] of [
      [0, 'El cuestionario lo confirma.'],
      [0, 'El conteo físico no es confiable.'],
    ] as const) {
      await click($$('[data-testid="aceptar"]')[indice])
      await escribir(justificacion)
      await click($('[data-testid="confirmar-aceptacion"]'))
    }
    expect(crear.mock.calls.map(([body]) => body.sinRespaldoNormativo)).toEqual([false, true])
  })

  /** Las sugerencias se guardan la sesión entera: si se borró el ciclo, el 400 del backend se dice en palabras. */
  it('aceptar una sugerencia cuyo ciclo ya no existe lo explica', async () => {
    const { AxiosError } = await import('axios')
    crear.mockRejectedValueOnce(
      new AxiosError('400', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 400,
        data: { title: 'Error de validación', detail: 'cicloId: no es un ciclo de este proyecto' },
      } as never),
    )
    await abrir()
    await click($$('[data-testid="aceptar"]')[0])
    await escribir('El cuestionario lo confirma.')
    await click($('[data-testid="confirmar-aceptacion"]'))
    expect(document.body.textContent).toContain('El ciclo de esta sugerencia ya no existe en el proyecto')
  })

  it('volver a consultar reemplaza las sugerencias', async () => {
    await abrir()
    sugerir.mockResolvedValue({ ...RESPUESTA, sugerencias: [RESPUESTA.sugerencias[1]!] })
    await click($('[data-testid="reconsultar"]'))
    // Volver a consultar también se confirma, y se puede cancelar.
    expect(sugerir).toHaveBeenCalledTimes(1)
    await click($('[data-testid="cancelar-consulta"]'))
    expect($('[data-testid="confirmar-consulta-ia"]')).toBeNull()
    await click($('[data-testid="reconsultar"]'))
    await click($('[data-testid="confirmar-consulta"]'))
    expect(sugerir).toHaveBeenCalledTimes(2)
    expect($$('[data-testid="sugerencia"]')).toHaveLength(1)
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
