# Pruebas del frontend

Separadas por tipo. Las de los otros dos repos siguen la misma división (`sad-ucb-backend/src/test/`,
`sad-ucb-ia/tests/`).

| Carpeta | Tipo | Qué prueba | Cómo se corre |
|---|---|---|---|
| `unitarias/` | Unitarias | 166 archivos `*.spec.ts` (1423 tests) (Vitest + Vue Test Utils, jsdom): la lógica pura de `src/lib`, los esquemas de validación, los clientes de la API y los componentes y vistas montados con la API simulada. Mismo árbol que `src/`. `setup.ts` simula lo que jsdom no trae. | `npx vitest run` (y `TZ=UTC npx vitest run`, como la CI) |
| `integracion/` | Integración (de punta a punta) | `ensayo-ciclo.mjs`: recorre el ciclo completo de un proyecto contra el backend real y su base (registro, equipo, las 12 sub-fases, firmas, archivos, IA, MPA, permisos). 196 comprobaciones. | Con el backend levantado: `node tests/integracion/ensayo-ciclo.mjs` |
| `regresion/` | Regresión | Cuatro auditorías automáticas sobre 29 pantallas, en tema claro y oscuro: contraste WCAG AA (`contraste.mjs`), desbordes y solapamientos (`auditar.mjs`), teclado (`teclado.mjs`) y movimiento (`movimiento.mjs`). Tienen que dar cero. | `node tests/regresion/preparar.mjs`, después cada una |
| `usabilidad/` | Usabilidad | Análisis de la prueba piloto: `tareas.py` (eficacia y tiempos por tarea, desde la bitácora) y `sus.py` (puntaje SUS del formulario). Ver su README. | `uv run python tests/usabilidad/...` |

La **regresión automática** es además la CI (`.github/workflows/ci.yaml`): en cada push corre oxlint, ESLint, la
verificación de tipos, todas las unitarias (en UTC) y el build de producción.
