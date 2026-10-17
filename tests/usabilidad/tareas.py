"""
Tareas de la prueba piloto (T1 a T8 de docs/plan-manual-y-usabilidad.md) sacadas de la base: quién hizo cada una, si
se completó, cuándo y cuánto tardó, por equipo. Sin observador, es la medida de eficacia y eficiencia (ISO 9241-11).

    uv run python tests/usabilidad/tareas.py --desde 2026-10-19 [--base sad_ucb_piloto] [--fin-sesion "2026-10-19 12:00"]
                                           [--excluir 12,15] [--salida informe-tareas.md]

Lee la base por `docker exec` (el contenedor del docker-compose del backend). Las horas se muestran en hora de Bolivia
(UTC-4). El informe identifica por equipo y rol, nunca por nombre: va a la tesis.

Dos medidas de tiempo, porque sin observador no se sabe cuándo empezó cada uno a leer la consigna:
- «Duración»: de la primera a la última acción que la bitácora registra para la tarea. No cuenta leer ni buscar el
  botón antes de la primera acción: es una cota inferior.
- «Desde que entró»: de cuando esa persona entró al proyecto (aceptó la invitación; el socio, al crearlo) hasta que
  terminó la tarea. Incluye leer, esperar a los compañeros y hacer otras tareas: es una cota superior.
T1 no tiene duración (solo queda la hora de creación de la cuenta).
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

TAREAS = {
    "T1": "Crear la cuenta",
    "T2": "Crear el proyecto e invitar (y aceptar)",
    "T3": "Escribir un apartado de la 1.1 y marcarlo completo",
    "T4": "Ciclo Ventas y dos preguntas en la 3.1",
    "T5": "Subir el flujograma de Ventas en la 3.2",
    "T6": "Marcar la 1.1 como Preparado",
    "T7": "Revisar: preguntas, flujograma y 1.1 Revisado",
    "T8": "Hallazgo con un archivo vinculado",
}

# Señales de que algo costó: el revisor devolvió algo o alguien deshizo lo que había hecho.
DESVIOS = {
    "FASE_OBSERVADA": "sub-fase observada",
    "FASE_RETIRADA": "sub-fase retirada de revisión",
    "REVISION_DESHECHA": "revisión deshecha",
    "PREGUNTA_RECHAZADA": "pregunta rechazada",
    "FLUJOGRAMA_RECHAZADO": "flujograma rechazado",
    "HALLAZGO_RECHAZADO": "hallazgo rechazado",
    "ARCHIVO_BORRADO": "archivo borrado",
    "PREGUNTA_BORRADA": "pregunta borrada",
    "CICLO_BORRADO": "ciclo borrado",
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
class Resultado:
    hecha: bool
    quien: str = ""
    inicio: datetime | None = None
    fin: datetime | None = None
    nota: str = ""
    entro: datetime | None = None

    @property
    def segundos(self) -> float | None:
        if self.inicio and self.fin and self.fin >= self.inicio:
            return (self.fin - self.inicio).total_seconds()
        return None

    @property
    def desde_que_entro(self) -> float | None:
        if self.entro and self.fin and self.fin >= self.entro:
            return (self.fin - self.entro).total_seconds()
        return None


@dataclass
class Equipo:
    numero: int
    proyecto_id: int
    creado: datetime
    roles: dict[str, str] = field(default_factory=dict)  # usuario_id → rol
    tareas: dict[str, Resultado] = field(default_factory=dict)
    desvios: dict[str, int] = field(default_factory=dict)
    primera: datetime | None = None
    ultima: datetime | None = None


def analizar(base: str, desde: str, excluir: set[int]) -> tuple[list[Equipo], dict[str, int]]:
    proyectos = consulta(base, f"SELECT id, creado_en FROM proyecto WHERE creado_en >= '{desde}' ORDER BY creado_en")
    ids = [int(p["id"]) for p in proyectos if int(p["id"]) not in excluir]
    if not ids:
        sys.exit(f"No hay proyectos creados desde {desde} en {base}.")
    lista = ",".join(map(str, ids))
    miembros = consulta(base, f"SELECT m.proyecto_id, m.usuario_id, m.rol, u.creado_en FROM proyecto_miembro m "
                              f"JOIN usuario u ON u.id = m.usuario_id WHERE m.proyecto_id IN ({lista})")
    actividad = consulta(base, f"SELECT a.proyecto_id, a.usuario_id, a.tipo, a.detalle, a.creado_en, f.codigo "
                               f"FROM actividad_proyecto a LEFT JOIN fase f ON f.id = a.fase_id "
                               f"WHERE a.proyecto_id IN ({lista}) AND NOT a.reconstruida ORDER BY a.id")
    apartados = consulta(base, f"SELECT f.proyecto_id, c.marcado_por, c.marcado_en FROM apartado_completo c "
                               f"JOIN fase f ON f.id = c.fase_id WHERE f.proyecto_id IN ({lista}) AND f.codigo = '1.1' "
                               f"ORDER BY c.marcado_en")
    invitaciones = consulta(base, f"SELECT proyecto_id, estado FROM invitacion_proyecto WHERE proyecto_id IN ({lista})")
    errores = consulta(base, f"SELECT origen, count(*) AS n FROM registro_sistema WHERE creado_en >= '{desde}' "
                             f"GROUP BY origen")

    equipos: list[Equipo] = []
    for n, p in enumerate((p for p in proyectos if int(p["id"]) in ids), start=1):
        pid = int(p["id"])
        e = Equipo(numero=n, proyecto_id=pid, creado=instante(p["creado_en"]))
        mios = [m for m in miembros if int(m["proyecto_id"]) == pid]
        e.roles = {m["usuario_id"]: m["rol"].capitalize() for m in mios}
        ev = [a for a in actividad if int(a["proyecto_id"]) == pid]
        for a in ev:
            a["t"] = instante(a["creado_en"])
            a["d"] = json.loads(a["detalle"] or "{}")
            if a["tipo"] in DESVIOS:
                e.desvios[a["tipo"]] = e.desvios.get(a["tipo"], 0) + 1
        if ev:
            e.primera, e.ultima = ev[0]["t"], ev[-1]["t"]
        quien = lambda a: e.roles.get(a["usuario_id"], "ex miembro") if a else ""  # noqa: E731

        def primero(tipo: str, fase: str | None = None, cond=lambda a: True):
            return next((a for a in ev if a["tipo"] == tipo and (fase is None or a["codigo"] == fase) and cond(a)), None)

        def todos(tipo: str, fase: str | None = None):
            return [a for a in ev if a["tipo"] == tipo and (fase is None or a["codigo"] == fase)]

        # T1: todas las cuentas del equipo existen (si no, no serían miembros). La hora es la de la última cuenta.
        altas = sorted(instante(m["creado_en"]) for m in mios)
        e.tareas["T1"] = Resultado(True, f"{len(mios)} cuenta" + ("" if len(mios) == 1 else "s"), None, altas[-1] if altas else None)

        # T2: creado → última invitación aceptada.
        creado = primero("PROYECTO_CREADO")
        aceptadas = todos("INVITACION_ACEPTADA")
        inv = [i for i in invitaciones if int(i["proyecto_id"]) == pid]
        pendientes = sum(1 for i in inv if i["estado"] == "PENDIENTE")
        autores: dict[str, str | None] = {"T2": creado and creado["usuario_id"]}
        e.tareas["T2"] = Resultado(
            bool(creado) and len(aceptadas) >= 1 and pendientes == 0, quien(creado), creado and creado["t"],
            aceptadas[-1]["t"] if aceptadas else None,
            f"{len(aceptadas)} de {len(inv)} invitaciones aceptadas" + (f", {pendientes} pendientes" if pendientes else ""))

        # T3: 1.1 iniciada → primer apartado marcado completo.
        iniciada = primero("FASE_INICIADA", "1.1")
        marcas = [c for c in apartados if int(c["proyecto_id"]) == pid]
        marca = marcas[0] if marcas else None
        autores["T3"] = marca["marcado_por"] if marca else None
        e.tareas["T3"] = Resultado(
            bool(marca), e.roles.get(marca["marcado_por"], "") if marca else quien(iniciada),
            iniciada and iniciada["t"], instante(marca["marcado_en"]) if marca else None,
            (f"{len(marcas)} apartado completo" if len(marcas) == 1 else f"{len(marcas)} apartados completos") if marcas else "")

        # T4: primer ciclo → dos preguntas en un ciclo (del banco o escritas).
        ciclo = primero("CICLO_CREADO")
        cuenta, fin4, autor4 = 0, None, None
        for a in ev:
            if a["codigo"] == "3.1" and a["d"].get("ciclo"):
                if a["tipo"] == "PREGUNTAS_DESDE_BANCO":
                    cuenta += int(a["d"].get("cantidad", 0))
                elif a["tipo"] == "PREGUNTA_ESCRITA":
                    cuenta += 1
                else:
                    continue
                autor4 = autor4 or a
                if cuenta >= 2 and not fin4:
                    fin4 = a["t"]
        autores["T4"] = (autor4 or ciclo or {}).get("usuario_id")
        e.tareas["T4"] = Resultado(bool(fin4), quien(autor4 or ciclo), ciclo and ciclo["t"], fin4,
                                   f"{cuenta} preguntas en ciclos" if cuenta else "")

        # T5: 3.2 iniciada → primer archivo de un ciclo en la 3.2.
        ini5 = primero("FASE_INICIADA", "3.2")
        arch = primero("ARCHIVO_SUBIDO", "3.2", lambda a: bool(a["d"].get("ciclo")))
        autores["T5"] = arch and arch["usuario_id"]
        e.tareas["T5"] = Resultado(bool(arch), quien(arch or ini5), ini5 and ini5["t"], arch and arch["t"])

        # T6: 1.1 preparada (desde la marca de completo, si la hay).
        prep = primero("FASE_PREPARADA", "1.1")
        autores["T6"] = prep and prep["usuario_id"]
        e.tareas["T6"] = Resultado(bool(prep), quien(prep), instante(marca["marcado_en"]) if marca else None,
                                   prep and prep["t"])

        # T7: primera acción de revisión → 1.1 revisada; completa con preguntas y flujograma aprobados.
        rev = [a for a in ev if a["tipo"] in ("PREGUNTA_APROBADA", "FLUJOGRAMA_APROBADO", "FASE_REVISADA")]
        revisada = primero("FASE_REVISADA", "1.1")
        aprobadas = len(todos("PREGUNTA_APROBADA"))
        flujo = bool(primero("FLUJOGRAMA_APROBADO"))
        partes = [f"{aprobadas} preguntas aprobadas", "flujograma aprobado" if flujo else "flujograma sin aprobar",
                  "1.1 revisada" if revisada else "1.1 sin revisar"]
        autores["T7"] = revisada and revisada["usuario_id"]
        e.tareas["T7"] = Resultado(bool(revisada) and aprobadas >= 1 and flujo, quien(rev[0] if rev else None),
                                   rev[0]["t"] if rev else None, revisada and revisada["t"], ", ".join(partes))

        # T8: hallazgo creado → archivo vinculado.
        hall = primero("HALLAZGO_CREADO")
        vinc = primero("HALLAZGO_ARCHIVO_AGREGADO")
        autores["T8"] = vinc and vinc["usuario_id"]
        e.tareas["T8"] = Resultado(bool(hall and vinc), quien(hall), hall and hall["t"], vinc and vinc["t"],
                                   "" if vinc or not hall else "hallazgo sin archivo")
        # Cuándo entró cada persona: aceptó la invitación, o creó el proyecto.
        entrada = {a["usuario_id"]: a["t"] for a in ev if a["tipo"] == "INVITACION_ACEPTADA"}
        if creado:
            entrada.setdefault(creado["usuario_id"], creado["t"])
        for t, r in e.tareas.items():
            if t != "T1" and r.hecha and autores.get(t):
                r.entro = entrada.get(autores[t])
        equipos.append(e)
    return equipos, {x["origen"]: int(x["n"]) for x in errores}


def informe(equipos: list[Equipo], errores: dict[str, int], fin_sesion: datetime | None, base: str) -> str:
    l: list[str] = []
    w = l.append
    w(f"# Tareas del piloto: {len(equipos)} equipos (base `{base}`)\n")
    w(f"Generado el {datetime.now(BOLIVIA):%d/%m/%Y %H:%M}. Horas de Bolivia. «Duración»: de la primera a la última "
      "acción registrada de la tarea (cota inferior). «Desde que entró»: desde que esa persona entró al proyecto hasta "
      "que terminó la tarea (cota superior: incluye leer, esperar y otras tareas).\n")
    w("## Resumen por tarea\n")
    cab = "| Tarea | Completada | Duración (mediana) | Mín. | Máx. | Desde que entró (mediana) |" + (" En clase | Después |" if fin_sesion else "")
    w(cab)
    w("|" + "---|" * (cab.count("|") - 1))
    for t, nombre in TAREAS.items():
        res = [e.tareas[t] for e in equipos]
        hechas = [r for r in res if r.hecha]
        segs = [r.segundos for r in hechas if r.segundos is not None]
        arriba = [r.desde_que_entro for r in hechas if r.desde_que_entro is not None]
        fila = (f"| {t} {nombre} | {len(hechas)} de {len(res)} ({100 * len(hechas) / len(res):.0f} %) | "
                f"{duracion(statistics.median(segs)) if segs else '–'} | {duracion(min(segs)) if segs else '–'} | "
                f"{duracion(max(segs)) if segs else '–'} | "
                f"{duracion(statistics.median(arriba)) if arriba else '–'} |")
        if fin_sesion:
            clase = sum(1 for r in hechas if r.fin and r.fin <= fin_sesion)
            fila += f" {clase} | {len(hechas) - clase} |"
        w(fila)
    total = sum(e.tareas[t].hecha for e in equipos for t in TAREAS)
    w(f"\nEficacia global: **{total} de {len(equipos) * len(TAREAS)} tareas** "
      f"({100 * total / (len(equipos) * len(TAREAS)):.0f} %).\n")
    if errores:
        w("Errores registrados en «Estado del sistema» desde el inicio: " +
          ", ".join(f"{k} {v}" for k, v in sorted(errores.items())) + ".\n")
    else:
        w("Sin errores registrados en «Estado del sistema» desde el inicio.\n")

    for e in equipos:
        w(f"## Equipo {e.numero} (proyecto {e.proyecto_id})\n")
        integrantes = {}
        for r in e.roles.values():
            integrantes[r] = integrantes.get(r, 0) + 1
        w("Integrantes: " + ", ".join(f"{v} {k}" for k, v in integrantes.items()) +
          f". Actividad: de {hora(e.primera)} a {hora(e.ultima)}.\n")
        w("| Tarea | Hecha | Quién (rol) | Terminó | Duración | Desde que entró | Detalle |")
        w("|---|---|---|---|---|---|---|")
        for t, nombre in TAREAS.items():
            r = e.tareas[t]
            w(f"| {t} {nombre} | {'Sí' if r.hecha else 'No'} | {r.quien} | {hora(r.fin)} | {duracion(r.segundos)} | "
              f"{duracion(r.desde_que_entro)} | {r.nota} |")
        if e.desvios:
            w("\nDesvíos: " + ", ".join(f"{DESVIOS[k]} ({v})" for k, v in e.desvios.items()) + ".")
        w("")
    return "\n".join(l)


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--base", default="sad_ucb_piloto")
    p.add_argument("--desde", required=True, help="Fecha u hora de inicio (proyectos creados desde ahí), ej. 2026-10-19")
    p.add_argument("--fin-sesion", help="Fin de la sesión en clase (hora de Bolivia), ej. '2026-10-19 12:00'")
    p.add_argument("--excluir", default="", help="Ids de proyectos de prueba a dejar fuera, separados por coma")
    p.add_argument("--solo", default="", help="Analizar solo estos ids de proyecto (para probar)")
    p.add_argument("--salida", help="Archivo .md donde guardar el informe (si no, se imprime)")
    a = p.parse_args()
    excluir = {int(x) for x in a.excluir.split(",") if x.strip()}
    equipos, errores = analizar(a.base, a.desde, excluir)
    if a.solo:
        solo = {int(x) for x in a.solo.split(",")}
        equipos = [e for e in equipos if e.proyecto_id in solo]
        for i, e in enumerate(equipos, start=1):
            e.numero = i
    fin = datetime.fromisoformat(a.fin_sesion).replace(tzinfo=BOLIVIA) if a.fin_sesion else None
    texto = informe(equipos, errores, fin, a.base)
    if a.salida:
        with open(a.salida, "w", encoding="utf-8") as f:
            f.write(texto + "\n")
        print(f"Informe en {a.salida}")
    else:
        print(texto)


if __name__ == "__main__":
    main()
