import { beforeEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { usePermisos } from '@/composables/usePermisos'
import { useAuthStore } from '@/stores/auth'
import type { UsuarioActual } from '@/api/auth'
import type { RolSistema } from '@/types/domain'

/**
 * Separación de funciones (2026-09-20).
 *
 * El ADMINISTRADOR entra a cualquier proyecto **a mirar** y no firma nada en uno
 * donde no es miembro. Espeja lo que el backend aplica en `ProyectoSecurity`: su
 * pase libre vale solo para peticiones GET.
 *
 * Estos tests existen porque la versión anterior de `usePermisos` le daba todos
 * los permisos con un único `bypass`, y volver a esa línea es una tentación
 * razonable para quien no conozca el motivo: sin ellos, el retroceso pasa sin
 * que nadie lo note hasta que un botón devuelva 403 en la demostración.
 */
function sesion(rolSistema: RolSistema) {
  const auth = useAuthStore()
  auth.usuario = {
    id: 1,
    nombre: 'Quien sea',
    email: 'x@ucb.edu.bo',
    rolSistema,
    activo: true,
    passwordTemporal: false,
    tienePassword: true,
    vinculadoConGoogle: false,
  } satisfies UsuarioActual
}

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('usePermisos · administrador del sistema', () => {
  it('sin ser miembro: ve el proyecto pero no prepara ni aprueba', () => {
    sesion('ADMINISTRADOR')
    const p = usePermisos(ref(null))

    expect(p.esMiembro.value).toBe(true)
    expect(p.soloLecturaPorAdministracion.value).toBe(true)
    expect(p.puedePreparar.value).toBe(false)
    expect(p.puedeRevisar.value).toBe(false)
  })

  /** La única escritura que conserva, y está escrita aparte en el backend. */
  it('sin ser miembro: sí puede borrar el proyecto', () => {
    sesion('ADMINISTRADOR')
    expect(usePermisos(ref(null)).puedeBorrarProyecto.value).toBe(true)
  })

  /**
   * Si además pertenece al equipo, manda su rol de proyecto como el de
   * cualquiera: el aviso de solo lectura desaparece y puede preparar.
   */
  it('siendo miembro operativo: trabaja como cualquier SENIOR', () => {
    sesion('ADMINISTRADOR')
    const p = usePermisos(ref('SENIOR'))

    expect(p.soloLecturaPorAdministracion.value).toBe(false)
    expect(p.puedePreparar.value).toBe(true)
    expect(p.puedeRevisar.value).toBe(false)
  })
})

describe('usePermisos · usuario normal', () => {
  it('sin rol en el proyecto no ve ni hace nada', () => {
    sesion('USUARIO')
    const p = usePermisos(ref(null))

    expect(p.esMiembro.value).toBe(false)
    expect(p.soloLecturaPorAdministracion.value).toBe(false)
    expect(p.puedeBorrarProyecto.value).toBe(false)
  })

  /**
   * Tres firmas (2026-09-30): cualquiera elabora, el gerente o el supervisor revisan, el socio aprueba.
   * Observar, dirigir y borrar el proyecto: revisores y socio.
   */
  it('cualquiera prepara, el gerente y el socio revisan, el socio aprueba', () => {
    sesion('USUARIO')
    const gerente = usePermisos(ref('GERENTE'))
    expect(gerente.puedePreparar.value).toBe(true)
    expect(gerente.puedeRevisar.value).toBe(true)
    expect(gerente.puedeAprobar.value).toBe(false)
    expect(gerente.puedeObservar.value).toBe(true)
    expect(gerente.puedeBorrarProyecto.value).toBe(true)

    const socio = usePermisos(ref('SOCIO'))
    expect(socio.puedePreparar.value).toBe(true)
    // Desde el 2026-09-30 el socio también revisa: responde por todo el encargo.
    expect(socio.puedeRevisar.value).toBe(true)
    expect(socio.puedeAprobar.value).toBe(true)
    expect(socio.puedeObservar.value).toBe(true)
    expect(socio.puedeDirigir.value).toBe(true)

    const junior = usePermisos(ref('JUNIOR'))
    expect(junior.puedePreparar.value).toBe(true)
    expect(junior.puedeRevisar.value).toBe(false)
    expect(junior.puedeAprobar.value).toBe(false)
    expect(junior.puedeObservar.value).toBe(false)
    expect(junior.puedeBorrarProyecto.value).toBe(false)
  })
})
