import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import type { Procedimiento, ProcedimientoCreate, SugerenciasProcedimiento } from '@/api/programa'

/**
 * Programa de auditoría de 5.3 (Figura 35) y el punto 2 de la IA.
 *
 * Lo que se fija: el programa se agrupa por ciclo como en el mockup; la marca «IA» y la justificación
 * se ven en la fila; la IA no se puede pedir con la matriz de 4.3 vacía; y aceptar una sugerencia —en
 * la tarjeta o con «Editar y aceptar»— exige decir por qué (pedido del usuario, 2026-09-28).
 */
const procedimientos = ref<Procedimiento[]>([])
const riesgos = ref<{ id: number; descripcion: string }[]>([])
const crear = vi.fn<(body: ProcedimientoCreate) => Promise<unknown>>()
const sugerir = vi.fn<() => Promise<SugerenciasProcedimiento>>()

vi.mock('@/composables/useConsultasIa', async () => {
  const { ref } = await import('vue')
  return {
    useUsoConsultasIa: () => ({ uso: ref(undefined), agotadas: ref(false), refrescar: () => undefined }),
  }
})
vi.mock('@/composables/useProgramaAuditoria', () => ({
  useProcedimientos: () => ({
    data: procedimientos,
    isPending: ref(false),
    isError: ref(false),
    isFetching: ref(false),
    refetch: vi.fn<() => void>(),
  }),
  useCrearProcedimiento: () => ({ mutateAsync: crear, isPending: ref(false) }),
  useActualizarProcedimiento: () => ({ mutateAsync: vi.fn<() => void>(), isPending: ref(false) }),
  useBorrarProcedimiento: () => ({ mutateAsync: vi.fn<() => void>(), isPending: ref(false) }),
}))
vi.mock('@/api/programa', async (original) => ({
  ...(await original<typeof import('@/api/programa')>()),
  sugerirProcedimientos: () => sugerir(),
}))
vi.mock('@/composables/useFases', () => ({
  useIndiceFases: () => ({ data: ref([{ fases: [{ id: 43, codigo: '4.3' }] }]) }),
}))
vi.mock('@/composables/useRiesgos', () => ({
  useRiesgos: () => ({ data: riesgos, isSuccess: ref(true) }),
}))
vi.mock('@/composables/useCiclos', () => ({
  useCiclos: () => ({ data: ref([{ id: 5, nombre: 'Ventas' }]) }),
}))
vi.mock('@/composables/useMaterialidad', async () => {
  const { computed } = await import('vue')
  return {
    useMaterialidad41: () => computed(() => ({ materialidadesEspecificas: [{ cuenta: 'Inventarios' }] })),
  }
})
vi.mock('@/composables/useAlcanceObjetivo', () => ({
  useAlcanceObjetivo: () => ({
    data: ref({ equipo: [{ nombre: 'Luis Quispe', cargo: 'Auditor junior', responsabilidad: null, orden: 1 }] }),
    isSuccess: ref(true),
  }),
}))
vi.mock('@/composables/useProyectos', () => ({
  useMiembros: () => ({
    data: ref([{ usuarioId: 9, nombre: 'Ana Rojas', rol: 'JUNIOR' }]),
    isSuccess: ref(true),
  }),
}))
vi.mock('@/lib/toast', () => ({
  toastExito: vi.fn<() => void>(),
  toastInfo: vi.fn<() => void>(),
}))

const ProgramaAuditoria = (await import('@/components/fase/ProgramaAuditoria.vue')).default
const SugerenciasProcedimientoIa = (await import('@/components/fase/SugerenciasProcedimientoIa.vue'))
  .default
const { limpiarConsultasIa } = await import('@/lib/consultasIa')

function proc(campos: Partial<Procedimiento>): Procedimiento {
  return {
    id: 1,
    faseId: 51,
    riesgoId: null,
    riesgoDescripcion: null,
    cicloId: null,
    cicloNombre: null,
    cuenta: null,
    procedimiento: 'Procedimiento',
    aserciones: [],
    responsable: null,
    referenciaPapelTrabajo: null,
    referenciaNia: null,
    sugeridoPorIa: false,
    sinRespaldoNormativo: false,
    justificacionAceptacion: null,
    creadoEn: '2026-09-28T10:00:00Z',
    version: '2026-09-28T10:00:00Z',
    ...campos,
  }
}

