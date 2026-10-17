import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import type { ArchivoHallazgo, Hallazgo } from '@/api/hallazgos'
import type { Evidencia } from '@/api/evidencias'

/**
 * Los archivos de un hallazgo (V65, P6): de dónde viene cada uno, subir valida como las evidencias, quitar avisa si
 * borra o solo desvincula, el selector ofrece los de las sub-fases que no tiene, y en uno rechazado solo se ven.
 */
const subir = vi.fn<(v: { id: number; archivo: File }) => Promise<unknown>>()
const vincular = vi.fn<(v: { id: number; evidenciaId: number }) => Promise<unknown>>()
const quitar = vi.fn<(v: { id: number; evidenciaId: number }) => Promise<unknown>>()
const confirmar = vi.fn<(o: { message: string; accept: () => Promise<void> }) => void>()
const mutacion = (fn: unknown) => ({ mutateAsync: fn, isPending: ref(false), variables: ref(undefined) })
const evidencias = ref<Evidencia[]>([])

vi.mock('@/composables/useHallazgos', () => ({
  useArchivosHallazgo: () => ({ subir: mutacion(subir), vincular: mutacion(vincular), quitar: mutacion(quitar) }),
}))
vi.mock('@/composables/useEvidencias', () => ({
  useEvidencias: () => ({ data: evidencias, isPending: ref(false) }),
}))
vi.mock('@/composables/useFases', () => ({
  useIndiceFases: () => ({
    data: ref([{ fases: [{ id: 10, codigo: '1.1', nombre: 'Entorno externo', orden: 1 }] }]),
    isPending: ref(false),
  }),
}))
vi.mock('primevue/useconfirm', () => ({ useConfirm: () => ({ require: confirmar }) }))
vi.mock('@/lib/errores', () => ({ mostrarError: vi.fn<() => void>() }))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>() }))
vi.mock('@/api/evidencias', () => ({ descargarEvidencia: vi.fn<() => Promise<void>>() }))

const ArchivosHallazgo = (await import('@/components/proyecto/ArchivosHallazgo.vue')).default

const archivo = (evidenciaId: number, propio: boolean): ArchivoHallazgo => ({
  evidenciaId,
  nombreArchivo: propio ? 'foto.pdf' : 'acta.pdf',
  tipoMime: 'application/pdf',
  tamanoBytes: 1200,
  faseId: propio ? null : 10,
  faseCodigo: propio ? null : '1.1',
  propio,
  subidoPor: 1,
  subidoEn: '2026-10-15T10:00:00Z',
})
const hallazgo = { id: 5, archivos: [archivo(1, true), archivo(2, false)] } as unknown as Hallazgo

let w: VueWrapper | null = null
const montar = (editable = true) => {
  w = mount(ArchivosHallazgo, {
    props: { proyectoId: 7, hallazgo, editable },
    attachTo: document.body,
    global: { directives: { tooltip: {} } },
  })
  return w
}

beforeEach(() => {
  for (const fn of [subir, vincular, quitar]) fn.mockReset().mockResolvedValue([])
  confirmar.mockReset()
  evidencias.value = [
    { id: 2, faseId: 10, nombreArchivo: 'acta.pdf', contexto: 'OTRO' },
    { id: 3, faseId: 10, nombreArchivo: 'contrato.pdf', contexto: 'OTRO' },
    { id: 4, faseId: 10, nombreArchivo: 'de-otro-hallazgo.pdf', contexto: 'HALLAZGO' },
  ] as Evidencia[]
})
afterEach(() => {
  w?.unmount()
  w = null
})

describe('ArchivosHallazgo', () => {
  it('dice de dónde viene cada archivo', () => {
    const texto = montar().find('[data-testid="archivos-hallazgo"]').text()
    expect(texto).toContain('Subido al hallazgo')
    expect(texto).toContain('De la 1.1')
  })

  it('quitar avisa si borra (propio) o solo desvincula (de una sub-fase)', async () => {
    const w = montar()
    const botones = w.findAll('[data-testid="quitar-archivo-hallazgo"]')
    await botones[0]!.trigger('click')
    expect(confirmar.mock.calls[0]![0].message).toContain('al quitarlo se borra')
    await botones[1]!.trigger('click')
    expect(confirmar.mock.calls[1]![0].message).toContain('sigue en la 1.1')
    await confirmar.mock.calls[1]![0].accept()
    expect(quitar).toHaveBeenCalledWith({ id: 5, evidenciaId: 2 })
  })

  it('el selector ofrece los de las sub-fases que el hallazgo no tiene, y vincula', async () => {
    const w = montar()
    await w.find('[data-testid="vincular-archivo-hallazgo"]').trigger('click')
    await flushPromises()
    const lista = document.body.querySelector('[data-testid="archivos-para-vincular"]')!
    expect(lista.textContent).toContain('contrato.pdf')
    expect(lista.textContent).not.toContain('acta.pdf')
    expect(lista.textContent).not.toContain('de-otro-hallazgo.pdf')
    document.body.querySelector<HTMLButtonElement>('[data-testid="vincular-este"]')!.click()
    await flushPromises()
    expect(vincular).toHaveBeenCalledWith({ id: 5, evidenciaId: 3 })
  })

  it('en uno rechazado (no editable) solo se ven y se descargan', () => {
    const w = montar(false)
    expect(w.findAll('[data-testid="quitar-archivo-hallazgo"]')).toHaveLength(0)
    expect(w.find('[data-testid="vincular-archivo-hallazgo"]').exists()).toBe(false)
    expect(w.findAll('[aria-label^="Descargar"]')).toHaveLength(2)
  })
})
