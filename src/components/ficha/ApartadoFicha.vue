<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import Button from 'primevue/button'
import type { MarcaApartado } from '@/api/apartados'
import { prefiereMenosMovimiento } from '@/lib/animacion'
import { formatearFechaHora } from '@/lib/fecha'
import type { EstadoApartado } from '@/lib/ficha'

/**
 * Un apartado de las fichas de texto de las fases 1 y 2 (2026-10-04, pedido del autor: «que se vean más llamativas»).
 *
 * Antes cada campo era una etiqueta, un cuadro de texto y una ayuda debajo, todos iguales y uno tras otro: el Dr.
 * Mendoza las vio «muy planas». Ahora cada uno es un recuadro con su ícono, su título y su estado («Por completar»,
 * «En redacción», «Completo»: ver `lib/ficha`); la ayuda va **antes** del cuadro, como la consigna que es. El recuadro
 * se enciende al entrar (el filo en amarillo, como «acá estás» en el resto de la app) y el ícono se rellena cuando el
 * apartado está completo.
 *
 * **Completo lo marca una persona**, con el botón del pie (pedido del autor: deducirlo dejaba borradores como
 * terminados). El pie dice quién lo marcó y cuándo; si el contenido cambió desde entonces, lo avisa y ofrece marcarlo
 * de nuevo; y deja reabrirlo. Al marcarlo lo celebra: chispas que salen del ícono, un destello alrededor del recuadro
 * y la marca de «Completo» que se dibuja. Dura 600 ms, la misma excepción documentada al techo de 300 ms que el
 * confeti de aprobar (`lib/celebrar`): responde a un clic, se retira sola y no aparece con `prefers-reduced-motion`.
 *
 * Con `para`, el título es el `<label>` de ese control; sin él, es un encabezado que nombra la sección (para los
 * apartados que son una lista o varios campos). Sin `estado` (la 2.2) no hay estado ni pie.
 */
const props = withDefaults(
  defineProps<{
    id: string
    icono: string
    titulo: string
    /** El `id` del control que el título rotula. */
    para?: string
    ayuda?: string
    estado?: EstadoApartado
    /** Estaba marcado como completo y el contenido cambió desde entonces. */
    cambiado?: boolean
    marca?: MarcaApartado | null
    /** El foco está adentro: «En redacción» lleva tres puntos que se mueven. */
    escribiendo?: boolean
    /** Se puede marcar y reabrir (no en una sub-fase revisada o aprobada, ni para quien solo mira). */
    editable?: boolean
    alMarcar?: () => Promise<boolean>
    alReabrir?: () => Promise<boolean>
    /** El apartado principal de la ficha (el objetivo principal de 2.1): un poco más de presencia. */
    destacado?: boolean
  }>(),
  {
    para: undefined,
    ayuda: undefined,
    estado: undefined,
    marca: null,
    alMarcar: undefined,
    alReabrir: undefined,
  },
)

const idTitulo = computed(() => `${props.id}-titulo`)

const ROTULO: Record<EstadoApartado, string> = {
  pendiente: 'Por completar',
  redactando: 'En redacción',
  completo: 'Completo',
}

const quien = computed(() => props.marca?.marcadoPorNombre ?? 'alguien del equipo')
/** El pie: la firma de quien lo marcó, el aviso de que cambió, y los botones. */
const conPie = computed(
  () =>
    props.estado === 'completo' ||
    (props.estado === 'redactando' && (props.editable || props.cambiado)),
)

/** Las chispas, repartidas en círculo: el ángulo de cada una. */
const CHISPAS = [0, 45, 90, 135, 180, 225, 270, 315]
const DURACION_CELEBRACION = 600

const celebrando = ref(false)
const trabajando = ref(false)
let temporizador: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(temporizador))

function celebrar() {
  if (prefiereMenosMovimiento()) return
  clearTimeout(temporizador)
  celebrando.value = true
  temporizador = setTimeout(() => (celebrando.value = false), DURACION_CELEBRACION)
}

