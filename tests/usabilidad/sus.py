"""
Puntaje SUS del piloto a partir de las respuestas del formulario (docs/formulario-sus.md), exportadas a CSV desde la
hoja de cálculo vinculada (Archivo → Descargar → Valores separados por comas).

    uv run python tests/usabilidad/sus.py respuestas.csv [--salida informe-sus.md]

Encuentra las columnas por su texto (no por su posición): las diez afirmaciones del SUS, el código y, si están, el rol,
el dispositivo, si completaron los pasos y las preguntas abiertas. Un código repetido cuenta una sola vez (la primera
respuesta); una fila con un ítem del SUS vacío o fuera de 1 a 5 se descarta y se avisa.

Puntaje por participante (Brooke, 1996): ítems impares, respuesta − 1; pares, 5 − respuesta; la suma por 2,5 (0 a 100).
"""

from __future__ import annotations

import argparse
import csv
import math
import statistics
import sys
import unicodedata
from datetime import datetime

# Las diez afirmaciones de la versión en español validada (Sevilla-Gonzalez et al., 2020), en orden.
ITEMS = [
    "Me gustaría usar esta herramienta frecuentemente.",
    "Considero que esta herramienta es innecesariamente compleja.",
    "Considero que la herramienta es fácil de usar.",
    "Considero necesario el apoyo de personal experto para poder utilizar esta herramienta.",
    "Considero que las funciones de la herramienta están bien integradas.",
    "Considero que la herramienta presenta muchas contradicciones.",
    "Imagino que la mayoría de las personas aprenderían a usar esta herramienta rápidamente.",
    "Considero que el uso de esta herramienta es tedioso.",
    "Me sentí muy confiado al usar la herramienta.",
    "Necesité saber bastantes cosas antes de poder empezar a usar esta herramienta.",
]

# Media del puntaje SUS asociada a cada adjetivo (Bangor, Kortum y Miller, 2009). OJO: tomadas de fuentes secundarias
# el 2026-10-16 (la mejor imaginable figura como 90,9 en unas y 90,0 en otras); verificar contra el artículo original
# antes de citarlas en la tesis. Se usa para nombrar el puntaje medio con el adjetivo de media más cercana.
ADJETIVOS = [
    (12.5, "la peor imaginable"),
    (20.3, "horrible"),
    (35.7, "mala"),
    (50.9, "aceptable (OK)"),
    (71.4, "buena"),
    (85.5, "excelente"),
    (90.9, "la mejor imaginable"),
]
REFERENCIA = 68  # promedio de referencia (Sauro y Lewis, 2016)

# t de Student bilateral al 95 % por grados de libertad.
T95 = {1: 12.706, 2: 4.303, 3: 3.182, 4: 2.776, 5: 2.571, 6: 2.447, 7: 2.365, 8: 2.306, 9: 2.262, 10: 2.228,
       11: 2.201, 12: 2.179, 13: 2.160, 14: 2.145, 15: 2.131, 16: 2.120, 17: 2.110, 18: 2.101, 19: 2.093, 20: 2.086,
       21: 2.080, 22: 2.074, 23: 2.069, 24: 2.064, 25: 2.060, 26: 2.056, 27: 2.052, 28: 2.048, 29: 2.045, 30: 2.042,
       40: 2.021, 60: 2.000, 120: 1.980}


def t95(gl: int) -> float:
    if gl in T95:
        return T95[gl]
    mayores = [k for k in T95 if k > gl]
    return T95[min(mayores)] if mayores else 1.96


