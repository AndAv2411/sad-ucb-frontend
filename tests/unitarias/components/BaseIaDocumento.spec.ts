import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import MultiSelect from 'primevue/multiselect'
import BaseIaDocumento from '@/components/diccionario/BaseIaDocumento.vue'
import type { DocumentoDiccionario } from '@/api/diccionario'

/**
 * El lugar de un documento en la base de la IA.
 *
 * Lo que se cuida es **qué acciones hay en cada estado**. Ofrecer "Reintentar"
 * sobre un documento que está bien confunde; esconder "Quitar" en uno que falló
 * deja al ADMINISTRADOR sin forma de salir de ese estado. Y quien no administra no
 * ve nada de eso, salvo la marca de lo que la IA consulta.
 */
const incorporar = {
  isPending: ref(false),
  mutateAsync: vi.fn<(id: number) => Promise<unknown>>(),
}
const retirar = {
  isPending: ref(false),
  mutateAsync: vi.fn<(id: number) => Promise<unknown>>(),
}
const cambiarUsos = {
  isPending: ref(false),
  mutateAsync: vi.fn<(v: { id: number; usos: string[] }) => Promise<DocumentoDiccionario>>(),
}
const catalogo = {
  data: ref([
    { codigo: 'RIESGOS', etiqueta: 'Riesgos (4.3)' },
    { codigo: 'PROCEDIMIENTOS', etiqueta: 'Programa de auditoría (5.3)' },
    { codigo: 'ASUNTOS_CLAVE', etiqueta: 'Asuntos clave (5.1)' },
  ]),
}
const toastExito = vi.fn<(detalle: string) => void>()
const mostrarError = vi.fn<(error: unknown) => void>()

vi.mock('@/composables/useDiccionario', () => ({
  useIncorporarAIa: () => incorporar,
  useRetirarDeIa: () => retirar,
  useCambiarUsosIa: () => cambiarUsos,
  useUsosIa: () => catalogo,
}))
vi.mock('@/lib/toast', () => ({ toastExito: (detalle: string) => toastExito(detalle) }))
vi.mock('@/lib/errores', () => ({ mostrarError: (error: unknown) => mostrarError(error) }))

function doc(parcial: Partial<DocumentoDiccionario> = {}): DocumentoDiccionario {
  return {
    id: 7,
    categoria: 'DOCUMENTO',
    nombre: 'NIA 315',
    descripcion: 'Normativa',
    detalle: null,
    url: '/api/v1/diccionario/7/download',
    subidoPor: 1,
    subidoEn: '2026-09-11T12:00:00Z',
    admiteIa: true,
    estadoIa: null,
    fragmentosIa: null,
    usosIa: [],
    ...parcial,
  }
}

const montar = (documento: DocumentoDiccionario, puedeGestionar = true) =>
  mount(BaseIaDocumento, { props: { documento, puedeGestionar } })

type Montado = ReturnType<typeof montar>

const botones = (w: Montado) => w.findAll('button').map((b) => b.text())

function pulsar(w: Montado, texto: string) {
  const boton = w.findAll('button').find((b) => b.text() === texto)
  if (!boton) throw new Error(`No hay un botón "${texto}"`)
  return boton.trigger('click')
}

