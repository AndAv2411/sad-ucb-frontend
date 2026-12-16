/**
 * Ensayo del ciclo completo contra el backend real, antes de la demostración.
 *
 * Recorre cada función del sistema con tres actores —docente (GERENTE),
 * estudiante (JUNIOR) y el ADMINISTRADOR— y **relee con GET** lo que escribe,
 * porque la respuesta de un PUT es el objeto en memoria, no lo persistido.
 * Cada paso informa ✓/✗ y el ensayo sigue aunque uno falle, para ver todo de
 * una vez. Usa usuarios propios con marca de tiempo: no toca los del elenco.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const API = 'http://localhost:8080/api/v1'
// Los archivos de ejemplo del caso de demostración, fuera del repo (en Windows estaban en OneDrive).
const ARCHIVOS = process.env.ENSAYO_ARCHIVOS ?? path.join(os.homedir(), 'Documents', 'SAD-UCB', 'SAD-UCB-demo', 'archivos')
const MARCA = Date.now()
const PASS = 'Ensayo2026'

const resultados = []
let seccion = ''
function sec(nombre) {
  seccion = nombre
  console.log('\n== ' + nombre)
}
function ok(desc, cond, detalle = '') {
  resultados.push({ seccion, desc, ok: !!cond, detalle })
  console.log(`  ${cond ? '✓' : '✗'} ${desc}${!cond && detalle ? '  → ' + detalle : ''}`)
  return !!cond
}

async function llamar(token, metodo, ruta, { json, form, params, crudo, accept } = {}) {
  const url = new URL(API + ruta)
  for (const [k, v] of Object.entries(params ?? {})) url.searchParams.set(k, v)
  const headers = {}
  if (token) headers.Authorization = 'Bearer ' + token
  // Para pedir como el frontend, que manda `Accept: application/json` también al descargar. Sin esto, fetch manda
  // "*/*" y un endpoint que rechazaba ese Accept pasaba el ensayo y fallaba desde el botón (2026-09-30).
  if (accept) headers.Accept = accept
  let body
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(json)
  } else if (form) body = form
  const r = await fetch(url, body === undefined ? { method: metodo, headers } : { method: metodo, headers, body })
  if (crudo)
    return { status: r.status, buf: Buffer.from(await r.arrayBuffer()), headers: r.headers }
  const texto = await r.text()
  let data = null
  try {
    data = texto ? JSON.parse(texto) : null
  } catch {
    data = texto
  }
  return { status: r.status, data }
}
const archivo = (nombre, mime) => {
  const f = new FormData()
  f.append(
    'archivo',
    new Blob([fs.readFileSync(path.join(ARCHIVOS, nombre))], { type: mime }),
    nombre,
  )
  return f
}
const PDF = 'application/pdf'
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const det = (r) =>
  `${r.status} ${typeof r.data === 'object' ? JSON.stringify(r.data)?.slice(0, 200) : r.data}`

async function entrar(email, password) {
  const r = await llamar(null, 'POST', '/auth/login', { json: { email, password } })
  return r.status === 200 ? r.data : null
}

