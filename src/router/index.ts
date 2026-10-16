import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { haySesion } from '@/api/session'
import { navegando } from '@/lib/progreso'

declare module 'vue-router' {
  interface RouteMeta {
    /** true si la ruta requiere sesion iniciada (default). */
    publica?: boolean
    /** true si la ruta es solo para ADMINISTRADOR. */
    soloAdministrador?: boolean
    titulo?: string
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/auth',
    component: () => import('@/layouts/BlankLayout.vue'),
    meta: { publica: true },
    children: [
      {
        path: 'login',
        name: 'login',
        component: () => import('@/views/auth/LoginView.vue'),
        meta: { publica: true, titulo: 'Iniciar sesión' },
      },
      {
        path: 'registro',
        name: 'registro',
        component: () => import('@/views/auth/RegisterView.vue'),
        meta: { publica: true, titulo: 'Registro' },
      },
    ],
  },
  {
    /**
     * Fuera del AppLayout a propósito: quien llega acá no puede ir a ningún
     * lado hasta definir su contraseña, así que ofrecerle una barra de
     * navegación sería mentirle. Y de paso evita que la campana de
     * notificaciones dispare consultas que el backend va a rechazar con 403.
     *
     * **No lleva `meta.publica`**: marcarla pública haría `requiereSesion`
     * falso y la dejaría abierta a cualquiera. Hace falta sesión iniciada —
     * justamente la que se abrió con la contraseña temporal.
     */
    path: '/definir-password',
    component: () => import('@/layouts/BlankLayout.vue'),
    children: [
      {
        // El nombre va en el hijo y no en el padre: vue-router avisa que una
        // ruta con hijos no debería tener nombre propio, porque navegar a ella
        // renderizaría el layout vacío. Mismo patrón que /auth.
        path: '',
        name: 'definir-password',
        component: () => import('@/views/auth/DefinirPasswordView.vue'),
        meta: { titulo: 'Define tu contraseña' },
      },
    ],
  },
  {
    path: '/',
    component: () => import('@/layouts/AppLayout.vue'),
    children: [
      { path: '', redirect: { name: 'dashboard' } },
      {
        path: 'dashboard',
        name: 'dashboard',
        component: () => import('@/views/dashboard/DashboardView.vue'),
        meta: { titulo: 'Panel' },
      },
      {
        path: 'proyectos',
        name: 'proyectos',
        component: () => import('@/views/proyectos/ProyectosListView.vue'),
        meta: { titulo: 'Proyectos' },
      },
      {
        path: 'proyectos/nuevo',
        name: 'proyecto-nuevo',
        component: () => import('@/views/proyectos/ProyectoNuevoView.vue'),
        meta: { titulo: 'Nuevo proyecto' },
      },
      {
        path: 'proyectos/:id',
        name: 'proyecto-detalle',
        component: () => import('@/views/proyectos/ProyectoDetalleView.vue'),
        props: true,
        meta: { titulo: 'Proyecto' },
      },
      {
        // La bitácora del proyecto (V59): la ve todo el equipo; el backend responde 403 a quien no es miembro.
        path: 'proyectos/:id/bitacora',
        name: 'proyecto-bitacora',
        component: () => import('@/views/proyectos/BitacoraProyectoView.vue'),
        props: true,
        meta: { titulo: 'Bitácora del proyecto' },
      },
      {
        // Anidada bajo el proyecto: la vista necesita el `proyectoId` para
        // resolver el rol del usuario (RBAC por proyecto) y listar evidencias.
        path: 'proyectos/:id/fases/:faseId',
        name: 'fase',
        component: () => import('@/views/fases/FaseView.vue'),
        props: true,
        meta: { titulo: 'Sub-fase' },
      },
      {
        // El llenado del cuestionario de la 3.1 (V62, P7): `?ciclo=12` o `?ciclo=sin` elige el ciclo.
        path: 'proyectos/:id/fases/:faseId/cuestionario',
        name: 'llenado-cuestionario',
        component: () => import('@/views/fases/LlenadoCuestionarioView.vue'),
        props: true,
        meta: { titulo: 'Llenar el cuestionario' },
      },
      {
        path: 'usuarios',
        name: 'usuarios',
        component: () => import('@/views/usuarios/UsuariosListView.vue'),
        meta: { titulo: 'Usuarios', soloAdministrador: true },
      },
      {
        path: 'auditoria',
        name: 'auditoria',
        component: () => import('@/views/auditoria/BitacoraView.vue'),
        meta: { titulo: 'Bitácora', soloAdministrador: true },
      },
      {
        // «Estado del sistema» (V66, pedido del panelista del 2026-10-16): salud de los servicios y errores recientes.
        path: 'sistema',
        name: 'sistema',
        component: () => import('@/views/sistema/EstadoSistemaView.vue'),
        meta: { titulo: 'Estado del sistema', soloAdministrador: true },
      },
      {
        // El banco de preguntas de control interno (V57): los miembros lo usan desde la 3.1, en un popup.
        path: 'banco-preguntas',
        name: 'banco-preguntas',
        component: () => import('@/views/banco/BancoPreguntasView.vue'),
        meta: { titulo: 'Banco de preguntas', soloAdministrador: true },
      },
      {
        path: 'diccionario',
        name: 'diccionario',
        component: () => import('@/views/diccionario/DiccionarioView.vue'),
        meta: { titulo: 'Diccionario' },
      },
      {
        path: 'notificaciones',
        name: 'notificaciones',
        component: () => import('@/views/notificaciones/NotificacionesView.vue'),
        meta: { titulo: 'Notificaciones' },
      },
      {
        path: 'perfil',
        name: 'perfil',
        component: () => import('@/views/perfil/PerfilView.vue'),
        meta: { titulo: 'Perfil' },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'no-encontrado',
    component: () => import('@/views/error/NotFoundView.vue'),
    meta: { publica: true, titulo: 'No encontrado' },
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,

  /**
   * Dónde queda el scroll al cambiar de pantalla.
   *
   * Sin esto —que era el caso hasta ahora— la vista nueva **hereda el
   * desplazamiento de la anterior**. El síntoma concreto: se baja hasta el
   * final del índice de sub-fases del proyecto, se entra a la 5.2, y la fase
   * abre a media página. Y al volver, tampoco se recuperaba el sitio desde el
   * que se había salido.
   *
   * Las dos reglas son las que espera cualquiera que use un navegador:
   *
   * - **Ir a algún lado empieza arriba.** Una pantalla nueva se lee desde el
   *   principio.
   * - **Volver atrás restaura dónde estabas.** `savedPosition` solo llega en
   *   navegaciones del historial (los botones del navegador), que es
   *   exactamente cuando el usuario espera reencontrar su sitio.
   *
   * El `behavior` va explícito en `auto` y no en `smooth`: un desplazamiento
   * animado de una página entera es de las cosas que más molestan a quien pidió
   * menos movimiento, y acá no explica nada — la pantalla ya cambió.
   */
  scrollBehavior(_a, _de, savedPosition) {
    return savedPosition ?? { top: 0, behavior: 'auto' }
  },
})

router.beforeEach(async (to) => {
  navegando.value = true
  const auth = useAuthStore()

  // Rehidrata el perfil una sola vez si hay tokens pero aun no hay usuario.
  if (haySesion() && !auth.usuario) {
    await auth.restaurar()
  }

  const requiereSesion = !to.meta.publica

  if (requiereSesion && !auth.autenticado) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  /**
   * Candado de contraseña temporal. Va antes del chequeo de rol: a alguien que
   * todavía no definió su contraseña no le importa si además es administrador.
   *
   * Espeja lo que el backend ya aplica (`PasswordTemporalFilter`, 403 en todo
   * salvo perfil, cambio de contraseña y cierre de sesión). Acá no es seguridad
   * —eso lo pone el servidor—, es no dejar a nadie mirando pantallas que van a
   * fallar enteras.
   *
   * Las tres condiciones hacen falta: sin excluir la propia ruta habría bucle
   * de redirección, y sin excluir las públicas quedaría atrapado quien quiera
   * volver al login.
   */
  if (auth.usuario?.passwordTemporal && to.name !== 'definir-password' && !to.meta.publica) {
    return { name: 'definir-password' }
  }

  // La otra mitad: sin esto la pantalla queda huérfana y alcanzable a mano
  // cuando ya no aplica.
  if (!auth.usuario?.passwordTemporal && to.name === 'definir-password') {
    return { name: 'dashboard' }
  }

  if (to.meta.soloAdministrador && !auth.esAdministrador) {
    return { name: 'dashboard' }
  }

  // Si ya hay sesion, no tiene sentido ver login/registro.
  if (to.meta.publica && auth.autenticado && (to.name === 'login' || to.name === 'registro')) {
    return { name: 'dashboard' }
  }

  return true
})

router.afterEach((to) => {
  navegando.value = false
  const base = 'SAD-UCB'
  document.title = to.meta.titulo ? `${to.meta.titulo} · ${base}` : base
})

router.onError(() => {
  navegando.value = false
})

export default router
