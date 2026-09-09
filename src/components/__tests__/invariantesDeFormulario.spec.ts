import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

/**
 * Dos reglas que valen para **todo el código**, no para un componente puntual, y
 * que por eso se comprueban leyendo los `.vue` en vez de montándolos.
 *
 * Las dos nacieron de bugs reales encontrados a mano, con meses de diferencia y
 * en archivos distintos. Un test por componente no habría atajado ninguno: lo
 * que falla es que **un archivo nuevo se olvide de la regla**, y eso solo se ve
 * mirando todos.
 *
 * Si alguna resulta molesta, la salida correcta es discutir la regla —no agregar
 * una excepción silenciosa—: el día que se llene de excepciones dejará de
 * proteger de nada.
 */

const RAIZ = path.resolve(process.cwd(), 'src')

function archivosVue(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const completo = path.join(dir, e.name)
    if (e.isDirectory()) return e.name === '__tests__' ? [] : archivosVue(completo)
    return e.name.endsWith('.vue') ? [completo] : []
  })
}

const VUES = archivosVue(RAIZ).map((f) => ({
  ruta: path.relative(RAIZ, f).replace(/\\/g, '/'),
  texto: fs.readFileSync(f, 'utf8'),
}))

/** Etiqueta de apertura completa de cada aparición de un componente. */
function etiquetas(texto: string, componente: string): { attrs: string; linea: number }[] {
  const re = new RegExp(`<${componente}\\b([^>]*)>`, 'gs')
  const out: { attrs: string; linea: number }[] = []
  for (const m of texto.matchAll(re)) {
    out.push({ attrs: m[1] ?? '', linea: texto.slice(0, m.index).split('\n').length })
  }
  return out
}

describe('invariantes de formulario en todo src/', () => {
  it('hay .vue que revisar (si no, el test se estaría auto-aprobando)', () => {
    expect(VUES.length).toBeGreaterThan(20)
  })

  /**
   * **Todo campo tiene que ser identificable.**
   *
   * Un `placeholder` no alcanza: desaparece al escribir y un lector de pantalla
   * no lo anuncia como nombre del campo. Se encontró así dos veces —el input de
   * competidores en 1.1 y el comentario de observación en `EncabezadoFase`—,
   * las dos veces revisando a mano.
   */
  it('ningún campo se queda sin id ni aria-label', () => {
    const CAMPOS = [
      'InputText',
      'InputNumber',
      'Textarea',
      'Select',
      'DatePicker',
      'Checkbox',
      'Password',
      'MultiSelect',
      'ToggleSwitch',
      'SelectButton',
      'RadioButton',
    ]
    /**
     * Se compara por **nombre de atributo completo**, no por subcadena. La
     * primera versión de este test buscaba `'id="'` suelto y daba por
     * identificado cualquier campo con `:invalid="…"` — que termina en `id="`.
     * Pasaba casi siempre, y por eso el barrido manual que lo usaba encontró un
     * solo huérfano donde había varios.
     */
    const IDENTIFICA = /(^|\s):?(id|input-id|aria-label|aria-labelledby)\s*=/

    const huerfanos: string[] = []
    for (const { ruta, texto } of VUES) {
      for (const campo of CAMPOS) {
        for (const { attrs, linea } of etiquetas(texto, campo)) {
          if (!IDENTIFICA.test(attrs)) huerfanos.push(`${ruta}:${linea} <${campo}>`)
        }
      }
    }
    expect(huerfanos, 'campos sin forma de identificarlos').toEqual([])
  })

  /**
   * **Todo `InputNumber` declara el locale del dominio.**
   *
   * Sin `:locale`, PrimeVue parsea con el del navegador mientras la app formatea
   * con `LOCALE_NUMEROS`. En una máquina en español coinciden por casualidad; en
   * una en inglés la pantalla muestra `1.234,50` y el campo espera `1234.50`.
   * Es un desfase que **no se ve en la máquina donde se desarrolla**, que es lo
   * que lo hace peligroso.
   */
  it('ningún InputNumber lee con el locale del navegador', () => {
    const sueltos: string[] = []
    for (const { ruta, texto } of VUES) {
      for (const { attrs, linea } of etiquetas(texto, 'InputNumber')) {
        if (!attrs.includes('locale')) sueltos.push(`${ruta}:${linea}`)
      }
    }
    expect(sueltos, 'InputNumber sin :locale="LOCALE_NUMEROS"').toEqual([])
  })

  it('encuentra los InputNumber que existen (el test no está mirando al vacío)', () => {
    const total = VUES.reduce((n, { texto }) => n + etiquetas(texto, 'InputNumber').length, 0)
    expect(total).toBeGreaterThan(5)
  })

  /**
   * **Ningún `InputNumber` usa `:min` o `:max`.**
   *
   * PrimeVue recorta al límite **en silencio** al perder el foco. Convirtió un
   * 87,5 en un 100 en el campo de nota, que es una calificación. El rango lo
   * valida el esquema, que sí puede explicar qué pasó.
   */
  it('ningún InputNumber recorta valores en silencio', () => {
    const recortan: string[] = []
    for (const { ruta, texto } of VUES) {
      for (const { attrs, linea } of etiquetas(texto, 'InputNumber')) {
        if (/:min=|:max=(?!-fraction)/.test(attrs)) recortan.push(`${ruta}:${linea}`)
      }
    }
    expect(recortan, 'InputNumber con :min/:max — recortan sin avisar').toEqual([])
  })

  /**
   * **Todo `target="_blank"` lleva `rel="noopener"`.** Sin eso, la pestaña que
   * se abre puede tocar `window.opener`.
   */
  it('ningún enlace externo deja el opener accesible', () => {
    const malos: string[] = []
    for (const { ruta, texto } of VUES) {
      for (const m of texto.matchAll(/<a\b([^>]*)>/gs)) {
        const attrs = m[1] ?? ''
        if (attrs.includes('target="_blank"') && !attrs.includes('noopener')) {
          malos.push(`${ruta}:${texto.slice(0, m.index).split('\n').length}`)
        }
      }
    }
    expect(malos, 'target="_blank" sin rel="noopener"').toEqual([])
  })
})
