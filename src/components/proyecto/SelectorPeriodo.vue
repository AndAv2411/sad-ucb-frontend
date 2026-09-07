<script setup lang="ts">
import { computed } from 'vue'
import Select from 'primevue/select'
import { aniosDisponibles, partirPeriodo, periodoActual, unirPeriodo } from '@/lib/periodo'

/**
 * Elige el período académico de un proyecto (`"2026-2"`).
 *
 * Son **dos selectores en vez de un campo de texto** a propósito: el backend
 * valida el formato con un `@Pattern` y rechaza todo lo demás —incluido un
 * espacio al final—, así que escribirlo a mano sería regalarle al usuario un
 * 400 evitable. Eligiendo año y semestre no hay forma de producir un valor
 * inválido.
 *
 * Tampoco se ofrece la lista de períodos ya existentes: al empezar una cohorte
 * nueva, esa lista todavía no la contiene, que es justo cuando hace falta.
 */
const modelo = defineModel<string>({ required: true })

defineProps<{ invalid?: boolean }>()

const ANIOS = aniosDisponibles().map((a) => ({ valor: a, etiqueta: String(a) }))
const SEMESTRES = [
  { valor: 1 as const, etiqueta: 'I semestre' },
  { valor: 2 as const, etiqueta: 'II semestre' },
]

// Si el valor recibido no es canónico (un proyecto viejo), se cae al período en
// curso en vez de dejar los selectores vacíos.
const partes = computed(() => partirPeriodo(modelo.value) ?? partirPeriodo(periodoActual())!)

const anio = computed({
  get: () => partes.value.anio,
  set: (v: number) => {
    modelo.value = unirPeriodo({ ...partes.value, anio: v })
  },
})

const semestre = computed({
  get: () => partes.value.semestre,
  set: (v: 1 | 2) => {
    modelo.value = unirPeriodo({ ...partes.value, semestre: v })
  },
})
</script>

<template>
  <div class="flex gap-3">
    <Select
      input-id="periodoAnio"
      v-model="anio"
      :options="ANIOS"
      option-label="etiqueta"
      option-value="valor"
      class="w-32"
      :invalid="invalid"
      aria-label="Año del período"
    />
    <Select
      input-id="periodoSemestre"
      v-model="semestre"
      :options="SEMESTRES"
      option-label="etiqueta"
      option-value="valor"
      class="flex-1"
      :invalid="invalid"
      aria-label="Semestre del período"
    />
  </div>
</template>
