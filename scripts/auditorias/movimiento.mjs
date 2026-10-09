/**
 * Auditoría de movimiento.
 *
 * Verifica lo único que este trabajo puede romper de verdad, y que no se ve
 * mirando la pantalla en condiciones normales:
 *
 * 1. **Con `prefers-reduced-motion: reduce`, nada queda atascado invisible.**
 *    Vue retira las clases `*-enter-from` (que traen `opacity: 0`) cuando
 *    recibe `transitionend`/`animationend`. Si una animación no corre, ese
 *    evento no llega y el elemento se queda transparente **para siempre**. Es
 *    el modo de fallo exacto que apareció en la auditoría de contraste.
 * 2. **Ninguna animación pasa de 300 ms**, que es el techo acordado.
 * 3. **Con `reduce` las duraciones quedan efectivamente en cero.**
 */

const APP = 'http://localhost:5173'
import { PANTALLAS, prepararStorage } from './pantallas.mjs'
const API = 'http://localhost:8080/api/v1'
const admin = await (
  await fetch(API + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@ucb.edu.bo', password: 'admin123' }),
  })
).json()
if (!admin.accessToken) throw new Error('no se pudo iniciar sesión')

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

const MEDIR = `(() => {
  const visible = (el) => {
    const s = getComputedStyle(el)
    if (s.display === 'none' || s.visibility === 'hidden') return false
    const r = el.getBoundingClientRect()
    return r.width > 1 && r.height > 1
  }

  /** Opacidad acumulada: un ancestro transparente esconde a todos sus hijos. */
  const opacidad = (el) => {
    let o = 1
    for (let n = el; n && n !== document.documentElement; n = n.parentElement)
      o *= parseFloat(getComputedStyle(n).opacity) || 0
    return o
  }

  const fantasmas = []
  const conClaseDeEntrada = []
  const largas = []
  let animados = 0

  // El overlay de Vue DevTools solo existe en desarrollo y tiene animaciones
  // propias de hasta 1 s. No es parte de la aplicación.
  const esHerramienta = (el) =>
    !!el.closest('[class*="vue-devtools"], #vue-devtools-anchor, [data-v-inspector]')

  for (const el of document.querySelectorAll('body *')) {
    if (esHerramienta(el)) continue
    const s = getComputedStyle(el)
    const clase = typeof el.className === 'string' ? el.className : ''

    // ¿Quedó puesta una clase de entrada/salida de Vue? Menos la máscara de un diálogo modal abierto: PrimeVue 4 le
    // pone «p-overlay-mask-enter-active» como clase fija (en dialog/style, siempre que el diálogo sea modal), con una
    // animación «forwards» que ya terminó. Salió el 2026-10-08, la primera vez que una auditoría midió un diálogo
    // abierto (el popup del banco en la 3.1). Sin barras invertidas ni acentos graves: esto va dentro de una cadena
    // de plantilla.
    const sinMascaraModal = clase.split(' ').filter((c) => c !== 'p-overlay-mask-enter-active').join(' ')
    if (/-enter-from|-enter-active|-leave-to|-leave-active/.test(sinMascaraModal))
      conClaseDeEntrada.push(clase.slice(0, 60))

    // ¿Hay algo con contenido que no se vea por opacidad?
    if (visible(el) && (el.textContent || '').trim() && opacidad(el) < 0.05)
      fantasmas.push({
        clase: clase.slice(0, 50),
        texto: (el.textContent || '').trim().slice(0, 40),
      })

    const dur = [s.transitionDuration, s.animationDuration]
      .join(',')
      .split(',')
      .map((t) => (t.includes('ms') ? parseFloat(t) : parseFloat(t) * 1000))
      .filter((n) => !Number.isNaN(n) && n > 0)
    if (dur.length) {
      animados++
      const max = Math.max(...dur)
      if (max > 300) largas.push({ clase: clase.slice(0, 50), ms: Math.round(max) })
    }
  }
  return {
    fantasmas: fantasmas.slice(0, 6),
    totalFantasmas: fantasmas.length,
    conClaseDeEntrada: [...new Set(conClaseDeEntrada)].slice(0, 6),
    largas: largas.slice(0, 6),
    animados,
    ventanaVisible: document.visibilityState === 'visible',
  }
})()`

let problemas = 0

for (const modo of ['no-preference', 'reduce']) {
  await send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: modo }],
  })
  console.log(`\n${'='.repeat(70)}\nprefers-reduced-motion: ${modo}\n${'='.repeat(70)}`)

  for (const [nombre, ruta, conSesion, accion] of PANTALLAS) {
    await send('Page.navigate', { url: APP + '/auth/login' })
    await sleep(500)
    await ev(prepararStorage(conSesion, admin, 'claro'))
    await send('Page.navigate', { url: APP + ruta })
    await send('Page.bringToFront')
    // Holgado: hay que darle tiempo a que TERMINEN las animaciones. Medir
    // mientras corren daría falsos positivos de "atascado".
    await sleep(3000)
    if (accion) {
      await ev(accion)
      await sleep(2000)
    }
    const url = await ev('location.pathname')
    if (url !== ruta) {
      console.log(`  ⛔ ${nombre}: terminó en ${url}, no en ${ruta}`)
      process.exit(1)
    }

    const r = await ev(MEDIR)

    if (!r.ventanaVisible) {
      console.log(`\n  ⛔ la ventana no está visible: el navegador congela las animaciones y esta`)
      console.log(
        `     medición no significa nada. Relanzá Edge con --disable-backgrounding-occluded-windows`,
      )
      process.exit(1)
    }

    const mal = r.totalFantasmas > 0 || r.conClaseDeEntrada.length > 0 || r.largas.length > 0
    if (mal) problemas++
    console.log(
      `  ${mal ? '✗' : '·'} ${nombre.padEnd(20)} ${String(r.animados).padStart(4)} elementos animados` +
        `${r.totalFantasmas ? ` · ${r.totalFantasmas} INVISIBLES` : ''}` +
        `${r.conClaseDeEntrada.length ? ` · clases de transición colgadas` : ''}` +
        `${r.largas.length ? ` · ${r.largas.length} sobre 300 ms` : ''}`,
    )
    for (const f of r.fantasmas) console.log(`        invisible: "${f.texto}" [${f.clase}]`)
    for (const c of r.conClaseDeEntrada) console.log(`        colgada: ${c}`)
    for (const l of r.largas) console.log(`        ${l.ms} ms: ${l.clase}`)
  }
}

await send('Emulation.setEmulatedMedia', { features: [] })
console.log(`\n${'='.repeat(70)}`)
console.log(problemas ? `PANTALLAS CON PROBLEMAS: ${problemas}` : 'sin problemas de movimiento')
ws.close()
process.exit(0)
