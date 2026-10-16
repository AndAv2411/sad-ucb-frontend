<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterView, RouterLink, useRouter } from 'vue-router'
import Menu from 'primevue/menu'
import Button from 'primevue/button'
import Avatar from 'primevue/avatar'
import Drawer from 'primevue/drawer'
import Tag from 'primevue/tag'
import type { MenuItem } from 'primevue/menuitem'
import { useConfirm } from 'primevue/useconfirm'
import { useAuthStore } from '@/stores/auth'
import { useTema } from '@/composables/useTema'
import NotificacionesBell from '@/components/NotificacionesBell.vue'
import AvisoPasswordGoogle from '@/components/perfil/AvisoPasswordGoogle.vue'
import MarcaSad from '@/components/MarcaSad.vue'
import BusquedaRapida from '@/components/BusquedaRapida.vue'

const auth = useAuthStore()
const router = useRouter()
const confirm = useConfirm()
const { tema, alternar } = useTema()

const nav = computed(() => {
  const items = [
    { label: 'Panel', icon: 'pi pi-home', to: { name: 'dashboard' } },
    { label: 'Proyectos', icon: 'pi pi-folder', to: { name: 'proyectos' } },
    { label: 'Diccionario', icon: 'pi pi-book', to: { name: 'diccionario' } },
  ]
  if (auth.esAdministrador) {
    items.push({ label: 'Usuarios', icon: 'pi pi-users', to: { name: 'usuarios' } })
    items.push({ label: 'Bitácora', icon: 'pi pi-history', to: { name: 'auditoria' } })
    items.push({ label: 'Preguntas', icon: 'pi pi-list-check', to: { name: 'banco-preguntas' } })
    items.push({ label: 'Sistema', icon: 'pi pi-server', to: { name: 'sistema' } })
  }
  return items
})

/**
 * Con el menú del administrador (seis ítems, desde el banco de preguntas del 2026-10-08) la cabecera no entra entre
 * una tableta y 1280 px: los ítems se montaban sobre el buscador. Ahí van solo los íconos, con el nombre en un tooltip
 * y en `aria-label`. El menú de los demás (tres ítems) no cambia.
 */
const compacta = computed(() => nav.value.length > 3)
const consultaXl = window.matchMedia?.('(min-width: 1280px)')
const anchaXl = ref(consultaXl?.matches ?? true)
const alCambiarAncho = (e: MediaQueryListEvent) => (anchaXl.value = e.matches)
onMounted(() => consultaXl?.addEventListener?.('change', alCambiarAncho))
onBeforeUnmount(() => consultaXl?.removeEventListener?.('change', alCambiarAncho))
const soloIconos = computed(() => compacta.value && !anchaXl.value)

const drawerAbierto = ref(false)

/** Búsqueda rápida (2026-10-02): Ctrl+K, o ⌘K en Mac, desde cualquier pantalla. */
const busquedaAbierta = ref(false)
function alPulsarTecla(evento: KeyboardEvent) {
  if ((evento.ctrlKey || evento.metaKey) && !evento.altKey && evento.key.toLowerCase() === 'k') {
    evento.preventDefault()
    busquedaAbierta.value = !busquedaAbierta.value
  }
}
onMounted(() => document.addEventListener('keydown', alPulsarTecla))
onBeforeUnmount(() => document.removeEventListener('keydown', alPulsarTecla))

/**
 * Cerrar sesión pide confirmación: es fácil apuntarle sin querer al estar
 * pegado a "Perfil", y en medio de una fase a medio llenar se pierde lo que no
 * se haya guardado.
 */
function confirmarCierreSesion() {
  confirm.require({
    header: 'Cerrar sesión',
    message: '¿Seguro que quieres salir? Se perderá cualquier cambio sin guardar.',
    icon: 'pi pi-sign-out',
    acceptLabel: 'Cerrar sesión',
    rejectLabel: 'Cancelar',
    rejectProps: { text: true, severity: 'secondary' },
    accept: async () => {
      await auth.logout()
      router.push({ name: 'login' })
    },
  })
}

const menuUsuario = ref<InstanceType<typeof Menu> | null>(null)
const itemsUsuario = ref<MenuItem[]>([
  { label: 'Perfil', icon: 'pi pi-user', command: () => router.push({ name: 'perfil' }) },
  { separator: true },
  { label: 'Cerrar sesión', icon: 'pi pi-sign-out', command: confirmarCierreSesion },
])

