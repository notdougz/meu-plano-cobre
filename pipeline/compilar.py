"""Transforma os três arquivos oficiais da ANS em um único dados/rol.json.

As planilhas têm defeitos de verdade (coluna de diretriz preenchida com link, datas
quebradas, nomes repetidos). Cada conserto é contado em dados/anomalias.json, para
ninguém ter que confiar na nossa palavra.
"""
from __future__ import annotations

import collections
import datetime as dt
import json
import pathlib
import re
import unicodedata

import openpyxl

from diretrizes import ler_dut, limpo

AQUI = pathlib.Path(__file__).parent
BRUTO = AQUI / "bruto"
DADOS = AQUI.parent / "dados"

SEGMENTOS = ("OD", "AMB", "HCO", "HSO", "REF", "PAC")
anomalias: dict[str, list] = collections.defaultdict(list)


def chave(texto: str) -> str:
    sem_acento = unicodedata.normalize("NFD", texto.lower())
    return re.sub(r"[^a-z0-9]+", "", "".join(c for c in sem_acento if not unicodedata.combining(c)))


def slug(texto: str) -> str:
    sem_acento = unicodedata.normalize("NFD", texto.lower())
    base = re.sub(r"[^a-z0-9]+", "-", "".join(c for c in sem_acento if not unicodedata.combining(c)))
    return base.strip("-")[:80].strip("-")


# ---------------------------------------------------------------- nomes legíveis

MINUSCULAS = {"de", "da", "do", "das", "dos", "e", "ou", "com", "sem", "por", "para", "em", "a", "o"}


def aprender_siglas(termos: list[str]) -> set[str]:
    """A TUSS escreve em caixa mista: o que lá só aparece em maiúsculas é sigla."""
    maiusculas, minusculas = collections.Counter(), collections.Counter()
    for termo in termos:
        for palavra in re.findall(r"[A-Za-zÀ-ÿ0-9]+", termo):
            if len(palavra) < 2 or palavra.isdigit():
                continue
            (maiusculas if palavra.isupper() else minusculas)[palavra.lower()] += 1
    return {p for p, n in maiusculas.items() if n > minusculas[p] and p not in MINUSCULAS}


SIGLAS_EXTRAS = {
    "diu", "siu", "hiv", "dna", "rna", "ecg", "eeg", "uti", "utin", "tea", "cdi", "trc", "pcr", "igg", "igm", "iga",
    "ige", "atm", "rm", "tc", "pet", "ct", "spect", "ngs", "brca1", "brca2", "her", "egfr", "tavi", "mapa", "mrpa", "hpv",
    "covid", "sars", "cov", "oct", "yag", "hla", "b27", "dbs", "cpap", "ortq", "ntrk", "alk", "prk", "lasik", "psa",
    "tsh", "ii", "iii", "iv", "vi", "vii", "viii", "ix", "xi", "x", "tgo", "tgp", "ldl", "hdl", "ph", "gh", "cmv", "ebv",
    "htlv", "nat", "mpxv", "hrd", "lpa", "tcar", "cpre", "flt3", "ioert", "mic", "hcg", "acth", "fsh", "lh", "bcr", "abl",
}


# A própria TUSS grita estas palavras; sem a lista elas virariam sigla ou perderiam a maiúscula de nome de gente.
NAO_SAO_SIGLAS = {"microbiologia", "tandem"}
NOMES_DE_GENTE = {
    n.lower(): n for n in ("Epstein", "Barr", "Chiari", "Pemberton", "Ivy", "Gram", "Doppler", "Holter", "Mohs", "Swan", "Ganz", "Hodgkin")
}


def frase(nome: str, siglas: set[str]) -> str:
    """ULTRASSONOGRAFIA DE MAMAS -> Ultrassonografia de mamas, sem estragar RM, HIV e DIU."""

    def troca(m: re.Match[str]) -> str:
        p = m.group(0)
        baixa = p.lower()
        if baixa in NAO_SAO_SIGLAS:
            return baixa
        if baixa in NOMES_DE_GENTE:
            return NOMES_DE_GENTE[baixa]
        if baixa in siglas or baixa in SIGLAS_EXTRAS:
            return p.upper()
        if re.search(r"\d", p):
            return p
        return baixa

    texto = re.sub(r"[A-Za-zÀ-ÿ0-9]+", troca, nome)
    return texto[:1].upper() + texto[1:]


# ---------------------------------------------------------------- planilhas


