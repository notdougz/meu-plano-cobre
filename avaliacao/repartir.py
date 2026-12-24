"""Junta as perguntas escritas pelo outro modelo com o gabarito e reparte em duas folhas.

A folha de validação pode ser lida à vontade para melhorar a busca. A prova final é medida
uma vez, no fim, e ninguém mexe na busca depois de ver a nota.
"""
import json
import pathlib
import random
import sys

AQUI = pathlib.Path(__file__).parent


def main(sorteio: str, escritas: str) -> None:
    gabarito = {x["n"]: x for x in json.loads(pathlib.Path(sorteio).read_text(encoding="utf8"))}
    perguntas = []
    for x in json.loads(pathlib.Path(escritas).read_text(encoding="utf8")):
        if x.get("pula"):
            continue
        ident = gabarito[x["n"]]["id"]
        perguntas.append({"pergunta": x["pergunta"], "tipo": "fora" if ident.isdigit() else "lista", "aceita": [ident]})
    random.Random(7).shuffle(perguntas)
    meio = len(perguntas) // 2
    for nome, folha in (("validacao", perguntas[:meio]), ("prova", perguntas[meio:])):
        (AQUI / f"perguntas-{nome}.json").write_text(json.dumps(folha, ensure_ascii=False, indent=1) + "\n", encoding="utf8")
        print(nome, len(folha), sum(p["tipo"] == "fora" for p in folha), "fora")


if __name__ == "__main__":
    main(*sys.argv[1:3])