const iniciales = computed(() =>
  (auth.usuario?.nombre ?? '?')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase(),
)

/** Enlaces del menú lateral (celular): van sobre la superficie del Drawer. */
const claseLink =
  'px-3 py-2 rounded-md text-sm text-surface-600 dark:text-surface-300 transition-colors duration-150 hover:bg-surface-100 dark:hover:bg-surface-800'
const claseLinkActivo =
  '!text-primary-600 dark:!text-primary-400 bg-surface-100 dark:bg-surface-800'

/**
 * Enlaces del encabezado (2026-09-28): van sobre la barra azul institucional,
 * así que en blanco. El inactivo en blanco al 80 % queda en 5,8:1 sobre el azul
 * 700; el activo se marca con fondo y peso, no con amarillo, que ya está en la
 * franja de abajo —dos acentos amarillos juntos competirían entre sí.
 */
const claseLinkCabecera =
  'px-3 py-2 rounded-md text-sm text-white/80 transition-colors duration-150 hover:bg-white/10 hover:text-white'
const claseLinkCabeceraActivo = '!text-white bg-white/15 font-medium'

/** Botones de ícono sobre la barra azul: el gris de `severity="secondary"` no se leería. */
const claseBotonCabecera = '!text-white/90 hover:!bg-white/10 hover:!text-white'
</script>

