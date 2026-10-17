/**
 * Accesibilidad de teclado, recorrida con teclas de verdad.
 *
 * Se pulsa **Tab real** por CDP en vez de llamar a `.focus()`: `:focus-visible`
 * solo se activa cuando el foco llegó por teclado, así que un `.focus()`
 * programático puede dar por bueno un anillo que el usuario nunca ve.
 *
 * Comprueba tres cosas por pantalla:
 *   1. que cada parada del tabulador tenga un indicador de foco visible,
 *   2. que se pueda llegar a los controles principales, y
 *   3. en los diálogos: que el foco entre, que no se escape con Tab y que Esc
 *      cierre.
 */

const APP = 'http://localhost:5173'
import { seed } from './pantallas.mjs'
const P = seed.proyectoId
const F = seed.fases
const API = 'http://localhost:8080/api/v1'
const admin = await (
  await fetch(API + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@ucb.edu.bo', password: 'admin123' }),
  })
).json()
if (!admin.accessToken) throw new Error('no se pudo iniciar sesión')
const s = admin

const list = await (await fetch('http://localhost:9222/json/list')).json()
const ws = new WebSocket(list.find((x) => x.type === 'page').webSocketDebuggerUrl)
let id = 0
const pend = new Map()
const send = (m, pr = {}) =>
  new Promise((r) => {
    const mid = ++id
    pend.set(mid, r)
    ws.send(JSON.stringify({ id: mid, method: m, params: pr }))
  })
await new Promise((r) => (ws.onopen = r))
ws.onmessage = (m) => {
  const g = JSON.parse(m.data)
  if (g.id && pend.has(g.id)) {
    pend.get(g.id)(g.result)
    pend.delete(g.id)
  }
}
await send('Page.enable')
await send('Runtime.enable')
await send('Emulation.setDeviceMetricsOverride', {
  width: 1440,
  height: 1200,
  deviceScaleFactor: 1,
  mobile: false,
})
const ev = async (e) =>
  (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }))
    .result.value
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function tecla(key, code, vk) {
  for (const type of ['keyDown', 'keyUp'])
    await send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: vk })
  await sleep(90)
}
const tab = () => tecla('Tab', 'Tab', 9)
const esc = () => tecla('Escape', 'Escape', 27)

/**
 * Describe la parada actual del foco y si se le ve el indicador.
 *
 * No alcanza con mirar \`outline\` y \`box-shadow\` **del elemento enfocado**:
 * los campos de formulario de Aura señalan el foco tiñendo su **borde**, y en
 * un \`Select\` el que recibe el foco es un \`<span>\` interno mientras el borde
 * lo lleva el envoltorio. Mirando solo el span, un campo perfectamente
 * señalado se denuncia como si no tuviera indicador — pasó.
 */
const FOCO = `(() => {
  const el = document.activeElement
  if (!el || el === document.body) return { nada: true }
  const s = getComputedStyle(el)
  const marca = (n) => {
    const c = getComputedStyle(n)
    return (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0) ||
      (c.boxShadow && c.boxShadow !== 'none' && !/^rgba\\(0, 0, 0, 0\\) 0px 0px 0px 0px/.test(c.boxShadow))
  }
  // Si no hay anillo, la pregunta correcta no es "¿qué propiedad debería
  // cambiar?" sino "¿cambió **algo**?". Se compara contra la foto que se tomó
  // en reposo antes de empezar a tabular (\`window.__reposo\`).
  const huella = (n) => {
    const c = getComputedStyle(n)
    return c.outlineStyle + '|' + c.outlineWidth + '|' + c.outlineColor + '|' +
      c.boxShadow + '|' + c.borderColor + '|' + c.backgroundColor
  }
  const cambio = (n) => {
    const antes = n && window.__reposo && window.__reposo.get(n)
    return !!antes && antes !== huella(n)
  }
  const envoltorio = el.closest('.p-inputwrapper, .p-select, .p-multiselect, .p-datepicker, .p-togglebutton')
  // En un Checkbox o RadioButton el foco cae en un <input> transparente y el anillo lo dibuja la caja de al lado.
  const caja = el.closest('.p-checkbox, .p-radiobutton')?.querySelector('.p-checkbox-box, .p-radiobutton-box')
  const anillo =
    marca(el) || (!!envoltorio && marca(envoltorio)) || (!!caja && marca(caja)) ||
    cambio(el) || (!!envoltorio && cambio(envoltorio))
  const r = el.getBoundingClientRect()
  return {
    tag: el.tagName.toLowerCase(),
    tipo: el.getAttribute('type') || '',
    nombre: (el.getAttribute('aria-label') || el.innerText || el.getAttribute('placeholder') || el.id || '').trim().slice(0, 30),
    clase: (typeof el.className === 'string' ? el.className : '').slice(0, 40),
    anillo,
    visible: r.width > 0 && r.height > 0,
    focusVisible: el.matches(':focus-visible'),
    dentroDeDialogo: !!el.closest('[role="dialog"], .p-dialog'),
  }
})()`

