import '@fontsource-variable/inter'
import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { VueQueryPlugin } from '@tanstack/vue-query'
import PrimeVue from 'primevue/config'
import ToastService from 'primevue/toastservice'
import ConfirmationService from 'primevue/confirmationservice'
import Tooltip from 'primevue/tooltip'

import App from './App.vue'
import router from './router'
import { SadUcbPreset } from '@/assets/theme'
import { vueQueryOptions } from '@/lib/query'
import { aplicarTemaGuardado } from '@/composables/useTema'
import { instalarEscapeEnDialogos } from '@/lib/escapeEnDialogos'
import { instalarContadorEnTextareas } from '@/lib/contadorTextareas'
import { instalarSinAutocompletado } from '@/lib/sinAutocompletado'
import { instalarReporteDeErrores } from '@/lib/reporteErrores'

aplicarTemaGuardado()
instalarEscapeEnDialogos()
instalarContadorEnTextareas()
instalarSinAutocompletado()

const app = createApp(App)
// Los errores del navegador van a «Estado del sistema» (V66); solo con sesión, sin repetirse y con tope.
instalarReporteDeErrores(app)

app.use(createPinia())
app.use(router)
app.use(VueQueryPlugin, vueQueryOptions)
app.use(PrimeVue, {
  theme: {
    preset: SadUcbPreset,
    options: {
      darkModeSelector: '.app-dark',
      cssLayer: {
        name: 'primevue',
        order: 'tailwind-base, primevue, tailwind-utilities',
      },
    },
  },
  locale: {
    // Locale base en español para los componentes de PrimeVue.
    accept: 'Aceptar',
    reject: 'Rechazar',
    choose: 'Elegir',
    upload: 'Subir',
    cancel: 'Cancelar',
    dayNames: ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'],
    dayNamesShort: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'],
    dayNamesMin: ['D', 'L', 'M', 'X', 'J', 'V', 'S'],
    monthNames: [
      'Enero',
      'Febrero',
      'Marzo',
      'Abril',
      'Mayo',
      'Junio',
      'Julio',
      'Agosto',
      'Septiembre',
      'Octubre',
      'Noviembre',
      'Diciembre',
    ],
    monthNamesShort: [
      'Ene',
      'Feb',
      'Mar',
      'Abr',
      'May',
      'Jun',
      'Jul',
      'Ago',
      'Sep',
      'Oct',
      'Nov',
      'Dic',
    ],
    today: 'Hoy',
    clear: 'Limpiar',
    emptyMessage: 'Sin resultados',
    emptySearchMessage: 'Sin resultados',
    // Los del campo de contraseña: con la barra de fortaleza apagada no se ven, pero el lector de pantalla anunciaba
    // «Enter a password» (visto al relevar el Perfil para el manual, 2026-10-17).
    passwordPrompt: 'Escribe una contraseña',
    weak: 'Débil',
    medium: 'Media',
    strong: 'Fuerte',
    /**
     * Textos que **solo lee un lector de pantalla**. PrimeVue los trae en
     * inglés y no se ven en la interfaz, así que pasan desapercibidos: el botón
     * de cerrar de todos los diálogos se anunciaba como "Close" en una
     * aplicación entera en español.
     *
     * Se traducen los de los componentes que esta aplicación usa de verdad
     * —diálogo, paginador de tablas, calendario y selectores—, no la lista
     * completa de PrimeVue.
     */
    aria: {
      close: 'Cerrar',
      previous: 'Anterior',
      next: 'Siguiente',
      navigation: 'Navegación',
      trueLabel: 'Sí',
      falseLabel: 'No',
      nullLabel: 'Sin seleccionar',
      selectAll: 'Seleccionar todo',
      unselectAll: 'Quitar la selección',
      pageLabel: 'Página {page}',
      firstPageLabel: 'Primera página',
      lastPageLabel: 'Última página',
      nextPageLabel: 'Página siguiente',
      prevPageLabel: 'Página anterior',
      rowsPerPageLabel: 'Filas por página',
      jumpToPageDropdownLabel: 'Ir a la página',
      jumpToPageInputLabel: 'Ir a la página',
      selectRow: 'Fila seleccionada',
      unselectRow: 'Fila sin seleccionar',
      expandRow: 'Fila desplegada',
      collapseRow: 'Fila plegada',
      showFilterMenu: 'Mostrar el menú de filtros',
      hideFilterMenu: 'Ocultar el menú de filtros',
      scrollTop: 'Ir arriba',
    },
  },
})
app.use(ToastService)
app.use(ConfirmationService)
app.directive('tooltip', Tooltip)

app.mount('#app')
