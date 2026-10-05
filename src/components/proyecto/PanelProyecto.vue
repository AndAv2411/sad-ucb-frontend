<script setup lang="ts">
import { computed } from 'vue'
import { useQueries } from '@tanstack/vue-query'
import Card from 'primevue/card'
import BarrasApiladas from '@/components/graficos/BarrasApiladas.vue'
import { getFase, type FaseIndice, type FaseResumen } from '@/api/fases'
import { CLAVE_FASES } from '@/composables/useFases'
import { useHallazgos } from '@/composables/useHallazgos'
import type { Miembro } from '@/api/proyectos'
import {
  aportePorMiembro,
  atributosDeHallazgos,
  avancePorFasePadre,
  firmasPendientes,
  SERIES_APORTE,
  SERIES_ATRIBUTO,
  SERIES_ESTADO_FASE,
} from '@/lib/indicadores'
import { inicialesDe } from '@/lib/notificaciones'
import { ETIQUETA_ROL_PROYECTO } from '@/types/domain'

/**
 * El panel del proyecto (B3 del Dr. Mendoza, 2026-10-05; indicadores elegidos por el autor): el avance de cada fase,
 * un tramo por estado de sus sub-fases, y **las firmas que faltan**: cuántas sub-fases esperan elaborarse, revisarse o
 * aprobarse, y quién del equipo puede destrabar cada una. Con las tres firmas, saber a quién le toca es lo que más se
 * pregunta en una revisión.
 */
const props = defineProps<{ proyectoId: number; indice: FaseIndice[]; miembros: Miembro[] }>()

const fases = computed(() => props.indice.flatMap((g) => g.fases))
const avance = computed(() => avancePorFasePadre(props.indice))
const firmas = computed(() => firmasPendientes(fases.value, props.miembros))

const PASOS = computed(() => [
  {
    clave: 'elaborar',
    titulo: 'por elaborar',
    quien: 'Cualquiera del equipo',
    icono: 'pi pi-pencil',
    fases: firmas.value.porElaborar,
  },
  {
    clave: 'revisar',
    titulo: 'por revisar',
    quien: 'Gerente, supervisor o socio',
    icono: 'pi pi-eye',
    fases: firmas.value.porRevisar,
  },
  {
    clave: 'aprobar',
    titulo: 'por aprobar',
    quien: 'El socio',
    icono: 'pi pi-verified',
    fases: firmas.value.porAprobar,
  },
])

const enlace = (f: FaseResumen) => ({ name: 'fase', params: { id: props.proyectoId, faseId: f.id } })

/*
 * El aporte de cada miembro (2026-10-05, pedido del autor): las firmas vigentes de cada sub-fase salen de
 * `GET /fases/{id}`, el mismo que usa la pantalla de la fase (misma clave de caché), así que no hizo falta tocar el
 * backend. Se cuenta cuando llegaron todas, para no mostrar un aporte a medias.
 */
const detalles = useQueries({
  queries: computed(() =>
    fases.value.map((f) => ({ queryKey: [...CLAVE_FASES, f.id], queryFn: () => getFase(f.id) })),
  ),
})
const hallazgos = useHallazgos(() => props.proyectoId)
const firmasListas = computed(() => detalles.value.length > 0 && detalles.value.every((d) => d.isSuccess))
const aporte = computed(() =>
  firmasListas.value && hallazgos.data.value
    ? aportePorMiembro(
        detalles.value.map((d) => d.data!),
        props.miembros,
        hallazgos.data.value,
      )
    : [],
)
const atributos = computed(() => atributosDeHallazgos(hallazgos.data.value ?? []))
</script>

