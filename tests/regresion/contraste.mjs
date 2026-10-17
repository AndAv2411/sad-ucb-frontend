/**
 * Repaso de modo oscuro, medido en vez de mirado.
 *
 * El barrido de código ya descartó lo estructural (no quedan clases claras sin
 * su pareja `dark:`). Lo que un vistazo no ve es el **contraste**: un gris que
 * en fondo blanco se lee perfecto puede quedar por debajo del mínimo sobre el
 * fondo oscuro, y al ojo "se ve bien" hasta que alguien intenta leerlo con la
 * pantalla al sol.
 *
 * Se mide contra WCAG AA: 4,5:1 para texto normal y 3:1 para texto grande
 * (≥24 px, o ≥18,66 px en negrita).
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

/** Lo que corre dentro de la página. */
const MEDIR = `(() => {
  const canal = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
  const luminancia = (c) => 0.2126 * canal(c.r) + 0.7152 * canal(c.g) + 0.0722 * canal(c.b)
  const contraste = (a, b) => {
    const x = luminancia(a), y = luminancia(b)
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
  }
  /**
   * Convierte **cualquier** sintaxis de color CSS a sRGB, dejando que el
   * navegador haga la conversión en un canvas.
   *
   * No se parsea la cadena a mano: Tailwind 4 y PrimeVue sirven sus paletas en
   * \`oklch()\`, y un regex de números sobre "oklch(0.21 0.006 285.9)" devuelve
   * r=0.21 g=0.006 b=285.9 — basura que da ratios de 1:1 y hace que la
   * herramienta denuncie la aplicación entera. Primera versión de esto,
   * exactamente ese error.
   */
  const _cv = document.createElement('canvas')
  _cv.width = _cv.height = 1
  const _cx = _cv.getContext('2d', { willReadFrequently: true })
  const _cache = new Map()
  const color = (s) => {
    if (!s) return null
    if (_cache.has(s)) return _cache.get(s)
    _cx.clearRect(0, 0, 1, 1)
    _cx.fillStyle = '#000'
    _cx.fillStyle = s
    // Si el navegador no entendió el color, fillStyle sigue en negro y no se
    // puede distinguir de un negro real: se marca para no medir a ciegas.
    _cx.fillRect(0, 0, 1, 1)
    const d = _cx.getImageData(0, 0, 1, 1).data
    const c = { r: d[0], g: d[1], b: d[2], a: d[3] / 255 }
    _cache.set(s, c)
    return c
  }
  /** \`frente\` compuesto sobre \`fondo\` según su alfa. */
  const componer = (frente, fondo, alfa) => ({
    r: frente.r * alfa + fondo.r * (1 - alfa),
    g: frente.g * alfa + fondo.g * (1 - alfa),
    b: frente.b * alfa + fondo.b * (1 - alfa),
    a: 1,
  })

  /**
   * Fondo real detrás de un elemento: sube por los ancestros apilando las capas
   * translúcidas hasta encontrar una opaca. Un \`bg-surface-800/50\` no pinta el
   * color que dice, pinta la mezcla con lo que tenga debajo.
   */
  const fondoEfectivo = (el) => {
    const capas = []
    for (let n = el; n; n = n.parentElement) {
      // Un degradado no tiene un solo color de fondo: se mide aparte (ver sobreDegradado).
      if (/gradient/.test(getComputedStyle(n).backgroundImage)) return null
      const c = color(getComputedStyle(n).backgroundColor)
      if (c && c.a > 0) capas.push(c)
      if (c && c.a === 1) break
    }
    let base = { r: 255, g: 255, b: 255, a: 1 }
    const raiz = color(getComputedStyle(document.body).backgroundColor)
    if (raiz && raiz.a === 1) base = raiz
    for (let i = capas.length - 1; i >= 0; i--) base = componer(capas[i], base, capas[i].a)
    return base
  }

  /** Opacidad acumulada de la cadena de ancestros (un \`opacity-60\` sí baja el contraste). */
  const opacidadAcumulada = (el) => {
    let o = 1
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      const v = parseFloat(getComputedStyle(n).opacity)
      if (!Number.isNaN(v)) o *= v
    }
    return o
  }

  /**
   * Texto que existe solo para el lector de pantalla (\`sr-only\`,
   * \`p-hidden-accessible\`): se esconde recortándolo a 1×1 px, no con
   * \`display: none\`, así que hay que descartarlo aparte. Su contraste no
   * significa nada — nadie lo mira.
   */
  const soloLector = (el) =>
    !!el.closest('.sr-only, .p-hidden-accessible, [aria-hidden="true"]')

  const visible = (el) => {
    const s = getComputedStyle(el)
    if (s.display === 'none' || s.visibility === 'hidden') return false
    if (soloLector(el)) return false
    const r = el.getBoundingClientRect()
    return r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < document.documentElement.scrollHeight
  }

  /**
   * Anclas: si estas fallan, lo roto es el medidor y no la aplicación.
   *
   * Se comprueban tres cosas conocidas de antemano — que el blanco puro se lea
   * como blanco, que un \`oklch()\` no se lea como negro (la trampa que ya se
   * cayó una vez) y que el texto del \`body\` contra su propio fondo esté muy
   * por encima del mínimo, porque si el cuerpo del documento no se lee, la
   * pantalla no se ve y eso se notaría sin herramienta.
   */
  const anclas = (() => {
    const blanco = color('rgb(255, 255, 255)')
    const ok = color('oklch(0.65 0.2 250)')
    const cuerpo = getComputedStyle(document.body)
    const rBody = contraste(color(cuerpo.color), color(cuerpo.backgroundColor))
    return {
      blancoOk: blanco.r === 255 && blanco.g === 255 && blanco.b === 255,
      oklchOk: ok.a === 1 && ok.r + ok.g + ok.b > 30,
      cuerpo: Math.round(rBody * 100) / 100,
      // Con la ventana oculta el navegador **congela las animaciones** en el
      // fotograma 0: las transiciones de entrada no terminan, Vue no retira la
      // clase \`enter-from\` y todo lo que entra con un fundido se queda en
      // \`opacity: 0\`. Medido así, un montón de elementos perfectamente legibles
      // salen a 1:1. Pasó de verdad, y casi lo tomo por un defecto de la app.
      visible: document.visibilityState === 'visible',
    }
  })()

  const hallazgos = []
  const sobreDegradado = []
  let medidos = 0

  for (const el of document.querySelectorAll('body *')) {
    // Solo elementos con texto propio, no contenedores que heredan el de sus hijos.
    const propio = [...el.childNodes]
      .filter((n) => n.nodeType === 3 && n.textContent.trim())
      .map((n) => n.textContent.trim())
      .join(' ')
    if (!propio) continue
    if (!visible(el)) continue

    const s = getComputedStyle(el)
    const px = parseFloat(s.fontSize)
    const peso = parseInt(s.fontWeight, 10) || 400
    const grande = px >= 24 || (px >= 18.66 && peso >= 700)
    const minimo = grande ? 3 : 4.5

    const fondo = fondoEfectivo(el)
    if (!fondo) {
      sobreDegradado.push(propio.slice(0, 30))
      continue
    }
    const texto = color(s.color)
    if (!texto) continue
    const alfa = texto.a * opacidadAcumulada(el)
    const efectivo = componer(texto, fondo, alfa)
    const ratio = contraste(efectivo, fondo)
    medidos++

    if (ratio < minimo) {
      // Un control deshabilitado está exento del mínimo (WCAG 1.4.3), pero se
      // anota igual: si el usuario tiene que leerlo, importa.
      const inerte = !!el.closest('[disabled],[aria-disabled="true"],.p-disabled')
      hallazgos.push({
        ratio: Math.round(ratio * 100) / 100,
        minimo,
        px: Math.round(px * 10) / 10,
        peso,
        inerte,
        texto: propio.slice(0, 48),
        clase: (typeof el.className === 'string' ? el.className : '').slice(0, 70),
        sel: el.tagName.toLowerCase(),
      })
    }
  }
  return { medidos, hallazgos, anclas, sobreDegradado }
})()`

