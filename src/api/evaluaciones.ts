import { http } from '@/api/http'

/**
 * Evaluación del desempeño de los miembros del proyecto.
 *
 * Es la parte pedagógica del sistema: un **revisor** (docente o supervisor) le
 * pone nota de 0 a 100 a cada integrante del equipo, con una rúbrica de cuatro criterios
 * de 0 a 25 desde el 2026-11-11 (V73).
 *
 * Comportamiento verificado contra el backend el 2026-09-08:
 *
 * - **Es un upsert por `(proyecto, usuario)`**: el segundo `POST` sobre el mismo
 *   usuario devuelve el **mismo `id`** con la nota nueva. No hay `PUT` ni
 *   `DELETE`; corregir una nota es volver a postear.
 * - Responde `201` también cuando actualiza, no `200`.
 * - `nota` es decimal (85.5 se guarda tal cual), acotada a 0–100 por `@Min`/`@Max`.
 * - La autoevaluación **está permitida**: un revisor puede ponerse nota a sí mismo.
 *
 * **`GET` y `POST` exigen los dos rol revisor**: un operativo recibe 403 en
 * ambos, y un ADMINISTRADOR pasa por su bypass habitual. Hasta el 2026-09-08 el
 * `GET` estaba abierto a cualquier miembro —un estudiante podía leer las notas
 * de todo el equipo llamando a la API— y que no las viera dependía de que la UI
 * no se las dibujara. El backend lo cerró y se verificó; que
 * `PanelEvaluaciones` se muestre solo a revisores ahora coincide con lo que el
 * servidor permite, en vez de taparlo.
 *
 * Consecuencia de ese cierre: **un estudiante no puede ver su propia nota**. Es
 * lo correcto por defecto (nadie ve las de los demás), pero si alguna vez se
 * quiere devolverle la suya hace falta un endpoint nuevo, no relajar este.
 *
 * Un `usuarioId` que no existe responde 404 con el motivo (antes era un 500).
 * Igual no se llega desde la UI: el miembro se elige de una lista.
 */

/**
 * La rúbrica (backend V73, 2026-11-11, aprobada por el Dr. Mendoza): cuatro criterios de 0 a 25. La nota es la suma
 * y la calcula el backend. Los criterios, con su nombre, están en `lib/rubrica`.
 */
export interface PuntajesRubrica {
  conocimiento: number
  papeles: number
  equipo: number
  plazos: number
}

export interface Evaluacion {
  id: number
  proyectoId: number
  /** A quién se evalúa. */
  usuarioId: number
  /** Quién puso la nota. */
  evaluadoPor: number
  /** Con la rúbrica, la suma de los cuatro criterios. */
  nota: number
  /** `null` en una evaluación anterior a la rúbrica, que solo tiene la nota. */
  puntajes: PuntajesRubrica | null
  comentario: string | null
  creadoEn: string
}

/** Se califica con la rúbrica: el backend todavía acepta una `nota` directa, pero la pantalla ya no la usa. */
export interface EvaluacionCreate {
  usuarioId: number
  puntajes: PuntajesRubrica
  comentario: string | null
}

export function listarEvaluaciones(proyectoId: number) {
  return http.get<Evaluacion[]>(`/proyectos/${proyectoId}/evaluaciones`).then((r) => r.data)
}

/** Alta y corrección son la misma llamada: el backend hace upsert por miembro. */
export function guardarEvaluacion(proyectoId: number, body: EvaluacionCreate) {
  return http.post<Evaluacion>(`/proyectos/${proyectoId}/evaluaciones`, body).then((r) => r.data)
}
