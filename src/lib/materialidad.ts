/**
 * Cálculo de materialidad (sub-fase 4.1).
 *
 * El backend es la autoridad: guarda `valorCalculado`,
 * `valorDesempenoCalculado` y el rango del criterio. Esto reproduce las mismas
 * fórmulas **solo para la vista previa**, de modo que el auditor vea el número
 * antes de confirmar su redondeo manual — que es lo que realmente se guarda.
 *
 * ⚠️ **Dos escalas distintas de porcentaje en el mismo formulario.** Es la
 * trampa de este contrato, y produce números mal sin dar ningún error:
 *
 * - `porcentajeSeleccionado` y `porcentajeDesempeno` son **fracciones**:
 *   `0.05` = 5 %.
 * - `rangoPieMin` y `rangoPieMax` son **puntos porcentuales**: `3.00` = 3 %,
 *   tal cual aparecen en el Excel de referencia.
 *
 * La UI muestra las tres cosas como porcentaje (el usuario escribe `5`), así
 * que la conversión tiene que pasar por acá y no repetirse suelta en el
 * componente.
 */

/** Lo que el usuario escribe (`5`) → lo que espera el backend (`0.05`). */
export function porcentajeAFraccion(porcentaje: number | null): number | null {
  return porcentaje == null ? null : redondearMonto(porcentaje / 100, 6)
}

/** Lo que devuelve el backend (`0.05`) → lo que se muestra (`5`). */
export function fraccionAPorcentaje(fraccion: number | null): number | null {
  return fraccion == null ? null : redondearMonto(fraccion * 100, 4)
}

/**
 * Redondeo a `decimales` posiciones.
 *
 * Los montos se calculan con números de JavaScript, que no representan `0.05`
 * de forma exacta: `12500000 * 0.05` puede dar `625000.0000000001`. Para una
 * vista previa alcanza con redondear — el valor que se persiste lo recalcula el
 * backend con `BigDecimal`.
 */
export function redondearMonto(valor: number, decimales = 2): number {
  const factor = 10 ** decimales
  return Math.round((valor + Number.EPSILON) * factor) / factor
}

/**
 * Materialidad = base × porcentaje (con el porcentaje **en fracción**).
 * Devuelve `null` si falta cualquiera de los dos: mostrar un 0 sugeriría que el
 * cálculo está hecho y da cero, que es distinto de no poder calcularlo.
 */
export function calcularMaterialidad(
  valorBase: number | null,
  fraccion: number | null,
): number | null {
  if (valorBase == null || fraccion == null) return null
  return redondearMonto(valorBase * fraccion)
}

/**
 * Extremo del rango del criterio, con el porcentaje **en puntos** — de ahí la
 * división entre 100 que el otro cálculo no lleva.
 */
export function calcularCriterio(valorBase: number | null, puntos: number | null): number | null {
  if (valorBase == null || puntos == null) return null
  return redondearMonto(valorBase * (puntos / 100))
}

/**
 * Diferencia entre lo calculado y lo que el auditor redondeó a mano, para
 * mostrarla junto al campo. No es un error: redondear es criterio profesional.
 * Lo que sí conviene es que la diferencia esté a la vista y no escondida.
 */
export function diferenciaRedondeo(
  calculado: number | null,
  redondeado: number | null,
): number | null {
  if (calculado == null || redondeado == null) return null
  return redondearMonto(redondeado - calculado)
}

const comoPorcentaje = (n: number) => `${n.toLocaleString('es-BO', { maximumFractionDigits: 2 })} %`

