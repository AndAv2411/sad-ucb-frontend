<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRouter } from 'vue-router'
import { useConfirm } from 'primevue/useconfirm'
import Button from 'primevue/button'
import Message from 'primevue/message'
import ProgressSpinner from 'primevue/progressspinner'
import PageHeader from '@/components/PageHeader.vue'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EncabezadoFase from '@/components/fase/EncabezadoFase.vue'
import EntornoExternoForm from '@/components/fase/EntornoExternoForm.vue'
import NaturalezaEntidadForm from '@/components/fase/NaturalezaEntidadForm.vue'
import AlcanceObjetivoForm from '@/components/fase/AlcanceObjetivoForm.vue'
import TiempoRecursoForm from '@/components/fase/TiempoRecursoForm.vue'
import MaterialidadForm from '@/components/fase/MaterialidadForm.vue'
import MuestreoPanel from '@/components/fase/MuestreoPanel.vue'
import MpaPanel from '@/components/fase/MpaPanel.vue'
import NavegacionFases from '@/components/fase/NavegacionFases.vue'
import BarraCambiosSinGuardar from '@/components/fase/BarraCambiosSinGuardar.vue'
import MatrizRiesgos from '@/components/fase/MatrizRiesgos.vue'
import FactoresFraude from '@/components/fase/FactoresFraude.vue'
import AsuntosClave from '@/components/fase/AsuntosClave.vue'
import ProgramaAuditoria from '@/components/fase/ProgramaAuditoria.vue'
import MapaCalorRiesgos from '@/components/fase/MapaCalorRiesgos.vue'
import SubidaEvidencias from '@/components/fase/SubidaEvidencias.vue'
import TarjetaRiesgos from '@/components/graficos/TarjetaRiesgos.vue'
import TarjetaPrograma from '@/components/graficos/TarjetaPrograma.vue'
import EvidenciasPorCiclo from '@/components/fase/EvidenciasPorCiclo.vue'
import NotasSubfase from '@/components/fase/NotasSubfase.vue'
import { useFase } from '@/composables/useFases'
import { useEvidencias } from '@/composables/useEvidencias'
import { useLlenado, usePreguntasCuestionario } from '@/composables/usePreguntasCuestionario'
import { bloqueosDeFirma } from '@/lib/cuestionario'
import { bloqueosDeFirmaFlujogramas } from '@/lib/flujogramas'
import { useFlujogramas } from '@/composables/useFlujogramas'
import { proveerFormulariosDeFase } from '@/composables/useCambiosSinGuardar'
import { useRolEnProyecto } from '@/composables/useProyectos'
import { usePermisos } from '@/composables/usePermisos'
import { avisoArchivosBloqueados, contenidoBloqueado, contenidoDe } from '@/lib/fases'
import { confirmacionPrepararMpa } from '@/lib/mpa'
import { FASES_PADRE } from '@/types/domain'

/**
 * Pantalla de una sub-fase. El encabezado Preparado/Revisado es igual para las
 * 12; lo que cambia debajo es el contenido, que se resuelve por `codigo` a
 * través de `lib/fases`. Las sub-fases sin pantalla construida todavía muestran
 * el encabezado (que sí funciona) y un aviso, en vez de romperse.
 */
const props = defineProps<{ id: string; faseId: string }>()

const router = useRouter()
const proyectoId = computed(() => Number(props.id))
const faseId = computed(() => Number(props.faseId))

const fase = useFase(faseId)
const { rol } = useRolEnProyecto(proyectoId)

const contenido = computed(() => contenidoDe(fase.data.value?.codigo))
const permisos = usePermisos(rol)
/**
 * El contenido se edita solo si la fase lo permite **y** quien mira es del
 * equipo. Dos motivos distintos para lo mismo:
 *
 * - con la fase APROBADO el backend responde 409 a todo cambio;
 * - un ADMINISTRADOR que no es miembro entra a mirar, y el backend le responde
 *   403 a cualquier escritura (ver `usePermisos`). El aviso que lo explica lo
 *   pone `EncabezadoFase`.
 */
