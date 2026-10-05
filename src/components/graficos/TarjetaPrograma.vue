<script setup lang="ts">
import { computed } from 'vue'
import Card from 'primevue/card'
import BarrasApiladas from '@/components/graficos/BarrasApiladas.vue'
import { useIndiceFases } from '@/composables/useFases'
import { useProcedimientos } from '@/composables/useProgramaAuditoria'
import { useRiesgos } from '@/composables/useRiesgos'
import {
  coberturaDeRiesgos,
  porProcedencia,
  procedimientosPorAsercion,
  SERIE_PROCEDIMIENTOS,
  SERIES_COBERTURA,
  SERIES_PROCEDENCIA,
} from '@/lib/indicadores'

/**
 * El programa de auditoría (5.3) en números (B3, 2026-10-05): qué riesgos de la 4.3 ya tienen un procedimiento que
 * les responda (NIA 330), por ciclo, y cuáles todavía no; cuántos procedimientos prueban cada aserción; y cuántos
 * escribió el equipo frente a cuántos vinieron de la IA. Dice qué le falta al programa, no si alcanza: eso es criterio
 * del auditor. Usa las mismas consultas que la tabla del programa (la caché las comparte).
 */
const props = defineProps<{ faseId: number; proyectoId: number }>()

const procedimientos = useProcedimientos(() => props.faseId)
const indice = useIndiceFases(() => props.proyectoId)
const fase43 = computed(() => indice.data.value?.flatMap((g) => g.fases).find((f) => f.codigo === '4.3')?.id ?? 0)
const riesgos = useRiesgos(fase43)

const lista = computed(() => procedimientos.data.value ?? [])
const cobertura = computed(() => coberturaDeRiesgos(riesgos.data.value ?? [], lista.value))
const porAsercion = computed(() => procedimientosPorAsercion(lista.value))
const procedencia = computed(() => porProcedencia(lista.value, 'Procedimientos'))
</script>

<template>
  <Card v-if="procedimientos.isSuccess.value" data-testid="resumen-programa">
    <template #title><i class="titulo-icono pi pi-chart-bar" aria-hidden="true" />El programa en números</template>
    <template #content>
      <div class="flex flex-col gap-6">
        <section aria-labelledby="titulo-cobertura-riesgos">
          <h3 id="titulo-cobertura-riesgos" class="text-sm font-bold">Riesgos de la 4.3 con respuesta</h3>
          <p class="mb-3 text-xs texto-secundario">
            <template v-if="cobertura.total">
              {{ cobertura.cubiertos }} de {{ cobertura.total }}
              {{ cobertura.total === 1 ? 'riesgo tiene' : 'riesgos tienen' }} al menos un procedimiento.
            </template>
            <template v-else>La 4.3 todavía no tiene riesgos.</template>
          </p>
          <BarrasApiladas
            v-if="cobertura.total"
            titulo="Riesgos con y sin procedimiento, por ciclo"
            :series="SERIES_COBERTURA"
            :filas="cobertura.filas"
            :unidad="['riesgo', 'riesgos']"
            leyenda-completa
          />
          <div v-if="cobertura.sinCubrir.length" class="mt-3">
            <p class="text-xs font-semibold texto-secundario">Sin procedimiento todavía:</p>
            <ul class="mt-1 flex flex-col gap-1 text-sm" data-testid="riesgos-sin-procedimiento">
              <li v-for="r in cobertura.sinCubrir" :key="r.id" class="flex items-start gap-2">
                <i class="pi pi-circle mt-1 text-xs texto-secundario" aria-hidden="true" />
                <span>{{ r.descripcion }}<span v-if="r.cicloNombre" class="texto-secundario"> · {{ r.cicloNombre }}</span></span>
              </li>
            </ul>
          </div>
        </section>

        <div class="grid gap-6 lg:grid-cols-2">
          <section aria-labelledby="titulo-aserciones">
            <h3 id="titulo-aserciones" class="mb-1 text-sm font-bold">Por aserción</h3>
            <p class="mb-3 text-xs texto-secundario">Un procedimiento puede probar más de una.</p>
            <BarrasApiladas
              titulo="Procedimientos por aserción"
              :series="[SERIE_PROCEDIMIENTOS]"
              :filas="porAsercion"
              :unidad="['procedimiento', 'procedimientos']"
              vacio="Todavía no hay procedimientos."
            />
          </section>
          <section aria-labelledby="titulo-procedencia-programa">
            <h3 id="titulo-procedencia-programa" class="mb-3 text-sm font-bold">Del equipo y de la IA</h3>
            <BarrasApiladas
              titulo="Procedimientos del equipo y sugeridos por la IA"
              :series="SERIES_PROCEDENCIA"
              :filas="procedencia"
              :unidad="['procedimiento', 'procedimientos']"
              vacio="Todavía no hay procedimientos."
              leyenda-completa
            />
          </section>
        </div>
      </div>
    </template>
  </Card>
</template>