def datas(celula: object) -> list[str]:
    if celula is None:
        return []
    if isinstance(celula, dt.datetime):
        return [celula.date().isoformat()]
    achadas = []
    for pedaco in re.split(r"\s+", str(celula).strip()):
        m = re.fullmatch(r"(\d{2})/(\d{2})/?(\d{4})", pedaco)
        if not m:
            anomalias["data_ilegivel"].append(str(celula))
            continue
        if pedaco.count("/") != 2:
            anomalias["data_sem_barra"].append(pedaco)
        achadas.append(f"{m[3]}-{m[2]}-{m[1]}")
    return achadas


def numero_dut(celula: object, onde: str) -> str | None:
    texto = limpo(celula)
    if not texto or texto == "---":
        return None
    if texto.startswith("http"):
        anomalias[f"dut_com_link_no_lugar_do_numero_{onde}"].append(texto)
        return None
    m = re.match(r"\d{1,3}(?:\.\d{1,2})?", texto)
    if not m:
        anomalias["dut_ilegivel"].append(texto)
        return None
    return m[0]


def normas(celula: object) -> list[str]:
    return re.findall(r"\d{3}/\d{4}", str(celula or ""))


def ler_rol() -> list[dict]:
    aba = openpyxl.load_workbook(BRUTO / "rol.xlsx")["Anexo I_Rol de Procedimentos"]
    linhas = []
    for r in aba.iter_rows(min_row=6, values_only=True):
        if not limpo(r[0]):
            continue
        for coluna in (10, 11, 12):
            if r[coluna] and str(r[coluna]) != limpo(r[coluna]):
                anomalias["espaco_invisivel"].append(str(r[coluna]))
        linhas.append(
            {
                "oficial": limpo(r[0]),
                "normas": normas(r[1]),
                "vigencias": datas(r[2]),
                "dut": numero_dut(r[3], "rol"),
                "segmentos": [s for s, v in zip(SEGMENTOS, r[4:10]) if limpo(v)],
                "subgrupo": limpo(r[10]),
                "grupo": limpo(r[11]),
                "capitulo": limpo(r[12]),
            }
        )
    return linhas


def ler_tuss() -> list[dict]:
    aba = openpyxl.load_workbook(BRUTO / "tuss.xlsx").worksheets[0]
    linhas = []
    for r in aba.iter_rows(min_row=10, values_only=True):
        codigo = limpo(r[0])
        if not re.fullmatch(r"\d{8}", codigo):
            if codigo or limpo(r[1]):
                anomalias["linha_tuss_sem_codigo"].append(limpo(r[1]) or codigo)
            continue
        linhas.append(
            {
                "codigo": codigo,
                "termo": limpo(r[1]),
                "coberto": limpo(r[2]).upper() == "SIM",
                "procedimento": limpo(r[3]),
                "dut": numero_dut(r[11], "tuss"),
            }
        )
    return linhas


# ---------------------------------------------------------------- junta tudo


SO_AVISO = re.compile(r"^\W*(\(?\s*(Exclu|Alter|Inclu)[^)]*\)?\W*)+$", re.I)


def marcar_revogadas(dut: dict[str, dict]) -> dict[str, dict]:
    """Diretriz que só sobrou com '(Excluído pela RN ...)' não é regra: é lápide."""
    for d in dut.values():
        viva = any(
            parte.get("tabela") or parte.get("remedios") or any(not SO_AVISO.match(q["t"]) for q in parte["texto"])
            for parte in d["partes"]
        )
        d["vigente"] = viva
        if not viva:
            avisos = [q["t"] for parte in d["partes"] for q in parte["texto"]] or re.findall(r"\([^)]*\)", d["titulo"])
            d["revogada_por"] = limpo(" ".join(avisos)).strip("() ")
            d["partes"] = []
            anomalias["diretriz_revogada_ainda_no_pdf"].append(f"{d['numero']}: {d['titulo']}")
        d["titulo"] = limpo(re.sub(r"\s*\([^)]*\b(RN|vigor)\b[^)]*\)", "", d["titulo"])).rstrip(" ;-")
    return dut


ULTIMA_RN_DO_PDF = (2026, 682)


def norma_mais_nova(lista: list[str]) -> tuple[int, int]:
    return max(((int(n.split("/")[1]), int(n.split("/")[0])) for n in lista), default=(0, 0))


