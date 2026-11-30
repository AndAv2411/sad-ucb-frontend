import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import type { EstadoPregunta, PreguntaCuestionario, SeccionCuestionario } from '@/api/preguntasCuestionario'

/**
 * Las preguntas del cuestionario de un ciclo en la 3.1 (B4 del Dr. Mendoza, backend V48). Lo que se fija es lo que la
 * pantalla promete: el estado en palabras, el motivo a la vista de quien corrige, que solo los revisores revisan, que se
 * manda la versión, y que rechazar exige un motivo.
 */
const crear = vi.fn<(body: { cicloId: number; texto: string; seccionId: number | null }) => Promise<unknown>>()
const crearSeccion = vi.fn<(body: { cicloId: number | null; nombre: string }) => Promise<unknown>>()
const ordenar = vi.fn<(pedido: unknown, opciones: unknown) => void>()
const secciones = ref<SeccionCuestionario[]>([])
const editar = vi.fn<(v: { id: number; texto: string; version: string }) => Promise<unknown>>()
const aprobar = vi.fn<(v: { id: number; version: string }) => Promise<unknown>>()
const rechazar = vi.fn<(v: { id: number; motivo: string; version: string }) => Promise<unknown>>()
const mutacion = (fn: (v: never) => Promise<unknown>) => ({
  mutateAsync: fn,
  isPending: ref(false),
  variables: ref(undefined),
})
vi.mock('@/composables/usePreguntasCuestionario', () => ({
  CLAVE_PREGUNTAS: ['preguntas-cuestionario'],
  useCrearPregunta: () => mutacion(crear as never),
  useEditarPregunta: () => mutacion(editar as never),
  useBorrarPregunta: () => mutacion(vi.fn<() => Promise<unknown>>() as never),
  useAprobarPregunta: () => mutacion(aprobar as never),
  useRechazarPregunta: () => mutacion(rechazar as never),
  useSeccionesCuestionario: () => ({ data: secciones }),
  useCrearSeccion: () => mutacion(crearSeccion as never),
  useRenombrarSeccion: () => mutacion(vi.fn<() => Promise<unknown>>() as never),
  useBorrarSeccion: () => mutacion(vi.fn<() => Promise<unknown>>() as never),
  useOrdenarCiclo: () => ({ mutate: ordenar, isPending: ref(false) }),
}))
vi.mock('@tanstack/vue-query', () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn<() => Promise<void>>() }),
}))
vi.mock('@/lib/errores', () => ({ mostrarError: vi.fn<() => void>() }))

const PreguntasCuestionario = (await import('@/components/fase/PreguntasCuestionario.vue')).default

const pregunta = (id: number, estado: EstadoPregunta, extra: Partial<PreguntaCuestionario> = {}): PreguntaCuestionario => ({
  id,
  faseId: 5,
  cicloId: 3,
  cicloNombre: 'Ventas',
  seccionId: null,
  orden: id,
  texto: `¿Pregunta ${id}?`,
  bancoPreguntaId: null,
  sugeridoPorIa: false,
  sinRespaldoNormativo: false,
  justificacionAceptacion: null,
  fuente: null,
  estado,
  motivoRechazo: estado === 'RECHAZADA' ? 'Muy general' : null,
  revisadoPor: estado === 'PENDIENTE' ? null : 9,
  revisadoPorNombre: estado === 'PENDIENTE' ? null : 'Bruno Gerente',
  revisadoEn: estado === 'PENDIENTE' ? null : '2026-10-05T15:00:00Z',
  creadoPor: 1,
  creadoPorNombre: 'Ana Quispe',
  creadoEn: '2026-10-05T10:00:00Z',
  version: `v${id}`,
  ...extra,
})

const lista = () => [pregunta(1, 'APROBADA'), pregunta(2, 'RECHAZADA'), pregunta(3, 'PENDIENTE')]

