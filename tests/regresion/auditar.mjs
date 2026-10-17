/**
 * Auditoría visual: recorre las pantallas a dos anchos y en los dos temas,
 * mide lo que se puede medir y saca captura de todo.
 *
 * La medición automática busca lo objetivo —desbordes, texto diminuto, blancos
 * de clic chicos—, no "se ve feo". Eso último sale de mirar las capturas.
 */
import fs from 'node:fs'
import path from 'node:path'

const APP = 'http://localhost:5173'
import { SP, PANTALLAS, prepararStorage } from './pantallas.mjs'
const API = 'http://localhost:8080/api/v1'
const admin = await (
  await fetch(API + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@ucb.edu.bo', password: 'admin123' }),
  })
).json()
if (!admin.accessToken) throw new Error('no se pudo iniciar sesión')
const OUT = path.join(SP, 'capturas')
fs.mkdirSync(OUT, { recursive: true })

const ANCHOS = [
  ['movil', 390, 844],
  ['escritorio', 1440, 900],
]
const TEMAS = ['claro', 'oscuro']

const list = await (await fetch('http://localhost:9222/json/list')).json()
const ws = new WebSocket(list.find((x) => x.type === 'page').webSocketDebuggerUrl)
let id = 0
const pend = new Map()
let errores = []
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
    return
  }
  if (g.method === 'Runtime.consoleAPICalled' && /error/.test(g.params.type))
    errores.push(
      g.params.args
        .map((x) => x.value ?? x.description ?? '')
        .join(' ')
        .slice(0, 120),
    )
  if (g.method === 'Runtime.exceptionThrown')
    errores.push('[EXC] ' + (g.params.exceptionDetails.exception?.description ?? '').slice(0, 120))
}
await send('Page.enable')
await send('Runtime.enable')
const ev = async (e) =>
  (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }))
    .result.value
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** Lo que se puede medir sin criterio estético. */
const MEDIR = `(() => {
  const vw = document.documentElement.clientWidth
  const out = { desbordePagina: 0, elementosFuera: [], textoChico: [], clicChico: [] }
  out.desbordePagina = Math.max(0, document.documentElement.scrollWidth - vw)

  const visible = (el) => {
    const s = getComputedStyle(el)
    if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }
  /** ¿Algún ancestro ya recorta este desborde? Entonces no es un problema de página. */
  const recortadoPorAncestro = (el) => {
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
      const ov = getComputedStyle(n).overflowX
      if (ov === 'auto' || ov === 'scroll' || ov === 'hidden') return true
    }
    return false
  }
  const etiqueta = (el) => el.tagName.toLowerCase()
    + (el.id ? '#' + el.id : '')
    + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.') : '')

  for (const el of document.body.querySelectorAll('*')) {
    if (!visible(el)) continue
    const r = el.getBoundingClientRect()
    if (r.right > vw + 1 && !recortadoPorAncestro(el)) {
      out.elementosFuera.push({ el: etiqueta(el), sobra: Math.round(r.right - vw), texto: (el.textContent || '').trim().slice(0, 40) })
    }
    const s = getComputedStyle(el)
    const px = parseFloat(s.fontSize)
    if (px && px < 11 && (el.textContent || '').trim().length > 0 && el.children.length === 0) {
      out.textoChico.push({ el: etiqueta(el), px: Math.round(px * 10) / 10, texto: (el.textContent || '').trim().slice(0, 30) })
    }
  }
  for (const el of document.body.querySelectorAll('button, a[href], input, select, [role=button]')) {
    if (!visible(el)) continue
    const r = el.getBoundingClientRect()
    // Un radio o casilla con su <label> también se marca con un clic en la etiqueta: el blanco es la etiqueta (el
    // llenado de la 3.1, V62, tiene el radio dentro de una pastilla de ~36 px).
    const etiquetas = [...(el.labels ?? [])].map((l) => l.getBoundingClientRect())
    if (etiquetas.some((b) => b.width >= 24 && b.height >= 24)) continue
    if (r.width < 24 || r.height < 24) {
      out.clicChico.push({ el: etiqueta(el), w: Math.round(r.width), h: Math.round(r.height), texto: (el.textContent || '').trim().slice(0, 24) })
    }
  }
  const dedupe = (arr, k) => { const v = new Map(); for (const x of arr) if (!v.has(x[k])) v.set(x[k], x); return [...v.values()] }
  out.elementosFuera = dedupe(out.elementosFuera, 'el').slice(0, 6)
  out.textoChico = dedupe(out.textoChico, 'el').slice(0, 4)
  out.clicChico = dedupe(out.clicChico, 'el').slice(0, 4)
  return out
})()`