def compilar() -> None:
    rol, tuss, dut = ler_rol(), ler_tuss(), marcar_revogadas(ler_dut(BRUTO / "dut.pdf", anomalias))
    siglas = aprender_siglas([t["termo"] for t in tuss])

    por_nome: dict[str, dict] = {}
    for linha in rol:
        k = chave(linha["oficial"])
        if k in por_nome:
            anomalias["procedimento_repetido"].append(linha["oficial"])
            atual = por_nome[k]
            atual["segmentos"] = [s for s in SEGMENTOS if s in atual["segmentos"] or s in linha["segmentos"]]
            atual["dut"] = atual["dut"] or linha["dut"]
            continue
        por_nome[k] = linha

    procedimentos, usados = [], collections.Counter()
    for linha in por_nome.values():
        curto = re.sub(r"[\s(–-]*COM DIRETRIZ(ES)? DE UTILIZAÇÃO[\s)]*$", "", linha["oficial"], flags=re.I)
        curto += ")" * (curto.count("(") - curto.count(")"))
        if re.search("COM DIRETRIZ", linha["oficial"], re.I) and not linha["dut"]:
            anomalias["diz_ter_diretriz_mas_sem_numero"].append(linha["oficial"])
        ident = slug(curto)
        usados[ident] += 1
        if usados[ident] > 1:
            ident = f"{ident}-{usados[ident]}"
        linha["id"] = ident
        procedimentos.append(
            {
                "id": ident,
                "nome": frase(curto, siglas),
                "oficial": linha["oficial"],
                "dut": linha["dut"],
                "segmentos": linha["segmentos"],
                "normas": linha["normas"],
                "vigencias": linha["vigencias"],
                "subgrupo": frase(linha["subgrupo"], siglas),
                "grupo": frase(linha["grupo"], siglas),
                "capitulo": frase(linha["capitulo"], siglas),
            }
        )

    codigos: dict[str, dict] = {}
    for t in tuss:
        c = codigos.setdefault(t["codigo"], {"codigo": t["codigo"], "termo": t["termo"], "coberto": False, "ids": []})
        if not t["coberto"]:
            continue
        c["coberto"] = True
        alvo = por_nome.get(chave(t["procedimento"]))
        if not alvo:
            c["base_legal"] = t["procedimento"]
            anomalias["codigo_coberto_por_outra_norma"].append(f"{t['codigo']}: {t['procedimento']}")
            continue
        if alvo["id"] not in c["ids"]:
            c["ids"].append(alvo["id"])
        if (t["dut"] or None) != (alvo["dut"] or None):
            anomalias["dut_diferente_entre_as_planilhas"].append(
                f"{t['codigo']} {alvo['id']}: tuss={t['dut']} rol={alvo['dut']}"
            )

    por_id = {p["id"]: p for p in procedimentos}
    for t in tuss:
        alvo = por_nome.get(chave(t["procedimento"])) if t["coberto"] else None
        if alvo and t["dut"] and not por_id[alvo["id"]]["dut"]:
            por_id[alvo["id"]]["dut"] = t["dut"]

    for p in procedimentos:
        if not p["dut"]:
            continue
        d = dut.get(p["dut"].split(".")[0])
        if d is None:
            anomalias["diretriz_citada_sem_texto"].append(f"{p['dut']}: {p['nome']}")
            p["dut_aviso"] = "texto_mais_novo_que_o_pdf"
        elif not d["vigente"]:
            anomalias["procedimento_cita_diretriz_revogada"].append(f"{p['dut']}: {p['nome']}")
            p["dut"] = None
        elif norma_mais_nova(p["normas"]) > ULTIMA_RN_DO_PDF:
            anomalias["diretriz_mudou_depois_do_pdf"].append(f"{p['dut']}: {p['nome']}")
            p["dut_aviso"] = "texto_mais_novo_que_o_pdf"

    fontes = json.loads((AQUI / "fontes.json").read_text(encoding="utf8"))
    saida = {
        "versao": {
            "lista": fontes["rol"]["norma"],
            "tuss": fontes["tuss"]["norma"],
            "diretrizes": fontes["dut"]["norma"],
            "publicado": "2026-12-01",
            "pagina": fontes["pagina"],
        },
        "procedimentos": procedimentos,
        "tuss": list(codigos.values()),
        "diretrizes": dut,
    }
    DADOS.mkdir(exist_ok=True)
    (DADOS / "rol.json").write_text(json.dumps(saida, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    resumo = {
        "procedimentos": len(procedimentos),
        "codigos_tuss": len(codigos),
        "codigos_cobertos": sum(c["coberto"] for c in codigos.values()),
        "diretrizes": len(dut),
        "consertos": {k: {"vezes": len(v), "exemplos": [str(x)[:140] for x in dict.fromkeys(v[:200])][:3]} for k, v in sorted(anomalias.items())},
    }
    (DADOS / "anomalias.json").write_text(json.dumps(resumo, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    print(json.dumps(resumo, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    compilar()