/**
 * ¿Un % elegido cae dentro del rango elegido para él? Devuelve el motivo, o `null`. Nació para el % seleccionado
 * y su rango PIE (2026-09-22) y se reutiliza para el % de desempeño y su rango (2026-09-23): `nombre` y
 * `rango` son los textos del mensaje.
 *
 * Los tres valores están **en unidades de pantalla**: el rango va en puntos porcentuales y el porcentaje
 * como porcentaje (5 = 5 %), así que se comparan tal cual. Es la misma regla del backend
 * (`MaterialidadService`), que compara con el porcentaje en fracción por 100.
 *
 * Los bordes cuentan como dentro: 5 % en un rango de 3 a 5 es válido. Sin los tres valores no hay nada
 * que comparar, y con el rango invertido tampoco: ese caso ya tiene su propio error y un segundo aviso
 * encima solo confundiría.
 */
export function motivoPorcentajeFueraDelRango(
  porcentaje: number | null | undefined,
  rangoMin: number | null | undefined,
  rangoMax: number | null | undefined,
  nombre = '% seleccionado',
  rango = 'rango PIE',
): string | null {
  if (porcentaje == null || rangoMin == null || rangoMax == null) return null
  if (rangoMax < rangoMin) return null
  if (porcentaje >= rangoMin && porcentaje <= rangoMax) return null
  return `El ${nombre} (${comoPorcentaje(porcentaje)}) tiene que estar dentro del ${rango} (${comoPorcentaje(rangoMin)} – ${comoPorcentaje(rangoMax)}).`
}

/** Los textos del % de desempeño y su rango, para que el esquema y el formulario digan lo mismo. */
export function motivoDesempenoFueraDeRango(
  porcentaje: number | null | undefined,
  rangoMin: number | null | undefined,
  rangoMax: number | null | undefined,
): string | null {
  return motivoPorcentajeFueraDelRango(porcentaje, rangoMin, rangoMax, '% de desempeño', 'rango de desempeño')
}

/**
 * En la materialidad de desempeño se **elige primero el rango** y después el % usado (ejemplo de la cátedra:
 * rango 70 %–80 %, % elegido 75 %). Con un % y el rango incompleto, devuelve el motivo.
 */
export const RANGO_DESEMPENO_PRIMERO = 'Elige el rango de desempeño antes de indicar el % usado.'


/**
 * Sobre qué monto se calcula la materialidad de desempeño: la global **ya redondeada** si el auditor la
 * redondeó, y si no, la calculada (2026-09-23).
 *
 * Antes era siempre la redondeada, y eso dejaba afuera un caso real: la práctica de BEBA de la cátedra
 * **no redondea nada** y saca el desempeño del valor con todos sus decimales. Sin redondeo, la pantalla no
 * mostraba ningún desempeño y no decía por qué. El caso MACOFI, que sí redondea, sigue igual: cuando hay
 * redondeo, manda el redondeo. Es la misma regla que `MaterialidadService.baseDeDesempeno` del backend.
 */
export function baseDeDesempeno(
  valorRedondeado: number | null | undefined,
  valorCalculado: number | null | undefined,
): number | null {
  return valorRedondeado ?? valorCalculado ?? null
}

/**
 * Las cuatro bases de la tabla de la cátedra, con el rango de porcentaje que corresponde a cada una según
 * la entidad sea PIE (o listada en bolsa) o no.
 *
 * **Los ocho rangos están confirmados por dos casos independientes** —MACOFI/SOBOCE y BEBA—, que traen la
 * misma tabla. Por eso se pueden ofrecer como sugerencia: no son un invento nuestro. Van en **puntos
 * porcentuales**, como `rangoPieMin`/`rangoPieMax` (3 = 3 %).
 *
 * Es una sugerencia y no una imposición: el punto de referencia sigue siendo texto libre y el auditor
 * puede escribir otra base o mover el rango a mano.
 */
export interface BaseReferencia {
  clave: 'INGRESOS' | 'ACTIVOS' | 'UTILIDAD' | 'PATRIMONIO'
  nombre: string
  /** Cómo aparece escrita en los papeles, para reconocerla en el texto libre. */
  sinonimos: string[]
  pie: readonly [number, number]
  noPie: readonly [number, number]
}

