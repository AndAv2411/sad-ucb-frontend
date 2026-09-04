<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterView, RouterLink, useRouter } from 'vue-router'
import Menu from 'primevue/menu'
import Button from 'primevue/button'
import Avatar from 'primevue/avatar'
import Drawer from 'primevue/drawer'
import type { MenuItem } from 'primevue/menuitem'
import { useAuthStore } from '@/stores/auth'
import { useTema } from '@/composables/useTema'
import NotificacionesBell from '@/components/NotificacionesBell.vue'

const auth = useAuthStore()
const router = useRouter()
const { tema, alternar } = useTema()

const nav = computed(() => {
  const items = [
    { label: 'Panel', icon: 'pi pi-home', to: { name: 'dashboard' } },
    { label: 'Proyectos', icon: 'pi pi-folder', to: { name: 'proyectos' } },
    { label: 'Diccionario', icon: 'pi pi-book', to: { name: 'diccionario' } },
  ]
  if (auth.esSuperadmin) {
    items.push({ label: 'Usuarios', icon: 'pi pi-users', to: { name: 'usuarios' } })
  }
  return items
})

const drawerAbierto = ref(false)

const menuUsuario = ref<InstanceType<typeof Menu> | null>(null)
const itemsUsuario = ref<MenuItem[]>([
  { label: 'Perfil', icon: 'pi pi-user', command: () => router.push({ name: 'perfil' }) },
  { separator: true },
  {
    label: 'Cerrar sesión',
    icon: 'pi pi-sign-out',
    command: async () => {
      await auth.logout()
      router.push({ name: 'login' })
    },
  },
])

const iniciales = computed(() =>
  (auth.usuario?.nombre ?? '?')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase(),
)

const claseLink =
  'px-3 py-2 rounded-md text-sm text-surface-600 dark:text-surface-300 hover:bg-surface-100 dark:hover:bg-surface-800'
const claseLinkActivo =
  '!text-primary-600 dark:!text-primary-400 bg-surface-100 dark:bg-surface-800'
</script>

<template>
  <div class="min-h-full flex flex-col bg-surface-50 dark:bg-surface-950">
    <header
      class="h-14 flex items-center justify-between px-3 sm:px-4 border-b border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900"
    >
      <div class="flex items-center gap-4">
        <Button
          class="md:hidden"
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
          class="font-bold text-primary-600 dark:text-primary-400"
        >
          SAD-UCB
        </RouterLink>
        <nav class="hidden md:flex items-center gap-1">
          <RouterLink
            v-for="item in nav"
            :key="item.label"
            :to="item.to"
            :class="claseLink"
            :active-class="claseLinkActivo"
          >
            <i :class="item.icon" class="mr-1.5 text-xs" />{{ item.label }}
          </RouterLink>
        </nav>
      </div>

      <div class="flex items-center gap-1 sm:gap-2">
        <NotificacionesBell />
        <Button
          text
          rounded
          severity="secondary"
          :aria-label="tema === 'oscuro' ? 'Modo claro' : 'Modo oscuro'"
          @click="alternar"
        >
          <i :class="tema === 'oscuro' ? 'pi pi-sun' : 'pi pi-moon'" />
        </Button>
        <Button text rounded aria-label="Menú de usuario" @click="menuUsuario?.toggle($event)">
          <Avatar :label="iniciales" shape="circle" />
        </Button>
        <Menu ref="menuUsuario" :model="itemsUsuario" popup />
      </div>
    </header>

    <Drawer v-model:visible="drawerAbierto" header="SAD-UCB" class="!w-64">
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
      <RouterView v-slot="{ Component, route }">
        <Transition name="ruta" mode="out-in">
          <component :is="Component" :key="route.name" />
        </Transition>
      </RouterView>
    </main>
  </div>
</template>