async function marcar() {
  if (!props.alMarcar || trabajando.value) return
  trabajando.value = true
  try {
    if (await props.alMarcar()) celebrar()
  } finally {
    trabajando.value = false
  }
}

async function reabrir() {
  if (!props.alReabrir || trabajando.value) return
  trabajando.value = true
  try {
    await props.alReabrir()
  } finally {
    trabajando.value = false
  }
}
</script>

<template>
  <section
    :id="id"
    class="apartado-ficha"
    :class="{
      'apartado-completo': estado === 'completo',
      'apartado-redactando': estado === 'redactando',
      'apartado-sin-estado': estado === undefined,
      'apartado-destacado': destacado,
      'apartado-celebra': celebrando,
    }"
    :aria-labelledby="para ? undefined : idTitulo"
  >
    <header class="apartado-cabecera">
      <span class="apartado-icono" aria-hidden="true">
        <i :class="icono" />
        <span v-if="celebrando" class="apartado-chispas">
          <span
            v-for="angulo in CHISPAS"
            :key="angulo"
            class="chispa"
            :style="{ '--angulo': `${angulo}deg` }"
          />
        </span>
      </span>
      <div class="apartado-texto">
        <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <label v-if="para" :for="para" class="apartado-titulo">{{ titulo }}</label>
          <h3 v-else :id="idTitulo" class="apartado-titulo">{{ titulo }}</h3>
          <span v-if="estado" class="apartado-estado" :class="`estado-${estado}`">
            <svg v-if="estado === 'completo'" class="marca-completo" viewBox="0 0 12 12" aria-hidden="true">
              <path d="M2.5 6.4 4.9 8.8 9.6 3.6" />
            </svg>
            <span v-else-if="estado === 'redactando' && escribiendo" class="puntos-redactando" aria-hidden="true">
              <span /><span /><span />
            </span>
            <i v-else :class="estado === 'redactando' ? 'pi pi-pen-to-square' : 'pi pi-pencil'" aria-hidden="true" />
            {{ ROTULO[estado] }}
          </span>
        </div>
        <p v-if="ayuda || $slots.ayuda" class="apartado-ayuda texto-secundario">
          <slot name="ayuda">{{ ayuda }}</slot>
        </p>
      </div>
      <div v-if="$slots.acciones" class="apartado-acciones">
        <slot name="acciones" />
      </div>
    </header>

    <div class="apartado-cuerpo">
      <slot />

      <footer v-if="conPie" class="apartado-pie" :class="{ 'pie-cambiado': cambiado }">
        <p class="apartado-firma">
          <template v-if="estado === 'completo' && marca">
            <i class="pi pi-verified" aria-hidden="true" />
            <span>
              Marcado completo por <strong>{{ quien }}</strong> · {{ formatearFechaHora(marca.marcadoEn) }}
            </span>
          </template>
          <template v-else-if="cambiado">
            <i class="pi pi-exclamation-circle" aria-hidden="true" />
            <span>Cambió desde que {{ quien }} lo marcó completo.</span>
          </template>
        </p>
        <template v-if="editable">
          <Button
            v-if="estado === 'redactando'"
            type="button"
            :label="cambiado ? 'Marcar de nuevo' : 'Marcar como completo'"
            :aria-label="`${cambiado ? 'Marcar de nuevo' : 'Marcar'} «${titulo}» como completo`"
            icon="pi pi-check"
            size="small"
            severity="success"
            :loading="trabajando"
            data-testid="marcar-completo"
            @click="marcar"
          />
          <Button
            v-else-if="estado === 'completo'"
            type="button"
            label="Reabrir"
            :aria-label="`Reabrir «${titulo}»`"
            icon="pi pi-undo"
            size="small"
            text
            severity="secondary"
            :loading="trabajando"
            data-testid="reabrir-apartado"
            @click="reabrir"
          />
        </template>
      </footer>
    </div>
  </section>
</template>
