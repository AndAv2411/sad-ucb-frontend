<script setup lang="ts">
/**
 * Lo que se ve cuando todavía no hay nada que ver.
 *
 * Existe por la misma razón que `ErrorDeCarga.vue`: hasta ahora la aplicación
 * resolvía esto de **dos maneras distintas**. Los listados de proyectos y
 * usuarios mostraban icono + frase + botón para empezar; todo el resto —las
 * listas hijas de las sub-fases, las evidencias, el diccionario, el estado
 * vacío por defecto de `QueryState`— resolvía con un `<p>` suelto de una línea.
 *
 * Un estado vacío no es un hueco: es el momento en que la pantalla tiene que
 * explicar qué va ahí y cómo se llena. Por eso el `detalle` no es decorativo y
 * el slot por defecto está pensado para la acción que saca al usuario de ahí.
 *
 * El icono va con `aria-hidden`: no aporta nada que el título no diga, y un
 * lector de pantalla no debería anunciar "icono de carpeta" antes del texto.
 */
defineProps<{
  /** Clase de PrimeIcons, por ejemplo `pi pi-folder-open`. */
  icono: string
  /** Qué falta, en una frase. */
  titulo: string
  /** Cómo se llena, opcional. */
  detalle?: string
  /**
   * Versión reducida, para los huecos **dentro** de un formulario o una
   * tarjeta, donde un estado vacío a tamaño completo desequilibraría el bloque.
   */
  compacto?: boolean
  /**
   * Recuadro punteado alrededor. Se usa cuando el estado vacío **es** la
   * pantalla (los listados de proyectos y usuarios): el marco delimita el sitio
   * donde va a aparecer el contenido. Dentro de una tarjeta sobra, porque la
   * tarjeta ya pone el borde.
   */
  enmarcado?: boolean
}>()
</script>

<template>
  <div
    class="flex flex-col items-center text-center"
    :class="[
      compacto ? 'py-5' : 'py-12',
      enmarcado
        ? 'rounded-lg border border-dashed border-surface-300 dark:border-surface-700'
        : '',
    ]"
  >
    <i
      :class="[icono, compacto ? 'text-xl' : 'text-3xl', 'text-surface-600 dark:text-surface-400']"
      aria-hidden="true"
    />
    <p
      class="mt-2 font-medium text-surface-900 dark:text-surface-0"
      :class="compacto ? 'text-sm' : 'text-base'"
    >
      {{ titulo }}
    </p>
    <p v-if="detalle" class="mt-1 max-w-sm text-sm text-surface-600 dark:text-surface-400">
      {{ detalle }}
    </p>
    <!-- La acción que saca al usuario del estado vacío, si la hay. -->
    <div v-if="$slots.default" :class="compacto ? 'mt-3' : 'mt-4'">
      <slot />
    </div>
  </div>
</template>
