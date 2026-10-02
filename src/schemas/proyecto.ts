import { z } from 'zod'
import { FORMATO_PERIODO } from '@/lib/periodo'
import { errorDuracion, errorFechaFueraDeRango, errorInicioAnterior, hoy } from '@/lib/fecha'
import { MAX_HORAS_PRESUPUESTADAS } from '@/schemas/limites'
import type { Moneda, RolProyecto } from '@/types/domain'

/**
 * Formulario de creación de proyecto (Figura 16).
 *
 * Espejo de `ProyectoCreateRequest` del backend: `nombre` y `razonSocial`
 * ≤ 200, fechas obligatorias, `horasPresupuestadas` ≥ 0 y opcional.
 * Las fechas se manejan como `Date` (lo que devuelve el DatePicker) y se
 * serializan a "YYYY-MM-DD" con `aFechaIso` recién al enviar.
 */

// Arrays mutables a propósito: el prop `options` de PrimeVue es `any[]` y
// rechaza un `readonly` (TS4104).
export const MONEDAS: { valor: Moneda; etiqueta: string }[] = [
  { valor: 'BOB', etiqueta: 'Bolivianos (Bs.)' },
  { valor: 'USD', etiqueta: 'Dólares (US$)' },
]

/**
 * El rol que el creador tendrá **en este** proyecto. Se elige al crear porque
 * el RBAC es por proyecto: no se hereda de ningún rol global.
 */
export const ROLES_PROYECTO: { valor: RolProyecto; etiqueta: string; grupo: string }[] = [
  { valor: 'SOCIO', etiqueta: 'Socio', grupo: 'Aprobador' },
  { valor: 'GERENTE', etiqueta: 'Gerente', grupo: 'Revisor' },
  { valor: 'SUPERVISOR', etiqueta: 'Supervisor', grupo: 'Revisor' },
  { valor: 'SENIOR', etiqueta: 'Senior', grupo: 'Operativo' },
  { valor: 'JUNIOR', etiqueta: 'Junior', grupo: 'Operativo' },
]

const camposComunes = {
  nombre: z
    .string()
    .trim()
    .min(1, 'Ingresa el nombre del proyecto')
    .max(200, 'Máximo 200 caracteres'),
  razonSocial: z
    .string()
    .trim()
    .min(1, 'Ingresa la razón social de la entidad auditada')
    .max(200, 'Máximo 200 caracteres'),
  fechaInicio: z.date({ error: 'Selecciona la fecha de inicio' }),
  fechaFin: z.date({ error: 'Selecciona la fecha de fin' }),
  horasPresupuestadas: z
    .number({ error: 'Debe ser un número' })
    .min(0, 'No puede ser negativo')
    .max(MAX_HORAS_PRESUPUESTADAS, 'No puede superar 999.999,99 horas')
    .nullable(),
  moneda: z.enum(['BOB', 'USD'], { error: 'Selecciona una moneda' }),
}

/**
 * Espejo del `@Pattern` del backend, que rechaza cualquier otra forma — incluso
 * un espacio al final. La UI lo arma con dos selectores, así que esto es una
 * red, no la validación que el usuario va a ver.
 */
const periodoValido = z
  .string()
  .regex(FORMATO_PERIODO, 'El período debe tener el formato AAAA-N (por ejemplo, 2026-2)')

/** Piso, techo y duración máxima del encargo (2026-10-01), iguales que en el backend (`FechasRazonables`). */
function fechasRazonables(d: { fechaInicio: Date; fechaFin: Date }, ctx: z.RefinementCtx) {
  const inicio = errorFechaFueraDeRango(d.fechaInicio)
  if (inicio) ctx.addIssue({ code: 'custom', path: ['fechaInicio'], message: inicio })
  const fin = errorFechaFueraDeRango(d.fechaFin)
  if (fin) ctx.addIssue({ code: 'custom', path: ['fechaFin'], message: fin })
  const duracion = errorDuracion(d.fechaInicio, d.fechaFin)
  if (duracion)
    ctx.addIssue({
      code: 'custom',
      path: ['fechaFin'],
      message: `El encargo ${duracion.toLowerCase()}`,
    })
}

const fechasCoherentes = {
  message: 'La fecha de fin no puede ser anterior a la de inicio',
  path: ['fechaFin'],
}

export const proyectoSchema = z
  .object({
    ...camposComunes,
    // Obligatorio al crear: de acá en adelante todo proyecto nace con cohorte.
    periodo: periodoValido,
    rolCreador: z.enum(['SOCIO', 'GERENTE', 'SUPERVISOR', 'SENIOR', 'JUNIOR'], {
      error: 'Selecciona tu rol en el proyecto',
    }),
  })
  .refine((d) => d.fechaFin >= d.fechaInicio, fechasCoherentes)
  .superRefine(fechasRazonables)
  // Un encargo nuevo se planifica de hoy en adelante (2026-10-01). Al editar no aplica igual: ver EditarProyecto.
  .refine((d) => !errorInicioAnterior(d.fechaInicio, hoy()), {
    message: 'La fecha de inicio no puede ser anterior a hoy',
    path: ['fechaInicio'],
  })

/**
 * Edición de datos generales. Dos diferencias con el alta, las dos del backend:
 *
 * - **Sin `rolCreador`**: el rol se fija al crear y se cambia por el módulo de
 *   miembros, no editando el proyecto.
 * - **`periodo` acepta `null`**: un proyecto anterior al campo no tiene cohorte
 *   y debe poder editarse sin inventarle una. Ojo, el backend hace
 *   `setPeriodo(request.periodo())` **siempre**, así que omitir el campo no
 *   significa "dejarlo como está" sino **borrarlo** — el formulario tiene que
 *   mandar el valor actual explícitamente.
 */
export const proyectoEditarSchema = z
  .object({ ...camposComunes, periodo: periodoValido.nullable() })
  .refine((d) => d.fechaFin >= d.fechaInicio, fechasCoherentes)
  .superRefine(fechasRazonables)

export type ProyectoEditarForm = z.infer<typeof proyectoEditarSchema>

export type ProyectoForm = z.infer<typeof proyectoSchema>
