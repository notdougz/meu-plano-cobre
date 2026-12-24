"""Lê o PDF das diretrizes de utilização (DUT) e separa o que vale do que caiu.

A ANS não apaga regra revogada: ela risca o texto. Quem só extrai o texto do PDF não vê
o risco e lê regra morta como válida (o limite de 12 sessões de psicólogo, por exemplo,
acabou em 2022 e continua lá). Aqui o risco é achado pela geometria: palavra atravessada
por uma linha horizontal no meio da altura.
"""
from __future__ import annotations

import collections
import pathlib
import re

import pdfplumber

PRIMEIRA_PAGINA = 10
RODAPE = re.compile(r"Diretrizes de Utilização \(anexo II|^\d{1,3}$")
MARCADOR = re.compile(r"^(\d{1,2}|[a-z]|[ivx]{1,4})[.)]\s+(?=\S)")
FIM_DE_FRASE = (".", ";", ":")


def limpo(texto: object) -> str:
    return re.sub(r"\s+", " ", str(texto or "").replace("\xa0", " ")).strip()


def _riscos(pagina) -> list[tuple[float, float, float]]:
    linhas = [(l["x0"], l["x1"], l["top"]) for l in pagina.lines if abs(l["top"] - l["bottom"]) < 1]
    faixas = [(r["x0"], r["x1"], (r["top"] + r["bottom"]) / 2) for r in pagina.rects if r["height"] < 1.6 and r["width"] > 4]
    return linhas + faixas


def _riscada(palavra: dict, riscos: list[tuple[float, float, float]]) -> bool:
    altura = palavra["bottom"] - palavra["top"]
    alto, baixo = palavra["top"] + altura * 0.35, palavra["top"] + altura * 0.72
    meio = (palavra["x0"] + palavra["x1"]) / 2
    return any(a - 1 <= meio <= b + 1 and alto <= y <= baixo for a, b, y in riscos)


def _dentro(palavra: dict, caixa: tuple[float, float, float, float]) -> bool:
    x = (palavra["x0"] + palavra["x1"]) / 2
    y = (palavra["top"] + palavra["bottom"]) / 2
    return caixa[0] <= x <= caixa[2] and caixa[1] <= y <= caixa[3]


def _e_tabela(tabela, altura_pagina: float) -> bool:
    """A moldura da página também é "tabela" para o pdfplumber; ela não conta."""
    x0, topo, x1, base = tabela.bbox
    moldura = base - topo > altura_pagina * 0.9 and x0 < 40
    return not moldura and len(tabela.rows) >= 2 and len(tabela.columns) >= 2 and x1 - x0 > 250


def _linhas(palavras: list[dict]) -> list[list[dict]]:
    grupos: list[list[dict]] = []
    for p in sorted(palavras, key=lambda p: (round(p["bottom"], 0), p["x0"])):
        if grupos and abs(grupos[-1][0]["bottom"] - p["bottom"]) <= 3.2:
            grupos[-1].append(p)
        else:
            grupos.append([p])
    return [sorted(g, key=lambda p: p["x0"]) for g in grupos]


