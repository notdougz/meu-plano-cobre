"""Colhe o que o Brasil digita de verdade: as sugestões dos buscadores para "plano de saúde cobre ...".

    python avaliacao/colher.py pasta/

Pergunta escrita por mim ou por outro modelo é palpite de como as pessoas falam. Sugestão de
buscador é gente de verdade digitando. O sorteio reparte antes de alguém ler: uma parte serve para
melhorar a busca, a outra só é aberta na prova.
"""
import json
import pathlib
import random
import re
import string
import sys
import time
import unicodedata
import urllib.parse
import urllib.request

COMECOS = ["plano de saude cobre", "convenio cobre", "plano de saude e obrigado a cobrir", "convenio medico cobre exame de", "plano odontologico cobre"]
FONTES = {
    "google": "https://suggestqueries.google.com/complete/search?client=firefox&hl=pt-BR&gl=br&q={}",
    "duckduckgo": "https://duckduckgo.com/ac/?kl=br-pt&type=list&q={}",
}
# marca de operadora e pergunta de contrato não são procedimento
OPERADORAS = "unimed|amil|bradesco|sulamerica|sul america|hapvida|notredame|intermedica|cassi|geap|porto seguro|ipasgo|prevent|odontoprev|ipe|iamspe|gndi|assim|golden cross|careplus|omint|alice|blue|samp|sao francisco|santa casa|brasil|sp|rj"


def sem_acento(t: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", t.lower()) if unicodedata.category(c) != "Mn")


def limpar(sugestao: str) -> str | None:
    t = sem_acento(sugestao).strip()
    if not re.search(r"\b(cobre|cobrem|cobrir)\b", t):
        return None
    t = re.split(r"\b(?:cobre|cobrem|cobrir)\b", t, maxsplit=1)[1]
    t = re.sub(rf"\b({OPERADORAS})\b", " ", t)
    t = re.sub(r"^\s*(a|o|as|os|um|uma|exame de|exames de)\s+", " ", " " + t.strip() + " ")
    t = " ".join(t.split())
    return t if 2 < len(t) < 70 else None


def main(pasta: str) -> None:
    vistos: dict[str, str] = {}
    for comeco in COMECOS:
        for letra in ["", *string.ascii_lowercase]:
            for nome, modelo in FONTES.items():
                pedido = urllib.request.Request(modelo.format(urllib.parse.quote(f"{comeco} {letra}")), headers={"User-Agent": "Mozilla/5.0"})
                try:
                    corpo = urllib.request.urlopen(pedido, timeout=15).read()
                    achados = json.loads(corpo.decode("utf8", "replace"))[1]
                except (OSError, ValueError, IndexError):
                    continue
                for s in achados:
                    t = limpar(s)
                    if t:
                        vistos.setdefault(re.sub(r"[^a-z0-9]", "", t), t)
                time.sleep(0.12)
    todas = sorted(vistos.values())
    random.Random(20261224).shuffle(todas)
    corte = len(todas) * 6 // 10
    destino = pathlib.Path(pasta)
    destino.mkdir(parents=True, exist_ok=True)
    for nome, parte in (("aberta", todas[:corte]), ("fechada", todas[corte:])):
        (destino / f"{nome}.json").write_text(json.dumps(sorted(parte), ensure_ascii=False, indent=0), encoding="utf8")
        print(nome, len(parte))


if __name__ == "__main__":
    main(sys.argv[1])