const bloqueado = computed(
  () =>
    contenidoBloqueado(fase.data.value?.estado ?? null) ||
    permisos.soloLecturaPorAdministracion.value,
)
/** Por qué no se tocan los archivos, en palabras; al administrador que solo mira se lo explica el encabezado. */
const avisoBloqueo = computed(() =>
  avisoArchivosBloqueados(fase.data.value?.estado ?? null, permisos.soloLecturaPorAdministracion.value),
)

/**
 * En la 5.2, preparar bloquea el MPA: el encabezado lo confirma nombrando las
 * versiones que se entregan. Es la misma query que lista `MpaPanel`, así que no
 * pide nada de más; en el resto de sub-fases no se pide.
 */
/**
 * Cambios sin guardar (`useCambiosSinGuardar`): los formularios de abajo se
 * registran acá. Con eso se guarda lo pendiente antes de preparar y se avisa
 * antes de irse de la página, dentro de la aplicación o cerrando la pestaña.
 */
const formularios = proveerFormulariosDeFase()
const confirm = useConfirm()

function confirmarSalida(): Promise<boolean> {
  return new Promise((resolver) => {
    confirm.require({
      header: 'Cambios sin guardar',
      message: 'Tienes cambios sin guardar en esta sub-fase. Si sales ahora, se pierden.',
      icon: 'pi pi-exclamation-triangle',
      acceptProps: { label: 'Salir sin guardar', severity: 'danger', outlined: true },
      rejectProps: { label: 'Seguir editando' },
      accept: () => resolver(true),
      reject: () => resolver(false),
      // Cerrar con la X o con Escape cuenta como quedarse.
      onHide: () => resolver(false),
    })
  })
}

const antesDeSalir = () => (formularios.hayCambios() ? confirmarSalida() : true)
onBeforeRouteLeave(antesDeSalir)
// Pasar de una sub-fase a otra reutiliza esta misma vista: no dispara el "leave".
onBeforeRouteUpdate(antesDeSalir)

/**
 * Recargar o cerrar la pestaña no pasa por el router. El navegador solo deja
 * mostrar su propio aviso genérico, sin texto a medida.
 */
function alCerrarPestana(evento: BeforeUnloadEvent) {
  if (!formularios.hayCambios()) return
  evento.preventDefault()
  evento.returnValue = ''
}
onMounted(() => window.addEventListener('beforeunload', alCerrarPestana))
onBeforeUnmount(() => window.removeEventListener('beforeunload', alCerrarPestana))

/** Solo 3.1 y 3.2 organizan sus archivos por ciclo; el resto usa la subida simple. */
const contextoPorCiclo = computed(() =>
  contenido.value.conCiclo && contenido.value.evidencia
    ? (contenido.value.evidencia as 'CUESTIONARIO_CI' | 'FLUJOGRAMA')
    : null,
)

const esMpa = computed(() => contenido.value.formulario === 'mpa')
const versionesMpa = useEvidencias(proyectoId, () => 'MPA_FINAL' as const, faseId, undefined, esMpa)
const confirmacionPreparar = computed(() =>
  esMpa.value
    ? confirmacionPrepararMpa((versionesMpa.data.value ?? []).map((v) => v.nombreArchivo))
    : null,
)

/**
 * En la 3.1, las preguntas del cuestionario sin resolver bloquean firmas (B4, backend V48): el encabezado deshabilita el
 * botón y dice por qué. Es la misma query que lista `EvidenciasPorCiclo`; en el resto de sub-fases no se pide. Con el
 * llenado (V62), también las aprobadas sin responder.
 */