def _resolver_sobrescritos(palavras: list[dict]) -> list[dict]:
    """'Kg/m' + '2' vira 'Kg/m²'; o 1 de chamada de nota em 'Dupilumabe¹' some."""
    if not palavras:
        return palavras
    corpo = sorted(p["size"] for p in palavras)[len(palavras) // 2]
    fica = []
    for p in palavras:
        if p["size"] < corpo * 0.8 and re.fullmatch(r"\d{1,2}[,.;]?", p["text"]):
            vizinha = next((v for v in palavras if v is not p and 0 <= p["x0"] - v["x1"] + 1 <= 3.5 and v["top"] - 2 <= p["bottom"] <= v["bottom"] + 6), None)
            if vizinha and re.search(r"(^|[^a-zà-ÿ])m{1,2}$", vizinha["text"]) and p["text"][0] in "23":
                vizinha["text"] += {"2": "²", "3": "³"}[p["text"][0]] + p["text"][1:]
            elif vizinha:
                vizinha["text"] += re.sub(r"\d", "", p["text"])
            continue
        fica.append(p)
    return fica


def _tabela_de_remedios(pagina, palavras: list[dict]) -> dict | None:
    """Tabelas SUBSTÂNCIA | (LOCALIZAÇÃO) | INDICAÇÃO, montadas pelas bordas de cada coluna."""
    ancora = next((p for p in palavras if p["text"] == "SUBSTÂNCIA"), None)
    if not ancora:
        return None
    cabeca = {p["text"]: p for p in palavras if abs(p["top"] - ancora["top"]) < 4}
    if "INDICAÇÃO" not in cabeca:
        return None
    inicio = ancora["bottom"]
    traços = [((r["top"] + r["bottom"]) / 2, r["x0"], r["x1"]) for r in pagina.rects if r["height"] < 2 and r["width"] > 20]
    traços += [(l["top"], l["x0"], l["x1"]) for l in pagina.lines if abs(l["top"] - l["bottom"]) < 1]
    colunas = [(57, 172), (172, 290), (291, 538)] if "LOCALIZAÇÃO" in cabeca else [(57, 172), (172, 538)]

    def cortes(coluna: tuple[int, int]) -> list[float]:
        ys = sorted(y for y, a, b in traços if abs(a - coluna[0]) <= 3 and abs(b - coluna[1]) <= 3 and y > inicio)
        unicos = [y for i, y in enumerate(ys) if i == 0 or y - ys[i - 1] > 4]
        return unicos

    laterais = [(r["x0"], r["top"], r["bottom"]) for r in pagina.rects if r["width"] < 2 and r["height"] > 8]
    laterais += [(l["x0"], l["top"], l["bottom"]) for l in pagina.lines if abs(l["x0"] - l["x1"]) < 1]

    def celulas(coluna: tuple[int, int]) -> list[tuple[float, float, str]]:
        ys = cortes(coluna)
        bordas = [(a, b) for x, a, b in laterais if abs(x - coluna[0]) <= 3]
        fim = max((b for _, b in bordas), default=0)
        faixas = [(a, b) for a, b in zip(ys, ys[1:] + [fim]) if b - a > 6 and any(c - 2 <= (a + b) / 2 <= d + 2 for c, d in bordas)]
        saida = []
        for topo, base in faixas:
            dentro = [p for p in palavras if coluna[0] - 2 <= p["x0"] < coluna[1] and topo - 1 <= (p["top"] + p["bottom"]) / 2 <= base + 1]
            texto = limpo(" ".join(limpo(" ".join(p["text"] for p in l)) for l in _linhas(dentro)))
            saida.append((topo, base, texto))
        return saida

    colunas_lidas = [celulas(c) for c in colunas]
    fileiras = []
    for topo, base, indicacao in colunas_lidas[-1]:
        if not indicacao or RODAPE.search(indicacao):
            continue
        meio = (topo + base) / 2
        demais = [next((t for a, b, t in c if a - 2 <= meio <= b + 2), "") for c in colunas_lidas[:-1]]
        fileiras.append({"nomes": demais, "indicacao": indicacao})
    ultimo = max((b for a, b, t in colunas_lidas[-1] if t), default=0)
    return {"colunas": len(colunas), "fileiras": fileiras, "inicio": ancora["top"] - 2, "fim": ultimo}


def ler_paginas(caminho: pathlib.Path) -> tuple[list[dict], int]:
    """Devolve linhas {texto, riscado, tabela, pagina, topo} na ordem de leitura."""
    saida, total_riscado = [], 0
    with pdfplumber.open(caminho) as pdf:
        for indice, pagina in enumerate(pdf.pages[PRIMEIRA_PAGINA:], PRIMEIRA_PAGINA):
            riscos = _riscos(pagina)
            palavras = _resolver_sobrescritos(pagina.extract_words(extra_attrs=["size"], use_text_flow=False))
            remedios = _tabela_de_remedios(pagina, [p for p in palavras if not _riscada(p, riscos)])
            tabelas = [] if remedios else [t for t in pagina.find_tables() if _e_tabela(t, pagina.height)]
            soltas = [p for p in palavras if not any(_dentro(p, t.bbox) for t in tabelas)]
            itens = []
            if remedios:
                soltas = [p for p in soltas if not remedios["inicio"] <= p["top"] <= remedios["fim"]]
                itens.append({"topo": remedios["inicio"], "texto": "", "riscado": "", "inteiro": "", "x": 57, "remedios": remedios})
            for linha in _linhas(soltas):
                vivas = [p for p in linha if not _riscada(p, riscos)]
                mortas = [p for p in linha if _riscada(p, riscos)]
                texto = limpo(" ".join(p["text"] for p in vivas))
                if RODAPE.search(texto):
                    continue
                total_riscado += len(mortas)
                itens.append({"topo": linha[0]["bottom"], "texto": texto, "riscado": limpo(" ".join(p["text"] for p in mortas)), "inteiro": limpo(" ".join(p["text"] for p in linha)), "x": linha[0]["x0"]})
            for tabela in tabelas:
                linhas_tabela = []
                for fileira in tabela.rows:
                    celulas = []
                    for caixa in fileira.cells:
                        if caixa is None:
                            celulas.append(None)
                            continue
                        dentro = [p for p in palavras if _dentro(p, caixa) and not _riscada(p, riscos)]
                        celulas.append(limpo(" ".join(limpo(" ".join(p["text"] for p in l)) for l in _linhas(dentro))))
                    linhas_tabela.append(celulas)
                itens.append({"topo": tabela.bbox[1], "texto": "", "riscado": "", "inteiro": "", "x": tabela.bbox[0], "tabela": linhas_tabela})
            itens.sort(key=lambda i: i["topo"])
            passos = sorted(b["topo"] - a["topo"] for a, b in zip(itens, itens[1:])) or [20]
            entrelinha = min(passos[len(passos) // 2], 21)
            for pos, item in enumerate(itens):
                item["pagina"] = indice + 1
                item["respiro"] = pos == 0 or item["topo"] - itens[pos - 1]["topo"] > entrelinha * 1.45
                saida.append(item)
    return saida, total_riscado


def paragrafos(linhas: list[dict]) -> list[dict]:
    saida: list[dict] = []
    for linha in linhas:
        texto = linha["texto"]
        if not texto:
            continue
        if re.match(r"(Referências?( Bibliográficas?)?|Bibliografia)\b.{0,25}:?$", texto, re.I):
            break
        if re.fullmatch(r"\d{1,2}\.", texto):
            continue
        m = MARCADOR.match(texto)
        solta = linha["respiro"] or not saida or saida[-1]["t"].endswith(FIM_DE_FRASE)
        if solta and re.fullmatch(r"(Grupo|Subgrupo) [IVX\d]+( ?\(.*\))?:?", texto):
            saida.append({"m": "", "n": 0, "t": texto.rstrip(":"), "g": 1})
        elif m:
            marca = m[1]
            nivel = 0 if marca.isdigit() else 2 if re.fullmatch(r"[ivx]{2,4}|i", marca) else 1
            saida.append({"m": f"{marca}.", "n": nivel, "t": texto[m.end() :]})
        elif saida and not saida[-1].get("g") and not (
            linha["respiro"] and texto[:1].isupper() and saida[-1]["t"].endswith(FIM_DE_FRASE)
        ):
            antes = saida[-1]["t"]
            saida[-1]["t"] = f"{antes[:-1]}{texto}" if re.search(r"[a-zà-ÿ]-$", antes) else f"{antes} {texto}"
        else:
            saida.append({"m": "", "n": 0, "t": texto})
    return saida


def _comeca_corpo(linha: dict) -> bool:
    return bool(linha.get("tabela") or linha.get("remedios") or re.match(r"1\.\s+[A-ZÀ-Ý][a-zà-ÿ]", linha["inteiro"]))


def _enxugar(tabela: list[list[str | None]]) -> list[list[str]]:
    """Tira as colunas e linhas que o PDF deixou vazias."""
    if not tabela:
        return []
    largura = max(len(f) for f in tabela)
    completa = [[(c or "") for c in f] + [""] * (largura - len(f)) for f in tabela]
    uteis = [i for i in range(largura) if any(f[i] for f in completa)]
    return [[f[i] for i in uteis] for f in completa if any(f)]


def _embaralhado(texto: str) -> bool:
    """T e x t o  e s p a ç a d o de tabela sobreposta: melhor apontar para o PDF do que publicar lixo."""
    pedacos = texto.split()
    return len(pedacos) > 60 and sum(len(p) == 1 for p in pedacos) / len(pedacos) > 0.5


def _juntar_remedios(paginas: list[dict]) -> list[dict]:
    """Emenda a tabela que atravessa páginas: célula sem nome herda o nome do outro lado da quebra."""
    fileiras = []
    for pagina in paginas:
        for i, f in enumerate(pagina["fileiras"]):
            nomes = list(f["nomes"])
            if fileiras and i == 0 or (fileiras and not nomes[0]):
                anterior = fileiras[-1]
                if not nomes[0]:
                    nomes[0] = anterior["nomes"][0]
                elif not anterior["nomes"][0]:
                    for volta in reversed(fileiras):
                        if volta["nomes"][0]:
                            break
                        volta["nomes"][0] = nomes[0]
                if len(nomes) > 1 and not nomes[1] and i == 0:
                    anterior["indicacao"] += " " + f["indicacao"]
                    continue
            fileiras.append({"nomes": nomes, "indicacao": f["indicacao"]})
    chaves = ("substancia", "localizacao") if paginas and paginas[0]["colunas"] == 3 else ("substancia",)
    return [{**dict(zip(chaves, f["nomes"])), "indicacao": f["indicacao"]} for f in fileiras]


def ler_dut(caminho: pathlib.Path, anomalias: dict[str, list]) -> dict[str, dict]:
    linhas, riscadas = ler_paginas(caminho)
    return montar(linhas, riscadas, anomalias)


def _titulo(texto: str) -> str:
    sem_numero = re.sub(r"^\d{1,3}\.\s*", "", texto)
    return limpo(re.sub(r"\(?\s*COM DIRETRIZ(ES)? DE UTILIZAÇÃO\s*\)?", "", sem_numero, flags=re.I))


def montar(linhas: list[dict], riscadas: int, anomalias: dict[str, list]) -> dict[str, dict]:
    anomalias["palavras_riscadas_no_pdf_descartadas"].extend(["(texto revogado)"] * riscadas)

    inicios, espera = [], 1
    for i, linha in enumerate(linhas):
        m = re.match(r"^(\d{1,3})\.\s*[A-ZÀ-Ý][^a-zà-ÿ]{3,}", linha["inteiro"])
        if m and int(m[1]) == espera and linha["x"] < 100:
            inicios.append((espera, i))
            espera += 1

    diretrizes: dict[str, dict] = {}
    for pos, (n, i) in enumerate(inicios):
        fim = inicios[pos + 1][1] if pos + 1 < len(inicios) else len(linhas)
        bloco = linhas[i:fim]
        for corte, linha in enumerate(bloco):
            if linha["texto"].startswith("APÊNDICE"):
                bloco = bloco[:corte]
                break
        titulo, j = [], 0
        while j < len(bloco) and (j == 0 or not (bloco[j]["respiro"] or _comeca_corpo(bloco[j]))):
            titulo.append(bloco[j]["texto"])
            j += 1
        resto = bloco[j:]
        texto_titulo = limpo(" ".join(titulo))
        if not re.search(r"[A-ZÀ-Ý]{4}", texto_titulo):
            texto_titulo = limpo(" ".join(l["inteiro"] for l in bloco[:j]))
        diretriz = {"numero": str(n), "titulo": _titulo(texto_titulo), "pagina": bloco[0]["pagina"], "partes": []}

        cortes = [
            (k, m[1], m[2])
            for k, l in enumerate(resto)
            if (m := re.match(rf"^{n}\.(\d{{1,2}})\.?\s*[-–]?\s*([A-ZÀ-Ý0-9].*)$", l["texto"]))
        ]
        blocos = [("", "", resto[: cortes[0][0]] if cortes else resto)]
        for c, (k, sub, tit) in enumerate(cortes):
            trecho = resto[k + 1 : cortes[c + 1][0] if c + 1 < len(cortes) else len(resto)]
            while trecho and not trecho[0]["respiro"] and trecho[0]["texto"].upper() == trecho[0]["texto"]:
                tit += " " + trecho.pop(0)["texto"]
            blocos.append((sub, tit, trecho))
        for sub, tit, trecho in blocos:
            parte = {"numero": f"{n}.{sub}" if sub else str(n), "titulo": limpo(tit), "texto": paragrafos(trecho)}
            embaralhados = [q for q in parte["texto"] if _embaralhado(q["t"])]
            if embaralhados:
                parte["texto"] = [q for q in parte["texto"] if q not in embaralhados]
                parte["so_no_pdf"] = "Uma tabela desta diretriz só dá para ler no PDF da ANS."
                anomalias["tabela_que_so_da_para_ler_no_pdf"].extend(parte["numero"] for _ in embaralhados)
            tabela = _enxugar([f for l in trecho if l.get("tabela") for f in l["tabela"]])
            remedios = _juntar_remedios([l["remedios"] for l in trecho if l.get("remedios")])
            if tabela:
                parte["tabela"] = tabela
            if remedios:
                parte["remedios"] = remedios
            if parte["texto"] or tabela or remedios:
                diretriz["partes"].append(parte)
        riscado = limpo(" ".join(l["riscado"] for l in bloco))
        if riscado:
            diretriz["riscado"] = riscado
        diretrizes[str(n)] = diretriz
    return diretrizes


if __name__ == "__main__":
    import json
    import sys

    saida = ler_dut(pathlib.Path(sys.argv[1]), collections.defaultdict(list))
    json.dump(saida, sys.stdout, ensure_ascii=False)
