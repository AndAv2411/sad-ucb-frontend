<script setup lang="ts">
import { computed } from 'vue'
import CambiarPassword from '@/components/perfil/CambiarPassword.vue'
import DefinirPasswordGoogle from '@/components/perfil/DefinirPasswordGoogle.vue'
import Card from 'primevue/card'
import Tag from 'primevue/tag'
import PageHeader from '@/components/PageHeader.vue'
import { useAuthStore } from '@/stores/auth'
import { inicialesDe } from '@/lib/notificaciones'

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
      <!--
        Quién es, arriba y en grande (2026-10-02): las iniciales en el mismo círculo amarillo del menú de arriba, el
        nombre y el correo. Antes eran dos renglones más de la lista de datos.
      -->
      <div class="mb-5 flex items-center gap-4 border-b border-surface-200 pb-5 dark:border-surface-800">
        <span
          class="grid size-16 shrink-0 place-items-center rounded-full bg-amarillo-400 text-xl font-extrabold text-primary-800 ring-4 ring-amarillo-100 dark:ring-amarillo-400/20"
          aria-hidden="true"
        >
          {{ inicialesDe(auth.usuario.nombre) }}
        </span>
        <div class="min-w-0">
          <p class="break-words text-lg font-bold text-surface-900 dark:text-surface-0">
            {{ auth.usuario.nombre }}
          </p>
          <p class="break-all text-sm texto-secundario">{{ auth.usuario.email }}</p>
        </div>
      </div>

      <dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
        <dt class="texto-secundario">Rol de sistema</dt>
        <dd>
          <Tag
            :value="auth.esAdministrador ? 'Administrador' : 'Usuario'"
            :severity="auth.esAdministrador ? 'warn' : 'secondary'"
          />
        </dd>

        <dt class="texto-secundario">Entras con</dt>
        <dd class="font-medium" data-testid="formas-de-entrar">{{ formasDeEntrar }}</dd>

        <dt class="texto-secundario">Estado</dt>
        <dd>
          <Tag
            :value="auth.usuario.activo ? 'Activo' : 'Inactivo'"
            :severity="auth.usuario.activo ? 'success' : 'danger'"
          />
        </dd>
      </dl>

      <p
        v-if="!auth.usuario.tienePassword"
        class="mt-6 text-xs texto-secundario"
      >
        Entras solo con Google. Si un día no puedes usar esa cuenta, pídele a un administrador que
        te genere una contraseña temporal — al entrar con ella elegirás una propia.
      </p>
      <p v-else class="mt-6 text-xs texto-secundario">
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
