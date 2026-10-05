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

/** El único archivo autorizado a usar `InputNumber` directamente. */
const ENVOLTORIO_NUMERICO = 'components/CampoNumero.vue'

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
      'CampoNumero',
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
      // El InputNumber de CampoNumero no lleva id propio: lo recibe por herencia de atributos
      // del lugar que lo usa. La cobertura no se pierde —se mudó—: CampoNumero está en CAMPOS,
      // así que ahora es cada llamada la que tiene que identificarse, que es donde se veía el
      // campo sin nombre.
      if (ruta === ENVOLTORIO_NUMERICO) continue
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
   *
   * **Desde el 2026-09-24 la regla es más fuerte, no más débil.** Antes esto se
   * comprobaba en cada uno de los 17 campos sueltos. Ahora el locale lo pone
   * `CampoNumero`, así que la regla que hace falta es que **nadie use
   * `InputNumber` por su cuenta**: si alguien lo hiciera, se saltearía también
   * la alineación, el bloqueo del signo menos y los decimales. Comprobar el
   * `:locale` de los 17 habría pasado a ser cierto por vacío, que es
   * exactamente la clase de test que deja de proteger sin avisar.
   */
  it('el InputNumber vive solo dentro de CampoNumero', () => {
    const sueltos: string[] = []
    for (const { ruta, texto } of VUES) {
      if (ruta === ENVOLTORIO_NUMERICO) continue
      for (const { linea } of etiquetas(texto, 'InputNumber')) {
        sueltos.push(`${ruta}:${linea}`)
      }
    }
    expect(sueltos, 'InputNumber suelto — usar <CampoNumero>').toEqual([])
  })

  it('y ese InputNumber declara el locale del dominio', () => {
    const envoltorio = VUES.find(({ ruta }) => ruta === ENVOLTORIO_NUMERICO)
    expect(envoltorio, `falta ${ENVOLTORIO_NUMERICO}`).toBeDefined()
    const usos = etiquetas(envoltorio!.texto, 'InputNumber')
    expect(usos).toHaveLength(1)
    expect(usos[0]!.attrs).toContain('locale')
  })

  it('encuentra los campos numéricos que existen (el test no está mirando al vacío)', () => {
    const total = VUES.reduce((n, { texto }) => n + etiquetas(texto, 'CampoNumero').length, 0)
    expect(total).toBeGreaterThan(5)
  })

  /**
   * **Ningún `InputNumber` usa `:min` o `:max`.**
   *
   * PrimeVue recorta al límite **en silencio** al perder el foco. Convirtió un
   * 87,5 en un 100 en el campo de nota, que es una calificación. El rango lo
   * valida el esquema, que sí puede explicar qué pasó.
   */
  it('ningún campo numérico recorta valores en silencio', () => {
    const recortan: string[] = []
    for (const { ruta, texto } of VUES) {
      // Los dos nombres: el envoltorio tampoco puede pasárselos por dentro.
      for (const campo of ['InputNumber', 'CampoNumero']) {
        for (const { attrs, linea } of etiquetas(texto, campo)) {
          if (/:min=|:max=(?!-fraction)/.test(attrs)) recortan.push(`${ruta}:${linea} <${campo}>`)
        }
      }
    }
    expect(recortan, 'campo numérico con :min/:max — recortan sin avisar').toEqual([])
  })

  /**
   * **Ninguna lista usa el índice del array como `:key`.**
   *
   * Con `:key="i"`, borrar la fila 2 de 4 corre las claves de las siguientes:
   * Vue no mueve los nodos, los reutiliza y les reescribe el contenido. El
   * usuario ve los textos saltar una posición hacia arriba en vez de ver
   * desaparecer la fila que borró. Y hace imposible animar la lista, porque
   * `<TransitionGroup>` creería que la que se fue es la última.
   *
   * Las filas que se editan en memoria y todavía no tienen `id` del servidor
   * usan `claveLocal` (ver `lib/listaEditable.ts`).
   */
  it('ninguna lista se identifica por la posición', () => {
    /**
     * Solo cuentan los nombres que de verdad significan "posición". En Vue,
     * `v-for="(valor, clave) in objeto"` da la **clave** como segundo
     * parámetro, no un índice, y ahí `:key="clave"` es lo correcto — el panel
     * recorre así `ETIQUETA_ESTADO_PROYECTO`.
     */
    const NOMBRES_DE_INDICE = ['i', 'idx', 'index', 'indice']

    /**
     * Salida explícita para el caso legítimo: una lista **posicional de
     * verdad**, donde la posición *es* la identidad y nada se agrega ni se
     * quita (las celdas de una fila de planilla). Se pide dejarlo escrito
     * junto al `v-for`, para que la excepción se lea y no se cuele en silencio.
     */
    const PERMISO = 'clave-por-posicion:'

    const porIndice: string[] = []
    for (const { ruta, texto } of VUES) {
      for (const m of texto.matchAll(/v-for="\([^)]*,\s*(\w+)\)[^"]*"[\s\S]{0,220}?:key="(\w+)"/g)) {
        if (m[1] !== m[2] || !NOMBRES_DE_INDICE.includes(m[1]!)) continue
        // ¿Hay un permiso escrito en las líneas justo anteriores?
        const antes = texto.slice(Math.max(0, m.index - 320), m.index)
        if (antes.includes(PERMISO)) continue
        porIndice.push(`${ruta}:${texto.slice(0, m.index).split('\n').length}`)
      }
    }
    expect(
      porIndice,
      `listas con :key por índice — usá una clave estable, o justificá con "${PERMISO} …"`,
    ).toEqual([])
  })

  /**
   * **Nada que se pueda clickear queda fuera del alcance del teclado.**
   *
   * Un `<div>` o un `<li>` con `@click` no recibe foco, no responde a Enter y no
   * se anuncia como control: con teclado, sencillamente no existe. Se encontró
   * en tres lugares a la vez (2026-09-09), y el peor era el índice de sub-fases
   * del proyecto — **la única puerta de entrada a las 11 pantallas de trabajo**,
   * inalcanzable sin ratón.
   *
   * La salida no es agregar `role="button" tabindex="0" @keydown`, que es
   * reimplementar a mano lo que el navegador ya hace: es usar el elemento que
   * corresponde. `<RouterLink>` si navega, `<button>` si ejecuta una acción.
   */
  it('nada clicable se queda fuera del teclado', () => {
    const inalcanzables: string[] = []
    for (const { ruta, texto } of VUES) {
      for (const m of texto.matchAll(/<(div|li|span|tr|td)\b([^>]*)>/gs)) {
        const attrs = m[2] ?? ''
        if (!/@click|v-on:click/.test(attrs)) continue
        // La única excepción, la del patrón WAI-ARIA del combobox (búsqueda rápida, 2026-10-02): sus opciones no llevan
        // foco propio a propósito; el foco se queda en el campo y la opción se elige con las flechas y Enter, anunciada
        // por `aria-activedescendant`. Vale solo si el mismo archivo tiene ese campo.
        const opcionDeCombobox =
          /(^|\s)role\s*=\s*"option"/.test(attrs) &&
          texto.includes('role="combobox"') &&
          texto.includes('aria-activedescendant')
        if (opcionDeCombobox) continue
        const completo =
          /(^|\s):?role\s*=/.test(attrs) &&
          /(^|\s):?tabindex\s*=/.test(attrs) &&
          /@keydown|@keyup|v-on:key/.test(attrs)
        if (!completo) {
          const linea = texto.slice(0, m.index).split('\n').length
          inalcanzables.push(`${ruta}:${linea} <${m[1]}>`)
        }
      }
    }
    expect(inalcanzables, 'clicables que el teclado no alcanza — usá <button> o <RouterLink>').toEqual(
      [],
    )
  })

  /**
   * **Todo componente que aparece en una plantilla está importado.**
   *
   * Ni ESLint ni `vue-tsc` lo comprueban: un componente sin resolver no es un
   * error de tipos ni de estilo, es un aviso en la consola del navegador y un
   * hueco donde tendría que haber algo. Se coló así (2026-09-09), migrando los
   * mensajes de error a `<ErrorDeCarga>`: en `FaseView` quedó el uso sin el
   * import y las dos herramientas dieron el visto bueno.
   *
   * Justo el caso peor: el hueco estaba **en la pantalla de error**, o sea que
   * solo se habría visto el día que algo fallara.
   */
  it('ninguna plantilla usa un componente que no importó', () => {
    /** Los que Vue resuelve solo. */
    const GLOBALES = [
      'RouterLink',
      'RouterView',
      'Transition',
      'TransitionGroup',
      'Suspense',
      'Teleport',
      'KeepAlive',
      'Component',
    ]

    const faltan: string[] = []
    for (const { ruta, texto } of VUES) {
      const corte = texto.indexOf('<template>')
      if (corte < 0) continue
      const script = texto.slice(0, corte)
      const plantilla = texto.slice(corte)
      const usados = new Set([...plantilla.matchAll(/<([A-Z][A-Za-z0-9]*)/g)].map((m) => m[1]!))
      for (const componente of usados) {
        if (GLOBALES.includes(componente)) continue
        if (new RegExp(`\\b${componente}\\b`).test(script)) continue
        faltan.push(`${ruta}: <${componente}>`)
      }
    }
    expect(faltan, 'componentes usados en la plantilla sin importar').toEqual([])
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