const esCuestionario = computed(() => fase.data.value?.codigo === '3.1')
const preguntas = usePreguntasCuestionario(faseId, esCuestionario)
const llenado = useLlenado(faseId, esCuestionario)
const respondidas = computed(() =>
  llenado.data.value ? new Set(llenado.data.value.respuestas.map((r) => r.preguntaId)) : undefined,
)
/** En la 3.2, el flujograma de cada ciclo (V63, P8): la misma query que la revisión de `EvidenciasPorCiclo`. */
const esFlujogramas = computed(() => fase.data.value?.codigo === '3.2')
const flujogramas = useFlujogramas(faseId, esFlujogramas)
const bloqueosFirma = computed(() => {
  if (esCuestionario.value) return bloqueosDeFirma(preguntas.data.value ?? [], respondidas.value)
  if (esFlujogramas.value) return bloqueosDeFirmaFlujogramas(flujogramas.data.value ?? [])
  return null
})

const subtitulo = computed(() => {
  const padre = fase.data.value?.fasePadre
  return padre ? `${padre}. ${FASES_PADRE[padre] ?? ''}` : undefined
})
</script>

<template>
  <div v-if="fase.isPending.value" class="flex justify-center py-12">
    <ProgressSpinner style="width: 2.5rem; height: 2.5rem" />
  </div>

  <ErrorDeCarga v-else-if="fase.isError.value" :consulta="fase">
    <Button
      size="small"
      text
      severity="secondary"
      label="Volver al proyecto"
      @click="router.push({ name: 'proyecto-detalle', params: { id } })"
    />
  </ErrorDeCarga>

  <template v-else-if="fase.data.value">
    <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
      <Button
        text
        size="small"
        severity="secondary"
        icon="pi pi-arrow-left"
        label="Volver al proyecto"
        class="-ml-2"
        @click="router.push({ name: 'proyecto-detalle', params: { id } })"
      />
      <NavegacionFases :proyecto-id="proyectoId" :fase-id="faseId" compacto />
    </div>

    <PageHeader
      :titulo="`${fase.data.value.codigo} · ${fase.data.value.nombre}`"
      :subtitulo="subtitulo"
    >
      <!-- Notas y tareas (B5): no para el administrador que mira un proyecto ajeno, que no tiene a quién escribirle. -->
      <template v-if="!permisos.soloLecturaPorAdministracion.value" #acciones>
        <NotasSubfase
          :fase-id="faseId"
          :fase-codigo="fase.data.value.codigo"
          :proyecto-id="proyectoId"
        />
      </template>
    </PageHeader>

    <div class="flex flex-col gap-5">
      <EncabezadoFase
        destino-acciones="#acciones-fase"
        :fase="fase.data.value"
        :rol="rol"
        :confirmacion-preparar="confirmacionPreparar"
        :antes-de-preparar="formularios.guardarPendientes"
        :bloqueos-firma="bloqueosFirma"
      />

      <EntornoExternoForm
        v-if="contenido.formulario === 'entorno-externo'"
        :fase-id="faseId"
        :bloqueado="bloqueado"
      />

      <NaturalezaEntidadForm
        v-else-if="contenido.formulario === 'naturaleza-entidad'"
        :fase-id="faseId"
        :bloqueado="bloqueado"
      />

      <AlcanceObjetivoForm
        v-else-if="contenido.formulario === 'alcance-objetivo'"
        :fase-id="faseId"
        :proyecto-id="proyectoId"
        :bloqueado="bloqueado"
      />

      <TiempoRecursoForm
        v-else-if="contenido.formulario === 'tiempo-recurso'"
        :fase-id="faseId"
        :proyecto-id="proyectoId"
        :bloqueado="bloqueado"
      />

      <MaterialidadForm
        v-else-if="contenido.formulario === 'materialidad'"
        :fase-id="faseId"
        :bloqueado="bloqueado"
      />

      <MuestreoPanel
        v-else-if="contenido.formulario === 'muestreo'"
        :fase-id="faseId"
        :proyecto-id="proyectoId"
        :bloqueado="bloqueado"
      />

      <!-- 5.3: el programa y, debajo, el programa en números (B3). -->
      <template v-else-if="contenido.formulario === 'programa-auditoria'">
        <ProgramaAuditoria :fase-id="faseId" :proyecto-id="proyectoId" :bloqueado="bloqueado" />
        <TarjetaPrograma :fase-id="faseId" :proyecto-id="proyectoId" />
      </template>

      <AsuntosClave
        v-else-if="contenido.formulario === 'asuntos-clave'"
        :fase-id="faseId"
        :bloqueado="bloqueado"
      />

      <MpaPanel
        v-else-if="contenido.formulario === 'mpa'"
        :proyecto-id="proyectoId"
        :fase-id="faseId"
        :bloqueado="bloqueado"
      />

      <!--
        4.3 son cuatro bloques: la tabla que alimenta el mapa, los factores de fraude de la NIA 240 (V72), que
        alimentan la tabla, el mapa, y los riesgos en números (B3).
      -->
      <template v-else-if="contenido.formulario === 'matriz-riesgos'">
        <MatrizRiesgos :fase-id="faseId" :proyecto-id="proyectoId" :bloqueado="bloqueado" />
        <FactoresFraude :fase-id="faseId" :bloqueado="bloqueado" />
        <MapaCalorRiesgos :fase-id="faseId" :proyecto-id="proyectoId" />
        <TarjetaRiesgos :fase-id="faseId" />
      </template>

      <!--
        Entregable característico de la sub-fase. 3.1 y 3.2 se organizan por ciclo de negocio
        (`conCiclo`), que es la unidad real de su trabajo; el resto lista archivos sin más.
      -->
      <EvidenciasPorCiclo
        v-if="contextoPorCiclo"
        :proyecto-id="proyectoId"
        :fase-id="faseId"
        :contexto="contextoPorCiclo"
        :bloqueado="bloqueado"
        :aviso-bloqueo="avisoBloqueo"
        :puede-revisar="permisos.puedeRevisar.value"
      />

      <SubidaEvidencias
        v-else-if="contenido.evidencia && !contenido.conCiclo"
        :proyecto-id="proyectoId"
        :fase-id="faseId"
        :contexto="contenido.evidencia"
        :titulo="contenido.tituloEvidencia ?? 'Archivos'"
        :bloqueado="bloqueado"
        :aviso-bloqueo="avisoBloqueo"
      />

      <Message
        v-if="!contenido.formulario && !contenido.evidencia"
        severity="info"
        :closable="false"
      >
        El formulario propio de esta sub-fase todavía no está disponible. Mientras tanto se puede
        preparar, revisar y observar, y adjuntar lo que corresponda en los documentos de respaldo de abajo.
      </Message>

      <!--
        Respaldo genérico, presente en LAS 12 sub-fases: buena parte del trabajo
        de auditoría se hace fuera del sistema (planillas, actas, correos) y
        tiene que quedar adjunto a la fase que corresponde. Usa `contexto=OTRO`,
        que el backend define justamente para eso — `evidencia` es la tabla
        centralizada de TODOS los archivos, sin tablas por módulo
        (HANDOFF.md §8).
      -->
      <SubidaEvidencias
        :proyecto-id="proyectoId"
        :fase-id="faseId"
        contexto="OTRO"
        titulo="Documentos de respaldo"
        descripcion="Constancia de trabajo hecho fuera del sistema: planillas, actas, correos o cualquier documento que respalde esta sub-fase."
        :bloqueado="bloqueado"
        :aviso-bloqueo="avisoBloqueo"
      />

      <!-- Acá dibuja `EncabezadoFase` sus botones de estado: al pie, después del contenido (pedido de auditoría,
           2026-09-30). -->
      <div id="acciones-fase" class="flex justify-end" />

      <!-- Al terminar de trabajar una sub-fase, seguir con la próxima sin subir ni volver al proyecto. -->
      <NavegacionFases
        :proyecto-id="proyectoId"
        :fase-id="faseId"
        class="border-t border-surface-200 dark:border-surface-800 pt-4"
      />

      <!-- Aviso flotante mientras haya algo sin guardar en los formularios de la sub-fase (2026-10-02). -->
      <BarraCambiosSinGuardar v-if="!bloqueado" :registro="formularios" />
    </div>
  </template>
</template>