<template>
  <Card data-testid="panel-proyecto">
    <template #title><i class="titulo-icono pi pi-chart-pie" aria-hidden="true" />Panel del proyecto</template>
    <template #content>
      <div class="flex flex-col gap-7">
        <section aria-labelledby="titulo-avance-fases">
          <h3 id="titulo-avance-fases" class="mb-3 text-sm font-bold">Avance por fase</h3>
          <BarrasApiladas
            titulo="Sub-fases de cada fase, por estado"
            :series="SERIES_ESTADO_FASE"
            :filas="avance"
            :unidad="['sub-fase', 'sub-fases']"
          />
        </section>

        <section aria-labelledby="titulo-firmas">
          <h3 id="titulo-firmas" class="mb-3 text-sm font-bold">Firmas pendientes</h3>
          <div class="grid gap-3 sm:grid-cols-3">
            <div v-for="p in PASOS" :key="p.clave" class="paso-firma" :class="`paso-${p.clave}`">
              <p class="flex items-baseline gap-2">
                <span class="paso-firma-cifra">{{ p.fases.length }}</span>
                <span class="text-sm font-semibold">{{ p.titulo }}</span>
              </p>
              <p class="text-xs texto-secundario">
                <i :class="p.icono" class="mr-1" aria-hidden="true" />{{ p.quien }}
              </p>
              <ul v-if="p.fases.length" class="mt-2 flex flex-wrap gap-1.5" :aria-label="`Sub-fases ${p.titulo}`">
                <li v-for="f in p.fases" :key="f.id">
                  <RouterLink :to="enlace(f)" class="paso-firma-fase" :title="f.nombre">{{ f.codigo }}</RouterLink>
                </li>
              </ul>
            </div>
          </div>

          <h4 class="mt-5 mb-2 text-xs font-semibold uppercase tracking-wide texto-secundario">
            Quién puede destrabar
          </h4>
          <p v-if="!firmas.personas.length" class="text-sm texto-secundario">
            Nadie del equipo tiene firmas de revisión o aprobación esperándolo.
          </p>
          <ul v-else class="flex flex-col gap-2" data-testid="firmas-por-persona">
            <li v-for="persona in firmas.personas" :key="persona.usuarioId" class="flex items-center gap-3">
              <span class="avatar-integrante avatar-chico" aria-hidden="true">{{ inicialesDe(persona.nombre) }}</span>
              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm font-semibold">{{ persona.nombre }}</span>
                <span class="block text-xs texto-secundario">{{ ETIQUETA_ROL_PROYECTO[persona.rol] }}</span>
              </span>
              <span class="flex shrink-0 flex-wrap justify-end gap-1.5">
                <span v-if="persona.revisar" class="firma-pendiente firma-revisar">{{ persona.revisar }} por revisar</span>
                <span v-if="persona.aprobar" class="firma-pendiente firma-aprobar">{{ persona.aprobar }} por aprobar</span>
              </span>
            </li>
          </ul>
        </section>

        <section aria-labelledby="titulo-aporte">
          <h3 id="titulo-aporte" class="text-sm font-bold">Aporte de cada miembro</h3>
          <p class="mb-3 text-xs texto-secundario">
            Cada rol aporta distinto: elabora cualquiera del equipo, revisan gerente, supervisor y socio, y aprueba el
            socio. Por eso no hay un puntaje ni un orden de mejor a peor: se ve qué hizo cada uno. Cuentan las firmas
            vigentes y los hallazgos registrados.
          </p>
          <p v-if="!aporte.length" class="text-sm texto-secundario">Calculando el aporte…</p>
          <BarrasApiladas
            v-else
            titulo="Aporte de cada miembro: firmas y hallazgos"
            :series="SERIES_APORTE"
            :filas="aporte"
            :unidad="['aporte', 'aportes']"
            vacio="Todavía nadie firmó ni registró hallazgos."
            data-testid="aporte-miembros"
          />
        </section>

        <section v-if="hallazgos.data.value?.length" aria-labelledby="titulo-atributos">
          <h3 id="titulo-atributos" class="text-sm font-bold">Hallazgos: qué tienen escrito</h3>
          <p class="mb-3 text-xs texto-secundario">
            En cuántos de los {{ hallazgos.data.value.length }} hallazgos está escrito cada atributo.
          </p>
          <BarrasApiladas
            titulo="Atributos escritos en los hallazgos"
            :series="SERIES_ATRIBUTO"
            :filas="atributos"
            :unidad="['hallazgo', 'hallazgos']"
            porcentaje
            leyenda-completa
          />
        </section>
      </div>
    </template>
  </Card>
</template>