def normal(texto: str) -> str:
    """Sin tildes, en minúsculas y sin signos: para reconocer los encabezados aunque Forms los cambie un poco."""
    t = unicodedata.normalize("NFD", texto.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return " ".join("".join(c if c.isalnum() else " " for c in t).split())


def columna(cabeceras: list[str], *claves: str) -> int | None:
    for i, c in enumerate(cabeceras):
        n = normal(c)
        if all(normal(k) in n for k in claves):
            return i
    return None


def puntaje(respuestas: list[int]) -> float:
    return 2.5 * sum((r - 1) if i % 2 == 0 else (5 - r) for i, r in enumerate(respuestas))


def num(x: float, decimales: int = 1) -> str:
    """Con coma decimal, como va en la tesis."""
    return f"{x:.{decimales}f}".replace(".", ",")


def adjetivo(media: float) -> str:
    return min(ADJETIVOS, key=lambda a: abs(a[0] - media))[1]


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("csv", help="Las respuestas exportadas a CSV")
    p.add_argument("--salida", help="Archivo .md donde guardar el informe (si no, se imprime)")
    a = p.parse_args()

    with open(a.csv, encoding="utf-8-sig", newline="") as f:
        filas = list(csv.reader(f))
    if len(filas) < 2:
        sys.exit("El archivo no tiene respuestas.")
    cab, datos = filas[0], filas[1:]

    cols_sus = []
    for item in ITEMS:
        i = columna(cab, item[:45])
        if i is None:
            sys.exit(f"No encontré la columna de «{item}». ¿Se cambió el texto en el formulario?")
        cols_sus.append(i)
    c_codigo = columna(cab, "codigo")
    extras = {
        "Rol": columna(cab, "que rol"),
        "Dispositivo": columna(cab, "desde donde"),
        "Completaron los 7 pasos": columna(cab, "completo", "pasos"),
        "Software de auditoría antes": columna(cab, "software de auditoria"),
    }
    abiertas = {
        "Lo más difícil": columna(cab, "mas dificil"),
        "Lo más útil": columna(cab, "mas util"),
        "Qué cambiarían": columna(cab, "que cambiarias"),
    }

    avisos: list[str] = []
    vistos: set[str] = set()
    participantes: list[dict] = []
    for n, fila in enumerate(datos, start=2):
        codigo = fila[c_codigo].strip().upper() if c_codigo is not None and c_codigo < len(fila) else f"fila {n}"
        if codigo in vistos:
            avisos.append(f"{codigo} repetido (fila {n}): se cuenta solo la primera respuesta.")
            continue
        try:
            resp = [int(fila[i].strip()) for i in cols_sus]
            if any(not 1 <= r <= 5 for r in resp):
                raise ValueError
        except (ValueError, IndexError):
            avisos.append(f"Fila {n} ({codigo}): un ítem del SUS vacío o fuera de 1 a 5; se descarta.")
            continue
        vistos.add(codigo)
        participantes.append({
            "codigo": codigo, "resp": resp, "sus": puntaje(resp),
            **{k: (fila[i].strip() if i is not None and i < len(fila) else "") for k, i in extras.items()},
            **{k: (fila[i].strip() if i is not None and i < len(fila) else "") for k, i in abiertas.items()},
        })

    if not participantes:
        sys.exit("No quedó ninguna respuesta válida.")
    puntajes = [x["sus"] for x in participantes]
    n = len(puntajes)
    media = statistics.fmean(puntajes)
    de = statistics.stdev(puntajes) if n > 1 else 0.0
    margen = t95(n - 1) * de / math.sqrt(n) if n > 1 else 0.0

    l: list[str] = []
    w = l.append
    w(f"# SUS del piloto: {n} participantes\n")
    w(f"Generado el {datetime.now():%d/%m/%Y %H:%M} desde `{a.csv}`.\n")
    w("## Puntaje global\n")
    w("| Medida | Valor |")
    w("|---|---|")
    w(f"| Participantes válidos | {n} |")
    w(f"| Media | **{num(media)}** |")
    w(f"| Desviación estándar | {num(de)} |")
    w(f"| Intervalo de confianza al 95 % (t de Student) | {num(media - margen)} a {num(media + margen)} |")
    w(f"| Mediana | {num(statistics.median(puntajes))} |")
    w(f"| Mínimo y máximo | {num(min(puntajes))} y {num(max(puntajes))} |")
    w(f"| Por encima de {REFERENCIA} (referencia) | {sum(s > REFERENCIA for s in puntajes)} de {n} |")
    w(f"| Adjetivo de media más cercana (Bangor et al., 2009) | {adjetivo(media)} |")
    w("")
    if media - margen > REFERENCIA:
        w(f"Todo el intervalo de confianza queda por encima de {REFERENCIA}: la usabilidad percibida supera el promedio.")
    elif media + margen < REFERENCIA:
        w(f"Todo el intervalo de confianza queda por debajo de {REFERENCIA}: la usabilidad percibida está bajo el promedio.")
    else:
        w(f"El intervalo de confianza incluye {REFERENCIA}: no se puede afirmar que difiera del promedio de referencia.")
    w("\n*Adjetivos: medias tomadas de fuentes secundarias; verificarlas en Bangor et al. (2009) antes de citarlas.*\n")

    w("## Distribución\n")
    w("| Rango | Participantes |")
    w("|---|---|")
    for lo, hi in [(0, 50), (50, 68), (68, 80.3), (80.3, 100.1)]:
        etiqueta = f"{lo:g} a {min(hi, 100):g}".replace(".", ",")
        w(f"| {etiqueta} | {sum(lo <= s < hi for s in puntajes)} |")
    w("")

    w("## Por ítem (respuesta media, de 1 a 5)\n")
    w("En los impares, más alto es mejor; en los pares (redactados en negativo), más bajo es mejor.\n")
    w("| # | Afirmación | Media | Contribución media (0 a 4) |")
    w("|---|---|---|---|")
    for i, item in enumerate(ITEMS):
        m = statistics.fmean(x["resp"][i] for x in participantes)
        contrib = (m - 1) if i % 2 == 0 else (5 - m)
        w(f"| {i + 1} | {item} | {num(m, 2)} | {num(contrib, 2)} |")
    w("")

    for nombre in extras:
        grupos: dict[str, list[float]] = {}
        for x in participantes:
            if x[nombre]:
                grupos.setdefault(x[nombre], []).append(x["sus"])
        if grupos:
            w(f"## Por {nombre.lower()}\n")
            w("| Grupo | n | Media SUS |")
            w("|---|---|---|")
            for g, v in sorted(grupos.items()):
                w(f"| {g} | {len(v)} | {num(statistics.fmean(v))} |")
            w("")

    for nombre in abiertas:
        textos = [x[nombre] for x in participantes if x[nombre]]
        if textos:
            w(f"## {nombre} ({len(textos)} {'respuesta' if len(textos) == 1 else 'respuestas'})\n")
            for t in textos:
                w(f"- {t}")
            w("")

    if avisos:
        w("## Avisos\n")
        for x in avisos:
            w(f"- {x}")
    texto = "\n".join(l)
    if a.salida:
        with open(a.salida, "w", encoding="utf-8") as f:
            f.write(texto + "\n")
        print(f"Informe en {a.salida}")
    else:
        print(texto)


if __name__ == "__main__":
    main()
