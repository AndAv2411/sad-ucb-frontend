<script setup lang="ts">
import { computed } from 'vue'
import CambiarPassword from '@/components/perfil/CambiarPassword.vue'
import DefinirPasswordGoogle from '@/components/perfil/DefinirPasswordGoogle.vue'
import Card from 'primevue/card'
import Tag from 'primevue/tag'
import PageHeader from '@/components/PageHeader.vue'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()

/** Cómo entra la cuenta: con contraseña, con Google o con las dos (V40). */
const formasDeEntrar = computed(() => {
  const u = auth.usuario
  if (!u) return ''
  if (u.tienePassword && u.vinculadoConGoogle) return 'Contraseña y Google'
  return u.vinculadoConGoogle ? 'Google' : 'Contraseña'
})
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

        <dt class="text-surface-600 dark:text-surface-400">Entras con</dt>
        <dd class="font-medium" data-testid="formas-de-entrar">{{ formasDeEntrar }}</dd>

        <dt class="text-surface-600 dark:text-surface-400">Estado</dt>
        <dd>
          <Tag
            :value="auth.usuario.activo ? 'Activo' : 'Inactivo'"
            :severity="auth.usuario.activo ? 'success' : 'danger'"
          />
        </dd>
      </dl>

      <p
        v-if="!auth.usuario.tienePassword"
        class="mt-6 text-xs text-surface-600 dark:text-surface-400"
      >
        Entras solo con Google. Si un día no puedes usar esa cuenta, pídele a un administrador que
        te genere una contraseña temporal — al entrar con ella elegirás una propia.
      </p>
      <p v-else class="mt-6 text-xs text-surface-600 dark:text-surface-400">
        <template v-if="auth.usuario.vinculadoConGoogle">
          Si olvidas tu contraseña, puedes seguir entrando con Google.
        </template>
        No hay recuperación automática de contraseña: el sistema no envía correos. Si la olvidas,
        pídele a un administrador que te la restablezca — te dará una temporal y al entrar
        elegirás una nueva.
      </p>
    </template>
  </Card>

  <DefinirPasswordGoogle v-if="auth.usuario?.tienePassword === false" />
  <CambiarPassword v-else />
</template>
