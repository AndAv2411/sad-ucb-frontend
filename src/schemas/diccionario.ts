import { z } from 'zod'

/**
 * Alta de un documento del diccionario. Espejo de los `@RequestParam` de
 * `POST /diccionario`.
 *
 * Las dos categorías piden cosas distintas y **se excluyen**: un `DOCUMENTO`
 * lleva archivo y no url; un `VIDEO` lleva url y no archivo. El backend lo
 * valida (400 "Los documentos de categoría VIDEO requieren una url" / "El
 * archivo está vacío"), pero conviene atajarlo antes de gastar una subida.
 *
 * El **archivo no está en este esquema**: se valida en el componente, donde se
 * puede mirar el `File` real (tipo MIME y tamaño), igual que en
 * `SubidaEvidencias`. Acá va lo que es texto.
 *
 * Largos tomados de la tabla `diccionario_documento`: `nombre VARCHAR(200)` y
 * `url_storage VARCHAR(500)` —donde se guarda el enlace del video—, así que
 * pasarse no da un 400 sino un error de base de datos.
 */
export const documentoDiccionarioSchema = z
  .object({
    categoria: z.enum(['DOCUMENTO', 'VIDEO']),
    nombre: z
      .string()
      .trim()
      .min(1, 'Escribe un nombre')
      .max(200, 'Máximo 200 caracteres'),
    // `descripcion` es TEXT en la base, sin tope real; el límite corto es de la
    // UI: acá funciona como nombre de sección del listado, no como descripción
    // larga, y un párrafo entero rompería la agrupación de la pantalla.
    descripcion: z
      .string()
      .trim()
      .max(80, 'Máximo 80 caracteres')
      .nullable()
      .transform((v) => v || null),
    url: z
      .string()
      .trim()
      .max(500, 'Máximo 500 caracteres')
      .nullable()
      .transform((v) => v || null),
    /** La descripción de texto libre (2026-09-28). `TEXT` con el tope de 5.000 de la app. */
    detalle: z
      .string()
      .trim()
      .max(5000, 'Máximo 5000 caracteres')
      .nullable()
      .optional()
      .transform((v) => v || null),
  })
  .superRefine((valores, ctx) => {
    if (valores.categoria !== 'VIDEO') return

    if (!valores.url) {
      ctx.addIssue({ code: 'custom', path: ['url'], message: 'Pega el enlace del video.' })
      return
    }
    // Se exige una url absoluta http/https: es la que después se abre o se
    // incrusta, y `lib/diccionario` descarta cualquier otro esquema.
    let protocolo = ''
    try {
      protocolo = new URL(valores.url).protocol
    } catch {
      /* cae en el mensaje de abajo */
    }
    if (protocolo !== 'http:' && protocolo !== 'https:') {
      ctx.addIssue({
        code: 'custom',
        path: ['url'],
        message: 'El enlace tiene que empezar con http:// o https://',
      })
    }
  })

export type DocumentoDiccionarioForm = z.infer<typeof documentoDiccionarioSchema>
