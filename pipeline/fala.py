"""Junta os jeitos de falar escritos por modelo (pipeline/fala/INSTRUCAO.md) em dados/fala.json.

    python pipeline/fala.py entradas/            # reparte a lista em arquivos para os escritores
    python pipeline/fala.py entradas/ saidas/    # junta o que eles escreveram

O modelo trabalha uma vez, antes, e o texto dele nunca aparece para ninguém: só ajuda a achar a
linha certa. Na hora da pergunta não tem modelo nenhum rodando.
"""
import collections
import json
import pathlib
import re
import sys
import unicodedata

DADOS = pathlib.Path(__file__).parent.parent / "dados"
PARTES = 8


def itens() -> list[tuple[str, str]]:
    rol = json.loads((DADOS / "rol.json").read_text(encoding="utf8"))
    termos: dict[str, list[str]] = {}
    for t in rol["tuss"]:
        for i in t["ids"]:
            termos.setdefault(i, []).append(t["termo"])
    saida = []
    for p in rol["procedimentos"]:
        outros = [x for x in termos.get(p["id"], []) if x.lower() != p["nome"].lower()][:3]
        linha = p["nome"][:260] + (f" (também: {'; '.join(o[:90] for o in outros)})" if outros else "")
        saida.append((p["id"], linha + (f" [{p['subgrupo']}]" if p["subgrupo"] else "")))
    return saida + [(t["codigo"], t["termo"][:260]) for t in rol["tuss"] if not t["coberto"]]


def repartir(pasta: pathlib.Path) -> None:
    lista = itens()
    tamanho = -(-len(lista) // PARTES)
    pasta.mkdir(parents=True, exist_ok=True)
    for k in range(PARTES):
        linhas = [f"{k * tamanho + n + 1}|{linha}\n" for n, (_, linha) in enumerate(lista[k * tamanho : (k + 1) * tamanho])]
        (pasta / f"entrada-{k + 1}.txt").write_text("".join(linhas), encoding="utf8")


def chave(frase: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", frase) if unicodedata.category(c) != "Mn")


def juntar(pasta: pathlib.Path) -> None:
    ids = [i for i, _ in itens()]
    fala: dict[str, list[str]] = {}
    for arquivo in sorted(pasta.glob("saida-*.txt")):
        for linha in arquivo.read_text(encoding="utf8").splitlines():
            numero, *frases = linha.split("|")
            limpas = [re.sub(r"\s+", " ", f).strip(" .;").lower() for f in frases]
            fala[ids[int(numero) - 1]] = list(dict.fromkeys(f for f in limpas if 2 < len(f) < 90))[:4]
    # frase que serve para muita coisa não ajuda a escolher nenhuma
    repetidas = collections.Counter(chave(f) for fs in fala.values() for f in fs)
    fala = {i: [f for f in fs if repetidas[chave(f)] <= 6] for i, fs in fala.items()}
    fala = {i: fala[i] for i in ids if fala.get(i)}
    linhas = ",\n".join(f"{json.dumps(i)}:{json.dumps(fs, ensure_ascii=False, separators=(',', ':'))}" for i, fs in fala.items())
    (DADOS / "fala.json").write_text("{\n" + linhas + "\n}\n", encoding="utf8")
    print(len(fala), "procedimentos com fala;", sum(map(len, fala.values())), "frases")
    print("cortadas por servirem para tudo:", [f"{f} ({n})" for f, n in repetidas.most_common(12) if n > 6])


if __name__ == "__main__":
    if len(sys.argv) == 2:
        repartir(pathlib.Path(sys.argv[1]))
    else:
        juntar(pathlib.Path(sys.argv[2]))