const SUGERENCIAS: SugerenciasProcedimiento = {
  sugerencias: [
    {
      riesgoId: 11,
      riesgoDescripcion: 'Saldos de clientes no confirmados',
      cicloId: 5,
      cuenta: null,
      procedimiento: 'Enviar confirmaciones externas de saldos a una muestra de clientes.',
      aserciones: ['EXISTENCIA'],
      referenciaNia: 'NIA 330',
      justificacion: 'La entidad nunca confirma saldos.',
    },
  ],
  riesgosConsultados: [{ id: 11, descripcion: 'Saldos de clientes no confirmados' }],
  riesgosSinConsultar: 2,
  normasConsultadas: ['NIA 330'],
  respaldo: 'NORMATIVO',
  fuentesConsultadas: ['Muestreo de 4.2 (Cuentas por cobrar)'],
  modelo: 'ollama/llama3.1:8b',
}

const $ = (sel: string) => document.body.querySelector(sel)
const $$ = (sel: string) => [...document.body.querySelectorAll(sel)]

async function escribir(sel: string, texto: string) {
  const campo = $(sel) as HTMLTextAreaElement
  campo.value = texto
  campo.dispatchEvent(new Event('input'))
  await flushPromises()
}

beforeEach(() => {
  limpiarConsultasIa()
  document.body.innerHTML = ''
  procedimientos.value = []
  riesgos.value = [{ id: 11, descripcion: 'Saldos de clientes no confirmados' }]
  crear.mockReset()
  crear.mockResolvedValue({})
  sugerir.mockReset()
  sugerir.mockResolvedValue(SUGERENCIAS)
})

/**
 * 20 s y no los 5 por defecto: el primer montaje carga en frío la tabla, los selectores y los diálogos de
 * PrimeVue, y con la suite completa corriendo en paralelo eso pasó de 5 s una vez de cada tres. Solo, el
 * archivo entero tarda menos de 4 s: no es un test lento, es un arranque en frío bajo carga.
 */