<template>
  <!-- `fondo-app` y `barra-app` son del estilo «Marcado» (assets/estilo-marca.css). -->
  <div class="min-h-full flex flex-col fondo-app">
    <!--
      La barra azul con la franja amarilla es la firma visual de la UCB: el azul
      541 de la marca (primary-700) y, en oscuro, el tono más profundo de la
      misma rampa, para que la barra no encandile sobre el resto de la pantalla.
    -->
    <header
      class="h-14 flex items-center justify-between px-3 sm:px-4 border-b-[3px] border-amarillo-400 barra-app relative z-10"
    >
      <div class="flex min-w-0 items-center gap-2 sm:gap-4">
        <Button
          class="md:hidden"
          :class="claseBotonCabecera"
          text
          rounded
          severity="secondary"
          aria-label="Menú"
          @click="drawerAbierto = true"
        >
          <i class="pi pi-bars" />
        </Button>
        <RouterLink
          :to="{ name: 'dashboard' }"
          class="flex items-center gap-2 font-bold tracking-wide text-white"
        >
          <!-- La marca (2026-10-02). El texto va en su propio <span>: suelto, el flex separaría «SAD-» de «UCB». -->
          <MarcaSad class="size-7" />
          <span class="whitespace-nowrap">SAD-<span class="text-amarillo-400">UCB</span></span>
        </RouterLink>
        <nav class="hidden md:flex items-center gap-1">
          <RouterLink
            v-for="item in nav"
            :key="item.label"
            v-tooltip.bottom="{ value: item.label, disabled: !soloIconos }"
            :to="item.to"
            :class="claseLinkCabecera"
            :active-class="claseLinkCabeceraActivo"
            :aria-label="soloIconos ? item.label : undefined"
          >
            <i :class="[item.icon, compacta ? 'text-sm xl:mr-1.5 xl:text-xs' : 'mr-1.5 text-xs']" />
            <span :class="{ 'hidden xl:inline': compacta }">{{ item.label }}</span>
          </RouterLink>
        </nav>
      </div>

      <div class="flex shrink-0 items-center gap-0.5 sm:gap-2">
        <!-- En pantallas anchas, un campo de mentira que dice el atajo; en un celular, solo la lupa. -->
        <button
          type="button"
          class="hidden lg:flex items-center gap-2 rounded-lg bg-white/10 px-3 py-1.5 text-sm text-white/85 ring-1 ring-white/15 transition-colors duration-150 hover:bg-white/15 hover:text-white"
          aria-label="Búsqueda rápida (Ctrl+K)"
          data-testid="abrir-busqueda"
          @click="busquedaAbierta = true"
        >
          <i class="pi pi-search text-xs" aria-hidden="true" />
          <span class="mr-4">Buscar…</span>
          <kbd class="tecla tecla-oscura">Ctrl K</kbd>
        </button>
        <Button
          class="lg:hidden"
          :class="claseBotonCabecera"
          text
          rounded
          severity="secondary"
          aria-label="Búsqueda rápida"
          @click="busquedaAbierta = true"
        >
          <i class="pi pi-search" />
        </Button>
        <NotificacionesBell :class="claseBotonCabecera" />
        <Button
          :class="claseBotonCabecera"
          text
          rounded
          severity="secondary"
          :aria-label="tema === 'oscuro' ? 'Modo claro' : 'Modo oscuro'"
          @click="alternar"
        >
          <i :class="tema === 'oscuro' ? 'pi pi-sun' : 'pi pi-moon'" />
        </Button>
        <Button
          :class="claseBotonCabecera"
          text
          rounded
          aria-label="Menú de usuario"
          @click="menuUsuario?.toggle($event)"
        >
          <!-- Amarillo con las iniciales en azul: 5,5:1, y el único otro acento de la barra. -->
          <Avatar
            :label="iniciales"
            shape="circle"
            class="!bg-amarillo-400 !text-primary-800 font-semibold ring-2 ring-white/25"
          />
        </Button>
        <Menu ref="menuUsuario" :model="itemsUsuario" popup class="!min-w-60">
          <!-- Quién está conectado, sin tener que entrar al perfil. Importa
               porque el sistema se usa con varias cuentas (operativo/revisor) y
               es fácil perder de vista con cuál se está trabajando. -->
          <template #start>
            <div class="px-3 py-2.5 border-b border-surface-200 dark:border-surface-800">
              <p class="text-sm font-medium text-surface-900 dark:text-surface-0 truncate">
                {{ auth.usuario?.nombre ?? 'Sin sesión' }}
              </p>
              <p class="text-xs texto-secundario truncate">{{ auth.usuario?.email }}</p>
              <Tag
                v-if="auth.esAdministrador"
                value="Administrador"
                severity="info"
                class="mt-2 text-xs"
              />
            </div>
          </template>
        </Menu>
      </div>
    </header>

    <BusquedaRapida v-model:visible="busquedaAbierta" />

    <Drawer v-model:visible="drawerAbierto" class="!w-64">
      <template #header>
        <span class="flex items-center gap-2 font-bold tracking-wide text-primary-800 dark:text-surface-0">
          <MarcaSad solida class="size-7" />SAD-UCB
        </span>
      </template>
      <nav class="flex flex-col gap-1">
        <RouterLink
          v-for="item in nav"
          :key="item.label"
          :to="item.to"
          :class="claseLink"
          :active-class="claseLinkActivo"
          @click="drawerAbierto = false"
        >
          <i :class="item.icon" class="mr-2" />{{ item.label }}
        </RouterLink>
      </nav>
    </Drawer>

    <main class="flex-1 p-4 md:p-6 max-w-7xl w-full mx-auto">
      <!-- Fuera de la transición de rutas: es de la cuenta, no de la pantalla, y no tiene que parpadear al navegar. -->
      <AvisoPasswordGoogle />
      <!--
        El <div> intermedio NO es decorativo: `mode="out-in"` necesita un único
        elemento raíz para saber cuándo terminó la animación de salida y recién
        ahí montar la entrante. Las vistas devuelven varias raíces (PageHeader +
        contenido), y con un fragment la salida nunca "termina": el área de
        contenido quedaba vacía para siempre. Envolver garantiza ese único
        elemento sin obligar a cada vista a tener una sola raíz.
      -->
      <!--
        La clave es `route.path` y no `route.name`: dos sub-fases distintas son
        la **misma** ruta con nombre (`fase`, con otro `faseId`), así que con el
        nombre el `<div>` no se recreaba y el contenido se sustituía en seco. Se
        nota al saltar de una fase a otra desde una notificación.

        `path` y no `fullPath` a propósito: `fullPath` incluye los parámetros de
        consulta, así que el día que una vista sincronice sus filtros con la URL
        se remontaría entera en cada tecla.
      -->
      <RouterView v-slot="{ Component, route }">
        <Transition name="ruta" mode="out-in">
          <div :key="route.path">
            <component :is="Component" />
          </div>
        </Transition>
      </RouterView>
    </main>

    <!-- Pie discreto (2026-10-02): de quién es el sistema. Fuera de <main>, que es solo el contenido. -->
    <footer
      class="mt-6 border-t border-surface-200 py-4 px-4 text-center text-xs texto-secundario dark:border-surface-800"
    >
      <span class="font-semibold text-primary-800 dark:text-primary-200">SAD-UCB</span>
      · Sistema de Auditoría Digital · Universidad Católica Boliviana «San Pablo»
    </footer>
  </div>
</template>
