import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import type { RolProyecto } from '@/types/domain'

/**
 * El rol de quien crea el proyecto (piloto, 2026-10-25): una participante eligió supervisor, no pudo aprobar y dejó la
 * prueba en el segundo paso. Ahora el rol viene en «Socio», y si nadie del equipo lo es, se avisa antes de crear.
 */
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn<() => void>() }) }))
vi.mock('@/composables/useProyectos', () => ({
  useCrearProyecto: () => ({ mutateAsync: vi.fn<() => Promise<unknown>>(), isPending: ref(false) }),
}))

const Vista = (await import('@/views/proyectos/ProyectoNuevoView.vue')).default

type Vm = {
  form: { rolCreador: RolProyecto | null }
  invitaciones: { email: string; rol: RolProyecto }[]
}

let w: VueWrapper | null = null
const montar = () => {
  w = mount(Vista, { global: { stubs: { PageHeader: true, SelectorPeriodo: true, FormInvitacion: true } } })
  return w
}
afterEach(() => {
  w?.unmount()
  w = null
})

describe('ProyectoNuevoView · el rol de quien crea', () => {
  it('viene en «Socio», sin aviso', () => {
    const w = montar()
    expect((w.vm as unknown as Vm).form.rolCreador).toBe('SOCIO')
    expect(w.find('[data-testid="aviso-sin-socio"]').exists()).toBe(false)
  })

  it('con otro rol y sin socio invitado, avisa que nadie podrá aprobar', async () => {
    const w = montar()
    ;(w.vm as unknown as Vm).form.rolCreador = 'SUPERVISOR'
    await nextTick()
    expect(w.find('[data-testid="aviso-sin-socio"]').text()).toContain('nadie podrá aprobar')
  })

  it('si invita a un socio, el aviso desaparece', async () => {
    const w = montar()
    const vm = w.vm as unknown as Vm
    vm.form.rolCreador = 'GERENTE'
    vm.invitaciones.push({ email: 'socio@ucb.edu.bo', rol: 'SOCIO' })
    await nextTick()
    expect(w.find('[data-testid="aviso-sin-socio"]').exists()).toBe(false)
  })
})
