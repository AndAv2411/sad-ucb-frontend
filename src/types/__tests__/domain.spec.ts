import { describe, it, expect } from 'vitest'
import {
  CATALOGO_SUBFASES,
  ETIQUETA_ESTADO_PROYECTO,
  ETIQUETA_ENTREGABLE,
  ETIQUETA_ROL_PROYECTO,
  FASES_PADRE,
  MAX_EVIDENCIA_BYTES,
  MIME_EVIDENCIA,
  ROLES_OPERATIVO,
  ROLES_REVISOR,
  SEVERIDAD_ESTADO_PROYECTO,
  esOperativo,
  esRevisor,
  etiquetaEstadoFase,
  severidadEstadoFase,
} from '@/types/domain'

/**
 * Constantes del dominio: catálogo de fases, roles, estados, límites de archivo.
 *
 * Este archivo es un espejo escrito a mano de cosas que viven en el backend
 * (`FaseCatalogo.java`, los enums, las validaciones). No hay compilador que
 * garantice que sigan sincronizados, así que estos tests son la red: verifican
 * que el espejo sea internamente coherente y que nadie rompa una constante al
 * editar otra.
 */
describe('dominio SAD-UCB', () => {
  /**
   * Las 12 sub-fases son fijas: el backend las siembra al crear cada proyecto.
   * Se comprueban los códigos exactos y que `orden` sea 1..12 sin huecos ni
   * repetidos — el índice del proyecto las muestra en ese orden.
   */
  it('tiene las 12 sub-fases del catálogo en orden', () => {
    expect(CATALOGO_SUBFASES).toHaveLength(12)
    expect(CATALOGO_SUBFASES.map((f) => f.codigo)).toEqual([
      '1.1',
      '1.2',
      '2.1',
      '2.2',
      '3.1',
      '3.2',
      '4.1',
      '4.2',
      '4.3',
      '5.1',
      '5.2',
      '5.3',
    ])
    expect(CATALOGO_SUBFASES.map((f) => f.orden)).toEqual([...Array(12)].map((_, i) => i + 1))
  })

  /**
   * Cada sub-fase se agrupa bajo una de las 5 fases padre. Si una apuntara a un
   * padre inexistente, esa fila quedaría huérfana en el índice del proyecto —
   * sin encabezado ni barra de progreso.
   */
  it('cada sub-fase pertenece a una de las 5 fases padre conocidas', () => {
    for (const f of CATALOGO_SUBFASES) {
      expect(FASES_PADRE[f.fasePadre]).toBeDefined()
    }
  })

  /**
   * La distinción central del RBAC: revisores (gerente, supervisor) aprueban u
   * observan; operativos (senior, junior) preparan. De estos dos helpers cuelga
   * qué botones ve cada persona en el encabezado de fase.
   *
   * Se prueba también con `null`/`undefined`: es el caso de un ADMINISTRADOR
   * mirando un proyecto del que no es miembro.
   */
  it('clasifica revisores y operativos', () => {
    expect(esRevisor('GERENTE')).toBe(true)
    expect(esRevisor('SUPERVISOR')).toBe(true)
    expect(esRevisor('SENIOR')).toBe(false)
    expect(esRevisor(null)).toBe(false)
    expect(esOperativo('JUNIOR')).toBe(true)
    expect(esOperativo('SENIOR')).toBe(true)
    expect(esOperativo('GERENTE')).toBe(false)
    expect(esOperativo(undefined)).toBe(false)
  })

  /**
   * Los dos grupos particionan los 4 roles: ninguno queda afuera y ninguno está
   * en los dos. Si un rol quedara fuera de ambos, esa persona no podría ni
   * preparar ni aprobar; si estuviera en los dos, podría aprobar su propio
   * trabajo y se rompería la separación de funciones que exige la auditoría.
   */
  it('los grupos de rol no se solapan y cubren los 4 roles', () => {
    expect([...ROLES_REVISOR, ...ROLES_OPERATIVO].sort()).toEqual([
      'GERENTE',
      'JUNIOR',
      'SENIOR',
      'SUPERVISOR',
    ])
    expect(ROLES_REVISOR.some((r) => ROLES_OPERATIVO.includes(r))).toBe(false)
  })

  /** Traducción del enum a lenguaje de auditoría, incluido `null` → "Por iniciar". */
  it('mapea los estados de fase a etiqueta de UI', () => {
    expect(etiquetaEstadoFase(null)).toBe('Por iniciar')
    expect(etiquetaEstadoFase('EN_PROCESO')).toBe('En proceso')
    // En pasado, como los botones (2026-09-30).
    expect(etiquetaEstadoFase('PREPARADO')).toBe('Preparado')
    expect(etiquetaEstadoFase('REVISADO')).toBe('Revisado')
    expect(etiquetaEstadoFase('APROBADO')).toBe('Aprobado')
    expect(etiquetaEstadoFase('OBSERVADO')).toBe('Observado')
  })

  it('tiene etiqueta para los 4 estados de proyecto y 3 entregables', () => {
    expect(Object.keys(ETIQUETA_ESTADO_PROYECTO)).toEqual([
      'POR_INICIAR',
      'EN_PROCESO',
      'EN_REVISION',
      'TERMINADO',
    ])
    expect(Object.keys(ETIQUETA_ENTREGABLE)).toEqual([
      'DICTAMEN',
      'CARTA_CONTROL_INTERNO',
      'INFORME_FISCAL',
    ])
  })

  /** Cuatro estados, cuatro colores distintos: si dos coincidieran, dejarían de distinguirse. */
  it('cada estado de fase tiene una severidad distinta para el Tag', () => {
    const estados = [null, 'EN_PROCESO', 'PREPARADO', 'REVISADO', 'APROBADO', 'OBSERVADO'] as const
    const severidades = estados.map(severidadEstadoFase)
    expect(new Set(severidades).size).toBe(estados.length)
    // "En proceso" en azul, como el "En proceso" del proyecto.
    expect(severidadEstadoFase('EN_PROCESO')).toBe(SEVERIDAD_ESTADO_PROYECTO.EN_PROCESO)
    expect(severidadEstadoFase('APROBADO')).toBe('success')
    expect(severidadEstadoFase('OBSERVADO')).toBe('danger')
  })

  /**
   * Los mapas paralelos tienen que cubrir las mismas claves. Es el error típico
   * al agregar un valor al enum: se actualiza la etiqueta y se olvida el color,
   * y ese estado aparece sin estilo solo cuando el usuario llega a él.
   */
  it('los mapas de estado de proyecto y de rol cubren todas las claves', () => {
    expect(Object.keys(SEVERIDAD_ESTADO_PROYECTO)).toEqual(Object.keys(ETIQUETA_ESTADO_PROYECTO))
    expect(Object.keys(ETIQUETA_ROL_PROYECTO).sort()).toEqual(
      ['SOCIO', ...ROLES_REVISOR, ...ROLES_OPERATIVO].sort(),
    )
  })

  /**
   * Espejo de la whitelist y el límite del backend. Se validan en el cliente
   * antes de subir: rechazar un archivo de 30 MB al instante es mejor que
   * esperar a que termine de subir para recibir un error.
   */
  it('la whitelist de MIME y el límite de tamaño son coherentes', () => {
    expect(MIME_EVIDENCIA).toContain('application/pdf')
    expect(MIME_EVIDENCIA).toContain('image/png')
    expect(MAX_EVIDENCIA_BYTES).toBe(25 * 1024 * 1024)
  })
})