const hallazgos = []
for (const [modo, w, h] of ANCHOS) {
  await send('Emulation.setDeviceMetricsOverride', {
    width: w,
    height: h,
    deviceScaleFactor: 1,
    mobile: modo === 'movil',
  })
  for (const tema of TEMAS) {
    for (const [nombre, ruta, conSesion, accion] of PANTALLAS) {
      await send('Page.navigate', { url: APP + '/auth/login' })
      await sleep(500)
      await ev(prepararStorage(conSesion, admin, tema))
      errores = []
      await send('Page.navigate', { url: APP + ruta })
      await send('Page.bringToFront')
      await sleep(2400)
      if (accion) {
        await ev(accion)
        await sleep(1800)
      }
      const donde = await ev('location.pathname')
      if (donde !== ruta) {
        console.log(`
  ⛔ ${nombre}: terminó en ${donde}, no en ${ruta}`)
        process.exit(1)
      }
      const m = await ev(MEDIR)
      const cap = await send('Page.captureScreenshot', {
        format: 'png',
        captureBeyondViewport: true,
      })
      const archivo = `${modo}-${tema}-${nombre}.png`
      if (cap?.data) fs.writeFileSync(path.join(OUT, archivo), Buffer.from(cap.data, 'base64'))
      const problemas = []
      if (m.desbordePagina > 1) problemas.push('desborde horizontal de ' + m.desbordePagina + 'px')
      if (m.elementosFuera.length)
        problemas.push(m.elementosFuera.length + ' elemento(s) fuera del viewport')
      if (m.textoChico.length) problemas.push(m.textoChico.length + ' texto(s) < 11px')
      if (m.clicChico.length) problemas.push(m.clicChico.length + ' blanco(s) de clic < 24px')
      if (errores.length) problemas.push('consola: ' + [...new Set(errores)].join(' | '))
      if (problemas.length)
        hallazgos.push({ modo, tema, pantalla: nombre, archivo, problemas, detalle: m })
      process.stdout.write(problemas.length ? '✗' : '·')
    }
    process.stdout.write(' ' + modo + '/' + tema + '\n')
  }
}

fs.writeFileSync(path.join(SP, 'hallazgos.json'), JSON.stringify(hallazgos, null, 2))
console.log('\n===== HALLAZGOS =====')
if (!hallazgos.length) console.log('(ninguno automático)')
for (const h of hallazgos) {
  console.log('\n' + h.modo + '/' + h.tema + ' · ' + h.pantalla)
  for (const p of h.problemas) console.log('   ' + p)
  for (const e of h.detalle.elementosFuera)
    console.log('     fuera: ' + e.el + ' (+' + e.sobra + 'px) "' + e.texto + '"')
  for (const e of h.detalle.textoChico)
    console.log('     chico: ' + e.el + ' ' + e.px + 'px "' + e.texto + '"')
  for (const e of h.detalle.clicChico)
    console.log('     clic : ' + e.el + ' ' + e.w + '×' + e.h + ' "' + e.texto + '"')
}
console.log('\ncapturas en', OUT)
ws.close()
process.exit(0)