async function preparar(ruta) {
  await send('Page.navigate', { url: APP + '/auth/login' })
  await sleep(600)
  await ev(
    `localStorage.clear();localStorage.setItem("sad_ucb.access_token",${JSON.stringify(s.accessToken)});` +
      `localStorage.setItem("sad_ucb.refresh_token",${JSON.stringify(s.refreshToken)});` +
      `localStorage.setItem("sad_ucb.tema","claro");true`,
  )
  await send('Page.navigate', { url: APP + ruta })
  await send('Page.bringToFront')
  await sleep(2600)
  if (!(await ev('document.visibilityState === "visible"')))
    throw new Error('la ventana no está visible: el foco por teclado no es fiable así')
}

const problemas = []

console.log('='.repeat(72))
console.log('1 · INDICADOR DE FOCO EN EL RECORRIDO CON TAB')
console.log('='.repeat(72))
for (const [nombre, ruta, pasos] of [
  ['login', '/auth/login', 10],
  ['registro', '/auth/registro', 12],
  ['dashboard', '/dashboard', 22],
  ['proyecto-detalle', `/proyectos/${P}`, 30],
  ['bitácora del proyecto', `/proyectos/${P}/bitacora`, 30],
  ['1.1 entorno (firmas)', `/proyectos/${P}/fases/${F['1.1']}`, 40],
  ['2.2 tiempo', `/proyectos/${P}/fases/${F['2.2']}`, 30],
  ['4.2 muestreo', `/proyectos/${P}/fases/${F['4.2']}`, 26],
  ['4.3 riesgos', `/proyectos/${P}/fases/${F['4.3']}`, 22],
  ['5.3 programa', `/proyectos/${P}/fases/${F['5.3']}`, 22],
  ['usuarios', '/usuarios', 22],
  ['bitacora', '/auditoria', 20],
  ['diccionario', '/diccionario', 18],
  ['perfil', '/perfil', 16],
]) {
  await preparar(ruta)
  // Foto del estado **en reposo** de todo lo que puede recibir foco, antes de
  // tocar una sola tecla. Es contra esto que se compara después.
  await ev(`(() => {
    document.activeElement?.blur?.()
    const huella = (n) => {
      const c = getComputedStyle(n)
      return c.outlineStyle + '|' + c.outlineWidth + '|' + c.outlineColor + '|' +
        c.boxShadow + '|' + c.borderColor + '|' + c.backgroundColor
    }
    window.__reposo = new Map()
    const sel = 'a[href], button, input, select, textarea, [tabindex], .p-inputwrapper, .p-select, .p-multiselect, .p-datepicker, .p-togglebutton'
    for (const n of document.querySelectorAll(sel)) window.__reposo.set(n, huella(n))
    return window.__reposo.size
  })()`)
  const paradas = []
  const sinAnillo = []
  for (let i = 0; i < pasos; i++) {
    await tab()
    const f = await ev(FOCO)
    if (f.nada) continue
    const etiqueta = `${f.tag}${f.tipo ? '[' + f.tipo + ']' : ''} "${f.nombre.replace(/\n/g, ' ')}"`
    paradas.push(etiqueta)
    if (!f.anillo && f.visible) sinAnillo.push(etiqueta)
  }
  const unicas = [...new Set(paradas)]
  console.log(
    `\n  ${nombre.padEnd(18)} ${paradas.length} paradas (${unicas.length} distintas) · ` +
      `sin anillo de foco: ${sinAnillo.length}`,
  )
  for (const x of new Set(sinAnillo)) {
    console.log(`      ✗ ${x}`)
    problemas.push(`${nombre}: sin foco visible en ${x}`)
  }
}

console.log('\n' + '='.repeat(72))
console.log('2 · DIÁLOGOS: entra el foco, no se escapa, y Esc cierra')
console.log('='.repeat(72))