export const BASES_REFERENCIA: readonly BaseReferencia[] = [
  {
    clave: 'INGRESOS',
    nombre: 'Ingresos',
    sinonimos: ['ingreso', 'ingresos', 'ventas', 'ventas netas', 'ingresos brutos'],
    pie: [0.5, 1],
    noPie: [0.5, 3],
  },
  {
    clave: 'ACTIVOS',
    nombre: 'Activo total',
    sinonimos: ['activo', 'activos', 'activo total', 'total activo', 'total activos', 'total de activos'],
    pie: [0.5, 1],
    noPie: [0.5, 3],
  },
  {
    clave: 'UTILIDAD',
    nombre: 'Utilidad antes de impuestos',
    sinonimos: [
      'utilidad antes de impuestos',
      'utilidad antes de impuesto',
      'ganancia antes de impuestos',
      'ganancia antes de impuesto',
      'uai',
      'u ant impuestos',
      'utilidad',
    ],
    pie: [3, 5],
    noPie: [3, 10],
  },
  {
    clave: 'PATRIMONIO',
    nombre: 'Patrimonio',
    sinonimos: ['patrimonio', 'patrimonio neto', 'activo neto'],
    pie: [0.5, 2],
    noPie: [1, 5],
  },
] as const

/** El rango que la tabla da para esa base, según el tipo de entidad. */
export function rangoDeBase(base: BaseReferencia, empresaPie: boolean): readonly [number, number] {
  return empresaPie ? base.pie : base.noPie
}

/**
 * Deja un texto comparable: sin acentos, sin puntuación, en minúsculas y con los espacios colapsados.
 * "U.ANT.IMPUESTOS" y "Utilidad antes de impuestos" tienen que poder reconocerse igual.
 */
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/**
 * Qué base de la tabla es el punto de referencia escrito, o `null` si no es ninguna de las cuatro.
 *
 * Se usa para resaltar la fila que corresponde y para avisar si el rango no coincide con el de la tabla.
 * No cambia nada por su cuenta: el texto libre sigue valiendo.
 */
export function baseDesdeTexto(texto: string | null | undefined): BaseReferencia | null {
  const t = normalizar(texto ?? '')
  if (!t) return null
  // El sinónimo tiene que ser el **comienzo** del texto, no aparecer en cualquier parte: "Costo de ventas"
  // no es "Ventas", y tratarlo como ingresos sugeriría un rango equivocado. Entre los que encajan gana el
  // más largo, o "utilidad" se comería a "utilidad antes de impuestos".
  let mejor: { base: BaseReferencia; largo: number } | null = null
  for (const base of BASES_REFERENCIA) {
    for (const s of base.sinonimos) {
      const n = normalizar(s)
      if ((t === n || t.startsWith(`${n} `)) && (!mejor || n.length > mejor.largo)) {
        mejor = { base, largo: n.length }
      }
    }
  }
  return mejor?.base ?? null
}

/**
 * ¿El rango escrito coincide con el que la tabla da para esa base y ese tipo de entidad? Devuelve el
 * rango sugerido cuando **no** coincide, y `null` cuando coincide o cuando no hay base reconocida.
 *
 * Sirve para ofrecer el cambio —no para hacerlo solo— cuando alguien marca "Empresa PIE" después de haber
 * cargado el rango, que es el caso en que el número queda silenciosamente mal.
 */
export function rangoSugeridoDistinto(
  puntoReferencia: string | null | undefined,
  empresaPie: boolean,
  rangoMin: number | null | undefined,
  rangoMax: number | null | undefined,
): readonly [number, number] | null {
  const base = baseDesdeTexto(puntoReferencia)
  if (!base) return null
  const [min, max] = rangoDeBase(base, empresaPie)
  return rangoMin === min && rangoMax === max ? null : [min, max]
}

