import { definePreset } from '@primeuix/themes'
import Aura from '@primeuix/themes/aura'

/**
 * Preset de PrimeVue para SAD-UCB, con la paleta institucional de la
 * Universidad Católica Boliviana "San Pablo" (2026-09-28).
 *
 * **De dónde salen los colores.** Del *Manual de Identidad Corporativa* de la
 * UCB (p. 16), paleta primaria:
 *
 *   Azul      PANTONE 541   pantalla #005289  (el valor que da el manual)
 *   Celeste   PANTONE 312   pantalla #00A9CE  (equivalencia estándar del Pantone)
 *   Amarillo  PANTONE 116   pantalla #FFCD00  (ídem; coincide con su CMYK 0/20/100/0)
 *   Gris      Cool Gray 11  pantalla #4C4C4C  (el valor que da el manual)
 *
 * El manual repite "#005289" como valor de pantalla de los tres primeros
 * colores —un error de edición—, por eso el celeste y el amarillo salen de su
 * Pantone. El **dorado** de la marca queda fuera a propósito: el manual prohíbe
 * imitarlo "con combinaciones RGB o efectos de computadora".
 *
 * **Cómo se usan (teoría del color).**
 *
 * - **Una sola rampa de azules hecha con los dos azules oficiales**: los tonos
 *   claros tienden al celeste 312 y los oscuros al azul 541, con el **#005289
 *   exacto en el 700**. En modo claro, lo primario es ese 700 (el azul de la
 *   marca); en oscuro, el 400, casi el celeste, que resalta sobre el fondo
 *   marino. Las dos son colores de la universidad, y como son análogos se leen
 *   como la misma familia.
 * - **El amarillo es el acento, no el color de trabajo** (regla 60-30-10: 60 %
 *   neutros, 30 % azul, 10 % amarillo). Azul y amarillo son casi
 *   complementarios, y esa oposición es lo que hace llamativa la interfaz; por
 *   eso mismo, usado en exceso, cansa. Va en el encabezado, el avatar y el
 *   detalle de los títulos; nunca en botones ni en estados. Se define en
 *   `main.css` (`--color-amarillo-*`), porque ningún componente de PrimeVue lo
 *   necesita.
 * - **Los neutros son grises fríos teñidos del azul institucional**, coherentes
 *   con el Cool Gray del manual. En oscuro terminan en un marino profundo.
 * - **Las advertencias pasan de amarillo a naranja** (ver `message`): con el
 *   amarillo como color de marca, un aviso amarillo se confundiría con ella.
 *
 * Todas las combinaciones de texto que la app usa pasan WCAG AA (4,5:1): el
 * blanco sobre el botón primario queda en 8,2:1 y el texto secundario en 7,0:1.
 *
 * El modo oscuro se activa con la clase `.app-dark` (ver `useTema` y `main.ts`).
 */

/** Rampa de azules UCB: celeste 312 en los claros, azul 541 (#005289) en el 700. */
const AZUL_UCB = {
  50: '#E8F6FB',
  100: '#C8EBF6',
  200: '#94D8EE',
  300: '#56C1E3',
  400: '#1EABD4',
  500: '#008DBE',
  600: '#006DA3',
  700: '#005289',
  800: '#054470',
  900: '#08395D',
  950: '#062539',
}

/** Grises fríos teñidos del azul institucional. El 950 es el fondo del modo oscuro. */
const NEUTRO_UCB = {
  0: '#FFFFFF',
  50: '#F4F7FA',
  100: '#E7EDF3',
  200: '#D3DCE5',
  300: '#B3C1CE',
  400: '#8A9BAD',
  500: '#657789',
  600: '#4B5B6C',
  700: '#374656',
  800: '#1E2C3A',
  900: '#0F1C29',
  950: '#07121C',
}

/** Advertencia en naranja, para no confundirla con el amarillo de la marca. */
const avisoNaranja = (claro: boolean) =>
  claro
    ? {
        background: 'color-mix(in srgb, {orange.50}, transparent 5%)',
        borderColor: '{orange.200}',
        color: '{orange.700}',
        shadow: '0px 4px 8px 0px color-mix(in srgb, {orange.500}, transparent 96%)',
        outlined: { color: '{orange.700}', borderColor: '{orange.700}' },
        simple: { color: '{orange.700}' },
      }
    : {
        background: 'color-mix(in srgb, {orange.500}, transparent 84%)',
        borderColor: 'color-mix(in srgb, {orange.700}, transparent 64%)',
        color: '{orange.400}',
        shadow: '0px 4px 8px 0px color-mix(in srgb, {orange.500}, transparent 96%)',
        outlined: { color: '{orange.400}', borderColor: '{orange.400}' },
        simple: { color: '{orange.400}' },
      }

export const SadUcbPreset = definePreset(Aura, {
  semantic: {
    primary: AZUL_UCB,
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
          // El azul de la marca, exacto.
          color: '{primary.700}',
          contrastColor: '#ffffff',
          hoverColor: '{primary.800}',
          activeColor: '{primary.900}',
        },
        highlight: {
          background: '{primary.50}',
          focusBackground: '{primary.100}',
          color: '{primary.700}',
          focusColor: '{primary.800}',
        },
        surface: NEUTRO_UCB,
      },
      dark: {
        primary: {
          // Casi el celeste 312: sobre marino, el azul 541 no se distinguiría.
          color: '{primary.400}',
          contrastColor: '{surface.950}',
          hoverColor: '{primary.300}',
          activeColor: '{primary.200}',
        },
        highlight: {
          background: 'color-mix(in srgb, {primary.400}, transparent 84%)',
          focusBackground: 'color-mix(in srgb, {primary.400}, transparent 76%)',
          color: 'rgba(255,255,255,0.87)',
          focusColor: 'rgba(255,255,255,0.87)',
        },
        surface: NEUTRO_UCB,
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
            // "Revisado" (V37): el celeste de Aura con blanco encima no llegaba a 4,5:1.
            info: {
              background: '{sky.700}',
              hoverBackground: '{sky.800}',
              activeBackground: '{sky.900}',
              borderColor: '{sky.700}',
              hoverBorderColor: '{sky.800}',
              activeBorderColor: '{sky.900}',
            },
          },
          // Con la paleta UCB (2026-09-28) el fondo de la página es el gris 50, no blanco, y ahí el gris 500 de
          // los botones secundarios ("Volver al proyecto", "Cancelar") y el rojo 600 quedaban en 4,29:1.
          text: {
            secondary: { color: '{surface.600}' },
            danger: { color: '{red.700}' },
            warn: { color: '{orange.700}' },
          },
          outlined: {
            secondary: { color: '{surface.600}' },
            danger: { color: '{red.700}' },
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
          warn: avisoNaranja(true),
        },
        // En oscuro el fondo del aviso es el propio color al 16 % sobre la
        // tarjeta, así que el texto necesita un escalón más claro. Solo el
        // informativo lo necesitaba (3,95:1); los demás ya pasaban.
        dark: { info: { color: '{blue.400}' }, warn: avisoNaranja(false) },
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
