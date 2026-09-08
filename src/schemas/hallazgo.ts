import { z } from 'zod'

/**
 * Hallazgo de auditoría. Espejo de `HallazgoRequest`, con una diferencia
 * deliberada: **el backend no exige nada**.
 *
 * Un `POST {}` responde 201 y crea un hallazgo con los cinco campos en `null`
 * (verificado el 2026-09-08). Como cualquier miembro puede crear hallazgos y la
 * tabla es compartida, sin una guarda acá bastaría un clic de más para llenarla
 * de filas vacías que nadie sabe si borrar. De ahí el `superRefine`: los cinco
 * siguen siendo opcionales por separado, pero al menos uno tiene que decir algo.
 *
 * Las columnas son `TEXT` en Postgres, sin límite de largo; el tope de 5000 es
 * una barrera de cordura del frontend, no una regla del servidor.
 */
const campo = z
  .string()
  .trim()
  .max(5000, 'Máximo 5000 caracteres')
  .nullable()
  // Un campo vacío se manda como null, no como "": guardar la cadena vacía
  // haría que la fila se vea "llena" en la tabla sin contener nada.
  .transform((v) => v || null)

export const hallazgoSchema = z
  .object({
    condicion: campo,
    criterio: campo,
    causa: campo,
    efecto: campo,
    recomendacion: campo,
  })
  .superRefine((valores, ctx) => {
    if (Object.values(valores).every((v) => v === null)) {
      ctx.addIssue({
        code: 'custom',
        path: ['condicion'],
        message: 'Llena al menos uno de los campos del hallazgo.',
      })
    }
  })

export type HallazgoForm = z.infer<typeof hallazgoSchema>

/**
 * Los cinco campos en el orden en que se presentan y se leen. Es la estructura
 * clásica del hallazgo de auditoría: qué se encontró, contra qué norma, por qué
 * pasó, qué consecuencia tiene y qué hacer al respecto.
 */
export const CAMPOS_HALLAZGO = [
  {
    clave: 'condicion',
    etiqueta: 'Condición',
    ayuda: 'Qué se encontró: la situación observada.',
  },
  {
    clave: 'criterio',
    etiqueta: 'Criterio',
    ayuda: 'Contra qué se compara: norma, política o NIA aplicable.',
  },
  { clave: 'causa', etiqueta: 'Causa', ayuda: 'Por qué ocurrió.' },
  { clave: 'efecto', etiqueta: 'Efecto', ayuda: 'Qué consecuencia tiene o podría tener.' },
  {
    clave: 'recomendacion',
    etiqueta: 'Recomendación',
    ayuda: 'Qué se propone hacer para corregirlo.',
  },
] as const satisfies readonly { clave: keyof HallazgoForm; etiqueta: string; ayuda: string }[]