let w: VueWrapper | null = null
const montar = (props: Record<string, unknown> = {}) => {
  w = mount(PreguntasCuestionario, {
    props: { faseId: 5, ciclo: { id: 3, nombre: 'Ventas' }, preguntas: lista(), ...props },
    attachTo: document.body,
  })
  return w
}

beforeEach(() => {
  for (const fn of [crear, editar, aprobar, rechazar]) fn.mockReset().mockResolvedValue({})
  crearSeccion.mockReset().mockResolvedValue({ id: 20, nombre: 'Cobranzas' })
  ordenar.mockReset()
  secciones.value = []
})
afterEach(() => {
  w?.unmount()
  w = null
})

describe('PreguntasCuestionario', () => {
  it('numera las preguntas, dice el estado en palabras, el resumen y quién revisó', () => {
    const w = montar()
    expect(w.find('[data-testid="resumen-preguntas"]').text()).toBe('1 aprobada · 1 rechazada · 1 pendiente')
    const items = w.findAll('li.pregunta')
    expect(items.map((i) => i.find('.pregunta-numero').text())).toEqual(['1', '2', '3'])
    expect(items[0]!.text()).toContain('Aprobada')
    expect(items[0]!.text()).toContain('Escrita por Ana Quispe el 05/10/2026')
    expect(items[0]!.find('[data-testid="revision"]').text()).toContain('Aprobada por Bruno Gerente')
    expect(items[0]!.find('.revision-avatar').text()).toBe('BG')
    expect(items[2]!.text()).toContain('Pendiente')
    expect(items[2]!.find('[data-testid="revision"]').exists()).toBe(false)
    expect(items[2]!.text()).toContain('Espera la revisión de un gerente, un supervisor o el socio.')
  })

  it('la rechazada dice quién la rechazó y su motivo, para corregirla', () => {
    const revision = montar().find('[data-testid="pregunta-2"] [data-testid="revision"]')
    expect(revision.classes()).toContain('revision-RECHAZADA')
    expect(revision.text()).toContain('Rechazada por Bruno Gerente')
    expect(revision.find('[data-testid="motivo-rechazo"]').text()).toBe('Motivo: Muy general')
  })

  it('quien no revisa escribe y edita, pero no aprueba ni rechaza', () => {
    const w = montar({ puedeRevisar: false })
    expect(w.find('[data-testid="aprobar-pregunta"]').exists()).toBe(false)
    expect(w.find('[data-testid="rechazar-pregunta"]').exists()).toBe(false)
    expect(w.findAll('[data-testid="editar-pregunta"]')).toHaveLength(3)
    expect(w.find('[data-testid="nueva-pregunta"]').exists()).toBe(true)
  })

  it('el revisor aprueba con la versión que leyó, y no se ofrece aprobar lo ya aprobado', async () => {
    const w = montar({ puedeRevisar: true })
    expect(w.find('[data-testid="pregunta-1"] [data-testid="aprobar-pregunta"]').exists()).toBe(false)
    await w.find('[data-testid="pregunta-3"] [data-testid="aprobar-pregunta"]').trigger('click')
    expect(aprobar).toHaveBeenCalledWith({ id: 3, version: 'v3' })
  })

  it('rechazar exige un motivo y lo manda con la versión', async () => {
    const w = montar({ puedeRevisar: true })
    await w.find('[data-testid="pregunta-3"] [data-testid="rechazar-pregunta"]').trigger('click')
    await flushPromises()
    const confirmar = document.body.querySelector<HTMLButtonElement>('[data-testid="confirmar-rechazo"]')!
    confirmar.click()
    await flushPromises()
    expect(rechazar).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain('Escribe por qué se rechaza la pregunta.')

    const motivo = document.body.querySelector<HTMLTextAreaElement>('#motivo-rechazo-3')!
    motivo.value = '  Falta la frecuencia  '
    motivo.dispatchEvent(new Event('input'))
    confirmar.click()
    await flushPromises()
    expect(rechazar).toHaveBeenCalledWith({ id: 3, motivo: 'Falta la frecuencia', version: 'v3' })
  })

  it('agregar manda el ciclo y el texto sin espacios de más, y limpia el campo', async () => {
    const w = montar()
    const campo = w.find('[data-testid="nueva-pregunta"]')
    await campo.setValue('  ¿Se concilian las ventas?  ')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(crear).toHaveBeenCalledWith({ cicloId: 3, texto: '¿Se concilian las ventas?', seccionId: null })
    expect((campo.element as HTMLTextAreaElement).value).toBe('')
  })

  it('al editar una ya revisada avisa que vuelve a revisión, y guarda con la versión', async () => {
    const w = montar()
    await w.find('[data-testid="pregunta-1"] [data-testid="editar-pregunta"]').trigger('click')
    expect(w.find('[data-testid="pregunta-1"]').text()).toContain('Si cambias el texto, la pregunta vuelve a revisión.')
    await w.find('#editar-pregunta-1').setValue('¿Pregunta corregida?')
    const guardar = w.find('[data-testid="pregunta-1"]').findAll('button').find((b) => b.text() === 'Guardar')!
    await guardar.trigger('click')
    expect(editar).toHaveBeenCalledWith({ id: 1, texto: '¿Pregunta corregida?', version: 'v1' })
  })

  it('bloqueada (sub-fase revisada o aprobada), solo se lee', () => {
    const w = montar({ bloqueado: true, puedeRevisar: true })
    expect(w.find('form').exists()).toBe(false)
    expect(w.find('[data-testid="editar-pregunta"]').exists()).toBe(false)
    expect(w.find('[data-testid="aprobar-pregunta"]').exists()).toBe(false)
  })

  it('sin preguntas, lo dice', () => {
    expect(montar({ preguntas: [] }).text()).toContain('Todavía no hay preguntas en este ciclo.')
  })

  it('«Desde el banco» le pide al padre el popup con este ciclo, y la copiada del banco lo dice', async () => {
    const w = montar({ preguntas: [pregunta(1, 'PENDIENTE', { bancoPreguntaId: 40 }), pregunta(2, 'PENDIENTE')] })
    expect(w.find('[data-testid="pregunta-1"] [data-testid="del-banco"]').text()).toContain(
      'Del banco de preguntas · agregada por Ana Quispe',
    )
    expect(w.find('[data-testid="pregunta-2"] [data-testid="del-banco"]').exists()).toBe(false)
    await w.find('[data-testid="abrir-desde-banco"]').trigger('click')
    expect(w.emitted('abrir-banco')).toEqual([[3]])
  })

  it('una pregunta sugerida por la IA (V74) lleva la marca, su fuente y por qué se agregó', () => {
    const w = montar({
      preguntas: [
        pregunta(1, 'PENDIENTE', {
          sugeridoPorIa: true,
          fuente: 'NIA 315',
          justificacionAceptacion: 'Las compras no tienen otro control.',
        }),
        pregunta(2, 'PENDIENTE', { sugeridoPorIa: true, sinRespaldoNormativo: true }),
        pregunta(3, 'PENDIENTE'),
      ],
    })
    const primera = w.find('[data-testid="pregunta-1"]')
    expect(primera.find('[data-testid="marca-ia"]').exists()).toBe(true)
    expect(primera.find('[data-testid="de-la-ia"]').text()).toContain('Sugerida por la IA · agregada por Ana Quispe')
    expect(primera.find('[data-testid="de-la-ia"]').text()).toContain('Fuente: NIA 315')
    expect(primera.find('[data-testid="justificacion-ia"]').text()).toContain('Las compras no tienen otro control.')
    expect(primera.find('[data-testid="marca-sin-respaldo"]').exists()).toBe(false)
    expect(w.find('[data-testid="pregunta-2"] [data-testid="marca-sin-respaldo"]').exists()).toBe(true)
    expect(w.find('[data-testid="pregunta-3"] [data-testid="marca-ia"]').exists()).toBe(false)
  })

  it('mientras la IA consulta otro ciclo de la sub-fase, este espera (el backend admite una a la vez)', async () => {
    const { consultaIa, limpiarConsultasIa } = await import('@/lib/consultasIa')
    consultaIa('preguntas:5:99').consultando = true
    try {
      const w = montar({ preguntas: [] })
      expect(w.find('[data-testid="abrir-sugerencias-preguntas"]').attributes('disabled')).toBeDefined()
      expect(w.find('[data-testid="ia-en-otro-ciclo"]').text()).toContain('otro ciclo de esta sub-fase')
      // Otra sub-fase no lo frena.
      consultaIa('preguntas:5:99').consultando = false
      consultaIa('preguntas:6:1').consultando = true
      await w.vm.$nextTick()
      expect(w.find('[data-testid="abrir-sugerencias-preguntas"]').attributes('disabled')).toBeUndefined()
    } finally {
      limpiarConsultasIa()
    }
  })

  it('«Sugerir con IA» está junto al banco, y no aparece con la sub-fase bloqueada', () => {
    expect(montar({ preguntas: [] }).find('[data-testid="abrir-sugerencias-preguntas"]').attributes('aria-label')).toBe(
      'Sugerir con IA preguntas para el ciclo Ventas',
    )
    expect(montar({ preguntas: [], bloqueado: true }).find('[data-testid="abrir-sugerencias-preguntas"]').exists()).toBe(
      false,
    )
  })

  it('sin ciclo (V58): escribe sin ciclo, lo dice, y pide el banco sin ciclo', async () => {
    const w = montar({ ciclo: null, preguntas: [] })
    expect(w.text()).toContain('Todavía no hay preguntas sin ciclo.')
    await w.find('[data-testid="nueva-pregunta"]').setValue('¿Se archivan las actas?')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(crear).toHaveBeenCalledWith({ cicloId: null, texto: '¿Se archivan las actas?', seccionId: null })
    await w.find('[data-testid="abrir-desde-banco"]').trigger('click')
    expect(w.emitted('abrir-banco')).toEqual([[null]])
  })

  it('bloqueada no ofrece el banco', () => {
    expect(montar({ bloqueado: true }).find('[data-testid="abrir-desde-banco"]').exists()).toBe(false)
  })
  // --- Orden y secciones (V61, P3 y P4) ---------------------------------------------------------------------------

  const seccion = (id: number, orden: number, nombre: string): SeccionCuestionario => ({
    id,
    faseId: 5,
    cicloId: 3,
    nombre,
    orden,
    version: 'vs',
  })
  const conSecciones = () => {
    secciones.value = [
      seccion(10, 1, 'Facturación'),
      seccion(11, 2, 'Cobranzas'),
      { ...seccion(12, 1, 'De otro ciclo'), cicloId: 4 },
    ]
    return [
      pregunta(1, 'PENDIENTE', { orden: 5 }),
      pregunta(2, 'PENDIENTE', { seccionId: 11, orden: 1 }),
      pregunta(3, 'APROBADA', { seccionId: 10, orden: 9 }),
    ]
  }

  it('agrupa por sección (primero las sin sección) y numera corrido en todo el ciclo', () => {
    const w = montar({ preguntas: conSecciones() })
    expect(w.findAll('[data-testid="numero-pregunta"]').map((n) => n.text())).toEqual(['1', '2', '3'])
    expect(w.find('[data-testid="sin-seccion"]').text()).toContain('Sin sección')
    expect(w.find('[data-testid="seccion-10"]').text()).toContain('Facturación')
    expect(w.find('[data-testid="seccion-10"] [data-testid="pregunta-3"]').exists()).toBe(true)
    expect(w.find('[data-testid="seccion-11"] [data-testid="pregunta-2"]').exists()).toBe(true)
    expect(w.find('[data-testid="seccion-12"]').exists()).toBe(false)
    expect(w.find('[data-testid="pregunta-2"] [data-testid="editar-pregunta"]').attributes('aria-label')).toBe(
      'Editar la pregunta 3 de Ventas',
    )
  })

  it('con el teclado, la flecha abajo pasa la última sin sección a la primera sección', async () => {
    const w = montar({ preguntas: conSecciones() })
    await w.find('[data-testid="mover-1"]').trigger('keydown', { key: 'ArrowDown' })
    expect(ordenar).toHaveBeenCalledWith(
      {
        cicloId: 3,
        secciones: [10, 11],
        preguntas: [
          { id: 1, seccionId: 10 },
          { id: 3, seccionId: 10 },
          { id: 2, seccionId: 11 },
        ],
      },
      expect.anything(),
    )
  })

  it('en el extremo no se mueve y lo anuncia', async () => {
    const w = montar({ preguntas: conSecciones() })
    await w.find('[data-testid="mover-1"]').trigger('keydown', { key: 'ArrowUp' })
    expect(ordenar).not.toHaveBeenCalled()
    expect(w.find('[data-testid="anuncio-orden"]').text()).toBe('Ya es la primera pregunta.')
  })

  it('arrastrar desde el asa y soltar sobre otra pregunta la deja junto a ella', async () => {
    const w = montar({ preguntas: conSecciones() })
    const asa = w.find('[data-testid="mover-2"]')
    expect(asa.attributes('draggable')).toBe('true')
    await asa.trigger('dragstart', { dataTransfer: { setData: () => {}, setDragImage: () => {}, effectAllowed: '' } })
    const destino = w.find('[data-testid="pregunta-1"]')
    await destino.trigger('dragover', { clientY: 100 })
    await destino.trigger('drop')
    expect(ordenar).toHaveBeenCalledWith(
      expect.objectContaining({
        preguntas: [
          { id: 1, seccionId: null },
          { id: 2, seccionId: null },
          { id: 3, seccionId: 10 },
        ],
      }),
      expect.anything(),
    )
  })

  it('el desplegable de sección arranca en «Sin sección», y la pregunta nueva va en la elegida', async () => {
    const Select = (await import('primevue/select')).default
    const w = montar({ preguntas: conSecciones() })
    const desplegable = w.findComponent(Select)
    expect(desplegable.props('modelValue')).toBe('sin-seccion')
    desplegable.vm.$emit('update:modelValue', 11)
    await w.find('[data-testid="nueva-pregunta"]').setValue('¿Se depositan los cobros el mismo día?')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(crear).toHaveBeenCalledWith({ cicloId: 3, texto: '¿Se depositan los cobros el mismo día?', seccionId: 11 })
  })

  it('una sección se crea en este ciclo', async () => {
    const w = montar()
    await w.find('[data-testid="agregar-seccion"]').trigger('click')
    await w.find('[data-testid="nombre-seccion"]').setValue('  Cobranzas ')
    await w.find('[data-testid="crear-seccion"]').trigger('click')
    await flushPromises()
    expect(crearSeccion).toHaveBeenCalledWith({ cicloId: 3, nombre: 'Cobranzas' })
  })

  it('las secciones se suben y bajan entre sí; la primera no sube', async () => {
    const w = montar({ preguntas: conSecciones() })
    expect(w.find('[aria-label="Subir la sección Facturación"]').attributes('disabled')).toBeDefined()
    await w.find('[aria-label="Subir la sección Cobranzas"]').trigger('click')
    expect(ordenar).toHaveBeenCalledWith(expect.objectContaining({ secciones: [11, 10] }), expect.anything())
  })

  it('bloqueada: sin asas, sin acciones de sección y sin agregar secciones', () => {
    const w = montar({ preguntas: conSecciones(), bloqueado: true })
    expect(w.find('[data-testid="mover-1"]').exists()).toBe(false)
    expect(w.find('[data-testid="borrar-seccion"]').exists()).toBe(false)
    expect(w.find('[data-testid="agregar-seccion"]').exists()).toBe(false)
    expect(w.find('[draggable="true"]').exists()).toBe(false)
  })
})
