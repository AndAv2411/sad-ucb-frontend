<script setup lang="ts">
import CambiarPassword from '@/components/perfil/CambiarPassword.vue'
import Card from 'primevue/card'
import Tag from 'primevue/tag'
import PageHeader from '@/components/PageHeader.vue'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
</script>

<template>
  <PageHeader titulo="Perfil" />

  <Card v-if="auth.usuario" class="max-w-lg">
    <template #content>
      <dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
        <dt class="text-surface-600 dark:text-surface-400">Nombre</dt>
        <dd class="font-medium">{{ auth.usuario.nombre }}</dd>

        <dt class="text-surface-600 dark:text-surface-400">Correo</dt>
        <dd class="font-medium">{{ auth.usuario.email }}</dd>

        <dt class="text-surface-600 dark:text-surface-400">Rol de sistema</dt>
        <dd>
          <Tag
            :value="auth.usuario.rolSistema"
            :severity="auth.esAdministrador ? 'warn' : 'secondary'"
          />
        </dd>

        <dt class="text-surface-600 dark:text-surface-400">Estado</dt>
        <dd>
          <Tag
            :value="auth.usuario.activo ? 'Activo' : 'Inactivo'"
            :severity="auth.usuario.activo ? 'success' : 'danger'"
          />
        </dd>
      </dl>

      <p class="mt-6 text-xs text-surface-600 dark:text-surface-400">
        No hay recuperación automática de contraseña: el sistema no envía correos. Si la olvidas,
        pídele a un administrador que te la restablezca — te dará una temporal y al entrar
        elegirás una nueva.
      </p>
    </template>
  </Card>

  <CambiarPassword />
</template>
