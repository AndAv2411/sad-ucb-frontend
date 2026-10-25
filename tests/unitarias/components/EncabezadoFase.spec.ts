import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { useAuthStore } from '@/stores/auth'
import type { Fase } from '@/api/fases'
import type { RolProyecto } from '@/types/domain'

/**
 * Las tres firmas (pedido de auditoría, 2026-09-30): cualquiera elabora, el gerente o el supervisor
 * revisan, el socio aprueba. Lo que se fija:
 *
 * - en cada estado aparecen solo los botones que tienen sentido, y los que el rol no permite, deshabilitados;
 * - revisar y aprobar piden confirmación, diciendo a nombre de quién queda la firma;
 * - las tres firmas se ven con su nombre, o "Pendiente".
 */
const confirmar = vi.fn<(opciones: { message: string; accept: () => Promise<void> | void }) => void>()
vi.mock('primevue/useconfirm', () => ({ useConfirm: () => ({ require: confirmar }) }))

const mutacion = () => ({ mutateAsync: vi.fn<() => Promise<unknown>>(), isPending: ref(false) })
const transiciones = {
  preparar: mutacion(),
  retirar: mutacion(),
  revisar: mutacion(),
  deshacerRevision: mutacion(),
  aprobar: mutacion(),
  observar: mutacion(),
}
vi.mock('@/composables/useFases', () => ({
  useTransicionFase: () => transiciones,
  useHistorialFase: () => ({ data: ref([]), isPending: ref(false) }),
}))
vi.mock('@/lib/toast', () => ({
  toastExito: vi.fn<() => void>(),
  toastAdvertencia: vi.fn<() => void>(),
}))

const EncabezadoFase = (await import('@/components/fase/EncabezadoFase.vue')).default

function fase(campos: Partial<Fase>): Fase {
  return {
    id: 1,
    proyectoId: 7,
    fasePadre: 1,
    codigo: '1.1',
    nombre: 'Entorno externo',
    orden: 1,
    estado: null,
    preparadoPor: null,
    preparadoPorNombre: null,
    preparadoEn: null,
    revisadoPor: null,
    revisadoPorNombre: null,
    revisadoEn: null,
    aprobadoPor: null,
    aprobadoPorNombre: null,
    aprobadoEn: null,
    observadoPor: null,
    observadoPorNombre: null,
    observadoEn: null,
    comentarioObservacion: null,
    ...campos,
  }
}

function montar(f: Fase, rol: RolProyecto) {
  return mount(EncabezadoFase, { props: { fase: f, rol } })
}

function boton(w: ReturnType<typeof montar>, etiqueta: string) {
  return w.findAll('[data-testid="acciones-fase"] button').find((b) => b.text() === etiqueta)
}

beforeEach(() => {
  setActivePinia(createPinia())
  useAuthStore().usuario = {
    id: 3,
    nombre: 'Ana Pérez',
    email: 'ana@ucb.edu.bo',
    rolSistema: 'USUARIO',
    activo: true,
    passwordTemporal: false,
    tienePassword: true,
    vinculadoConGoogle: false,
  }
  confirmar.mockReset()
  Object.values(transiciones).forEach((t) => t.mutateAsync.mockReset())
})

const PREPARADA = fase({ estado: 'PREPARADO', preparadoPorNombre: 'Luis Quispe', preparadoEn: '2026-09-30T10:00:00Z' })
const REVISADA = fase({
  estado: 'REVISADO',
  preparadoPorNombre: 'Luis Quispe',
  preparadoEn: '2026-09-30T10:00:00Z',
  revisadoPorNombre: 'Ana Pérez',
  revisadoEn: '2026-09-30T11:00:00Z',
})

