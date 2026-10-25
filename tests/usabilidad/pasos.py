"""
Los 10 pasos de la ruta individual del piloto (docs/guia-rapida/guia-rapida.html, 22 y 23 de octubre de 2026) y la
parte en equipo, sacados de la base: qué hizo cada participante, si completó cada paso, cuándo y cuánto tardó. Sin
observador, es la medida de eficacia y eficiencia (ISO 9241-11). Reemplaza a tareas.py, que medía la prueba por
equipos del 19 de octubre que no se hizo.

    uv run python tests/usabilidad/pasos.py --desde 2026-10-22 --excluir 8,9 --codigos codigos.csv
                                          [--base sad_ucb_piloto] [--salida informe-pasos.md]

`--codigos` es un CSV `email,codigo` con el código de cada participante (E01…): queda fuera del repo, porque une
nombre y código. El informe identifica solo por código y por rol. Horas de Bolivia (UTC-4).

Qué cuenta como hecho cada paso (lo que se puede ver en la base; lo que no queda registrado se dice en la nota):
- P1 cuenta creada; P2 proyecto creado (y con qué rol).
- P3 la 1.1 preparada, con al menos un apartado marcado completo.
- P4 ciclo, preguntas del banco, una aprobada y el cuestionario con al menos una respuesta.
- P5 un archivo en la 3.2 y el flujograma aprobado.
- P6 la materialidad guardada con valor redondeado (se dice si es el 24.000 de la guía).
- P7 población importada y muestra sorteada.
- P8 un riesgo en la 4.3.
- P9 un hallazgo con un archivo vinculado y aceptado.
- P10 la 1.1 observada, revisada y aprobada, y una nota con fecha límite. La descarga del MPA no queda registrada.
«Duración» de un paso: de su primera a su última acción registrada (cota inferior: no cuenta leer la consigna). En P6
y P8 no se mide: el primer guardado es la única acción que queda.
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import statistics
import subprocess
import sys
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone

BOLIVIA = timezone(timedelta(hours=-4))
CONTENEDOR = "sad-ucb-backend-db-1"

PASOS = {
    "P1": "Crear la cuenta",
    "P2": "Crear el proyecto",
    "P3": "Escribir en la 1.1 y marcarla Preparado",
    "P4": "Cuestionario de Ventas (3.1)",
    "P5": "Flujograma de Ventas (3.2) aprobado",
    "P6": "Materialidad (4.1)",
    "P7": "Muestra de las ventas (4.2)",
    "P8": "Riesgo (4.3)",
    "P9": "Hallazgo con archivo, aceptado",
    "P10": "Tres firmas, nota y MPA",
}

DESVIOS = {
    "FASE_OBSERVADA": "sub-fase observada",
    "FASE_RETIRADA": "sub-fase retirada de revisión",
    "REVISION_DESHECHA": "revisión deshecha",
    "PREGUNTA_BORRADA": "pregunta borrada",
    "ARCHIVO_BORRADO": "archivo borrado",
    "MUESTREO_BORRADO": "muestreo borrado",
    "HALLAZGO_RECHAZADO": "hallazgo rechazado",
}


def consulta(base: str, sql: str) -> list[dict[str, str]]:
    """Una consulta como lista de diccionarios (COPY … CSV por psql dentro del contenedor)."""
    orden = ["docker", "exec", CONTENEDOR, "psql", "-U", "postgres", "-d", base, "-v", "ON_ERROR_STOP=1",
             "-c", f"COPY ({sql}) TO STDOUT WITH CSV HEADER"]
    r = subprocess.run(orden, capture_output=True, text=True, encoding="utf-8")
    if r.returncode != 0:
        sys.exit(f"Falló la consulta a {base}: {r.stderr.strip()}")
    return list(csv.DictReader(io.StringIO(r.stdout)))


def instante(texto: str | None) -> datetime | None:
    if not texto:
        return None
    return datetime.fromisoformat(texto.replace(" ", "T")).astimezone(BOLIVIA)


def hora(t: datetime | None) -> str:
    return t.strftime("%d/%m %H:%M") if t else ""


def duracion(segundos: float | None) -> str:
    if segundos is None:
        return ""
    s = int(round(segundos))
    return f"{s // 3600} h {s % 3600 // 60:02d} min" if s >= 3600 else f"{s // 60} min {s % 60:02d} s"


@dataclass
class Paso:
    hecho: bool
    inicio: datetime | None = None
    fin: datetime | None = None
    nota: str = ""

    @property
    def segundos(self) -> float | None:
        if self.inicio and self.fin and self.fin >= self.inicio:
            return (self.fin - self.inicio).total_seconds()
        return None


@dataclass
class Participante:
    codigo: str
    proyecto_id: int
    rol: str
    cuenta: datetime | None
    pasos: dict[str, Paso] = field(default_factory=dict)
    desvios: dict[str, int] = field(default_factory=dict)
    primera: datetime | None = None
    ultima: datetime | None = None

    @property
    def hasta(self) -> int:
        """El último paso hecho (los pasos se pueden saltar: es el más alto, no el primero que falta)."""
        return max((int(p[1:]) for p, r in self.pasos.items() if r.hecho), default=0)


def por_proyecto(filas: list[dict[str, str]], clave: str = "proyecto_id") -> dict[int, list[dict[str, str]]]:
    d: dict[int, list[dict[str, str]]] = {}
    for f in filas:
        d.setdefault(int(f[clave]), []).append(f)
    return d


def analizar(base: str, desde: str, excluir: set[int], codigos: dict[str, str]):
    proyectos = consulta(base, f"SELECT id, creado_en FROM proyecto WHERE creado_en >= '{desde}' ORDER BY id")
    ids = [int(p["id"]) for p in proyectos if int(p["id"]) not in excluir]
    if not ids:
        sys.exit(f"No hay proyectos creados desde {desde} en {base}.")
    lista = ",".join(map(str, ids))
    miembros = por_proyecto(consulta(
        base, f"SELECT m.proyecto_id, m.usuario_id, m.rol, u.email, u.creado_en FROM proyecto_miembro m "
              f"JOIN usuario u ON u.id = m.usuario_id WHERE m.proyecto_id IN ({lista})"))
    actividad = por_proyecto(consulta(
        base, f"SELECT a.proyecto_id, a.usuario_id, a.tipo, a.detalle, a.creado_en, f.codigo FROM actividad_proyecto a "
              f"LEFT JOIN fase f ON f.id = a.fase_id WHERE a.proyecto_id IN ({lista}) AND NOT a.reconstruida "
              f"ORDER BY a.id"))
    de_fase = lambda tabla, campos, filtro="": por_proyecto(consulta(  # noqa: E731
        base, f"SELECT f.proyecto_id, f.codigo, {campos} FROM {tabla} x JOIN fase f ON f.id = x.fase_id "
              f"WHERE f.proyecto_id IN ({lista}) {filtro}"))
    apartados = de_fase("apartado_completo", "x.marcado_en", "AND f.codigo = '1.1'")
    respuestas = de_fase("cuestionario_respuesta", "x.respondido_en")
    materialidad = de_fase("materialidad", "x.valor_calculado, x.valor_redondeado, x.valor_desempeno_calculado, "
                                           "x.actualizado_en")
    riesgos = de_fase("riesgo", "x.creado_en")
    notas = de_fase("nota_subfase", "x.fecha_limite, x.creada_en", "AND f.codigo = '1.1'")
    errores = consulta(base, f"SELECT origen || ': ' || coalesce(nullif(left(mensaje, 90), '{{}}'), '(sin mensaje)') "
                             f"AS origen, count(*) AS n FROM registro_sistema WHERE creado_en >= '{desde}' GROUP BY 1")

    individuales: list[Participante] = []
    equipos: list[tuple[int, list[dict[str, str]], list[dict[str, str]]]] = []
    for pid in ids:
        mios = miembros.get(pid, [])
        ev = actividad.get(pid, [])
        for a in ev:
            a["t"] = instante(a["creado_en"])
            a["d"] = json.loads(a["detalle"] or "{}")
        if len(mios) > 1:
            equipos.append((pid, mios, ev))
            continue
        m = mios[0]
        p = Participante(codigos.get(m["email"].lower(), "¿?"), pid, m["rol"].capitalize(), instante(m["creado_en"]))
        for a in ev:
            if a["tipo"] in DESVIOS:
                p.desvios[a["tipo"]] = p.desvios.get(a["tipo"], 0) + 1
        if ev:
            p.primera, p.ultima = ev[0]["t"], ev[-1]["t"]

        def de(tipo: str, fase: str | None = None) -> list[dict]:
            return [a for a in ev if a["tipo"] == tipo and (fase is None or a["codigo"] == fase)]

        def primero(tipo: str, fase: str | None = None):
            x = de(tipo, fase)
            return x[0] if x else None

        def en_fase(fase: str) -> list[dict]:
            return [a for a in ev if a["codigo"] == fase]

        creado = primero("PROYECTO_CREADO")
        p.pasos["P1"] = Paso(p.cuenta is not None, None, p.cuenta)
        p.pasos["P2"] = Paso(creado is not None, None, creado and creado["t"],
                             "" if p.rol == "Socio" else f"eligió el rol {p.rol}, no Socio")

        # P3: de la primera acción en la 1.1 a la primera vez que quedó preparada.
        marcas = sorted(instante(c["marcado_en"]) for c in apartados.get(pid, []))
        prep = primero("FASE_PREPARADA", "1.1")
        ini = en_fase("1.1")
        p.pasos["P3"] = Paso(bool(prep and marcas), ini[0]["t"] if ini else None, prep and prep["t"],
                             "" if marcas else "sin apartado marcado completo" if prep else "")

        # P4: ciclo → última respuesta del cuestionario.
        ciclo = primero("CICLO_CREADO")
        banco = de("PREGUNTAS_DESDE_BANCO")
        aprob, rech, propia = de("PREGUNTA_APROBADA"), de("PREGUNTA_RECHAZADA"), de("PREGUNTA_ESCRITA")
        resp = sorted(instante(r["respondido_en"]) for r in respuestas.get(pid, []))
        partes4 = [f"{sum(int(b['d'].get('cantidad', 0)) for b in banco)} del banco", f"{len(propia)} propias",
                   f"{len(aprob)} aprobadas", f"{len(rech)} rechazadas", f"{len(resp)} respondidas"]
        p.pasos["P4"] = Paso(bool(ciclo and banco and aprob and resp), ciclo and ciclo["t"],
                             resp[-1] if resp else (aprob[-1]["t"] if aprob else None), ", ".join(partes4))

        # P5: archivo en la 3.2 → flujograma aprobado.
        arch = [a for a in de("ARCHIVO_SUBIDO", "3.2")]
        aprobado = primero("FLUJOGRAMA_APROBADO")
        tipo5 = ""
        if arch:
            # Lo que sale del editor de draw.io se guarda como «flujograma-<ciclo>.drawio.png».
            nombre = str(arch[0]["d"].get("nombre") or "")
            tipo5 = "dibujado en el editor" if nombre.lower().endswith(".drawio.png") \
                else f"foto o archivo subido (.{nombre.rsplit('.', 1)[-1].lower() if '.' in nombre else '?'})"
        p.pasos["P5"] = Paso(bool(arch and aprobado), arch[0]["t"] if arch else None, aprobado and aprobado["t"], tipo5)

        # P6: la materialidad global calculada. El primer guardado es el que inicia la 4.1, así que no queda ninguna
        # acción anterior con qué medir la duración. La guía pide el redondeo de la global (24.000), no el de desempeño.
        mat = materialidad.get(pid, [])
        nota6 = ""
        if mat:
            m6 = mat[0]
            glob = float(m6["valor_redondeado"] or m6["valor_calculado"] or 0)
            desem = float(m6["valor_desempeno_calculado"] or 0)
            if glob == 24000 and desem == 18000:
                nota6 = "24.000 y 18.000, como la guía" + ("" if m6["valor_redondeado"] else " (sin escribir el redondeo)")
            else:
                miles = lambda x: f"{x:,.0f}".replace(",", ".")  # noqa: E731
                nota6 = f"valores distintos de la guía (global {miles(glob)}, desempeño {miles(desem)})"
        p.pasos["P6"] = Paso(bool(mat and (mat[0]["valor_calculado"] or mat[0]["valor_redondeado"])), None,
                             instante(mat[0]["actualizado_en"]) if mat else None, nota6)

        # P7: población importada → muestra sorteada.
        imp, sort = primero("POBLACION_IMPORTADA"), de("MUESTRA_SORTEADA")
        tam = sort[-1]["d"].get("tamano") or sort[-1]["d"].get("sorteados") if sort else None
        p.pasos["P7"] = Paso(bool(imp and sort), imp and imp["t"], sort[-1]["t"] if sort else None,
                             (f"muestra de {tam}" if tam else "") if sort else ("importó, sin sortear" if imp else ""))

        # P8: un riesgo. Como en la 4.1, agregarlo es lo que inicia la sub-fase: no hay con qué medir la duración.
        rg = sorted(instante(r["creado_en"]) for r in riesgos.get(pid, []))
        p.pasos["P8"] = Paso(bool(rg), None, rg[0] if rg else None)

        # P9: hallazgo → aceptado, con archivo.
        hall, vinc, acep = primero("HALLAZGO_CREADO"), primero("HALLAZGO_ARCHIVO_AGREGADO"), primero("HALLAZGO_ACEPTADO")
        p.pasos["P9"] = Paso(bool(hall and vinc and acep), hall and hall["t"], acep and acep["t"],
                             "" if not hall or (vinc and acep) else
                             ", ".join(x for x in ["sin archivo" if not vinc else "", "sin aceptar" if not acep else ""] if x))

        # P10: observada → aprobada, y una nota con fecha. La descarga del MPA no queda en la base.
        obs, rev, apr = primero("FASE_OBSERVADA", "1.1"), primero("FASE_REVISADA", "1.1"), primero("FASE_APROBADA", "1.1")
        nt = [n for n in notas.get(pid, []) if n["fecha_limite"]]
        partes10 = [x for x, ok in (("observada", obs), ("revisada", rev), ("aprobada", apr), ("nota con fecha", nt)) if ok]
        falta10 = [x for x, ok in (("observada", obs), ("revisada", rev), ("aprobada", apr), ("nota", nt)) if not ok]
        fines = [t for t in [apr and apr["t"], instante(nt[0]["creada_en"]) if nt else None] if t]
        p.pasos["P10"] = Paso(bool(obs and rev and apr and nt), obs and obs["t"], max(fines) if fines else None,
                              ("hizo: " + ", ".join(partes10) if partes10 else "") +
                              ("; falta: " + ", ".join(falta10) if partes10 and falta10 else ""))
        individuales.append(p)
    individuales.sort(key=lambda x: x.codigo)
    return individuales, equipos, {x["origen"]: int(x["n"]) for x in errores}, miembros


def informe(individuales, equipos, errores, codigos_de, base: str) -> str:
    l: list[str] = []
    w = l.append
    w(f"# Pasos del piloto: {len(individuales)} participantes (base `{base}`)\n")
    w(f"Generado el {datetime.now(BOLIVIA):%d/%m/%Y %H:%M}. Horas de Bolivia. «Duración»: de la primera a la última "
      "acción registrada del paso (cota inferior: no cuenta leer la consigna ni buscar el botón). Identificados solo por "
      "código.\n")
    w("## Resumen por paso\n")
    w("| Paso | Completado | Duración (mediana) | Mín. | Máx. |")
    w("|---|---|---|---|---|")
    for clave, nombre in PASOS.items():
        res = [p.pasos[clave] for p in individuales]
        hechos = [r for r in res if r.hecho]
        segs = [r.segundos for r in hechos if r.segundos is not None]
        w(f"| {clave} {nombre} | {len(hechos)} de {len(res)} ({100 * len(hechos) / len(res):.0f} %) | "
          f"{duracion(statistics.median(segs)) if segs else '–'} | {duracion(min(segs)) if segs else '–'} | "
          f"{duracion(max(segs)) if segs else '–'} |")
    total = sum(p.pasos[c].hecho for p in individuales for c in PASOS)
    w(f"\nEficacia global: **{total} de {len(individuales) * len(PASOS)} pasos** "
      f"({100 * total / (len(individuales) * len(PASOS)):.0f} %).\n")
    w("## Por participante\n")
    w("| Código | Rol | Último paso hecho | Pasos hechos | Sesión (primera a última acción) | Desvíos |")
    w("|---|---|---|---|---|---|")
    for p in individuales:
        hechos = sum(r.hecho for r in p.pasos.values())
        sesion = duracion((p.ultima - p.primera).total_seconds()) if p.primera and p.ultima else ""
        desv = ", ".join(f"{DESVIOS[k]} ({v})" for k, v in p.desvios.items()) or "–"
        w(f"| {p.codigo} | {p.rol} | P{p.hasta} | {hechos} de 10 | {hora(p.primera)} a {hora(p.ultima)} ({sesion}) | {desv} |")
    w("")
    for p in individuales:
        w(f"### {p.codigo} (proyecto {p.proyecto_id})\n")
        w("| Paso | Hecho | Terminó | Duración | Detalle |")
        w("|---|---|---|---|---|")
        for clave, nombre in PASOS.items():
            r = p.pasos[clave]
            w(f"| {clave} {nombre} | {'Sí' if r.hecho else 'No'} | {hora(r.fin)} | {duracion(r.segundos)} | {r.nota} |")
        w("")
    for pid, mios, ev in equipos:
        w(f"## Parte en equipo (proyecto {pid})\n")
        roles = {m["usuario_id"]: f"{codigos_de.get(m['email'].lower(), '¿?')} ({m['rol'].capitalize()})" for m in mios}
        w("Integrantes: " + ", ".join(sorted(roles.values())) + ".\n")
        w("| Hora | Quién | Qué |")
        w("|---|---|---|")
        for a in ev:
            t = instante(a["creado_en"])
            que = a["tipo"].replace("_", " ").lower() + (f" ({a['codigo']})" if a["codigo"] else "")
            w(f"| {hora(t)} | {roles.get(a['usuario_id'], '–')} | {que} |")
        w("")
    w("## Errores del sistema\n")
    if errores:
        w("Registrados en «Estado del sistema» durante el piloto:\n")
        for k, v in sorted(errores.items()):
            w(f"- {k} ({v})")
        w("\nLos que mencionan `window.ethereum` vienen de una extensión de billetera de criptomonedas del navegador del "
          "participante, no del sistema.\n")
    else:
        w("Sin errores registrados en «Estado del sistema» durante el piloto.\n")
    return "\n".join(l)


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--base", default="sad_ucb_piloto")
    ap.add_argument("--desde", required=True, help="Proyectos creados desde esta fecha, ej. 2026-10-22")
    ap.add_argument("--excluir", default="", help="Ids de proyectos de prueba, separados por coma")
    ap.add_argument("--codigos", required=True, help="CSV email,codigo (fuera del repo)")
    ap.add_argument("--salida", help="Archivo .md del informe (si no, se imprime)")
    a = ap.parse_args()
    with open(a.codigos, encoding="utf-8-sig", newline="") as f:
        codigos = {r["email"].strip().lower(): r["codigo"].strip() for r in csv.DictReader(f)}
    excluir = {int(x) for x in a.excluir.split(",") if x.strip()}
    individuales, equipos, errores, _ = analizar(a.base, a.desde, excluir, codigos)
    texto = informe(individuales, equipos, errores, codigos, a.base)
    if a.salida:
        with open(a.salida, "w", encoding="utf-8") as f:
            f.write(texto + "\n")
        print(f"Informe en {a.salida}")
    else:
        print(texto)


if __name__ == "__main__":
    main()
