<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { prefiereMenosMovimiento } from '@/lib/animacion'
import { celebrarDesde } from '@/lib/celebrar'
import { avanceDeFicha, textoDeAvance, type ApartadoDeFicha, type EstadoApartado } from '@/lib/ficha'

/**
 * El índice de una ficha de texto (2026-10-04): cuántos apartados están completos, en un anillo, y la lista de
 * apartados para ir a cualquiera. En una pantalla ancha va al costado y se queda a la vista al desplazarse; en un
 * celular (`compacto`) es una barra de avance arriba del formulario, sin la lista, que ahí sería otro formulario más
 * que recorrer.
 *
 * Elegir un apartado lo trae a la vista y le da el foco a su campo, así se puede escribir enseguida. `activo` es el
 * apartado donde está el foco ahora, para resaltarlo.
 *
 * **Cuando se marca el último apartado**, sale confeti desde el anillo (`celebrarDesde`): `celebrar` es un contador
 * que sube con cada marca que completa la ficha (`useFichaPorApartados`), así que cargar una ficha ya completa no lo
 * dispara. Solo lo lanza el índice que se ve: en un celular el del costado está oculto, y en una pantalla ancha, la
 * barra.
 */
const props = defineProps<{
  apartados: ApartadoDeFicha[]
  activo?: string | null
  compacto?: boolean
  /** Sube en uno cuando una marca completa la ficha entera. */
  celebrar?: number
}>()

const avance = computed(() => avanceDeFicha(props.apartados))
const texto = computed(() => textoDeAvance(avance.value))
/** El trazo del anillo, sobre un círculo de largo 100 que empieza arriba. */
const trazo = computed(() => `${avance.value.proporcion * 100} 100`)
const lleno = computed(() => avance.value.total > 0 && avance.value.hechos === avance.value.total)

const MARCA: Record<EstadoApartado, string> = {
  pendiente: '(por completar)',
  redactando: '(en redacción)',
  completo: '(completo)',
}

const raiz = ref<HTMLElement | null>(null)
watch(
  () => props.celebrar,
  (ahora, antes) => {
    const visible = raiz.value?.offsetParent != null
    if (ahora && ahora !== antes && visible && !prefiereMenosMovimiento()) void celebrarDesde(raiz.value!)
  },
)

function irA(a: ApartadoDeFicha) {
  const seccion = document.getElementById(a.id)
  if (!seccion) return
  seccion.scrollIntoView({ behavior: prefiereMenosMovimiento() ? 'auto' : 'smooth', block: 'start' })
  const control =
    (a.destino ? document.getElementById(a.destino) : null) ??
    seccion.querySelector<HTMLElement>('textarea:not(:disabled), input:not(:disabled)')
  control?.focus({ preventScroll: true })
}
</script>

<template>
  <div v-if="compacto" ref="raiz" class="indice-compacto" data-testid="avance-ficha">
    <p class="text-sm font-semibold text-surface-900 dark:text-surface-0">{{ texto }}</p>
    <div class="indice-segmentos" aria-hidden="true">
      <span
        v-for="a in apartados"
        :key="a.id"
        class="indice-segmento"
        :class="`segmento-${a.estado}`"
      />
    </div>
  </div>

  <nav v-else class="indice-ficha" aria-label="Apartados de la ficha" data-testid="indice-ficha">
    <div class="flex items-center gap-3">
      <div ref="raiz" class="relative size-14 shrink-0" :class="{ 'anillo-lleno': lleno }">
        <svg viewBox="0 0 36 36" class="size-full -rotate-90" aria-hidden="true">
          <circle cx="18" cy="18" r="15.9155" class="anillo-fondo" fill="none" stroke-width="3.6" />
          <!-- Sin ninguno hecho no se dibuja: con la punta redonda, un trazo de largo cero deja un punto. -->
          <circle
            v-if="avance.hechos"
            cx="18"
            cy="18"
            r="15.9155"
            class="indice-anillo"
            fill="none"
            stroke-width="3.6"
            stroke-linecap="round"
            :stroke-dasharray="trazo"
          />
        </svg>
        <span
          class="absolute inset-0 flex items-center justify-center text-sm font-extrabold tabular-nums text-surface-900 dark:text-surface-0"
          aria-hidden="true"
        >
          <i v-if="lleno" class="pi pi-check indice-anillo-listo" />
          <template v-else>{{ avance.hechos }}/{{ avance.total }}</template>
        </span>
      </div>
      <div class="min-w-0">
        <p class="text-sm font-semibold leading-snug text-surface-900 dark:text-surface-0">{{ texto }}</p>
        <p class="mt-0.5 text-xs texto-secundario">Elige uno para ir a escribirlo.</p>
      </div>
    </div>

    <ol class="mt-3 flex flex-col gap-0.5">
      <li v-for="a in apartados" :key="a.id">
        <button
          type="button"
          class="indice-item"
          :class="[`indice-${a.estado}`, { 'indice-activo': a.id === activo }]"
          :aria-current="a.id === activo ? 'true' : undefined"
          @click="irA(a)"
        >
          <span class="indice-marca" aria-hidden="true">
            <i
              :class="
                a.estado === 'completo' ? 'pi pi-check' : a.estado === 'redactando' ? 'pi pi-pencil' : a.icono
              "
            />
          </span>
          <span class="min-w-0 flex-1">{{ a.titulo }}</span>
          <span class="sr-only">{{ MARCA[a.estado] }}</span>
        </button>
      </li>
    </ol>
  </nav>
</template>