describe('EncabezadoFase · tres firmas', () => {
  it('cualquier miembro puede marcar "Preparado", también el socio', () => {
    const w = montar(fase({}), 'SOCIO')
    expect(boton(w, 'Preparado')?.attributes('disabled')).toBeUndefined()
    expect(boton(w, 'Revisado')).toBeUndefined()
    expect(boton(w, 'Aprobado')).toBeUndefined()
  })

  it('preparada: el gerente y el socio revisan y observan; nadie aprueba todavía', () => {
    const gerente = montar(PREPARADA, 'GERENTE')
    expect(boton(gerente, 'Revisado')?.attributes('disabled')).toBeUndefined()
    expect(boton(gerente, 'Observado')?.attributes('disabled')).toBeUndefined()
    expect(boton(gerente, 'Aprobado')).toBeUndefined()

    // El socio también revisa (pedido del autor, 2026-09-30).
    const socio = montar(PREPARADA, 'SOCIO')
    expect(boton(socio, 'Revisado')?.attributes('disabled')).toBeUndefined()
    expect(boton(socio, 'Observado')?.attributes('disabled')).toBeUndefined()

    const junior = montar(PREPARADA, 'JUNIOR')
    expect(boton(junior, 'Revisado')?.attributes('disabled')).toBeDefined()
  })

  it('el socio que revisa ve que después puede aprobarla él mismo', async () => {
    const w = montar(PREPARADA, 'SOCIO')
    await boton(w, 'Revisado')!.trigger('click')
    expect(confirmar.mock.calls[0]![0].message).toMatch(/hasta que la apruebes tú u otro socio/)
  })

  it('revisar pide confirmación a nombre de quien firma, y recién ahí revisa', async () => {
    const w = montar(PREPARADA, 'SUPERVISOR')
    await boton(w, 'Revisado')!.trigger('click')

    expect(transiciones.revisar.mutateAsync).not.toHaveBeenCalled()
    expect(confirmar).toHaveBeenCalledTimes(1)
    const opciones = confirmar.mock.calls[0]![0]
    expect(opciones.message).toContain('Ana Pérez')
    await opciones.accept()
    await flushPromises()
    expect(transiciones.revisar.mutateAsync).toHaveBeenCalledTimes(1)
  })

  it('revisada: el socio aprueba con confirmación; el gerente puede deshacer su revisión pero no aprobar', async () => {
    const socio = montar(REVISADA, 'SOCIO')
    // Como puede revisar, también puede deshacer una revisión hecha por error.
    expect(boton(socio, 'Deshacer la revisión')).toBeDefined()
    await boton(socio, 'Aprobado')!.trigger('click')
    const opciones = confirmar.mock.calls[0]![0]
    expect(opciones.message).toMatch(/definitiva/)
    await opciones.accept()
    expect(transiciones.aprobar.mutateAsync).toHaveBeenCalledTimes(1)

    const gerente = montar(REVISADA, 'GERENTE')
    expect(boton(gerente, 'Aprobado')?.attributes('disabled')).toBeDefined()
    expect(boton(gerente, 'Deshacer la revisión')).toBeDefined()
  })

  it('muestra las tres firmas con nombre, o "Pendiente"', () => {
    const w = montar(REVISADA, 'JUNIOR')
    expect(w.find('[data-testid="firma-elaborado"]').text()).toContain('Luis Quispe')
    expect(w.find('[data-testid="firma-revisado"]').text()).toContain('Ana Pérez')
    expect(w.find('[data-testid="firma-aprobado"]').text()).toContain('Pendiente')
  })

  it('aprobada no ofrece ninguna acción', () => {
    const w = montar(
      fase({ estado: 'APROBADO', aprobadoPorNombre: 'Rosa Mamani', aprobadoEn: '2026-09-30T12:00:00Z' }),
      'SOCIO',
    )
    expect(w.find('[data-testid="acciones-fase"]').exists()).toBe(false)
    expect(w.text()).toContain('Aprobada por Rosa Mamani')
  })
})

/**
 * Pedido de los clientes (2026-09-30): los botones de estado arriba **y** abajo, para no tener que desplazarse en
 * ninguno de los dos sentidos. Es el mismo bloque dos veces: la copia de abajo va al pie que le indica FaseView.
 */
