"""Junta as perguntas escritas pelo outro modelo com o gabarito e grava uma folha.

Uso: python3 montar.py sorteio.json perguntas.json perguntas-prova-2.json

A folha de prova é medida uma vez, com a busca já congelada e enviada. Depois de aberta ela vira
folha de estudo, e a próxima prova precisa de sorteio e perguntas novas.
"""
import json
import pathlib
import random
import sys


def main(sorteio: str, escritas: str, destino: str) -> None:
    gabarito = {x["n"]: x for x in json.loads(pathlib.Path(sorteio).read_text(encoding="utf8"))}
    perguntas = []
    for x in json.loads(pathlib.Path(escritas).read_text(encoding="utf8")):
        if x.get("pula"):
            continue
        ident = gabarito[x["n"]]["id"]
        perguntas.append({"pergunta": x["pergunta"], "tipo": "fora" if ident.isdigit() else "lista", "aceita": [ident]})
    random.Random(7).shuffle(perguntas)
    linhas = ",\n ".join(json.dumps(p, ensure_ascii=False) for p in perguntas)
    pathlib.Path(destino).write_text(f"[\n {linhas}\n]\n", encoding="utf8")
    print(len(perguntas), "perguntas,", sum(p["tipo"] == "fora" for p in perguntas), "de código fora da lista")


if __name__ == "__main__":
    main(*sys.argv[1:4])
