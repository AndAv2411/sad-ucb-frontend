import type { RouteLocationRaw } from 'vue-router'

/**
 * La búsqueda rápida (Ctrl+K, 2026-10-02): saltar a una página o a un proyecto sin pasar por los menús. Acá van las
 * reglas que no dependen de Vue; los proyectos los busca el backend (`GET /proyectos?q=`).
 */

/** Un lugar al que se puede saltar. */
export interface DestinoRapido {
  clave: string
  etiqueta: string
  /** Una línea más chica debajo: la entidad de un proyecto, o para qué sirve una página. */
  detalle?: string
  icono: string
  to: RouteLocationRaw
}

/** Las páginas del menú, más las que no están en él (notificaciones y perfil). Las de administración, solo para él. */
export function paginasDisponibles(esAdministrador: boolean): DestinoRapido[] {
  const paginas: DestinoRapido[] = [
    { clave: 'p-panel', etiqueta: 'Panel', detalle: 'Resumen y novedades', icono: 'pi pi-home', to: { name: 'dashboard' } },
    { clave: 'p-proyectos', etiqueta: 'Proyectos', detalle: 'Todos los encargos', icono: 'pi pi-folder', to: { name: 'proyectos' } },
    {
      clave: 'p-nuevo',
      etiqueta: 'Nuevo proyecto',
      detalle: 'Crear un encargo de auditoría',
      icono: 'pi pi-plus',
      to: { name: 'proyecto-nuevo' },
    },
    {
      clave: 'p-diccionario',
      etiqueta: 'Diccionario',
      detalle: 'Plantillas, normativa y videos',
      icono: 'pi pi-book',
      to: { name: 'diccionario' },
    },
    {
      clave: 'p-notificaciones',
      etiqueta: 'Notificaciones',
      detalle: 'Lo que pasó en tus proyectos',
      icono: 'pi pi-bell',
      to: { name: 'notificaciones' },
    },
    { clave: 'p-perfil', etiqueta: 'Perfil', detalle: 'Tu cuenta y tu contraseña', icono: 'pi pi-user', to: { name: 'perfil' } },
  ]
  if (esAdministrador) {
    paginas.push(
      { clave: 'p-usuarios', etiqueta: 'Usuarios', detalle: 'Cuentas del sistema', icono: 'pi pi-users', to: { name: 'usuarios' } },
      {
        clave: 'p-bitacora',
        etiqueta: 'Bitácora',
        detalle: 'Qué pasó en el sistema',
        icono: 'pi pi-history',
        to: { name: 'auditoria' },
      },
      {
        clave: 'p-sistema',
        etiqueta: 'Estado del sistema',
        detalle: 'Servicios y errores recientes',
        icono: 'pi pi-server',
        to: { name: 'sistema' },
      },
    )
  }
  return paginas
}

/** Sin mayúsculas ni tildes: «bitacora» encuentra «Bitácora». */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('es')
    .trim()
}

/** Las páginas cuyo nombre o detalle contiene lo escrito. Sin texto, todas. */
export function filtrarPaginas(paginas: DestinoRapido[], texto: string): DestinoRapido[] {
  const buscado = normalizar(texto)
  if (!buscado) return paginas
  return paginas.filter((p) => normalizar(`${p.etiqueta} ${p.detalle ?? ''}`).includes(buscado))
}

/** La opción elegida al moverse con las flechas: da la vuelta en las dos puntas. Sin opciones, -1. */
export function moverSeleccion(actual: number, paso: number, total: number): number {
  if (total <= 0) return -1
  return (((actual + paso) % total) + total) % total
}