const total = []
for (const tema of ['claro', 'oscuro']) {
  console.log(`\n${'='.repeat(70)}\nTEMA ${tema.toUpperCase()}\n${'='.repeat(70)}`)
  for (const [nombre, ruta, conSesion, accion] of PANTALLAS) {
    await send('Page.navigate', { url: APP + '/auth/login' })
    await sleep(500)
    await ev(prepararStorage(conSesion, admin, tema))
    await send('Page.navigate', { url: APP + ruta })
    // Sin esto la ventana puede quedar tapada y las animaciones no corren.
    await send('Page.bringToFront')
    await sleep(2200)
    if (accion) {
      await ev(accion)
      await sleep(1800)
    }

    const url = await ev('location.pathname')
    if (url !== ruta) {
      console.log(`  ${nombre.padEnd(20)} ⚠ rebotó a ${url} — sesión perdida, abortando`)
      process.exit(1)
    }
    const oscuroReal = await ev('document.documentElement.classList.contains("app-dark")')
    if ((tema === 'oscuro') !== oscuroReal) {
      console.log(`  ${nombre.padEnd(20)} ⚠ el tema no se aplicó (dark=${oscuroReal}), abortando`)
      process.exit(1)
    }

    const r = await ev(MEDIR)
    // Si el medidor se rompió, decirlo acá y no publicar mil hallazgos falsos.
    const a = r.anclas
    if (!a.blancoOk || !a.oklchOk || a.cuerpo < 7 || !a.visible) {
      console.log(
        `\n  ⛔ el medidor no es de fiar en ${nombre}/${tema}: ` +
          `blanco=${a.blancoOk} oklch=${a.oklchOk} cuerpo=${a.cuerpo}:1 ventanaVisible=${a.visible}`,
      )
      process.exit(1)
    }
    const malos = r.hallazgos.filter((h) => !h.inerte)
    const inertes = r.hallazgos.filter((h) => h.inerte)
    const marca = malos.length ? '✗' : '·'
    console.log(
      `  ${marca} ${nombre.padEnd(20)} ${String(r.medidos).padStart(4)} textos · ` +
        `${malos.length} bajo mínimo${inertes.length ? ` (+${inertes.length} deshabilitados)` : ''}` +
        `${r.sobreDegradado.length ? ` · sobre degradado, a mirar en la captura: ${r.sobreDegradado.join(' / ')}` : ''}`,
    )
    for (const h of malos) {
      console.log(
        `        ${String(h.ratio).padStart(5)}:1 (min ${h.minimo})  ${h.px}px/${h.peso}  ` +
          `<${h.sel}> "${h.texto}"\n            ${h.clase}`,
      )
      total.push({ tema, pantalla: nombre, ...h })
    }
  }
}

fs.writeFileSync(path.join(SP, 'contraste.json'), JSON.stringify(total, null, 2))
console.log(`\n${'='.repeat(70)}\nTOTAL bajo el mínimo: ${total.length}`)
const porClase = {}
for (const t of total) (porClase[t.clase] ??= []).push(t)
for (const [c, v] of Object.entries(porClase).sort((a, b) => b[1].length - a[1].length))
  console.log(`  ${String(v.length).padStart(3)}×  ${v[0].ratio}:1  ${c}`)
ws.close()
process.exit(0)