describe('EncabezadoFase · botones arriba y abajo', () => {
  it('con destino al pie, dibuja los botones en el encabezado y también en el pie', async () => {
    const pie = document.createElement('div')
    pie.id = 'pie-de-prueba'
    document.body.appendChild(pie)
    const w = mount(EncabezadoFase, {
      props: { fase: PREPARADA, rol: 'GERENTE', destinoAcciones: '#pie-de-prueba' },
      attachTo: document.body,
    })
    await nextTick()

    const arriba = w.find('[data-testid="acciones-fase"][data-ubicacion="arriba"]')
    expect(arriba.exists()).toBe(true)
    expect(arriba.text()).toContain('Revisado')
    const abajo = pie.querySelector('[data-testid="acciones-fase"][data-ubicacion="abajo"]')
    expect(abajo?.textContent).toContain('Revisado')

    w.unmount()
    pie.remove()
  })

  it('sin destino, solo los del encabezado', () => {
    const w = montar(PREPARADA, 'GERENTE')
    expect(w.findAll('[data-testid="acciones-fase"]')).toHaveLength(1)
  })
})


/** B4 (V48): las preguntas de la 3.1 sin resolver bloquean firmas; el encabezado deshabilita el botón y dice por qué. */
describe('EncabezadoFase · firmas bloqueadas por el contenido', () => {
  const bloqueos = {
    preparar: null,
    revisar: 'Quedan 2 preguntas del cuestionario sin aprobar: resuélvelas antes de marcar la sub-fase como revisada.',
    aprobar: 'Quedan 2 preguntas del cuestionario sin aprobar: no se puede aprobar la sub-fase.',
  }

  it('deshabilita la firma que sigue y dice el motivo', () => {
    const w = mount(EncabezadoFase, { props: { fase: PREPARADA, rol: 'GERENTE', bloqueosFirma: bloqueos } })
    expect(boton(w, 'Revisado')?.attributes('disabled')).toBeDefined()
    expect(w.find('[data-testid="bloqueo-firma"]').text()).toContain('Quedan 2 preguntas del cuestionario sin aprobar')
  })

  it('una firma sin motivo sigue disponible', () => {
    const w = mount(EncabezadoFase, { props: { fase: fase({}), rol: 'SENIOR', bloqueosFirma: bloqueos } })
    expect(boton(w, 'Preparado')?.attributes('disabled')).toBeUndefined()
    expect(w.find('[data-testid="bloqueo-firma"]').exists()).toBe(false)
  })

  it('el socio no aprueba con preguntas sin resolver', () => {
    const w = mount(EncabezadoFase, { props: { fase: REVISADA, rol: 'SOCIO', bloqueosFirma: bloqueos } })
    expect(boton(w, 'Aprobado')?.attributes('disabled')).toBeDefined()
    expect(w.find('[data-testid="bloqueo-firma"]').text()).toContain('no se puede aprobar')
  })
})

/**
 * Piloto, 2026-10-23: dos participantes marcaron Preparado y enseguida retiraron la sub-fase de revisión, como si
 * preparada no se pudiera editar. Sí se puede (el contenido se bloquea al revisar), salvo la 5.2, donde preparar
 * bloquea el MPA.
 */
describe('EncabezadoFase · preparada sigue siendo editable', () => {
  it('quien puede revisar ve que puede seguir editándola', () => {
    const w = montar(PREPARADA, 'SOCIO')
    expect(w.find('[data-testid="preparada-editable"]').text()).toContain('puedes seguir editándola')
  })

  it('quien no revisa lo ve junto al «esperando la revisión»', () => {
    const w = montar(PREPARADA, 'SENIOR')
    expect(w.text()).toContain('Esperando la revisión')
    expect(w.text()).toContain('Mientras tanto, puedes seguir editándola.')
  })

  it('en la 5.2 no lo dice: preparar bloquea el MPA', () => {
    const mpa = fase({ ...PREPARADA, codigo: '5.2' })
    expect(montar(mpa, 'SOCIO').find('[data-testid="preparada-editable"]').exists()).toBe(false)
    expect(montar(mpa, 'SENIOR').text()).not.toContain('puedes seguir editándola')
  })

  it('retirar de revisión no da a entender que hace falta para editar', async () => {
    const w = montar(PREPARADA, 'SOCIO')
    await boton(w, 'Retirar de revisión')!.trigger('click')
    const mensaje = confirmar.mock.calls[0]![0].message
    expect(mensaje).toContain('deja de esperar la revisión')
    expect(mensaje).not.toContain('seguir editando')
  })
})
