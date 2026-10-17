import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

/**
 * Cambios de texto y campos pedidos por el Dr. Mendoza (2026-10-01, bloque B1).
 *
 * Se leen los `.vue` en vez de montarlos: abrir el diálogo de un riesgo arrastra la matriz entera para
 * comprobar un rótulo. Lo que se quiere atajar es que alguien deshaga el cambio sin darse cuenta.
 */
const leer = (archivo: string) =>
  fs.readFileSync(path.resolve(process.cwd(), 'src', archivo), 'utf8')

describe('observaciones del Dr. Mendoza · B1', () => {
  it('4.3 dice «Estrategia de auditoría», no «de control»', () => {
    const matriz = leer('components/fase/MatrizRiesgos.vue')
    expect(matriz).toContain('>Estrategia de auditoría</label>')
    expect(matriz).not.toContain('>Estrategia de control</label>')
  })

  it('4.3 pide la justificación del nivel de riesgo en el diálogo', () => {
    const matriz = leer('components/fase/MatrizRiesgos.vue')
    expect(matriz).toContain('Justificación del nivel de riesgo')
    expect(matriz).toContain('v-model="form.justificacionNivel"')
  })

  it('2.1 tiene «Enfoque de la auditoría», con el resto de los textos del alcance', () => {
    const alcance = leer('components/fase/AlcanceObjetivoForm.vue')
    expect(alcance).toContain("id: 'enfoqueAuditoria'")
    expect(alcance).toContain("etiqueta: 'Enfoque de la auditoría'")
  })
})
