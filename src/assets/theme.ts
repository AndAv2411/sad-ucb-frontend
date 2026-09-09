import { definePreset } from '@primeuix/themes'
import Aura from '@primeuix/themes/aura'

/**
 * Preset de PrimeVue para SAD-UCB.
 *
 * Parte de Aura y ajusta:
 * - Color primario: azul institucional (familia del `#1656c9` de los mockups).
 * - Superficies: `slate` (neutro frío, se lee "profesional" / software de gestión).
 * - Radios y foco un poco más contenidos, densidad de formulario cómoda.
 *
 * El modo oscuro se activa con la clase `.app-dark` (ver `useTema` y `main.ts`).
 */
export const SadUcbPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '{blue.50}',
      100: '{blue.100}',
      200: '{blue.200}',
      300: '{blue.300}',
      400: '{blue.400}',
      500: '{blue.500}',
      600: '{blue.600}',
      700: '{blue.700}',
      800: '{blue.800}',
      900: '{blue.900}',
      950: '{blue.950}',
    },
    focusRing: {
      width: '2px',
      style: 'solid',
      color: '{primary.color}',
      offset: '2px',
    },
    borderRadius: {
      xs: '3px',
      sm: '5px',
      md: '7px',
      lg: '9px',
      xl: '13px',
    },
    colorScheme: {
      light: {
        primary: {
          color: '{primary.600}',
          contrastColor: '#ffffff',
          hoverColor: '{primary.700}',
          activeColor: '{primary.800}',
        },
        highlight: {
          background: '{primary.50}',
          focusBackground: '{primary.100}',
          color: '{primary.700}',
          focusColor: '{primary.800}',
        },
        surface: {
          0: '#ffffff',
          50: '{slate.50}',
          100: '{slate.100}',
          200: '{slate.200}',
          300: '{slate.300}',
          400: '{slate.400}',
          500: '{slate.500}',
          600: '{slate.600}',
          700: '{slate.700}',
          800: '{slate.800}',
          900: '{slate.900}',
          950: '{slate.950}',
        },
      },
      dark: {
        primary: {
          color: '{primary.400}',
          contrastColor: '{slate.950}',
          hoverColor: '{primary.300}',
          activeColor: '{primary.200}',
        },
        highlight: {
          background: 'color-mix(in srgb, {primary.400}, transparent 84%)',
          focusBackground: 'color-mix(in srgb, {primary.400}, transparent 76%)',
          color: 'rgba(255,255,255,0.87)',
          focusColor: 'rgba(255,255,255,0.87)',
        },
        surface: {
          0: '#ffffff',
          50: '{slate.50}',
          100: '{slate.100}',
          200: '{slate.200}',
          300: '{slate.300}',
          400: '{slate.400}',
          500: '{slate.500}',
          600: '{slate.600}',
          700: '{slate.700}',
          800: '{slate.800}',
          900: '{slate.900}',
          950: '{slate.950}',
        },
      },
    },
  },

  /**
   * Correcciones de contraste sobre los valores por defecto de Aura.
   *
   * Aura pinta varias severidades con el escalón **500** de la paleta, y ese
   * escalón no llega al mínimo de 4,5:1 que pide WCAG AA para texto normal.
   * Medido sobre blanco (o con blanco encima):
   *
   *   verde 500 → 2,28:1    600 → 3,30:1    **700 → 5,02:1**
   *   rojo  500 → 3,76:1    **600 → 4,83:1**
   *
   * El peor era el botón **"Aprobar"**, a 2,28:1: la acción principal del
   * revisor, y de las menos legibles de la aplicación. Se corrigen solo las
   * combinaciones que fallan; el resto de Aura queda como viene.
   *
   * En oscuro no hace falta: ahí Aura usa los escalones 400/300 sobre fondos
   * oscuros, que ya pasan holgados.
   */
  components: {
    badge: {
      colorScheme: {
        light: {
          // Es el contador de notificaciones sin leer: está siempre en pantalla.
          danger: { background: '{red.600}', color: '{surface.0}' },
        },
      },
    },
    button: {
      colorScheme: {
        light: {
          root: {
            success: {
              background: '{green.700}',
              hoverBackground: '{green.800}',
              activeBackground: '{green.900}',
              borderColor: '{green.700}',
              hoverBorderColor: '{green.800}',
              activeBorderColor: '{green.900}',
            },
          },
          text: { danger: { color: '{red.600}' }, warn: { color: '{orange.700}' } },
          outlined: {
            danger: { color: '{red.600}' },
            // "Observar" es el otro botón del revisor; con naranja 500 sobre
            // blanco quedaba en 2,80:1.
            warn: { color: '{orange.700}' },
          },
        },
      },
    },
    message: {
      colorScheme: {
        light: {
          // Los avisos de fase aprobada / observada: el color del texto iba un
          // escalón demasiado claro para el fondo teñido que llevan detrás.
          success: { color: '{green.700}' },
          warn: { color: '{yellow.700}' },
        },
        // En oscuro el fondo del aviso es el propio color al 16 % sobre la
        // tarjeta, así que el texto necesita un escalón más claro. Solo el
        // informativo lo necesitaba (3,95:1); los demás ya pasaban.
        dark: { info: { color: '{blue.400}' } },
      },
    },
    togglebutton: {
      colorScheme: {
        // El filtro del diccionario: la opción **no** seleccionada quedaba en
        // 4,34:1, y es justo la que hay que poder leer para elegirla.
        light: { root: { color: '{surface.600}' } },
      },
    },
  },
})