const DIALOGOS = [
  ['editar proyecto', `/proyectos/${P}`, 'Editar'],
  ['nuevo hallazgo', `/proyectos/${P}`, 'Nuevo hallazgo'],
  ['historial de fase', `/proyectos/${P}/fases/${F['4.3']}`, 'Ver historial'],
  ['nuevo riesgo', `/proyectos/${P}/fases/${F['4.3']}`, 'Agregar riesgo'],
  ['nuevo usuario', '/usuarios', 'Nuevo usuario'],
  ['observar sub-fase', `/proyectos/${P}/fases/${F['1.1']}`, 'Observado'],
  ['nuevo muestreo', `/proyectos/${P}/fases/${F['4.2']}`, 'Nuevo muestreo'],
  ['nuevo procedimiento', `/proyectos/${P}/fases/${F['5.3']}`, 'Agregar procedimiento'],
  ['nuevo asunto clave', `/proyectos/${P}/fases/${F['5.1']}`, 'Agregar asunto clave'],
  // El botón de la barra se nombra por su aria-label (2026-10-02): de ahí que se busque también por él.
  ['búsqueda rápida', '/dashboard', 'Búsqueda rápida (Ctrl+K)'],
]

for (const [nombre, ruta, textoBoton] of DIALOGOS) {
  await preparar(ruta)
  const abierto = await ev(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => (x.innerText||'').trim() === ${JSON.stringify(textoBoton)} || x.getAttribute('aria-label') === ${JSON.stringify(textoBoton)})
    if (!b) return false
    b.click(); return true
  })()`)
  if (!abierto) {
    console.log(`\n  ${nombre.padEnd(20)} ⚠ no encontré el botón "${textoBoton}"`)
    continue
  }
  await sleep(1100)
  const hay = await ev('!!document.querySelector(".p-dialog")')
  if (!hay) {
    console.log(`\n  ${nombre.padEnd(20)} ⚠ el diálogo no se abrió`)
    continue
  }

  // ¿El foco entró al diálogo?
  const entro = await ev(FOCO)
  // Escape con el foco puesto **en un Select**, que es donde se tragaba.
  const haySelect = await ev(`(() => {
    const s = document.querySelector('.p-dialog .p-select-label')
    if (!s) return false
    s.focus(); return true
  })()`)
  let escDesdeSelect = null
  if (haySelect) {
    await sleep(200)
    await esc()
    await sleep(700)
    escDesdeSelect = !(await ev('!!document.querySelector(".p-dialog")'))
    if (escDesdeSelect) {
      // Reabrir para seguir con el resto de las comprobaciones.
      await ev(`(() => {
        const b = [...document.querySelectorAll('button')].find(x => (x.innerText||'').trim() === ${JSON.stringify(textoBoton)} || x.getAttribute('aria-label') === ${JSON.stringify(textoBoton)})
        if (b) b.click(); return true
      })()`)
      await sleep(1000)
    }
  }
  // 14 tabulaciones: si el foco está atrapado, nunca sale del diálogo.
  let escapes = 0
  const fuera = []
  for (let i = 0; i < 14; i++) {
    await tab()
    const f = await ev(FOCO)
    if (!f.nada && !f.dentroDeDialogo && f.visible) {
      escapes++
      fuera.push(`${f.tag} "${f.nombre.replace(/\n/g, ' ')}"`)
    }
  }
  await esc()
  await sleep(800)
  const cerro = !(await ev('!!document.querySelector(".p-dialog")'))

  const okSelect = escDesdeSelect === null || escDesdeSelect === true
  const marca = entro.dentroDeDialogo && escapes === 0 && cerro && okSelect ? '·' : '✗'
  console.log(
    `\n  ${marca} ${nombre.padEnd(20)} foco entra: ${entro.dentroDeDialogo ? 'sí' : 'NO'} · ` +
      `se escapa: ${escapes === 0 ? 'no' : escapes + ' veces'} · Esc cierra: ${cerro ? 'sí' : 'NO'}` +
      ` · Esc desde un Select: ${escDesdeSelect === null ? '(no tiene)' : escDesdeSelect ? 'sí' : 'NO'}`,
  )
  if (!entro.dentroDeDialogo) problemas.push(`${nombre}: el foco no entra al diálogo`)
  if (escapes) problemas.push(`${nombre}: el foco se escapa a ${[...new Set(fuera)].join(', ')}`)
  if (!cerro) problemas.push(`${nombre}: Esc no cierra`)
  if (escDesdeSelect === false) problemas.push(`${nombre}: Esc no cierra con el foco en un Select`)
}

console.log('\n' + '='.repeat(72))
console.log(problemas.length ? `PROBLEMAS (${problemas.length}):` : 'sin problemas de teclado')
for (const p of problemas) console.log('  · ' + p)
ws.close()
process.exit(0)