try {
  // ───────────────────────────── Autenticación
  sec('1. Autenticación y registro')
  const h = await fetch('http://localhost:8080/actuator/health').then((r) => r.json())
  ok('backend UP', h.status === 'UP')

  const docenteEmail = `ensayo.docente.${MARCA}@ucb.edu.bo`
  const estudianteEmail = `ensayo.estudiante.${MARCA}@ucb.edu.bo`
  let r = await llamar(null, 'POST', '/auth/register', {
    json: { nombre: 'Ensayo Docente', email: docenteEmail, password: PASS },
  })
  ok('registro docente', r.status === 201 || r.status === 200, det(r))
  r = await llamar(null, 'POST', '/auth/register', {
    json: { nombre: 'Ensayo Estudiante', email: estudianteEmail, password: PASS },
  })
  ok('registro estudiante', r.status === 201 || r.status === 200, det(r))
  // Tres firmas (2026-09-30): el socio aprueba lo que el docente (gerente) revisó.
  const socioEmail = `ensayo.socio.${MARCA}@ucb.edu.bo`
  r = await llamar(null, 'POST', '/auth/register', {
    json: { nombre: 'Ensayo Socio', email: socioEmail, password: PASS },
  })
  ok('registro socio', r.status === 201 || r.status === 200, det(r))
  r = await llamar(null, 'POST', '/auth/register', {
    json: { nombre: 'X', email: `debil.${MARCA}@ucb.edu.bo`, password: 'soloLetras' },
  })
  ok('contraseña sin número rechazada (400)', r.status === 400, det(r))
  r = await llamar(null, 'POST', '/auth/login', {
    json: { email: docenteEmail, password: 'mala1234' },
  })
  ok('login con contraseña equivocada rechazado (401)', r.status === 401, det(r))

  let doc = await entrar(docenteEmail, PASS)
  let est = await entrar(estudianteEmail, PASS)
  const adm = await entrar('admin@ucb.edu.bo', 'admin123')
  ok('login de los tres actores', doc && est && adm)
  r = await llamar(est.accessToken, 'GET', '/auth/me')
  ok('/auth/me devuelve al estudiante', r.data?.email === estudianteEmail, det(r))
  const estId = r.data.id
  const docId = (await llamar(doc.accessToken, 'GET', '/auth/me')).data.id
  const soc = await entrar(socioEmail, PASS)
  const S = soc.accessToken
  const socioId = (await llamar(S, 'GET', '/auth/me')).data.id

  // rotación del refresh token
  r = await llamar(null, 'POST', '/auth/refresh', { json: { refreshToken: doc.refreshToken } })
  ok(
    'refresh devuelve par nuevo',
    r.status === 200 && r.data.refreshToken !== doc.refreshToken,
    det(r),
  )
  const viejo = doc.refreshToken
  doc = r.data
  r = await llamar(null, 'POST', '/auth/refresh', { json: { refreshToken: viejo } })
  ok('refresh token ya canjeado rechazado', r.status >= 400, det(r))

  const D = doc.accessToken
  let E = est.accessToken
  const A = adm.accessToken

  // ───────────────────────────── Proyecto e invitación
  sec('2. Proyecto, invitación y equipo')
  r = await llamar(D, 'POST', '/proyectos', {
    json: {
      nombre: `Ensayo ciclo completo ${MARCA}`,
      razonSocial: 'Ensayo S.A.',
      fechaInicio: '2026-03-01',
      fechaFin: '2026-11-30',
      horasPresupuestadas: 800,
      moneda: 'BOB',
      periodo: '2026-2',
      rolCreador: 'GERENTE',
      miembros: [],
    },
  })
  ok('docente crea proyecto como GERENTE', r.status === 201 || r.status === 200, det(r))
  const P = r.data.id
  r = await llamar(D, 'POST', `/proyectos/${P}/miembros`, { json: { usuarioId: socioId, rol: 'SOCIO' } })
  ok('docente agrega al socio', r.status === 201, det(r))
  r = await llamar(D, 'POST', `/proyectos/${P}/invitaciones`, {
    json: { email: estudianteEmail, rol: 'JUNIOR' },
  })
  ok('invita al estudiante como JUNIOR', r.status === 201 || r.status === 200, det(r))
  r = await llamar(D, 'POST', `/proyectos/${P}/invitaciones`, {
    json: { email: `noexiste.${MARCA}@ucb.edu.bo`, rol: 'JUNIOR' },
  })
  ok('invitar a un correo sin cuenta → 404', r.status === 404, det(r))
  r = await llamar(E, 'GET', `/proyectos/${P}`)
  ok('estudiante aún no ve el proyecto (403/404)', r.status === 403 || r.status === 404, det(r))
  r = await llamar(E, 'GET', '/invitaciones')
  const inv = r.data?.find?.((i) => i.proyectoId === P)
  ok('estudiante ve la invitación pendiente', inv?.estado === 'PENDIENTE', det(r))
  r = await llamar(E, 'POST', `/invitaciones/${inv.id}/aceptar`)
  ok('estudiante acepta', r.status === 200 && r.data.estado === 'ACEPTADA', det(r))
  // Hallazgo del ensayo: ProyectoMembresiaCache (backend) guarda 60 s el rol —y
  // también el "no es miembro"— sin que nada la invalide. Como el estudiante
  // consultó el proyecto antes de aceptar, el acceso sigue negado un minuto.
  r = await llamar(E, 'GET', `/proyectos/${P}/fases`)
  console.log(
    `  ℹ acceso inmediato tras aceptar: ${r.status} (403 = caché de membresía de 60 s del backend)`,
  )
  if (r.status === 403) {
    await new Promise((res) => setTimeout(res, 61_000))
    r = await llamar(E, 'GET', `/proyectos/${P}/fases`)
    ok('acceso concedido al vencer la caché (61 s)', r.status === 200, det(r))
  }
  r = await llamar(D, 'GET', `/proyectos/${P}/miembros`)
  ok('equipo con 3 miembros (gerente, socio, junior)', r.data?.length === 3, det(r))
  r = await llamar(D, 'GET', `/proyectos/${P}/invitaciones`)
  ok(
    'historial de invitaciones (aceptada)',
    r.data?.some((i) => i.estado === 'ACEPTADA'),
    det(r),
  )
  r = await llamar(E, 'PUT', `/proyectos/${P}/miembros/${estId}`, { json: { rol: 'GERENTE' } })
  ok('estudiante NO puede ascenderse a GERENTE', r.status === 403 || r.status === 409, det(r))
  r = await llamar(D, 'PUT', `/proyectos/${P}`, {
    json: {
      nombre: `Ensayo ciclo completo ${MARCA}`,
      razonSocial: 'Ensayo Editado S.A.',
      fechaInicio: '2026-03-01',
      fechaFin: '2026-11-30',
      horasPresupuestadas: 820,
      moneda: 'BOB',
      periodo: '2026-2',
    },
  })
  ok('editar datos del proyecto', r.status === 200, det(r))
  r = await llamar(D, 'GET', `/proyectos/${P}`)
  ok(
    'edición persistida y período conservado',
    r.data?.razonSocial === 'Ensayo Editado S.A.' && r.data?.periodo === '2026-2',
    det(r),
  )
  r = await llamar(E, 'GET', '/proyectos', { params: { periodo: '2026-2' } })
  ok('estudiante ve solo sus proyectos (autoscoping)', r.data?.content?.length === 1, det(r))

  r = await llamar(E, 'GET', `/proyectos/${P}/fases`)
  const fases = {}
  if (!Array.isArray(r.data)) throw new Error('fases no es una lista: ' + det(r))
  for (const padre of r.data) for (const f of padre.fases) fases[f.codigo] = f.id
  ok('12 sub-fases creadas', Object.keys(fases).length === 12, det(r))

  // ───────────────────────────── Contenido de las sub-fases
  sec('3. Contenido de las 12 sub-fases (estudiante)')
  const subir = async (codigo, contexto, nombre, extra = {}) => {
    const rr = await llamar(E, 'POST', '/evidencias', {
      form: archivo(nombre, PDF),
      params: { faseId: fases[codigo], contexto, ...extra },
    })
    ok(`${codigo} sube ${contexto}`, rr.status === 201 || rr.status === 200, det(rr))
    return rr.data
  }

  r = await llamar(E, 'PUT', `/fases/${fases['1.1']}/entorno-externo`, {
    json: {
      sectorEconomico: 'Manufactura',
      marcoRegulatorio: 'Ley 393 y circulares de ASFI',
      marcoNormativo: 'NIIF para las PYMES; auditoría bajo NIA',
      factoresEconomicosActuales: 'Inflación moderada',
      objetivosEstrategias: 'Duplicar la red de sucursales en dos años',
      competidores: [
        { razonSocial: 'Competidor A', orden: 1 },
        { razonSocial: 'Competidor B', orden: 2 },
      ],
      version: null,
    },
  })
  ok('1.1 guarda entorno externo', r.status === 200, det(r))
  r = await llamar(E, 'GET', `/fases/${fases['1.1']}/entorno-externo`)
  ok(
    '1.1 releído: 2 competidores',
    r.data?.competidores?.length === 2 && r.data.sectorEconomico === 'Manufactura',
    det(r),
  )
  const version11 = r.data.version
  // V41: guardar sin preparar deja la sub-fase "En proceso", no "Por iniciar".
  const fase11 = await llamar(E, 'GET', `/fases/${fases['1.1']}`)
  ok('1.1 guardada sin preparar queda "En proceso"', fase11.data?.estado === 'EN_PROCESO', det(fase11))
  r = await llamar(D, 'PUT', `/fases/${fases['1.1']}/entorno-externo`, {
    json: { ...r.data, sectorEconomico: 'Manufactura textil' },
  })
  ok('1.1 otro usuario guarda con la versión vigente', r.status === 200, det(r))
  r = await llamar(E, 'PUT', `/fases/${fases['1.1']}/entorno-externo`, {
    json: {
      sectorEconomico: 'Pisaría',
      marcoRegulatorio: null,
      marcoNormativo: null,
      factoresEconomicosActuales: null,
      objetivosEstrategias: null,
      competidores: [],
      version: version11,
    },
  })
  ok('1.1 versión obsoleta → 409 conflicto de edición', r.status === 409, det(r))
  await subir('1.1', 'OTRO', 'respaldo-general.pdf')

  r = await llamar(E, 'PUT', `/fases/${fases['1.2']}/naturaleza-entidad`, {
    json: {
      actividadPrincipal: 'Fabricación de envases',
      estructuraPropiedad: 'Sociedad anónima, 3 accionistas',
      principalesClientes: 'Supermercados',
      version: null,
    },
  })
  ok('1.2 guarda naturaleza de la entidad', r.status === 200, det(r))
  // Desde el 2026-09-22, 1.2 no tiene bloque propio de análisis de riesgo: va a los documentos de
  // respaldo, con una descripción que dice qué es. La descripción viaja en el multipart, como en la UI.
  {
    const form = archivo('1.2-analisis-riesgo-entidad.pdf', PDF)
    form.append('descripcion', '  Análisis de riesgo preliminar de la entidad  ')
    const rr = await llamar(E, 'POST', '/evidencias', {
      form,
      params: { faseId: fases['1.2'], contexto: 'OTRO' },
    })
    ok('1.2 sube un documento de respaldo con descripción', rr.status === 201, det(rr))
    ok(
      'la descripción vuelve recortada',
      rr.data?.descripcion === 'Análisis de riesgo preliminar de la entidad',
      det(rr),
    )
  }

  r = await llamar(E, 'PUT', `/fases/${fases['2.1']}/alcance-objetivo`, {
    json: {
      objetivoPrincipal: 'Opinar sobre los EEFF 2025',
      objetivosEspecificos: 'CxC, inventarios',
      alcanceTrabajo: 'Ciclos de ventas y compras',
      equipo: [
        { nombre: 'Ensayo Docente', cargo: 'Gerente', responsabilidad: 'Revisión', orden: 1 },
        { nombre: 'Ensayo Estudiante', cargo: 'Junior', responsabilidad: 'Ejecución', orden: 2 },
      ],
      version: null,
    },
  })
  ok('2.1 guarda alcance y equipo', r.status === 200, det(r))

  r = await llamar(E, 'PUT', `/fases/${fases['2.2']}/tiempo-recurso`, {
    json: {
      presupuesto: 45000,
      moneda: 'BOB',
      fechaInicio: '2026-03-01',
      fechaFin: '2026-11-30',
      fechaTrabajoCampoInicio: '2026-06-01',
      fechaTrabajoCampoFin: '2026-07-15',
      fechaReunionCierreGerencia: '2026-11-20',
      sucursales: [
        { nombreSucursal: 'La Paz', orden: 1 },
        { nombreSucursal: 'El Alto', orden: 2 },
      ],
      entregables: ['DICTAMEN', 'CARTA_CONTROL_INTERNO'],
      version: null,
    },
  })
  ok('2.2 guarda tiempo y recursos', r.status === 200, det(r))
  r = await llamar(E, 'GET', `/fases/${fases['2.2']}/tiempo-recurso`)
  ok(
    '2.2 releído: fechas sin desfase y 2 entregables',
    r.data?.fechaTrabajoCampoInicio === '2026-06-01' && r.data?.entregables?.length === 2,
    det(r),
  )

  r = await llamar(E, 'POST', `/proyectos/${P}/ciclos`, {
    json: { nombre: 'Ventas', descripcion: 'Ciclo de ingresos' },
  })
  ok('3.x crea ciclo "Ventas"', r.status === 201 || r.status === 200, det(r))
  const ciclo = r.data.id
  r = await llamar(E, 'POST', `/proyectos/${P}/ciclos`, { json: { nombre: 'Ventas' } })
  ok('ciclo con nombre repetido → 409', r.status === 409, det(r))
  await subir('3.1', 'CUESTIONARIO_CI', '3.1-cuestionario-ci-ventas.pdf', { cicloId: ciclo })
  const flujo = await subir('3.2', 'FLUJOGRAMA', '3.2-flujograma-ventas.pdf', { cicloId: ciclo })
  r = await llamar(E, 'GET', `/proyectos/${P}/evidencias`, { params: { cicloId: ciclo } })
  ok('3.x cuestionario y flujograma emparejados por ciclo', r.data?.length === 2, det(r))

  // El flujograma de cada ciclo se aprueba o se rechaza (V63, P8); sin aprobar, la 3.2 no se revisaría.
  const revisarFlujo = (token, accion, json) =>
    llamar(token, 'POST', `/fases/${fases['3.2']}/flujogramas/${ciclo}/${accion}`, { json })
  r = await llamar(E, 'GET', `/fases/${fases['3.2']}/flujogramas`)
  ok('3.2 el ciclo con flujograma arranca pendiente', r.data?.length === 1 && r.data[0].estado === 'PENDIENTE', det(r))
  r = await revisarFlujo(E, 'aprobar', { evidenciaIds: [flujo?.id] })
  ok('3.2 el estudiante no revisa flujogramas (403)', r.status === 403, det(r))
  r = await revisarFlujo(D, 'rechazar', { evidenciaIds: [flujo?.id], motivo: 'Falta quién autoriza cada paso' })
  ok('3.2 el gerente rechaza el flujograma con motivo', r.data?.estado === 'RECHAZADO', det(r))
  r = await revisarFlujo(D, 'aprobar', { evidenciaIds: [] })
  ok('3.2 aprobar mirando otros archivos → 409', r.status === 409 && r.data?.title === 'Flujograma desactualizado', det(r))
  r = await revisarFlujo(D, 'aprobar', { evidenciaIds: [flujo?.id] })
  ok('3.2 el gerente lo aprueba', r.data?.estado === 'APROBADO' && r.data?.revisadoPorNombre != null, det(r))

  // Preguntas del cuestionario de la 3.1 (B4, V48): las escribe el equipo, las revisa el gerente, y bloquean firmas.
  r = await llamar(E, 'POST', `/fases/${fases['3.1']}/preguntas-cuestionario`, {
    json: { cicloId: ciclo, texto: '¿Se concilian las ventas?' },
  })
  ok('3.1 pregunta nueva queda pendiente', r.status === 201 && r.data?.estado === 'PENDIENTE', det(r))
  let pregunta = r.data
  r = await llamar(E, 'POST', `/preguntas-cuestionario/${pregunta.id}/aprobar`, { json: { version: pregunta.version } })
  ok('3.1 el senior no revisa preguntas (403)', r.status === 403, det(r))
  r = await llamar(D, 'POST', `/preguntas-cuestionario/${pregunta.id}/rechazar`, { json: { version: pregunta.version } })
  ok('3.1 rechazar sin motivo → 400', r.status === 400, det(r))
  r = await llamar(D, 'POST', `/preguntas-cuestionario/${pregunta.id}/rechazar`, {
    json: { motivo: 'Falta la frecuencia', version: pregunta.version },
  })
  ok('3.1 el gerente la rechaza con motivo', r.data?.estado === 'RECHAZADA', det(r))
  pregunta = r.data
  r = await llamar(E, 'POST', `/fases/${fases['3.1']}/preparar`)
  ok('3.1 con una rechazada no se prepara (409 «Firma bloqueada»)', r.status === 409 && r.data?.title === 'Firma bloqueada', det(r))
  const versionVieja = pregunta.version
  r = await llamar(E, 'PUT', `/preguntas-cuestionario/${pregunta.id}`, {
    json: { texto: '¿Se concilian las ventas cada mes?', version: pregunta.version },
  })
  ok('3.1 corregirla la devuelve a pendiente', r.data?.estado === 'PENDIENTE' && r.data?.motivoRechazo === null, det(r))
  pregunta = r.data
  r = await llamar(D, 'POST', `/preguntas-cuestionario/${pregunta.id}/aprobar`, { json: { version: versionVieja } })
  ok('3.1 aprobar con una versión vieja → 409', r.status === 409, det(r))
  r = await llamar(D, 'POST', `/preguntas-cuestionario/${pregunta.id}/aprobar`, { json: { version: pregunta.version } })
  ok('3.1 el gerente la aprueba', r.data?.estado === 'APROBADA' && r.data?.revisadoPorNombre != null, det(r))

  // Llenado del cuestionario (V62, P7): solo las aprobadas se responden; sin responder, la 3.1 no se revisaría.
  r = await llamar(E, 'GET', `/fases/${fases['3.1']}/cuestionario/llenado`)
  ok('3.1 el llenado arranca vacío', r.status === 200 && r.data?.respuestas?.length === 0, det(r))
  r = await llamar(E, 'PUT', `/preguntas-cuestionario/${pregunta.id}/respuesta`, { json: { respuesta: 'NO' } })
  ok('3.1 el senior responde la aprobada', r.status === 200 && r.data?.respuesta === 'NO', det(r))
  r = await llamar(E, 'PUT', `/fases/${fases['3.1']}/cuestionario/observaciones`, {
    json: { cicloId: ciclo, seccionId: null, texto: 'Las conciliaciones no llevan firma.', version: null },
  })
  ok('3.1 deja observaciones del ciclo', r.status === 200 && r.data?.version != null, det(r))

  // Banco de preguntas (V57, V58): se copian al ciclo elegido, o sin ciclo, como pendientes; repetirlas no las duplica.
  r = await llamar(E, 'GET', '/banco-preguntas')
  const delBanco = (r.data ?? []).filter((p) => p.categoria === 'Ventas y cuentas por cobrar').slice(0, 2)
  ok('el banco trae las preguntas sembradas del checklist', r.status === 200 && delBanco.length === 2, det(r))
  const desdeBanco = { cicloId: ciclo, preguntaIds: delBanco.map((p) => p.id) }
  r = await llamar(E, 'POST', `/fases/${fases['3.1']}/preguntas-cuestionario/desde-banco`, { json: desdeBanco })
  ok(
    '3.1 agrega dos del banco, pendientes',
    r.status === 201 && r.data?.creadas?.length === 2 && r.data.creadas[0].estado === 'PENDIENTE',
    det(r),
  )
  const copiadas = r.data?.creadas ?? []
  r = await llamar(E, 'POST', `/fases/${fases['3.1']}/preguntas-cuestionario/desde-banco`, { json: desdeBanco })
  ok('3.1 repetirlas no las duplica', r.data?.creadas?.length === 0 && r.data?.omitidas === 2, det(r))
  r = await llamar(E, 'POST', `/fases/${fases['3.1']}/preguntas-cuestionario/desde-banco`, {
    json: { cicloId: null, preguntaIds: desdeBanco.preguntaIds },
  })
  ok(
    '3.1 las mismas sin ciclo entran: es otro destino',
    r.status === 201 && r.data?.creadas?.length === 2 && r.data.creadas[0].cicloId === null,
    det(r),
  )
  copiadas.push(...(r.data?.creadas ?? []))
  r = await llamar(E, 'POST', `/fases/${fases['3.1']}/preguntas-cuestionario`, {
    json: { cicloId: null, texto: '¿Se archivan las actas del directorio?' },
  })
  ok('3.1 escribe una pregunta sin ciclo', r.status === 201 && r.data?.cicloId === null, det(r))
  if (r.data?.id) copiadas.push(r.data)
  // Pendientes bloquearían las firmas de la 3.1 más adelante: se quitan.
  for (const p of copiadas) await llamar(E, 'DELETE', `/preguntas-cuestionario/${p.id}`)

  // Notas y tareas por sub-fase (B5, V49): solo las ven quien escribe y quien recibe; quien recibe la marca como lista.
  r = await llamar(D, 'POST', `/fases/${fases['3.1']}/notas`, {
    json: { destinatarioId: estId, texto: 'Revisa el cuestionario de ventas', fechaLimite: null },
  })
  ok('nota del gerente al senior', r.status === 201 && r.data?.paraMi === false, det(r))
  const notaId = r.data.id
  r = await llamar(E, 'GET', `/fases/${fases['3.1']}/notas`)
  ok('el senior ve la nota que le dejaron', r.data?.length === 1 && r.data[0].paraMi === true, det(r))
  r = await llamar(S, 'GET', `/fases/${fases['3.1']}/notas`)
  ok('el socio no la ve: es entre los dos', r.status === 200 && r.data?.length === 0, det(r))
  r = await llamar(E, 'GET', '/notas/mias')
  ok('está en «Mis tareas» del senior', r.data?.some((n) => n.id === notaId && n.faseCodigo === '3.1'), det(r))
  r = await llamar(D, 'POST', `/notas/${notaId}/lista`)
  ok('quien la escribió no la marca como lista (403)', r.status === 403, det(r))
  r = await llamar(E, 'POST', `/notas/${notaId}/lista`)
  ok('el senior la marca como lista', r.data?.lista === true, det(r))
  r = await llamar(E, 'GET', '/notas/mias')
  ok('ya no está en «Mis tareas»', !r.data?.some((n) => n.id === notaId), det(r))

  // Devolver y reasignar (V51): solo quien la escribió; devolver exige motivo y vuelve a «Pendiente».
  r = await llamar(E, 'GET', `/fases/${fases['3.1']}/notas`)
  let versionNota = r.data?.find((n) => n.id === notaId)?.version
  r = await llamar(E, 'POST', `/notas/${notaId}/devolver`, { json: { motivo: 'No', version: versionNota } })
  ok('quien la recibió no la devuelve (403)', r.status === 403, det(r))
  r = await llamar(D, 'POST', `/notas/${notaId}/devolver`, { json: { motivo: ' ', version: versionNota } })
  ok('devolver sin motivo → 400', r.status === 400, det(r))
  r = await llamar(D, 'POST', `/notas/${notaId}/devolver`, {
    json: { motivo: 'Falta la pregunta de devoluciones', version: versionNota },
  })
  ok(
    'el gerente la devuelve: pendiente otra vez, con el motivo en el historial',
    r.data?.lista === false && r.data?.historial?.[0]?.motivo === 'Falta la pregunta de devoluciones',
    det(r),
  )
  versionNota = r.data?.version
  r = await llamar(E, 'GET', '/notas/mias')
  ok('vuelve a «Mis tareas» del senior', r.data?.some((n) => n.id === notaId && n.historial?.length === 1), det(r))
  r = await llamar(D, 'POST', `/notas/${notaId}/reasignar`, { json: { destinatarioId: socioId, version: versionNota } })
  ok('el gerente la reasigna al socio', r.data?.destinatarioId === socioId && r.data?.historial?.length === 2, det(r))
  r = await llamar(E, 'GET', `/fases/${fases['3.1']}/notas`)
  ok('el senior deja de verla', r.status === 200 && !r.data?.some((n) => n.id === notaId), det(r))
  r = await llamar(S, 'GET', '/notas/mias')
  ok('está en «Mis tareas» del socio', r.data?.some((n) => n.id === notaId), det(r))

  r = await llamar(E, 'PUT', `/fases/${fases['4.1']}/materialidad`, {
    json: {
      empresaPie: false,
      puntoReferencia: 'Utilidad antes de impuestos',
      valorBase: 12500000,
      rangoPieMin: 3,
      rangoPieMax: 5,
      porcentajeSeleccionado: 0.05,
      valorRedondeado: 630000,
      // El rango del % de desempeño se elige primero (2026-09-23): 70 %–80 %, y dentro de él el 75 %.
      rangoDesempenoMin: 70,
      rangoDesempenoMax: 80,
      porcentajeDesempeno: 0.75,
      valorDesempenoRedondeado: 470000,
    },
  })
  ok('4.1 guarda materialidad', r.status === 200, det(r))
  r = await llamar(E, 'GET', `/fases/${fases['4.1']}/materialidad`)
  ok(
    '4.1 releído: 625.000 calculado y 472.500 de desempeño',
    Number(r.data?.valorCalculado) === 625000 && Number(r.data?.valorDesempenoCalculado) === 472500,
    det(r),
  )
  await subir('4.1', 'ESTADOS_FINANCIEROS', '4.1-estados-financieros-2025.pdf')

  // 4.2 muestreo: aleatorio simple de registros con semilla, como IDEA (V39, 2026-09-30); varios por sub-fase.
  const F42 = fases['4.2']
  const xlsx = () => archivo('4.2-poblacion-cuentas-por-cobrar.xlsx', XLSX)
  r = await llamar(E, 'POST', `/fases/${F42}/muestreos`, { json: { nombre: 'Cuentas por cobrar' } })
  ok('4.2 crea el muestreo de cuentas por cobrar', r.status === 201 && r.data?.id, det(r))
  const M = r.data.id
  r = await llamar(E, 'POST', `/fases/${F42}/muestreos/vista-previa`, { form: xlsx() })
  ok('4.2 vista previa del Excel', r.status === 200 && r.data?.filas?.length > 0, det(r))
  ok(
    '4.2 la vista previa acota la tanda y dice cuántas filas tiene la hoja',
    r.data?.desdeFila === 1 &&
      r.data?.hastaFila >= r.data?.filas?.length &&
      r.data?.totalFilas >= r.data?.hastaFila,
    det(r),
  )
  r = await llamar(E, 'POST', `/muestreos/${M}/poblacion`, {
    form: xlsx(),
    params: {
      filaHeader: 3,
      colNumeroFila: 1,
      colCodigo: 3,
      colCliente: 0,
      colSaldo: 2,
      nombrePoblacion: 'CxC al 31/12/2025',
    },
  })
  ok(
    '4.2 importa población: exactamente 60 registros',
    (r.status === 200 || r.status === 201) && r.data?.totalRegistrosPoblacion === 60,
    det(r),
  )
  r = await llamar(E, 'GET', `/muestreos/${M}/poblacion`, { params: { page: 0, size: 100 } })
  const grandes = (r.data?.elementos ?? []).filter((x) => Number(x.saldo) > 500000)
  ok(
    '4.2 primera fila bien mapeada (registro 1, código CXC-1001)',
    r.data?.elementos?.[0]?.codigo === 'CXC-1001' && r.data?.elementos?.[0]?.posicion === 1,
    det(r),
  )
  r = await llamar(E, 'GET', `/muestreos/${M}/observaciones`)
  ok('4.2 resumen de observaciones', r.status === 200 && r.data?.registros === 60, det(r))
  const txt = await llamar(E, 'GET', `/muestreos/${M}/observaciones.txt`, { crudo: true, accept: 'application/json' })
  ok(
    '4.2 observaciones descargables en .txt',
    txt.status === 200 && txt.buf.toString('utf8').includes('OBSERVACIONES SOBRE LA POBLACIÓN'),
    `${txt.status}`,
  )
  r = await llamar(E, 'POST', `/muestreos/${M}/partidas-especificas`, {
    json: { poblacionElementoIds: grandes.map((x) => x.id) },
  })
  ok(
    '4.2 marca 2 partidas específicas',
    (r.status === 200 || r.status === 204) && grandes.length === 2,
    det(r),
  )
  r = await llamar(E, 'PUT', `/muestreos/${M}`, {
    json: {
      nombre: 'Cuentas por cobrar',
      cuentaExaminada: 'Cuentas por cobrar comerciales',
      tamanoMuestra: 15,
      semilla: 20260930,
      permitirDuplicados: false,
      justificacion: 'Tamaño acordado con el gerente; los dos saldos mayores se examinan enteros',
    },
  })
  ok('4.2 guarda tamaño y semilla', r.status === 200 && r.data?.registrosElegibles === 58, det(r))
  r = await llamar(E, 'POST', `/muestreos/${M}/ejecutar`)
  const primera = (r.data?.elementos ?? []).filter((x) => x.tipo === 'ALEATORIO').map((x) => x.posicion)
  ok(
    '4.2 sortea 15 registros más las 2 partidas específicas',
    r.status === 200 && r.data?.sorteados === 15 && r.data?.partidasEspecificas === 2,
    det(r),
  )
  const especificas = (r.data?.elementos ?? []).filter((x) => x.tipo === 'PARTIDA_ESPECIFICA').map((x) => x.posicion)
  ok('4.2 las partidas específicas no salen sorteadas', !primera.some((x) => especificas.includes(x)), det(r))
  r = await llamar(E, 'POST', `/muestreos/${M}/ejecutar`)
  const segunda = (r.data?.elementos ?? []).filter((x) => x.tipo === 'ALEATORIO').map((x) => x.posicion)
  ok('4.2 con la misma semilla sale la misma muestra', JSON.stringify(primera) === JSON.stringify(segunda), det(r))
  const resultadoXlsx = await llamar(E, 'GET', `/muestreos/${M}/resultado.xlsx`, { crudo: true, accept: 'application/json' })
  ok(
    '4.2 el resultado se descarga en Excel (.xlsx), con el Accept del frontend',
    resultadoXlsx.status === 200 &&
      resultadoXlsx.buf.subarray(0, 2).toString() === 'PK' &&
      /Muestreo - Cuentas por cobrar\.xlsx/.test(decodeURIComponent(resultadoXlsx.headers.get('content-disposition') ?? '')),
    `${resultadoXlsx.status} ${resultadoXlsx.headers.get('content-disposition')}`,
  )
  r = await llamar(E, 'POST', `/fases/${F42}/muestreos`, { json: { nombre: 'Inventarios' } })
  r = await llamar(E, 'GET', `/fases/${F42}/muestreos`)
  ok('4.2 varios muestreos en la sub-fase', r.data?.length === 2, det(r))

  // 4.3 riesgos
  const F43 = fases['4.3']
  const riesgos = [
    {
      descripcion: 'Notas de crédito sin autorización',
      categoria: 'Ingresos',
      manejoRiesgo: 'MITIGAR',
      impacto: 5,
      probabilidad: 4,
      estrategiaControl: 'Aprobación dual',
      comentarios: null,
      referenciaNia: 'NIA 315',
    },
    {
      descripcion: 'Incobrabilidad de clientes grandes',
      categoria: 'CxC',
      manejoRiesgo: 'ACEPTAR',
      impacto: 4,
      probabilidad: 2,
      estrategiaControl: null,
      comentarios: null,
      referenciaNia: null,
    },
    {
      descripcion: 'Error de corte de ventas',
      categoria: 'Ingresos',
      manejoRiesgo: 'MITIGAR',
      impacto: 2,
      probabilidad: 2,
      estrategiaControl: null,
      comentarios: null,
      referenciaNia: null,
    },
  ]
  const ids = []
  for (const x of riesgos) {
    r = await llamar(E, 'POST', `/fases/${F43}/riesgos`, { json: x })
    ids.push(r.data?.id)
  }
  ok('4.3 crea 3 riesgos', ids.every(Boolean), det(r))
  r = await llamar(E, 'PUT', `/riesgos/${ids[2]}`, { json: { ...riesgos[2], probabilidad: 3 } })
  ok(
    '4.3 edita un riesgo (puntuación la calcula el backend: 6)',
    r.status === 200 && r.data?.puntuacion === 6,
    det(r),
  )
  r = await llamar(E, 'GET', `/fases/${F43}/riesgos/mapa-calor`)
  const celda = (r.data ?? []).find((c) => c.impacto === 5 && c.probabilidad === 4)
  ok('4.3 mapa de calor: celda 5×4 con 1 riesgo', celda?.cantidadRiesgos === 1, det(r))
  await subir('4.3', 'ANALISIS_RIESGO', '4.3-analisis-riesgo-matriz.pdf')

  await subir('5.3', 'PROGRAMA_AUDITORIA', '5.1-programa-auditoria-cxc.pdf') // el archivo de demo conserva su nombre de antes de V36

  // 5.3 (B7, V52): cada procedimiento va en un ciclo o en una cuenta, exactamente uno de los dos.
  const F53 = fases['5.3']
  r = await llamar(E, 'POST', `/fases/${F53}/procedimientos`, {
    json: { procedimiento: 'Revisión analítica de ventas', riesgoId: ids[0] },
  })
  ok('5.3 sin ciclo ni cuenta → 400 en cicloId', r.status === 400 && (r.data?.detail ?? '').startsWith('cicloId:'), det(r))
  r = await llamar(E, 'POST', `/fases/${F53}/procedimientos`, {
    json: { procedimiento: 'Revisión analítica de ventas', cicloId: ciclo, cuenta: 'Ventas' },
  })
  ok('5.3 con ciclo y cuenta a la vez → 400 en cuenta', r.status === 400 && (r.data?.detail ?? '').startsWith('cuenta:'), det(r))
  r = await llamar(E, 'POST', `/fases/${F53}/procedimientos`, {
    json: { procedimiento: 'Revisión analítica de ventas', riesgoId: ids[0], cicloId: ciclo },
  })
  ok('5.3 procedimiento en el ciclo de ventas', r.status === 201 && r.data?.cicloNombre === 'Ventas', det(r))
  r = await llamar(E, 'POST', `/fases/${F53}/procedimientos`, {
    json: { procedimiento: 'Circularizar a los clientes grandes', riesgoId: ids[1], cuenta: '  Cuentas   por cobrar ' },
  })
  ok(
    '5.3 procedimiento en una cuenta, sin espacios de más',
    r.status === 201 && r.data?.cuenta === 'Cuentas por cobrar' && r.data?.cicloId === null,
    det(r),
  )

  // 5.1 (B7, V53): asuntos clave, cada uno con un título y tres campos; solo el título es obligatorio.
  const F51 = fases['5.1']
  r = await llamar(E, 'POST', `/fases/${F51}/asuntos-clave`, { json: { titulo: '  ', practicaEmpresa: 'Algo' } })
  ok('5.1 asunto clave sin título → 400', r.status === 400 && (r.data?.detail ?? '').startsWith('titulo:'), det(r))
  r = await llamar(E, 'POST', `/fases/${F51}/asuntos-clave`, {
    json: {
      titulo: 'Reconocimiento de ingresos',
      practicaEmpresa: 'Reconoce los ingresos al facturar.',
      criterioNormativo: 'NIIF 15: al satisfacer cada obligación de desempeño.',
      respuestaAuditor: null,
    },
  })
  ok('5.1 agrega un asunto clave', r.status === 201 && r.data?.respuestaAuditor === null, det(r))
  const asunto = r.data
  r = await llamar(E, 'PUT', `/asuntos-clave/${asunto?.id}`, {
    json: { ...asunto, respuestaAuditor: 'Prueba de corte sobre los contratos del cierre.', version: asunto?.version },
  })
  ok('5.1 completa el asunto con lo que hace el auditor', r.status === 200, det(r))
  r = await llamar(E, 'PUT', `/asuntos-clave/${asunto?.id}`, { json: { ...asunto, version: asunto?.version } })
  ok('5.1 editar con una versión vieja → 409', r.status === 409, det(r))
  r = await llamar(E, 'GET', `/fases/${F51}/asuntos-clave`)
  ok(
    '5.1 lista el asunto con sus tres campos',
    r.data?.length === 1 && r.data[0].respuestaAuditor === 'Prueba de corte sobre los contratos del cierre.',
    det(r),
  )
  // B7c (V56): aceptar una sugerencia de la IA exige justificar, y guarda la fuente y la procedencia.
  r = await llamar(E, 'POST', `/fases/${F51}/asuntos-clave`, {
    json: { titulo: 'Provisiones por juicios', sugeridoPorIa: true, justificacionAceptacion: 'corta' },
  })
  ok('5.1 aceptar de la IA sin justificar → 400', r.status === 400, det(r))
  r = await llamar(E, 'POST', `/fases/${F51}/asuntos-clave`, {
    json: {
      titulo: 'Provisiones por juicios',
      fuente: 'Asuntos Clave de Auditoria',
      sugeridoPorIa: true,
      sinRespaldoNormativo: false,
      justificacionAceptacion: 'La empresa tiene juicios laborales abiertos.',
    },
  })
  ok(
    '5.1 aceptar de la IA guarda la marca, la fuente y el porqué',
    r.status === 201 && r.data?.sugeridoPorIa === true && r.data?.fuente === 'Asuntos Clave de Auditoria',
    det(r),
  )

  const F52 = fases['5.2']
  r = await llamar(E, 'GET', `/fases/${F52}/mpa`)
  ok('5.2 MPA sin bloquear al inicio', r.status === 200 && r.data?.bloqueado === false, det(r))
  const borr = await llamar(E, 'GET', `/fases/${F52}/mpa/borrador`, { crudo: true })
  const esZip = borr.buf.slice(0, 2).toString() === 'PK'
  ok(
    '5.2 descarga borrador .docx generado',
    borr.status === 200 && esZip,
    `${borr.status} ${borr.buf.length} bytes`,
  )
  if (esZip) fs.writeFileSync(path.join(ARCHIVOS, '5.2-mpa-version-final.docx'), borr.buf)
  r = await llamar(E, 'POST', `/fases/${F52}/mpa/final`, {
    form: archivo('5.2-mpa-version-final.docx', DOCX),
  })
  // Desde el 2026-09-16 subir NO bloquea: el bloqueo se deriva del estado de la fase y llega al
  // marcarla preparada, para que un archivo equivocado se pueda reemplazar. Se comprueban los dos
  // pasos, porque el que importa es el segundo.
  ok('5.2 sube versión final sin bloquear todavía', r.status === 200 && r.data?.bloqueado === false, det(r))
  r = await llamar(E, 'POST', `/fases/${F52}/preparar`)
  const estado52 = await llamar(E, 'GET', `/fases/${F52}/mpa`)
  ok(
    '5.2 al preparar la sub-fase, el MPA queda bloqueado',
    r.status === 200 && estado52.data?.bloqueado === true,
    det(estado52),
  )
  // Observar desbloquea (es la vuelta atrás prevista) y además devuelve la fase a un estado
  // preparable, que es lo que espera la sección 4.
  await llamar(D, 'POST', `/fases/${F52}/observar`, {
    json: { comentario: 'Revisar el documento antes de dar por final esta versión.' },
  })
  const tras52 = await llamar(E, 'GET', `/fases/${F52}/mpa`)
  ok('5.2 observar vuelve a desbloquear el MPA', tras52.data?.bloqueado === false, det(tras52))

  // descarga de evidencia
  r = await llamar(E, 'GET', `/proyectos/${P}/evidencias`, { params: { faseId: fases['4.1'] } })
  const ev = r.data?.[0]
  const baj = await llamar(E, 'GET', `/evidencias/${ev.id}/download`, { crudo: true })
  ok(
    'descarga de evidencia devuelve el PDF',
    baj.status === 200 && baj.buf.slice(0, 5).toString() === '%PDF-',
    `${baj.status}`,
  )

  // ───────────────────────────── Máquina de estados
  sec('4. Preparar → observar → corregir → aprobar')
  r = await llamar(D, 'POST', `/fases/${fases['1.1']}/aprobar`)
  ok('no se aprueba una fase sin preparar', r.status >= 400, det(r))
  r = await llamar(E, 'POST', `/fases/${fases['1.1']}/preparar`)
  ok('estudiante prepara 1.1', r.status === 200 && r.data?.estado === 'PREPARADO', det(r))
  r = await llamar(E, 'POST', `/fases/${fases['1.1']}/aprobar`)
  ok('estudiante NO puede aprobar (403)', r.status === 403, det(r))
  r = await llamar(D, 'GET', '/notificaciones')
  ok('docente recibe notificación de fase preparada', r.data?.content?.length > 0, det(r))
  r = await llamar(D, 'POST', `/fases/${fases['1.1']}/observar`, { json: { comentario: '' } })
  ok('observar sin comentario → 400', r.status === 400, det(r))
  r = await llamar(D, 'POST', `/fases/${fases['1.1']}/observar`, {
    json: { comentario: 'Falta el marco normativo: no dice bajo qué normas se preparan los estados financieros.' },
  })
  ok('docente observa con comentario', r.status === 200 && r.data?.estado === 'OBSERVADO', det(r))
  r = await llamar(E, 'GET', `/fases/${fases['1.1']}`)
  ok(
    'estudiante ve el comentario de observación',
    r.data?.comentarioObservacion?.includes('marco normativo'),
    det(r),
  )
  r = await llamar(E, 'GET', '/dashboard')
  ok(
    'dashboard del estudiante cuenta notificaciones no leídas',
    r.data?.notificacionesNoLeidas > 0,
    det(r),
  )
  const cur = await llamar(E, 'GET', `/fases/${fases['1.1']}/entorno-externo`)
  r = await llamar(E, 'PUT', `/fases/${fases['1.1']}/entorno-externo`, {
    json: { ...cur.data, marcoNormativo: 'NIIF para las PYMES; auditoría bajo NIA' },
  })
  // No alcanza con el 200: este PUT hace spread del GET anterior, así que una clave mal escrita la
  // ignoraría Jackson en silencio, el endpoint respondería 200 igual y el ensayo daría verde con la
  // corrección perdida. Por eso se relee y se compara el valor.
  const corregido = await llamar(E, 'GET', `/fases/${fases['1.1']}/entorno-externo`)
  ok(
    'estudiante corrige y la corrección quedó guardada',
    r.status === 200 && corregido.data?.marcoNormativo === 'NIIF para las PYMES; auditoría bajo NIA',
    det(corregido),
  )
  r = await llamar(E, 'POST', `/fases/${fases['1.1']}/preparar`)
  ok('estudiante vuelve a preparar', r.data?.estado === 'PREPARADO', det(r))

  r = await llamar(D, 'POST', `/fases/${fases['1.1']}/aprobar`)
  ok('el gerente NO aprueba: aprueba el socio (403)', r.status === 403, det(r))
  r = await llamar(S, 'POST', `/fases/${fases['1.1']}/aprobar`)
  ok('el socio no aprueba sin revisión (409)', r.status === 409, det(r))
  // El socio también revisa (2026-09-30): lo prueba y deshace su revisión, para que la 1.1 la revise el gerente abajo.
  r = await llamar(S, 'POST', `/fases/${fases['1.1']}/revisar`)
  ok('el socio también revisa', r.status === 200 && r.data?.estado === 'REVISADO', det(r))
  r = await llamar(S, 'POST', `/fases/${fases['1.1']}/deshacer-revision`)
  ok('el socio deshace su revisión', r.status === 200 && r.data?.estado === 'PREPARADO', det(r))

  let aprobadas = 0
  for (const [codigo, id] of Object.entries(fases)) {
    if (codigo !== '1.1') {
      const p = await llamar(E, 'POST', `/fases/${id}/preparar`)
      if (p.status !== 200) ok(`preparar ${codigo}`, false, det(p))
    }
    // La 5.1 la revisa el socio, que después la aprueba: las dos firmas a su nombre.
    const v = await llamar(codigo === '5.1' ? S : D, 'POST', `/fases/${id}/revisar`)
    if (v.status !== 200 || v.data?.estado !== 'REVISADO') ok(`revisar ${codigo}`, false, det(v))
    const a = await llamar(S, 'POST', `/fases/${id}/aprobar`)
    if (a.status === 200 && a.data?.estado === 'APROBADO') aprobadas++
    else ok(`aprobar ${codigo}`, false, det(a))
  }
  ok('las 12 sub-fases aprobadas (tres firmas)', aprobadas === 12, `${aprobadas}/12`)
  r = await llamar(E, 'GET', `/fases/${fases['1.1']}`)
  ok(
    'la 1.1 muestra las tres firmas con nombre',
    r.data?.preparadoPorNombre === 'Ensayo Estudiante' &&
      r.data?.revisadoPorNombre === 'Ensayo Docente' &&
      r.data?.aprobadoPorNombre === 'Ensayo Socio',
    det(r),
  )
  r = await llamar(E, 'GET', `/fases/${fases['5.1']}`)
  ok(
    'la 5.1, revisada y aprobada por el socio, muestra las dos firmas a su nombre',
    r.data?.revisadoPorNombre === 'Ensayo Socio' && r.data?.aprobadoPorNombre === 'Ensayo Socio',
    det(r),
  )
  r = await llamar(E, 'GET', `/fases/${fases['1.1']}/historial`)
  // 8: "En proceso" al guardar el formulario (V41), preparar, observar, preparar, la revisión del socio y su
  // deshacer (2026-09-30), y la revisión del gerente y la aprobación.
  ok(
    'historial de 1.1 con 8 transiciones, la primera "En proceso"',
    r.data?.length === 8 && r.data.at(-1)?.estadoNuevo === 'EN_PROCESO',
    det(r),
  )
  r = await llamar(E, 'GET', `/proyectos/${P}`)
  ok(
    'estado del proyecto recalculado',
    r.data?.estado && r.data.estado !== 'POR_INICIAR',
    r.data?.estado,
  )
  r = await llamar(E, 'GET', `/proyectos/${P}/fases`)
  ok(
    'progreso 100 % en las 5 fases padre',
    r.data?.every((x) => x.progresoPorcentaje === 100),
    det(r),
  )

  r = await llamar(E, 'PUT', `/fases/${fases['2.1']}/alcance-objetivo`, {
    json: {
      objetivoPrincipal: 'cambio',
      objetivosEspecificos: null,
      alcanceTrabajo: null,
      equipo: [],
      version: null,
    },
  })
  ok('fase aprobada no se puede editar', r.status >= 400, det(r))
  r = await llamar(E, 'DELETE', `/evidencias/${ev.id}`)
  ok('evidencia de fase aprobada no se puede borrar (409)', r.status === 409, det(r))
  r = await llamar(E, 'POST', `/fases/${fases['2.1']}/preparar`)
  ok('APROBADO es terminal (no vuelve a preparado)', r.status >= 400, det(r))

  // ───────────────────────────── Hallazgos, evaluación, notificaciones
  sec('5. Hallazgos, evaluación y notificaciones')
  r = await llamar(E, 'POST', `/proyectos/${P}/hallazgos`, {
    json: {
      condicion: 'Notas de crédito sin firma',
      criterio: 'Política interna',
      causa: 'Falta de control',
      efecto: 'Ventas subestimadas',
      recomendacion: 'Aprobación dual',
    },
  })
  ok('crea hallazgo', r.status === 201 || r.status === 200, det(r))
  const hz = r.data.id
  r = await llamar(E, 'PUT', `/hallazgos/${hz}`, {
    json: {
      condicion: 'Notas de crédito sin firma autorizada',
      criterio: 'Política interna',
      causa: 'Falta de control',
      efecto: 'Ventas subestimadas',
      recomendacion: 'Aprobación dual',
    },
  })
  ok('edita hallazgo', r.status === 200, det(r))
  r = await llamar(E, 'GET', `/proyectos/${P}/hallazgos`)
  ok('hallazgo listado', r.data?.length === 1, det(r))

  // Revisión de los hallazgos (V64, P5): el gerente acepta o rechaza; el rechazado queda como registro.
  const versionHz = r.data?.[0]?.version
  r = await llamar(E, 'POST', `/hallazgos/${hz}/aceptar`, { json: { version: versionHz } })
  ok('el estudiante no revisa hallazgos (403)', r.status === 403, det(r))
  r = await llamar(D, 'POST', `/hallazgos/${hz}/aceptar`, { json: { version: versionHz } })
  ok('el gerente acepta el hallazgo', r.data?.estado === 'ACEPTADO' && r.data?.revisadoPorNombre != null, det(r))

  // Archivos del hallazgo (V65, P6): uno subido y el flujograma de la 3.2 vinculado; aceptado, no vuelve a pendiente.
  r = await llamar(E, 'POST', `/hallazgos/${hz}/archivos`, { form: archivo('3.1-cuestionario-ci-ventas.pdf', PDF) })
  ok('sube un archivo al hallazgo', r.status === 201 && r.data?.[0]?.propio === true, det(r))
  r = await llamar(E, 'POST', `/hallazgos/${hz}/vinculos`, { json: { evidenciaId: flujo?.id } })
  ok(
    'vincula el flujograma de la 3.2 al hallazgo',
    r.data?.length === 2 && r.data[1].faseCodigo === '3.2' && r.data[1].propio === false,
    det(r),
  )
  r = await llamar(E, 'GET', `/proyectos/${P}/hallazgos`)
  ok(
    'el hallazgo sigue aceptado, con sus dos archivos',
    r.data?.find((h) => h.id === hz)?.estado === 'ACEPTADO' && r.data.find((h) => h.id === hz).archivos.length === 2,
    det(r),
  )
  r = await llamar(E, 'POST', `/proyectos/${P}/hallazgos`, { json: { condicion: 'Propuesta que no es un hallazgo' } })
  const descartado = r.data
  r = await llamar(D, 'POST', `/hallazgos/${descartado?.id}/rechazar`, {
    json: { motivo: 'Es una política del directorio', version: descartado?.version },
  })
  ok('el gerente rechaza otro con motivo', r.data?.estado === 'RECHAZADO', det(r))
  r = await llamar(E, 'DELETE', `/hallazgos/${descartado?.id}`)
  ok('un hallazgo rechazado no se borra (409)', r.status === 409 && r.data?.title === 'Hallazgo rechazado', det(r))

  r = await llamar(D, 'POST', `/proyectos/${P}/evaluaciones`, {
    json: { usuarioId: estId, nota: 87.5, comentario: 'Buen trabajo en muestreo' },
  })
  ok('docente califica al estudiante', r.status === 201 || r.status === 200, det(r))
  r = await llamar(D, 'GET', `/proyectos/${P}/evaluaciones`)
  ok(
    'nota releída 87,5 (sin redondeo)',
    Number(r.data?.find((x) => x.usuarioId === estId)?.nota) === 87.5,
    det(r),
  )
  r = await llamar(E, 'GET', `/proyectos/${P}/evaluaciones`)
  ok('estudiante NO ve las notas del equipo (403)', r.status === 403, det(r))

  r = await llamar(E, 'GET', '/notificaciones')
  const noLeida = r.data?.content?.find((n) => !n.leido)
  ok('estudiante tiene notificaciones', r.data?.content?.length > 0, det(r))
  r = await llamar(E, 'PATCH', `/notificaciones/${noLeida.id}/leer`)
  ok('marca notificación leída', r.status === 200 || r.status === 204, det(r))

  // La bitácora del proyecto (V59): lo que pasó en todo el recorrido, para el equipo y el administrador; las preguntas
  // de la 3.1 no van a la bitácora del sistema.
  r = await llamar(E, 'GET', `/proyectos/${P}/actividad`, { params: { size: 500 } })
  const tiposBitacora = new Set((r.data?.content ?? []).map((a) => a.tipo))
  const esperados = [
    'PROYECTO_CREADO', 'INVITACION_ACEPTADA', 'FASE_INICIADA', 'FASE_PREPARADA', 'FASE_OBSERVADA', 'FASE_APROBADA',
    'PREGUNTA_ESCRITA', 'PREGUNTA_RECHAZADA', 'PREGUNTA_APROBADA', 'PREGUNTAS_DESDE_BANCO', 'ARCHIVO_SUBIDO',
    'HALLAZGO_CREADO', 'HALLAZGO_ACEPTADO', 'HALLAZGO_RECHAZADO', 'HALLAZGO_ARCHIVO_AGREGADO',
  ]
  ok(
    'bitácora del proyecto: equipo, firmas, preguntas, archivos y hallazgos',
    esperados.every((t) => tiposBitacora.has(t)),
    esperados.filter((t) => !tiposBitacora.has(t)).join(', ') || det(r),
  )
  r = await llamar(E, 'GET', `/proyectos/${P}/actividad`, { params: { grupo: 'PREGUNTAS', size: 500 } })
  ok(
    'bitácora filtrada: solo preguntas',
    r.data?.content?.length > 0 && r.data.content.every((a) => a.grupo === 'PREGUNTAS'),
    det(r),
  )
  r = await llamar(A, 'GET', `/proyectos/${P}/actividad`)
  ok('el administrador ve la bitácora del proyecto', r.status === 200 && r.data?.content?.length > 0, det(r))
  r = await llamar(A, 'GET', '/auditoria', { params: { proyectoId: P, size: 500 } })
  ok(
    'las preguntas no van a la bitácora del sistema',
    r.status === 200 && !(r.data?.content ?? []).some((a) => a.accion.startsWith('PREGUNTA')),
    det(r),
  )

  // ───────────────────────────── Diccionario
  sec('6. Diccionario y base de la IA')
  r = await llamar(E, 'GET', '/diccionario')
  ok('estudiante lee el diccionario', r.status === 200 && Array.isArray(r.data), det(r))
  r = await llamar(E, 'POST', '/diccionario', {
    form: new FormData(),
    params: { categoria: 'VIDEO', nombre: 'x', url: 'https://youtu.be/x' },
  })
  ok('estudiante NO puede agregar (403)', r.status === 403, det(r))
  r = await llamar(A, 'POST', '/diccionario', {
    form: archivo('respaldo-general.pdf', PDF),
    params: {
      categoria: 'DOCUMENTO',
      nombre: `Ensayo documento ${MARCA}`,
      descripcion: 'Plantillas',
    },
  })
  ok('admin sube documento', r.status === 201 || r.status === 200, det(r))
  const dd = r.data?.id
  r = await llamar(A, 'POST', '/diccionario', {
    form: new FormData(),
    params: {
      categoria: 'VIDEO',
      nombre: `Ensayo video ${MARCA}`,
      descripcion: 'Videos de apoyo',
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    },
  })
  ok('admin agrega video', r.status === 201 || r.status === 200, det(r))
  const dv = r.data?.id
  const dl = await llamar(E, 'GET', `/diccionario/${dd}/download`, { crudo: true })
  ok(
    'descarga documento del diccionario',
    dl.status === 200 && dl.buf.slice(0, 5).toString() === '%PDF-',
    `${dl.status}`,
  )
  r = await llamar(A, 'POST', `/diccionario/${dd}/ia`)
  // Con el servicio de IA levantado (SAD_UCB_IA_URL) indexa y responde 200; sin él, 503. Las dos son
  // correctas: lo que no puede pasar es un 500. Enseguida se quita de la base, para no dejarla sucia.
  ok('"Usar en la IA" responde 200 (con IA) o 503 (sin IA)', r.status === 200 || r.status === 503, det(r))
  r = await llamar(A, 'DELETE', `/diccionario/${dd}/ia`)
  ok('"Quitar de la IA" limpia el estado', r.status === 200 || r.status === 204, det(r))
  r = await llamar(A, 'DELETE', `/diccionario/${dd}`)
  const r2 = await llamar(A, 'DELETE', `/diccionario/${dv}`)
  ok(
    'admin borra los dos de prueba',
    (r.status === 204 || r.status === 200) && (r2.status === 204 || r2.status === 200),
    det(r) + ' / ' + det(r2),
  )

  // ───────────────────────────── Usuarios (ADMINISTRADOR)
  sec('7. Gestión de usuarios (ADMINISTRADOR)')
  r = await llamar(E, 'GET', '/usuarios')
  ok('usuario normal NO accede a /usuarios (403)', r.status === 403, det(r))
  r = await llamar(A, 'POST', '/usuarios', {
    json: {
      nombre: 'Ensayo Alta',
      email: `ensayo.alta.${MARCA}@ucb.edu.bo`,
      password: PASS,
      rolSistema: 'USUARIO',
    },
  })
  ok('admin crea usuario', r.status === 201 || r.status === 200, det(r))
  const nu = r.data
  r = await llamar(A, 'GET', '/usuarios', { params: { q: `ensayo.alta.${MARCA}` } })
  ok('búsqueda por correo', r.data?.content?.length === 1, det(r))
  r = await llamar(A, 'DELETE', `/usuarios/${nu.id}`)
  ok('desactiva usuario', r.status === 204 || r.status === 200, det(r))
  ok('usuario desactivado no puede entrar', !(await entrar(nu.email, PASS)))
  r = await llamar(A, 'PUT', `/usuarios/${nu.id}`, {
    json: { nombre: nu.nombre, email: nu.email, rolSistema: 'USUARIO', activo: true },
  })
  ok('reactiva usuario', r.status === 200, det(r))
  ok('usuario reactivado vuelve a entrar', !!(await entrar(nu.email, PASS)))
  r = await llamar(A, 'DELETE', `/usuarios/${(await llamar(A, 'GET', '/auth/me')).data.id}`)
  ok('ADMINISTRADOR no puede desactivarse a sí mismo (409)', r.status === 409, det(r))

  // Restablecer contraseña: el único camino cuando alguien la olvida, porque el
  // sistema no manda correos. Se ejercita el ciclo entero —generar, entrar con
  // la temporal, chocar contra el candado, definir la propia, volver a
  // trabajar— porque el candado es lo que no se puede probar de otra forma:
  // cambia el comportamiento de TODA la API para ese usuario.
  const sesionPrevia = await entrar(nu.email, PASS)
  ok('el usuario tiene una sesión abierta antes del reset', !!sesionPrevia)
  r = await llamar(A, 'POST', `/usuarios/${nu.id}/resetear-password`)
  ok('admin restablece la contraseña', r.status === 200, det(r))
  const passTemporal = r.data?.password
  ok('devuelve una contraseña dictable (xxxx-xxxx-xxxx)', /^[a-z2-9]{4}(-[a-z2-9]{4}){2}$/.test(passTemporal ?? ''), passTemporal)
  ok('la contraseña anterior deja de servir', !(await entrar(nu.email, PASS)))
  // `entrar` devuelve el par de tokens, no el string: sin `.accessToken` el header
  // sale como "Bearer [object Object]" y todo responde 401.
  const T = (await entrar(nu.email, passTemporal))?.accessToken
  ok('se entra con la temporal', !!T)
  r = await llamar(T, 'GET', '/proyectos')
  ok('con contraseña temporal, el resto de la API responde 403', r.status === 403, det(r))
  ok('y el 403 se distingue del de permisos', r.data?.title === 'Contraseña temporal', det(r))
  r = await llamar(T, 'GET', '/auth/me')
  ok('el perfil sí se puede ver', r.status === 200 && r.data?.passwordTemporal === true, det(r))
  r = await llamar(T, 'POST', '/auth/cambiar-password', {
    json: { passwordActual: passTemporal, passwordNueva: PASS },
  })
  ok('define una contraseña propia', r.status === 204 || r.status === 200, det(r))
  const YA = (await entrar(nu.email, PASS))?.accessToken
  r = await llamar(YA, 'GET', '/proyectos')
  ok('tras definirla, la API vuelve a funcionar', r.status === 200, det(r))
  r = await llamar(YA, 'GET', '/auth/me')
  ok('y la marca de temporal se apagó', r.data?.passwordTemporal === false, det(r))
  r = await llamar(A, 'GET', '/auditoria', { params: { accion: 'USUARIO_PASSWORD_RESETEADO' } })
  ok(
    'el reset quedó en la bitácora SIN la contraseña',
    r.data?.content?.some((e) => e.detalle?.includes(nu.email)) &&
      !r.data?.content?.some((e) => e.detalle?.includes(passTemporal)),
    det(r),
  )
  r = await llamar(A, 'POST', `/usuarios/${(await llamar(A, 'GET', '/auth/me')).data.id}/resetear-password`)
  ok('un ADMINISTRADOR no puede restablecer la suya (409)', r.status === 409, det(r))

  // ───────────────────────────── Perfil y borrado de proyecto
  sec('8. Perfil y borrado de proyecto')
  r = await llamar(E, 'POST', '/auth/cambiar-password', {
    json: { passwordActual: 'equivocada1', passwordNueva: 'Nueva2026x' },
  })
  ok('cambiar contraseña con la actual equivocada → 401', r.status === 401, det(r))
  r = await llamar(E, 'POST', '/auth/cambiar-password', {
    json: { passwordActual: PASS, passwordNueva: 'Nueva2026x' },
  })
  ok('cambia contraseña', r.status === 204 || r.status === 200, det(r))
  r = await llamar(E, 'GET', '/auth/me')
  ok('la sesión anterior queda invalidada', r.status === 401, det(r))
  ok('entra con la contraseña nueva', !!(await entrar(estudianteEmail, 'Nueva2026x')))

  r = await llamar(D, 'DELETE', `/proyectos/${P}`)
  ok('GERENTE no borra un proyecto con fases aprobadas (409)', r.status === 409, det(r))
  r = await llamar(A, 'DELETE', `/proyectos/${P}`)
  ok('proyecto con fases aprobadas no se borra (409)', r.status === 409, det(r))
  r = await llamar(D, 'POST', '/proyectos', {
    json: {
      nombre: `Ensayo borrable ${MARCA}`,
      razonSocial: 'Borrable',
      fechaInicio: '2026-03-01',
      fechaFin: '2026-04-01',
      horasPresupuestadas: null,
      moneda: 'USD',
      periodo: '2026-2',
      rolCreador: 'SUPERVISOR',
      miembros: [],
    },
  })
  const pb = r.data?.id
  r = await llamar(A, 'DELETE', `/proyectos/${pb}`)
  ok('admin borra un proyecto sin fases aprobadas', r.status === 204 || r.status === 200, det(r))

  // Como lo hace ahora el frontend (api/auth.ts): access token en el header.
  r = await llamar(doc.accessToken, 'POST', '/auth/logout')
  ok('logout con el header Authorization (204)', r.status === 204, det(r))
  r = await llamar(doc.accessToken, 'GET', '/auth/me')
  ok('access token revocado tras logout', r.status === 401, det(r))
  // Esta línea fue una nota informativa hasta el 2026-09-21, porque el backend revocaba solo el
  // access token y el refresh seguía canjeable siete días más — o sea que cerrar sesión no cerraba
  // la sesión. Ya es una comprobación de verdad.
  r = await llamar(null, 'POST', '/auth/refresh', { json: { refreshToken: doc.refreshToken } })
  ok('el refresh token también muere con el logout', r.status === 401, det(r))

  console.log(
    `\nProyecto del ensayo: ${P}  ·  docente ${docenteEmail}  ·  estudiante ${estudianteEmail} (${docId}/${estId})`,
  )
} catch (e) {
  ok('el ensayo terminó sin excepción', false, e.stack)
}

const fallos = resultados.filter((x) => !x.ok)
console.log(`\n${resultados.length - fallos.length}/${resultados.length} comprobaciones OK`)
for (const f of fallos) console.log(`  ✗ [${f.seccion}] ${f.desc}  → ${f.detalle}`)
process.exit(fallos.length ? 1 : 0)
