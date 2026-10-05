<script setup lang="ts">
import { onMounted, watch } from 'vue'
import { RouterView, useRouter } from 'vue-router'
import Toast from 'primevue/toast'
import ConfirmDialog from 'primevue/confirmdialog'
import { useToast } from 'primevue/usetoast'
import { registrarToast } from '@/lib/toast'
import { useAuthStore } from '@/stores/auth'
import TopProgressBar from '@/components/TopProgressBar.vue'

// Expone el Toast a interceptores / stores / guards (ver lib/toast.ts).
onMounted(() => registrarToast(useToast()))

// Redirige a login cuando el refresh falla de forma irrecuperable.
const auth = useAuthStore()
const router = useRouter()
watch(
  () => auth.sesionExpiro,
  (expiro) => {
    if (!expiro) return
    auth.reconocerExpiracion()
    if (!router.currentRoute.value.meta.publica) {
      router.push({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } })
    }
  },
)
</script>

<template>
  <TopProgressBar />
  <RouterView />
  <Toast position="top-right" />
  <!--
    Ancho fijo en computador (pedido del autor, 2026-10-02): sin él, un mensaje largo estiraba el «¿Seguro que quieres…?»
    hasta los bordes de la pantalla y había que recorrer la línea entera con la vista. En un celular, casi todo el ancho,
    como se veía antes.
  -->
  <ConfirmDialog :style="{ width: '30rem' }" :breakpoints="{ '640px': '94vw' }" />
</template>
