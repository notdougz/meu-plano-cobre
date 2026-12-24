"""Conta quantas vezes cada código TUSS foi feito de verdade, nos dados abertos da ANS.

Serve de desempate na busca: quem escreve "endoscopia" quase sempre quer a digestiva
alta. Em vez de adivinhar, a ordem vem de um mês de atendimentos reais (outubro de 2025)
em cinco estados, um por região. São dados públicos, já sem nome de ninguém.
"""
from __future__ import annotations

import collections
import io
import json
import multiprocessing
import pathlib
import urllib.request
import zipfile

AQUI = pathlib.Path(__file__).parent
BRUTO = AQUI / "bruto" / "tiss"
DADOS = AQUI.parent / "dados"
SITE = "https://dadosabertos.ans.gov.br/FTP/PDA/TISS"
MES = "202510"
ESTADOS = ("AM", "SE", "DF", "ES", "SC")
TABELA_DE_PROCEDIMENTOS = '"22"'


def arquivos() -> list[tuple[str, str]]:
    return [
        (f"{SITE}/{pasta}/{MES[:4]}/{uf}/{uf}_{MES}_{sigla}_DET.zip", f"{uf}_{MES}_{sigla}_DET.zip")
        for uf in ESTADOS
        for pasta, sigla in (("AMBULATORIAL", "AMB"), ("HOSPITALAR", "HOSP"))
    ]


def contar(arquivo: tuple[str, str]) -> collections.Counter:
    url, nome = arquivo
    destino = BRUTO / nome
    if not destino.exists():
        urllib.request.urlretrieve(url, destino)
    conta: collections.Counter = collections.Counter()
    with zipfile.ZipFile(destino) as pacote, pacote.open(pacote.namelist()[0]) as f:
        texto = io.TextIOWrapper(f, "latin-1")
        colunas = next(texto).strip().split(";")
        codigo, tabela = colunas.index("CD_PROCEDIMENTO"), colunas.index("CD_TABELA_REFERENCIA")
        for linha in texto:
            campos = linha.split(";", tabela + 1)
            if campos[tabela] == TABELA_DE_PROCEDIMENTOS:
                conta[campos[codigo].strip('"')] += 1
    return conta


def main() -> None:
    BRUTO.mkdir(parents=True, exist_ok=True)
    total: collections.Counter = collections.Counter()
    with multiprocessing.Pool() as pool:
        for conta in pool.imap_unordered(contar, arquivos()):
            total += conta
    conhecidos = {t["codigo"] for t in json.loads((DADOS / "rol.json").read_text(encoding="utf8"))["tuss"]}
    saida = {
        "fonte": SITE,
        "mes": f"{MES[:4]}-{MES[4:]}",
        "estados": list(ESTADOS),
        "itens": sum(total.values()),
        "codigos": {c: n for c, n in total.most_common() if c in conhecidos},
    }
    (DADOS / "frequencia.json").write_text(json.dumps(saida, separators=(",", ":")) + "\n", encoding="utf8")
    print(f"{saida['itens']:,} itens, {len(saida['codigos']):,} códigos da lista")


if __name__ == "__main__":
    main()
