/**
 * Proyecto de prueba para las auditorías: el administrador es SOCIO (miembro), así que ve las pantallas editables
 * y con los botones de firma, no en solo lectura. Contenido en 1.1, 3.1 (un ciclo con preguntas del banco y una sin
 * ciclo), 4.2 (un
 * muestreo con población y sorteo) y 4.3;
 * 3.2 (V63) con un flujograma pendiente en Ventas y uno rechazado en Compras; un hallazgo pendiente y uno rechazado (V64).
 * 1.1 queda Preparada (botones de revisar/aprobar/observar) y el resto entre Por iniciar y En proceso.
 *
 * Además, una cuenta descartable con contraseña temporal, para medir /definir-password.
 * Escribe seed.json en la carpeta de salida (ver pantallas.mjs).
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const API = 'http://localhost:8080/api/v1'
const SP = process.env.AUDITORIA_DIR ?? path.join(os.tmpdir(), 'sad-ucb-auditorias')
fs.mkdirSync(SP, { recursive: true })
const MARCA = Date.now()

async function llamar(token, metodo, ruta, { json, form, params } = {}) {
  const url = new URL(API + ruta)
  for (const [k, v] of Object.entries(params ?? {})) url.searchParams.set(k, v)
  const headers = {}
  if (token) headers.Authorization = 'Bearer ' + token
  let body
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(json)
  } else if (form) body = form
  const r = await fetch(
    url,
    body === undefined ? { method: metodo, headers } : { method: metodo, headers, body },
  )
  const texto = await r.text()
  let data = null
  try {
    data = JSON.parse(texto)
  } catch {}
  if (!r.ok) throw new Error(`${metodo} ${ruta} → ${r.status} ${texto.slice(0, 200)}`)
  return data
}

const adm = await llamar(null, 'POST', '/auth/login', {
  json: { email: 'admin@ucb.edu.bo', password: 'admin123' },
})
const A = adm.accessToken

const proyecto = await llamar(A, 'POST', '/proyectos', {
  json: {
    nombre: `Auditoría de interfaz ${MARCA}`,
    razonSocial: 'Comercial Andina S.R.L.',
    fechaInicio: '2026-03-01',
    fechaFin: '2026-11-30',
    horasPresupuestadas: 800,
    moneda: 'BOB',
    periodo: '2026-2',
    rolCreador: 'SOCIO',
    miembros: [],
  },
})
const P = proyecto.id
const fases = Object.fromEntries(
  (await llamar(A, 'GET', `/proyectos/${P}/fases`))
    .flatMap((g) => g.fases)
    .map((f) => [f.codigo, f.id]),
)

await llamar(A, 'PUT', `/fases/${fases['1.1']}/entorno-externo`, {
  json: {
    sectorEconomico: 'Comercio mayorista',
    marcoRegulatorio: 'Código de Comercio; normativa del SIN',
    marcoNormativo: 'NIIF para las PYMES; auditoría bajo NIA',
    factoresEconomicosActuales: 'Inflación moderada y escasez de divisas',
    objetivosEstrategias: 'Abrir dos sucursales en 2027',
    competidores: [
      { razonSocial: 'Distribuidora Sur', orden: 1 },
      { razonSocial: 'Importadora del Valle', orden: 2 },
    ],
    version: null,
  },
})
await llamar(A, 'POST', `/fases/${fases['1.1']}/preparar`)

const form = new FormData()
// Un inventario de 40 artículos, como lo exportaría un sistema contable (CSV con punto y coma y coma decimal).
const monto = (n) => n.toFixed(2).replace('.', ',')
const filas = ['Código;Descripción;Unidad;Cantidad;Costo unitario;Valor total']
for (let i = 1; i <= 40; i++) {
  const cantidad = 20 + ((i * 37) % 400)
  const costo = 150 + ((i * 53) % 470) + 0.25
  filas.push(
    `INV-${String(i).padStart(4, '0')};Artículo ${i};UND;${cantidad};${monto(costo)};${monto(cantidad * costo)}`,
  )
}
form.append('archivo', new Blob([filas.join('\r\n')], { type: 'text/csv' }), 'inventario.csv')
const m = await llamar(A, 'POST', `/fases/${fases['4.2']}/muestreos`, {
  json: { nombre: 'Inventario de mercaderías' },
})
await llamar(A, 'POST', `/muestreos/${m.id}/poblacion`, {
  form,
  params: { filaHeader: 1, colCodigo: 0, colCliente: 1, colSaldo: 5 },
})
await llamar(A, 'PUT', `/muestreos/${m.id}`, {
  json: {
    nombre: 'Inventario de mercaderías',
    cuentaExaminada: 'Inventarios',
    tamanoMuestra: 8,
    semilla: 20261001,
    permitirDuplicados: false,
    justificacion: 'Tamaño acordado con el gerente',
  },
})
await llamar(A, 'POST', `/muestreos/${m.id}/ejecutar`)
await llamar(A, 'POST', `/fases/${fases['4.2']}/muestreos`, {
  json: { nombre: 'Cuentas por cobrar' },
})

for (const x of [
  ['Ventas registradas fuera de período', 'Ingresos', 'MITIGAR', 4, 4],
  ['Incobrabilidad de clientes grandes', 'CxC', 'ACEPTAR', 4, 2],
  ['Obsolescencia del inventario', 'Inventarios', 'MITIGAR', 3, 3],
]) {
  await llamar(A, 'POST', `/fases/${fases['4.3']}/riesgos`, {
    json: {
      descripcion: x[0],
      categoria: x[1],
      manejoRiesgo: x[2],
      impacto: x[3],
      probabilidad: x[4],
      estrategiaControl: null,
      comentarios: null,
      referenciaNia: 'NIA 315',
    },
  })
}

// Un ciclo en la 3.1 con dos preguntas copiadas del banco (V57): así se mide el ciclo con preguntas y el popup del
// banco («Desde el banco»), que solo aparece dentro de un ciclo.
const cicloVentas = await llamar(A, 'POST', `/proyectos/${P}/ciclos`, { json: { nombre: 'Ventas' } })
const banco = await llamar(A, 'GET', '/banco-preguntas')
const { creadas } = await llamar(A, 'POST', `/fases/${fases['3.1']}/preguntas-cuestionario/desde-banco`, {
  json: { cicloId: cicloVentas.id, preguntaIds: banco.slice(0, 2).map((p) => p.id) },
})
// El llenado (V62) solo muestra las aprobadas: la segunda va a una sección, se aprueban las dos y se responde la
// primera, para medir la pantalla con una pregunta respondida, otra sin responder y una observación.
const facturacion = await llamar(A, 'POST', `/fases/${fases['3.1']}/secciones-cuestionario`, {
  json: { cicloId: cicloVentas.id, nombre: 'Facturación' },
})
await llamar(A, 'PUT', `/fases/${fases['3.1']}/preguntas-cuestionario/orden`, {
  json: {
    cicloId: cicloVentas.id,
    secciones: [facturacion.id],
    preguntas: [
      { id: creadas[0].id, seccionId: null },
      { id: creadas[1].id, seccionId: facturacion.id },
    ],
  },
})
for (const p of await llamar(A, 'GET', `/fases/${fases['3.1']}/preguntas-cuestionario`))
  if (p.cicloId === cicloVentas.id)
    await llamar(A, 'POST', `/preguntas-cuestionario/${p.id}/aprobar`, { json: { version: p.version } })
await llamar(A, 'PUT', `/preguntas-cuestionario/${creadas[0].id}/respuesta`, { json: { respuesta: 'SI' } })
await llamar(A, 'PUT', `/fases/${fases['3.1']}/cuestionario/observaciones`, {
  json: { cicloId: cicloVentas.id, seccionId: null, texto: 'Sin novedades en la conciliación.', version: null },
})
// Y una sin ciclo (V58), para medir esa sección con contenido.
await llamar(A, 'POST', `/fases/${fases['3.1']}/preguntas-cuestionario`, {
  json: { cicloId: null, texto: '¿Se archivan las actas del directorio?' },
})

// Flujogramas en la 3.2 (V63, P8): Ventas pendiente de revisión y Compras rechazado, para medir los dos estados con
// los botones de revisar (el administrador es socio).
const cicloCompras = await llamar(A, 'POST', `/proyectos/${P}/ciclos`, { json: { nombre: 'Compras' } })
const subirFlujograma = async (cicloId, nombre) => {
  const f = new FormData()
  f.append('archivo', new Blob(['%PDF-1.4\n% flujograma de prueba\n'], { type: 'application/pdf' }), nombre)
  return llamar(A, 'POST', '/evidencias', {
    form: f,
    params: { faseId: fases['3.2'], contexto: 'FLUJOGRAMA', cicloId },
  })
}
await subirFlujograma(cicloVentas.id, 'flujograma-ventas.pdf')
const deCompras = await subirFlujograma(cicloCompras.id, 'flujograma-compras.pdf')
await llamar(A, 'POST', `/fases/${fases['3.2']}/flujogramas/${cicloCompras.id}/rechazar`, {
  json: { evidenciaIds: [deCompras.id], motivo: 'No muestra quién autoriza las órdenes de compra.' },
})

// Hallazgos (V64, P5): uno pendiente y uno rechazado, para medir la revisión en la pantalla del proyecto.
await llamar(A, 'POST', `/proyectos/${P}/hallazgos`, {
  json: { condicion: 'Las facturas de venta no se numeran correlativamente.', criterio: 'Reglamento de facturación' },
})
const descartado = await llamar(A, 'POST', `/proyectos/${P}/hallazgos`, {
  json: { condicion: 'El gerente aprueba sus propios viáticos.' },
})
await llamar(A, 'POST', `/hallazgos/${descartado.id}/rechazar`, {
  json: { motivo: 'Es una política aprobada por el directorio, no una deficiencia.', version: descartado.version },
})

// Cuenta descartable con contraseña temporal: /definir-password solo se ve con esa marca.
const temporalEmail = `auditoria.ui.${MARCA}@ejemplo.com`
await llamar(null, 'POST', '/auth/register', {
  json: { nombre: 'Cuenta de auditoría', email: temporalEmail, password: 'Clave12345' },
})
const usuarios = await llamar(A, 'GET', '/usuarios', { params: { size: 200, q: temporalEmail } })
const u = (usuarios.content ?? usuarios).find((x) => x.email === temporalEmail)
const reset = await llamar(A, 'POST', `/usuarios/${u.id}/resetear-password`)
const temporal = await llamar(null, 'POST', '/auth/login', {
  json: { email: temporalEmail, password: reset.password },
})

fs.writeFileSync(
  path.join(SP, 'seed.json'),
  JSON.stringify(
    {
      proyectoId: P,
      fases,
      muestreoId: m.id,
      temporal: {
        accessToken: temporal.accessToken,
        refreshToken: temporal.refreshToken,
        usuarioId: u.id,
      },
    },
    null,
    2,
  ),
)
console.log('proyecto', P, 'muestreo', m.id, 'usuario temporal', u.id)
