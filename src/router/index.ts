import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { haySesion } from '@/api/session'

declare module 'vue-router' {
  interface RouteMeta {
    /** true si la ruta requiere sesion iniciada (default). */
    publica?: boolean
    /** true si la ruta es solo para SUPERADMIN. */
    soloSuperadmin?: boolean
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
        path: 'proyectos/:id',
        name: 'proyecto-detalle',
        component: () => import('@/views/proyectos/ProyectoDetalleView.vue'),
        props: true,
        meta: { titulo: 'Proyecto' },
      },
      {
        path: 'usuarios',
        name: 'usuarios',
        component: () => import('@/views/usuarios/UsuariosListView.vue'),
        meta: { titulo: 'Usuarios', soloSuperadmin: true },
      },
      {
        path: 'diccionario',
        name: 'diccionario',
        component: () => import('@/views/diccionario/DiccionarioView.vue'),
        meta: { titulo: 'Diccionario' },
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
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()

  // Rehidrata el perfil una sola vez si hay tokens pero aun no hay usuario.
  if (haySesion() && !auth.usuario) {
    await auth.restaurar()
  }

  const requiereSesion = !to.meta.publica

  if (requiereSesion && !auth.autenticado) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  if (to.meta.soloSuperadmin && !auth.esSuperadmin) {
    return { name: 'dashboard' }
  }

  // Si ya hay sesion, no tiene sentido ver login/registro.
  if (to.meta.publica && auth.autenticado && (to.name === 'login' || to.name === 'registro')) {
    return { name: 'dashboard' }
  }

  return true
})

router.afterEach((to) => {
  const base = 'SAD-UCB'
  document.title = to.meta.titulo ? `${to.meta.titulo} · ${base}` : base
})

export default router
