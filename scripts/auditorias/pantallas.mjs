/**
 * Auditorías automáticas de la interfaz (visual, contraste, teclado, movimiento), contra la app y el backend reales.
 *
 *   1. Backend en :8080 (perfil dev), Vite en :5173 y Edge con `--remote-debugging-port=9222`.
 *   2. node scripts/auditorias/preparar.mjs     (crea el proyecto de prueba y escribe seed.json)
 *   3. node scripts/auditorias/auditar.mjs | contraste.mjs | teclado.mjs | movimiento.mjs
 *
 * Salidas (seed.json, capturas, hallazgos) en AUDITORIA_DIR, o en la carpeta temporal del sistema.
 *
 * Las 29 pantallas, para las cuatro auditorías. Tercer campo: qué sesión usa (`false` sin sesión, `true` el
 * administrador, `'temporal'` la cuenta con contraseña temporal). Cuarto, opcional: JS a correr después de cargar
 * (en 4.2, abrir el muestreo para ver la muestra con las columnas del Excel; en 4.1 y 4.3, desplegar la rúbrica, que
 * arranca plegada y si no, no se mide).
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const SP = process.env.AUDITORIA_DIR ?? path.join(os.tmpdir(), 'sad-ucb-auditorias')
const SEED = path.join(SP, 'seed.json')
if (!fs.existsSync(SEED))
  throw new Error(`falta ${SEED}: correr antes node scripts/auditorias/preparar.mjs`)
export const seed = JSON.parse(fs.readFileSync(SEED, 'utf8'))
const P = seed.proyectoId
const F = seed.fases
const fase = (c) => `/proyectos/${P}/fases/${F[c]}`

export const ABRIR_MUESTREO = `(() => {
  const b = document.querySelector('[data-testid="muestreo"]'); if (b) b.click(); return !!b })()`

/** Las rúbricas plegables de 4.1 y 4.3 (2026-10-04: los niveles de 4.3 llevan color, y hay que medirlo). */
export const ABRIR_RUBRICAS = `(() => {
  const d = document.querySelectorAll('details.rubrica-plegable'); d.forEach((x) => (x.open = true)); return d.length })()`

/** El popup del banco de la 3.1 (V57, V58), desde el aviso de arriba. */
export const ABRIR_DESDE_BANCO = `(() => {
  const b = document.querySelector('[data-testid="abrir-banco"]'); if (b) b.click(); return !!b })()`

export const PANTALLAS = [
  ['login', '/auth/login', false],
  ['registro', '/auth/registro', false],
  ['definir-password', '/definir-password', 'temporal'],
  ['dashboard', '/dashboard', true],
  ['proyectos-lista', '/proyectos', true],
  ['proyecto-nuevo', '/proyectos/nuevo', true],
  ['proyecto-detalle', `/proyectos/${P}`, true],
  ['bitacora-proyecto', `/proyectos/${P}/bitacora`, true],
  ['f1.1-entorno', fase('1.1'), true],
  ['f1.2-naturaleza', fase('1.2'), true],
  ['f2.1-alcance', fase('2.1'), true],
  ['f2.2-tiempo', fase('2.2'), true],
  ['f3.1-cuestionarios', fase('3.1'), true],
  ['f3.1-desde-banco', fase('3.1'), true, ABRIR_DESDE_BANCO],
  ['f3.1-llenado', `${fase('3.1')}/cuestionario`, true],
  ['f3.2-flujogramas', fase('3.2'), true],
  ['f4.1-materialidad', fase('4.1'), true, ABRIR_RUBRICAS],
  ['f4.2-muestreo', fase('4.2'), true, ABRIR_MUESTREO],
  ['f4.3-riesgos', fase('4.3'), true, ABRIR_RUBRICAS],
  ['f5.1-asuntos-clave', fase('5.1'), true],
  ['f5.2-mpa', fase('5.2'), true],
  ['f5.3-programa', fase('5.3'), true],
  ['usuarios', '/usuarios', true],
  ['bitacora', '/auditoria', true],
  ['banco-preguntas', '/banco-preguntas', true],
  ['sistema', '/sistema', true],
  ['diccionario', '/diccionario', true],
  ['notificaciones', '/notificaciones', true],
  ['perfil', '/perfil', true],
]

/** Los tokens que corresponden a la sesión de una pantalla. */
export const tokensDe = (conSesion, admin) =>
  conSesion === 'temporal' ? seed.temporal : conSesion ? admin : null

/** localStorage para entrar a una pantalla, como expresión JS. */
export const prepararStorage = (conSesion, admin, tema) => {
  const t = tokensDe(conSesion, admin)
  return (
    'localStorage.clear();' +
    (t
      ? `localStorage.setItem("sad_ucb.access_token",${JSON.stringify(t.accessToken)});` +
        `localStorage.setItem("sad_ucb.refresh_token",${JSON.stringify(t.refreshToken)});`
      : '') +
    `localStorage.setItem("sad_ucb.tema",${JSON.stringify(tema)});true`
  )
}
