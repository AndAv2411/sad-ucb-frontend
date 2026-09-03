<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterView, RouterLink, useRouter } from 'vue-router'
import Menu from 'primevue/menu'
import Button from 'primevue/button'
import Avatar from 'primevue/avatar'
import type { MenuItem } from 'primevue/menuitem'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()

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

const menuUsuario = ref<InstanceType<typeof Menu> | null>(null)
const itemsUsuario = ref<MenuItem[]>([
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
</script>

<template>
  <div class="min-h-full flex flex-col bg-surface-50 dark:bg-surface-950">
    <header
      class="h-14 flex items-center justify-between px-4 border-b border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900"
    >
      <div class="flex items-center gap-6">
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
            class="px-3 py-2 rounded-md text-sm text-surface-600 dark:text-surface-300 hover:bg-surface-100 dark:hover:bg-surface-800"
            active-class="!text-primary-600 dark:!text-primary-400 bg-surface-100 dark:bg-surface-800"
          >
            <i :class="item.icon" class="mr-1.5 text-xs" />{{ item.label }}
          </RouterLink>
        </nav>
      </div>

      <div class="flex items-center gap-2">
        <span class="hidden sm:block text-sm text-surface-500">{{ auth.usuario?.nombre }}</span>
        <Button text rounded aria-label="Menú de usuario" @click="menuUsuario?.toggle($event)">
          <Avatar :label="iniciales" shape="circle" />
        </Button>
        <Menu ref="menuUsuario" :model="itemsUsuario" popup />
      </div>
    </header>

    <main class="flex-1 p-4 md:p-6 max-w-7xl w-full mx-auto">
      <RouterView />
    </main>
  </div>
</template>