/**
 * La materialidad específica de una cuenta: **materialidad de desempeño × √(saldo ÷ base)**.
 *
 * Sale de los dos casos de la cátedra, que la calculan igual con bases distintas: BEBA con los ingresos
 * (1.474.444,37 × √(10.255.048,79 ÷ 98.296.291,08) = 476.243,09) y MACOFI con el total del activo
 * (11.300 × √(1.096.481 ÷ 2.238.364) = 7.908,86). Las cuatro filas del ejemplo de BEBA dan exacto.
 *
 * Como el resto de 4.1, esto es **solo la vista previa**: el valor que vale lo calcula el backend con
 * `BigDecimal`. Acá se reproduce para que el número esté a la vista mientras se escribe.
 *
 * Devuelve `null` si falta el desempeño o la base, o si la base no es positiva: sin denominador no hay raíz
 * que sacar, y un cero ahí sería presentar como resultado algo que es un dato faltante.
 */
export function calcularMaterialidadEspecifica(
  desempeno: number | null | undefined,
  base: number | null | undefined,
  saldo: number | null | undefined,
): number | null {
  if (desempeno == null || base == null || saldo == null) return null
  if (!(base > 0) || saldo < 0) return null
  return redondearMonto(desempeno * Math.sqrt(saldo / base))
}

/**
 * Dónde cae un valor dentro del criterio mínimo–máximo, para la barra de la pantalla (2026-10-02, pedido del autor:
 * «la pantalla de cálculo de materialidad más linda a la vista»). `posicion` va de 0 a 1 —fuera del rango, pegada al
 * borde que se pasó—; `null` si falta alguno de los tres números o el rango no tiene ancho.
 */
export function posicionEnCriterio(
  valor: number | null,
  minimo: number | null,
  maximo: number | null,
): { posicion: number; dentro: boolean } | null {
  if (valor == null || minimo == null || maximo == null || maximo <= minimo) return null
  const posicion = (valor - minimo) / (maximo - minimo)
  return { posicion: Math.min(1, Math.max(0, posicion)), dentro: posicion >= 0 && posicion <= 1 }
}

/** Un escalón de la escalera de umbrales: un umbral, su tipo y qué parte de la global es (0 a 1). */
export interface EscalonUmbral {
  clave: string
  tipo: 'global' | 'desempeno' | 'especifica'
  tipoEtiqueta: string
  etiqueta: string
  monto: number
  proporcion: number
}

/**
 * La escalera de umbrales de la 4.1 (2026-10-05): la global, la de desempeño y la específica de cada cuenta, de la más
 * amplia a la más estricta (las específicas, de mayor a menor), cada una como parte de la global. Sin la global no hay
 * con qué comparar, y la escalera queda vacía; los umbrales que faltan se saltan.
 */
export function escaleraDeUmbrales(
  global: number | null,
  desempeno: number | null,
  especificas: readonly { cuenta: string; monto: number | null }[],
): EscalonUmbral[] {
  if (global == null || !(global > 0)) return []
  const escalon = (clave: string, tipo: EscalonUmbral['tipo'], tipoEtiqueta: string, etiqueta: string, monto: number) => ({
    clave,
    tipo,
    tipoEtiqueta,
    etiqueta,
    monto,
    proporcion: Math.min(1, Math.max(0, monto / global)),
  })
  const lista: EscalonUmbral[] = [escalon('global', 'global', 'Global', 'Materialidad global', global)]
  if (desempeno != null) lista.push(escalon('desempeno', 'desempeno', 'Desempeño', 'Materialidad de desempeño', desempeno))
  especificas
    .map((e, i) => ({ ...e, i }))
    .filter((e): e is { cuenta: string; monto: number; i: number } => e.monto != null && e.cuenta.trim() !== '')
    .sort((a, b) => b.monto - a.monto)
    .forEach((e) => lista.push(escalon(`especifica-${e.i}`, 'especifica', 'Específica', e.cuenta.trim(), e.monto)))
  return lista
}
