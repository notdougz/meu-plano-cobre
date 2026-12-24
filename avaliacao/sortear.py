"""Sorteia os procedimentos de uma prova. Quem escreve as perguntas é outro modelo, sem ver a busca.

Parte vem do que o Brasil mais pede (peso pelos atendimentos reais da TISS) e parte da lista
inteira, com a mesma chance para todo mundo. Assim a prova tem hemograma e tem raridade.

    python avaliacao/sortear.py sorteio.json 20261224 90 90 60
    python avaliacao/sortear.py sorteio-2.json 20270101 45 45 30 perguntas-validacao.json perguntas-prova-1.json

O que já caiu nas folhas do fim da linha não cai de novo.
"""
import json
import pathlib
import random
import sys

AQUI = pathlib.Path(__file__).parent
DADOS = AQUI.parent / "dados"


def main(destino: str, semente: str, populares_n: str, raros_n: str, fora_n: str, *ja_usadas: str) -> None:
    rol = json.loads((DADOS / "rol.json").read_text(encoding="utf8"))
    uso = json.loads((DADOS / "frequencia.json").read_text(encoding="utf8"))["codigos"]
    usados = {i for folha in ja_usadas for p in json.loads((AQUI / folha).read_text(encoding="utf8")) for i in p["aceita"]}
    sorte = random.Random(int(semente))

    termos: dict[str, list[str]] = {}
    vezes: dict[str, int] = {}
    for t in rol["tuss"]:
        for i in t["ids"]:
            termos.setdefault(i, []).append(t["termo"])
            vezes[i] = vezes.get(i, 0) + uso.get(t["codigo"], 0)

    nomes = {p["id"]: p["nome"] for p in rol["procedimentos"] if p["id"] not in usados}
    populares = [i for i in nomes if vezes.get(i)]
    escolhidos: list[str] = []
    while len(escolhidos) < int(populares_n):
        i = sorte.choices(populares, weights=[vezes[p] ** 0.5 for p in populares])[0]
        if i not in escolhidos:
            escolhidos.append(i)
    escolhidos += sorte.sample([i for i in nomes if i not in escolhidos], int(raros_n))

    fora = [t for t in rol["tuss"] if not t["coberto"] and t["codigo"] not in usados]
    fora_uso = sorte.choices(fora, weights=[(uso.get(t["codigo"], 0) + 1) ** 0.5 for t in fora], k=int(fora_n) * 2)
    unicos = list({t["codigo"]: t for t in fora_uso}.values())[: int(fora_n)]

    itens = [{"n": k, "id": i, "nome": nomes[i], "tambem_chamado": termos.get(i, [])[:4]} for k, i in enumerate(escolhidos)]
    itens += [{"n": len(itens) + k, "id": t["codigo"], "nome": t["termo"], "tambem_chamado": []} for k, t in enumerate(unicos)]
    sorte.shuffle(itens)
    pathlib.Path(destino).write_text(json.dumps(itens, ensure_ascii=False, indent=1), encoding="utf8")
    print(len(itens), "sorteados")


if __name__ == "__main__":
    main(*sys.argv[1:])
