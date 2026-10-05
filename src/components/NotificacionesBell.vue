<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import OverlayBadge from 'primevue/overlaybadge'
import { useAlLlegarNotificacion, useContadorNoLeidas } from '@/composables/useNotificaciones'

const route = useRoute()
const router = useRouter()
const noLeidas = useContadorNoLeidas()

/** La campana se sacude una vez cuando llega una notificación nueva (2026-10-02). */
const sonando = ref(false)
useAlLlegarNotificacion(() => {
  sonando.value = true
})

/**
 * La campana abre y cierra las notificaciones, como un panel: estando ya en la
 * página, volver a pulsarla **devuelve a donde estabas** (pedido del usuario,
 * 2026-09-16: desde un proyecto, abrir y cerrar la campana mandaba al panel
 * principal y había que volver a buscar el proyecto).
 *
 * Antes iba siempre al panel por un motivo que sigue siendo cierto: a
 * notificaciones también se llega por URL directa, y ahí un "atrás" a ciegas
 * sacaría de la aplicación. Por eso se mira `history.state.back`, que el router
 * solo llena cuando la página anterior es **de esta aplicación**: con eso se
 * vuelve atrás, y sin eso se va al panel como antes.
 *
 * Se usa `router.back()` y no un `push` a esa ruta: así cerrar la campana deshace
 * la apertura en el historial, y el botón "atrás" del navegador no rebota entre
 * las dos páginas.
 */
const enNotificaciones = computed(() => route.name === 'notificaciones')

function alternar() {
  if (!enNotificaciones.value) {
    router.push({ name: 'notificaciones' })
    return
  }
  const anterior = router.options.history.state.back
  if (typeof anterior === 'string' && !anterior.startsWith('/auth')) router.back()
  else router.push({ name: 'dashboard' })
}
</script>

<template>
  <!--
    `overflow-visible` no es decorativo: el botón es `rounded`, o sea
    `border-radius: 50%`, y PrimeVue le pone `overflow: hidden`. La combinación
    recorta contra el **círculo**, no contra el cuadrado — y la insignia vive en
    la esquina superior derecha, que es justo la parte del cuadrado que queda
    fuera del círculo. Medido: la esquina de la insignia cae a 25,6 px del
    centro, con un radio de 21 px. Por eso se veía mordida aunque, en rigor, no
    se sale del botón.

    Se puede quitar sin miedo porque ese `overflow: hidden` está para contener
    la onda del ripple, y el ripple está desactivado en esta aplicación.
  -->
  <Button
    text
    rounded
    severity="secondary"
    :aria-label="enNotificaciones ? 'Cerrar notificaciones' : 'Notificaciones'"
    class="overflow-visible"
    @click="alternar"
  >
    <!--
      El contador se desvanece en vez de desaparecer de golpe.

      La campana está siempre en pantalla, así que leer la última notificación
      hace cambiar algo del encabezado sin que el usuario esté mirando ahí. Con
      un fundido corto el cambio se percibe por el rabillo del ojo; sin él, el
      número simplemente ya no está y no queda claro si se leyó o si algo falló.

      Son dos elementos distintos —`OverlayBadge` envuelve el icono, y sin
      contador el icono va suelto— así que hace falta `mode="out-in"`: sin eso
      los dos conviven un instante y se ve la campana duplicada.
    -->
    <Transition name="aparecer" mode="out-in">
      <!--
        `flex` sobre el `OverlayBadge`: por defecto es un bloque, y como su hijo
        es un elemento en línea, su alto lo marcaba la línea de texto (24 px)
        en vez del icono (16 px). El sobrante iba abajo, así que la campana
        quedaba 2 px por encima del centro del botón. Con `flex` el contenedor
        se ajusta al icono y el botón lo centra.
      -->
      <OverlayBadge
        v-if="noLeidas > 0"
        :value="noLeidas > 99 ? '99+' : String(noLeidas)"
        severity="danger"
        class="flex"
      >
        <i
          class="pi pi-bell"
          :class="{ 'campana-sonando': sonando }"
          data-testid="campana"
          @animationend="sonando = false"
        />
      </OverlayBadge>
      <i v-else class="pi pi-bell" data-testid="campana" />
    </Transition>
  </Button>
</template>