describe('BaseIaDocumento', () => {
  beforeEach(() => {
    incorporar.isPending.value = false
    retirar.isPending.value = false
  })

  it('ofrece "Usar en la IA" en un documento que todavía no está en la base', () => {
    expect(botones(montar(doc()))).toEqual(['Usar en la IA'])
  })

  /** La IA solo lee PDF y Word: ofrecerlo en un Excel terminaría en un 400. */
  it('no ofrece nada en un formato que la IA no lee', () => {
    expect(montar(doc({ admiteIa: false })).text()).toBe('')
  })

  it('incorpora al pulsar y lo confirma', async () => {
    incorporar.mutateAsync.mockResolvedValue(doc({ estadoIa: 'INDEXADO', fragmentosIa: 42 }))
    const w = montar(doc())

    await pulsar(w, 'Usar en la IA')
    await flushPromises()

    expect(incorporar.mutateAsync).toHaveBeenCalledWith(7)
    expect(toastExito).toHaveBeenCalledWith('La IA ya puede consultar "NIA 315".')
  })

  /** El 503 del backend trae un mensaje pensado para el usuario: se muestra tal cual. */
  it('si falla, muestra el error del backend y no confirma nada', async () => {
    const error = new Error('503')
    incorporar.mutateAsync.mockRejectedValue(error)
    const w = montar(doc())

    await pulsar(w, 'Usar en la IA')
    await flushPromises()

    expect(mostrarError).toHaveBeenCalledWith(error)
    expect(toastExito).not.toHaveBeenCalled()
  })

  it('mientras indexa lo dice, en lugar de los botones', () => {
    incorporar.isPending.value = true
    const w = montar(doc())

    expect(w.text()).toContain('Indexando…')
    expect(w.text()).toContain('Puede tardar unos minutos')
    expect(botones(w)).toEqual([])
  })

  it('un documento en la base se puede quitar, y no hay nada que reintentar', () => {
    const w = montar(doc({ estadoIa: 'INDEXADO', fragmentosIa: 42 }))

    expect(w.text()).toContain('En la base de la IA')
    expect(w.text()).toContain('42 fragmentos')
    expect(botones(w)).toEqual(['Quitar de la IA'])
  })

  /** Sin "Quitar" en un ERROR, el ADMINISTRADOR no tendría cómo salir de ese estado. */
  it('un error ofrece reintentar y quitar', () => {
    const w = montar(doc({ estadoIa: 'ERROR' }))

    expect(w.text()).toContain('No se pudo indexar')
    expect(botones(w)).toEqual(['Reintentar', 'Quitar de la IA'])
  })

  /**
   * Un INDEXANDO que llega del servidor sin nada en curso en esta pestaña es una
   * petición que se cortó: sin "Reintentar" el documento quedaría colgado.
   */
  it('un INDEXANDO que viene del servidor también se puede reintentar', () => {
    expect(botones(montar(doc({ estadoIa: 'INDEXANDO' })))).toEqual([
      'Reintentar',
      'Quitar de la IA',
    ])
  })

  it('quitar lo saca de la base y lo confirma', async () => {
    retirar.mutateAsync.mockResolvedValue(doc())
    const w = montar(doc({ estadoIa: 'INDEXADO', fragmentosIa: 42 }))

    await pulsar(w, 'Quitar de la IA')
    await flushPromises()

    expect(retirar.mutateAsync).toHaveBeenCalledWith(7)
    expect(toastExito).toHaveBeenCalledWith('"NIA 315" salió de la base de la IA.')
  })

  it('quien no administra solo ve la marca de lo que la IA consulta', () => {
    const indexado = montar(doc({ estadoIa: 'INDEXADO', fragmentosIa: 42 }), false)
    expect(indexado.text()).toBe('Consultado por la IA')
    expect(botones(indexado)).toEqual([])

    expect(montar(doc({ estadoIa: 'ERROR' }), false).text()).toBe('')
    expect(montar(doc({ estadoIa: 'INDEXANDO' }), false).text()).toBe('')
    expect(montar(doc(), false).text()).toBe('')
  })

  // V60 (2026-10-09): en qué sugerencias de la IA se consulta. Vacío = en todas; se guarda al cerrar la lista.
  it('un documento en la base deja elegir en qué sugerencias se consulta, y guarda al cerrar si cambió', async () => {
    cambiarUsos.mutateAsync.mockReset().mockResolvedValue(doc({ estadoIa: 'INDEXADO', usosIa: ['ASUNTOS_CLAVE'] }))
    toastExito.mockReset()
    const w = montar(doc({ estadoIa: 'INDEXADO', fragmentosIa: 260 }))
    expect(w.find('[data-testid="usos-ia"]').text()).toContain('Todas las sugerencias')

    const lista = w.findComponent(MultiSelect)
    lista.vm.$emit('hide')
    await flushPromises()
    expect(cambiarUsos.mutateAsync).not.toHaveBeenCalled()

    lista.vm.$emit('update:modelValue', ['ASUNTOS_CLAVE'])
    lista.vm.$emit('hide')
    await flushPromises()
    expect(cambiarUsos.mutateAsync).toHaveBeenCalledWith({ id: 7, usos: ['ASUNTOS_CLAVE'] })
    expect(toastExito).toHaveBeenCalledWith('La IA consultará "NIA 315" solo en: Asuntos clave (5.1).')
  })

  it('quien no administra ve a qué sugerencias está limitado', () => {
    const w = montar(doc({ estadoIa: 'INDEXADO', usosIa: ['ASUNTOS_CLAVE'] }), false)
    expect(w.find('[data-testid="consultado-por-la-ia"]').text()).toBe('Consultado por la IA en Asuntos clave (5.1)')
    expect(w.find('[data-testid="usos-ia"]').exists()).toBe(false)
    const sinLimite = montar(doc({ estadoIa: 'INDEXADO' }), false)
    expect(sinLimite.find('[data-testid="consultado-por-la-ia"]').text()).toBe('Consultado por la IA')
  })
})
