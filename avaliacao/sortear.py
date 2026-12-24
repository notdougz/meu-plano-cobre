"""Sorteia os procedimentos da prova final. Quem escreve as perguntas é outro modelo, sem ver a busca.

Metade vem do que o Brasil mais pede (peso pelos atendimentos reais da TISS) e metade da
lista inteira, com a mesma chance para todo mundo. Assim a prova tem hemograma e tem raridade.
"""
import json
import pathlib
import random
import sys

RAIZ = pathlib.Path(__file__).parent.parent
SEMENTE = 20261224


def main(destino: str) -> None:
    rol = json.loads((RAIZ / "dados/rol.json").read_text(encoding="utf8"))
    uso = json.loads((RAIZ / "dados/frequencia.json").read_text(encoding="utf8"))["codigos"]
    sorte = random.Random(SEMENTE)

    termos: dict[str, list[str]] = {}
    vezes: dict[str, int] = {}
    for t in rol["tuss"]:
        for i in t["ids"]:
            termos.setdefault(i, []).append(t["termo"])
            vezes[i] = vezes.get(i, 0) + uso.get(t["codigo"], 0)

    nomes = {p["id"]: p["nome"] for p in rol["procedimentos"]}
    populares = [i for i in nomes if vezes.get(i)]
    escolhidos: list[str] = []
    while len(escolhidos) < 90:
        i = sorte.choices(populares, weights=[vezes[p] ** 0.5 for p in populares])[0]
        if i not in escolhidos:
            escolhidos.append(i)
    escolhidos += sorte.sample([i for i in nomes if i not in escolhidos], 90)

    fora = [t for t in rol["tuss"] if not t["coberto"]]
    fora_uso = sorte.choices(fora, weights=[(uso.get(t["codigo"], 0) + 1) ** 0.5 for t in fora], k=120)
    unicos = list({t["codigo"]: t for t in fora_uso}.values())[:60]

    itens = [{"n": k, "id": i, "nome": nomes[i], "tambem_chamado": termos.get(i, [])[:4]} for k, i in enumerate(escolhidos)]
    itens += [{"n": len(itens) + k, "id": t["codigo"], "nome": t["termo"], "tambem_chamado": []} for k, t in enumerate(unicos)]
    sorte.shuffle(itens)
    pathlib.Path(destino).write_text(json.dumps(itens, ensure_ascii=False, indent=1), encoding="utf8")
    print(len(itens), "sorteados")


if __name__ == "__main__":
    main(sys.argv[1])