describe('ProgramaAuditoria', { timeout: 20_000 }, () => {
  it('agrupa por ciclo y por cuenta, con los que no tienen ninguno al final y un aviso', () => {
    procedimientos.value = [
      proc({ id: 1, procedimiento: 'General', cicloNombre: null }),
      proc({ id: 2, procedimiento: 'De ventas', cicloNombre: 'Ventas' }),
      proc({ id: 3, procedimiento: 'De compras', cicloNombre: 'Compras' }),
      proc({ id: 4, procedimiento: 'De inventarios', cuenta: 'Inventarios' }),
    ]
    const w = mount(ProgramaAuditoria, { props: { faseId: 51, proyectoId: 7 } })
    const titulos = w.findAll('[data-testid="grupo-ciclo"] h3').map((h) => h.text())
    expect(titulos).toEqual(['Ciclo: Compras', 'Ciclo: Ventas', 'Cuenta: Inventarios', 'Sin ciclo ni cuenta'])
    expect(w.findAll('[data-testid="aviso-sin-ubicacion"]')).toHaveLength(1)
  })

  /** B7 (V52): va en un ciclo o en una cuenta; se manda solo el que se eligió. */
  it('un procedimiento nuevo exige el ciclo o la cuenta, y manda solo el elegido', async () => {
    const w = mount(ProgramaAuditoria, { props: { faseId: 51, proyectoId: 7 }, attachTo: document.body })
    await w.find('[data-testid="agregar-procedimiento"]').trigger('click')
    await flushPromises()
    await escribir('#procTexto', 'Contar el inventario al cierre.')
    const enviar = async () => {
      const botones = $$('.p-dialog form button[type="submit"]')
      ;(botones[botones.length - 1] as HTMLButtonElement).click()
      await flushPromises()
    }
    await enviar()
    expect(crear).not.toHaveBeenCalled()
    expect($('[data-testid="campo-ubicacion"]')?.textContent).toContain('Elige el ciclo')

    // A cuenta: el campo ofrece las específicas de la 4.1.
    w.findComponent({ name: 'SelectButton' }).vm.$emit('update:modelValue', 'cuenta')
    await flushPromises()
    expect([...document.querySelectorAll('#procCuentasConocidas option')].map((o) => (o as HTMLOptionElement).value)).toEqual([
      'Inventarios',
    ])
    await enviar()
    expect($('[data-testid="campo-ubicacion"]')?.textContent).toContain('Escribe la cuenta')
    await escribir('#procCuenta', '  Inventarios   de materia prima ')
    await enviar()
    expect(crear.mock.calls[0]![0]).toMatchObject({ cicloId: null, cuenta: 'Inventarios de materia prima' })
    w.unmount()
  })

  it('al editar uno que va en una cuenta, abre en «Cuenta» con su valor', async () => {
    procedimientos.value = [proc({ id: 8, cuenta: 'Provisiones' })]
    const w = mount(ProgramaAuditoria, { props: { faseId: 51, proyectoId: 7 }, attachTo: document.body })
    await w.find('[aria-label="Editar procedimiento"]').trigger('click')
    await flushPromises()
    expect(($('#procCuenta') as HTMLInputElement).value).toBe('Provisiones')
    expect($('#procCiclo')).toBeNull()
    w.unmount()
  })

  it('muestra la marca de IA y por qué se aceptó', () => {
    procedimientos.value = [
      proc({ sugeridoPorIa: true, justificacionAceptacion: 'Responde al riesgo más alto.' }),
    ]
    const w = mount(ProgramaAuditoria, { props: { faseId: 51, proyectoId: 7 } })
    expect(w.find('[data-testid="marca-ia"]').exists()).toBe(true)
    expect(w.find('[data-testid="justificacion-aceptacion"]').text()).toContain(
      'Responde al riesgo más alto.',
    )
  })

  /** Un procedimiento puede probar más de una aserción (auditoría, 2026-09-30). */
  it('muestra todas las aserciones del procedimiento', () => {
    procedimientos.value = [proc({ aserciones: ['EXISTENCIA', 'VALORACION'] }), proc({ id: 2 })]
    const w = mount(ProgramaAuditoria, { props: { faseId: 51, proyectoId: 7 } })
    const celdas = w.findAll('[data-testid="aserciones"]').map((c) => c.text())
    expect(celdas).toEqual(['Existencia, Valoración', '—'])
  })

  /**
   * El responsable es texto (2026-09-29). Uno que ya no figura en el equipo de 2.1 ni entre los miembros —lo
   * renombraron o se fue— se sigue mostrando, pero con un aviso.
   */
  it('avisa el responsable que ya no figura en el equipo de 2.1 ni entre los miembros', () => {
    procedimientos.value = [
      proc({ id: 1, responsable: 'Luis Quispe · Auditor junior' }),
      proc({ id: 2, responsable: 'Ana Rojas · Junior' }),
      proc({ id: 3, responsable: 'Pedro Mamani · Senior' }),
    ]
    const w = mount(ProgramaAuditoria, { props: { faseId: 51, proyectoId: 7 } })
    const avisos = w.findAll('[data-testid="responsable-fuera"]')
    expect(avisos).toHaveLength(1)
    expect(w.text()).toContain('Pedro Mamani · Senior')
  })

  it('con la matriz de 4.3 vacía, la IA no se puede pedir', () => {
    riesgos.value = []
    const w = mount(ProgramaAuditoria, { props: { faseId: 51, proyectoId: 7 } })
    const boton = w.find('[data-testid="abrir-sugerencias-procedimientos"]')
    expect(boton.attributes('disabled')).toBeDefined()
  })

  it('en un despliegue sin IA (VITE_IA_HABILITADA=false) no se ofrece «Sugerir procedimientos con IA»', () => {
    vi.stubEnv('VITE_IA_HABILITADA', 'false')
    try {
      const w = mount(ProgramaAuditoria, { props: { faseId: 51, proyectoId: 7 } })
      expect(w.find('[data-testid="abrir-sugerencias-procedimientos"]').exists()).toBe(false)
      expect(w.find('[data-testid="agregar-procedimiento"]').exists()).toBe(true)
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('en solo lectura no hay botones de alta ni de IA', () => {
    const w = mount(ProgramaAuditoria, { props: { faseId: 51, proyectoId: 7, bloqueado: true } })
    expect(w.find('[data-testid="agregar-procedimiento"]').exists()).toBe(false)
    expect(w.find('[data-testid="abrir-sugerencias-procedimientos"]').exists()).toBe(false)
  })

  it('«Editar y aceptar» exige la justificación y guarda con la marca de IA', async () => {
    const w = mount(ProgramaAuditoria, {
      props: { faseId: 51, proyectoId: 7 },
      attachTo: document.body,
    })
    w.findComponent(SugerenciasProcedimientoIa).vm.$emit('editar', SUGERENCIAS.sugerencias[0], 0)
    await flushPromises()
    await nextTick()

    expect($('[data-testid="aviso-sugerencia"]')?.textContent).toContain('La entidad nunca confirma')
    expect(($('#procTexto') as HTMLTextAreaElement).value).toContain('confirmaciones externas')

    const enviar = () => {
      const botones = $$('.p-dialog form button[type="submit"]')
      ;(botones[botones.length - 1] as HTMLButtonElement).click()
    }
    enviar()
    await flushPromises()
    expect(crear).not.toHaveBeenCalled()
    expect($('[data-testid="campo-justificacion-procedimiento"]')?.textContent).toContain(
      'al menos 10 caracteres',
    )

    await escribir('#procJustificacion', 'Es la prueba que pide la NIA 330 para un riesgo alto.')
    enviar()
    await flushPromises()
    expect(crear).toHaveBeenCalledTimes(1)
    expect(crear.mock.calls[0]![0]).toMatchObject({
      riesgoId: 11,
      cicloId: 5,
      aserciones: ['EXISTENCIA'],
      referenciaNia: 'NIA 330',
      sugeridoPorIa: true,
      sinRespaldoNormativo: false,
      justificacionAceptacion: 'Es la prueba que pide la NIA 330 para un riesgo alto.',
    })
    w.unmount()
  })

  /** V54: la marca sale de la sugerencia tal como llegó; escribir una norma a mano no la borra. */
  it('«Editar y aceptar» una sugerencia sin norma la marca sin respaldo aunque se escriba una referencia', async () => {
    const w = mount(ProgramaAuditoria, { props: { faseId: 51, proyectoId: 7 }, attachTo: document.body })
    w.findComponent(SugerenciasProcedimientoIa).vm.$emit('editar', { ...SUGERENCIAS.sugerencias[0]!, referenciaNia: null }, 0)
    await flushPromises()
    await nextTick()
    await escribir('#procNia', 'NIA 505')
    await escribir('#procJustificacion', 'Es la prueba que corresponde a la cartera.')
    const botones = $$('.p-dialog form button[type="submit"]')
    ;(botones[botones.length - 1] as HTMLButtonElement).click()
    await flushPromises()
    expect(crear.mock.calls[0]![0]).toMatchObject({ referenciaNia: 'NIA 505', sinRespaldoNormativo: true })
    w.unmount()
  })
})

describe('SugerenciasProcedimientoIa', () => {
  async function abrir() {
    const w = mount(SugerenciasProcedimientoIa, {
      props: { faseId: 51, visible: false, 'onUpdate:visible': (v: boolean) => w.setProps({ visible: v }) },
      attachTo: document.body,
    })
    await w.setProps({ visible: true })
    await flushPromises()
    await nextTick()
    // Desde el 2026-11-30 se confirma antes de consultar.
    const confirmar = document.body.querySelector('[data-testid="confirmar-consulta"]') as HTMLElement | null
    expect(sugerir).not.toHaveBeenCalled()
    confirmar?.click()
    await flushPromises()
    await nextTick()
    return w
  }

  it('cada sugerencia dice a qué riesgo responde, y avisa los riesgos que quedaron fuera', async () => {
    await abrir()
    expect($('[data-testid="para-riesgo"]')?.textContent).toContain('Saldos de clientes no confirmados')
    expect($('[data-testid="sin-consultar"]')?.textContent).toContain('Quedaron 2 riesgos sin consultar')
  })

  it('aceptar pide la justificación y guarda el procedimiento vinculado al riesgo', async () => {
    await abrir()
    ;($('[data-testid="aceptar"]') as HTMLButtonElement).click()
    await flushPromises()
    expect(crear).not.toHaveBeenCalled()

    await escribir('[data-testid="campo-justificacion"]', 'La cartera es el saldo más material.')
    ;($('[data-testid="confirmar-aceptacion"]') as HTMLButtonElement).click()
    await flushPromises()

    expect(crear.mock.calls[0]![0]).toMatchObject({
      procedimiento: 'Enviar confirmaciones externas de saldos a una muestra de clientes.',
      riesgoId: 11,
      cicloId: 5,
      aserciones: ['EXISTENCIA'],
      sugeridoPorIa: true,
      justificacionAceptacion: 'La cartera es el saldo más material.',
    })
    expect($('[data-testid="balance"]')?.textContent).toContain('1 aceptada')
  })

  it('una sugerencia con cuenta la muestra y la guarda al aceptar', async () => {
    sugerir.mockResolvedValue({
      ...SUGERENCIAS,
      sugerencias: [{ ...SUGERENCIAS.sugerencias[0]!, cicloId: null, cuenta: 'Provisiones' }],
    })
    await abrir()
    expect($('[data-testid="cuenta-sugerida"]')?.textContent).toContain('Cuenta: Provisiones')
    ;($('[data-testid="aceptar"]') as HTMLButtonElement).click()
    await flushPromises()
    await escribir('[data-testid="campo-justificacion"]', 'Las provisiones son el saldo más incierto.')
    ;($('[data-testid="confirmar-aceptacion"]') as HTMLButtonElement).click()
    await flushPromises()
    expect(crear.mock.calls[0]![0]).toMatchObject({ cicloId: null, cuenta: 'Provisiones' })
  })

  /** Sin ciclo ni cuenta el backend respondería 400: solo queda «Editar y aceptar». */
  it('una sugerencia sin ciclo ni cuenta solo se acepta editándola', async () => {
    sugerir.mockResolvedValue({
      ...SUGERENCIAS,
      sugerencias: [{ ...SUGERENCIAS.sugerencias[0]!, cicloId: null, cuenta: null }],
    })
    await abrir()
    expect($('[data-testid="aceptar"]')).toBeNull()
    expect($('[data-testid="editar"]')).not.toBeNull()
    expect($('[data-testid="sin-ubicacion"]')?.textContent).toContain('elígelo al editar')
  })
})
