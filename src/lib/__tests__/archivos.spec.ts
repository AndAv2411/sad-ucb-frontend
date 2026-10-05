import { describe, expect, it } from 'vitest'
import { archivoSoltado, resumenDeArchivos, tipoDeArchivo } from '@/lib/archivos'

/** Cómo se presenta un archivo cargado (2026-10-02). */
describe('lib/archivos', () => {
  it('reconoce el tipo por la extensión, sin distinguir mayúsculas', () => {
    expect(tipoDeArchivo('Estados financieros 2025.PDF')).toMatchObject({ familia: 'pdf', extension: 'PDF' })
    expect(tipoDeArchivo('acta.docx')).toMatchObject({ familia: 'word', extension: 'DOCX' })
    expect(tipoDeArchivo('poblacion.xlsm')).toMatchObject({ familia: 'excel', extension: 'XLSM' })
    expect(tipoDeArchivo('cartera.csv')).toMatchObject({ familia: 'excel', descripcion: 'Planilla CSV' })
    expect(tipoDeArchivo('foto.jpeg')).toMatchObject({ familia: 'imagen', extension: 'JPEG' })
  })

  it('sin extensión conocida mira el tipo MIME, y si tampoco, es un archivo genérico', () => {
    expect(tipoDeArchivo('documento', 'application/pdf')).toMatchObject({ familia: 'pdf', extension: 'PDF' })
    expect(tipoDeArchivo('notas.txt')).toEqual({
      familia: 'otro',
      extension: 'TXT',
      icono: 'pi pi-file',
      descripcion: 'Archivo',
    })
    expect(tipoDeArchivo('.oculto').familia).toBe('otro')
  })

  it('resume una lista de archivos', () => {
    expect(resumenDeArchivos([{ tamanoBytes: 1024 }, { tamanoBytes: 2048 }])).toBe('2 archivos · 3 KB')
    expect(resumenDeArchivos([{ tamanoBytes: 500 }])).toBe('1 archivo · 500 B')
    expect(resumenDeArchivos([])).toBe('Sin archivos')
  })

  it('de lo soltado toma el primer archivo, o nada', () => {
    const uno = new File(['x'], 'a.pdf')
    expect(archivoSoltado({ files: [uno, new File(['y'], 'b.pdf')] as unknown as FileList })).toBe(uno)
    expect(archivoSoltado({ files: [] as unknown as FileList })).toBeNull()
    expect(archivoSoltado(null)).toBeNull()
  })
})
