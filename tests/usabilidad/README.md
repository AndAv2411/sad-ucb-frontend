# Análisis de la prueba piloto

Dos scripts para sacar los resultados del piloto (tareas y SUS) apenas termina, para la sección de resultados de la
tesis. Solo usan la biblioteca estándar de Python; se corren con `uv run python` desde la carpeta del frontend.

## Pasos de la ruta individual (el piloto que se hizo, 22 y 23 de octubre), desde la base

```powershell
uv run python tests/usabilidad/pasos.py --desde 2026-10-22 --excluir 8,9 --codigos codigos.csv --salida informe-pasos.md
```

- Mide los 10 pasos de `docs/guia-rapida/guia-rapida.html` por participante (completado, hora y duración) y la parte en
  equipo como una línea de tiempo por rol. Los criterios de cada paso están en el docstring.
- `--codigos` es un CSV `email,codigo` que une nombre y código: va **fuera del repo**. El informe identifica solo por
  código (E01…) y por rol.
- Necesita la base arriba. Basta Docker con el contenedor de la base (`docker compose up -d db` en el backend): no hace
  falta el backend ni ngrok.
- Los proyectos 8 y 9 son pruebas del autor.

## Tareas por equipo (T1 a T8, el plan del 19 de octubre que no se hizo), desde la base

```powershell
uv run python tests/usabilidad/tareas.py --desde 2026-10-19 --fin-sesion "2026-10-19 12:00" --salida informe-tareas.md
```

- Lee `sad_ucb_piloto` (o la que se diga con `--base`) por `docker exec` al contenedor `sad-ucb-backend-db-1`: la base
  tiene que estar arriba (`docker compose up -d` en el backend, o el piloto levantado).
- Toma los proyectos creados desde `--desde`; `--excluir 12,15` deja fuera los de prueba (por ejemplo, el del ensayo).
- Para cada equipo y cada tarea T1 a T8 (las del plan, `docs/plan-manual-y-usabilidad.md`): si se hizo, quién (por
  **rol**, nunca por nombre), cuándo terminó y dos medidas de tiempo, porque sin observador no se sabe cuándo empezó
  cada uno a leer la consigna: la **duración** (de la primera a la última acción de la tarea, cota inferior) y el tiempo
  **desde que entró** al proyecto (cota superior).
- `--fin-sesion` separa lo hecho en clase de lo hecho después, desde las casas.
- Cuenta también los desvíos (algo observado, rechazado o borrado) y los errores de «Estado del sistema».

Probado el 2026-10-16 contra la base de desarrollo con los proyectos de la guía (`--base sad_ucb --desde 2026-10-16
--solo 397,398,399,406`): detecta el equipo sin integrantes y la 1.1 que quedó sin revisar.

## SUS, desde el formulario

```powershell
uv run python tests/usabilidad/sus.py respuestas.csv --salida informe-sus.md
```

- `respuestas.csv`: la hoja vinculada al formulario, Archivo → Descargar → «Valores separados por comas (.csv)».
- Reconoce las columnas por su texto (las del formulario de `docs/formulario-sus.md`), no por su posición.
- Por participante, el puntaje de Brooke (0 a 100); en total, media, desviación, intervalo de confianza al 95 % con t de
  Student, mediana, cuántos superan 68, el adjetivo de media más cercana (Bangor et al., 2009; las medias vienen de
  fuentes secundarias: verificarlas antes de citarlas), la distribución, la media por ítem, por rol, por dispositivo y
  por experiencia previa, y las respuestas abiertas.
- Un código repetido cuenta una vez; una fila incompleta se descarta y se avisa al final.

Probado con 18 respuestas inventadas, incluidos los casos de control (todo neutral = 50, lo mejor = 100, lo peor = 0),
un código repetido y una fila incompleta.

Los informes llevan datos de los estudiantes (aunque sin nombres): guardarlos fuera del repo, junto a la copia de la
base, en `SAD-UCB-credenciales`.
