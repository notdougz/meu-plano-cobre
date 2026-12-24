"""Sorteia o assunto das 40 perguntas do teste com e sem a ferramenta.

Sai das duas folhas fechadas (prova-2 e reais-fechadas), com cota por tipo de resposta. A situação
vem do gabarito das folhas cruzado com a planilha oficial, e nunca da nossa busca.

Uso: python avaliacao/agente/sortear.py    (mostra a ordem do sorteio, com reservas)
"""
import json
import pathlib
import random

RAIZ = pathlib.Path(__file__).parent.parent
HOJE = "2026-12-24"
COTA = {"na lista": 10, "com regra": 10, "fora da lista": 8, "fora por lei": 6, "não neste plano": 5, "ainda não vale": 1}

rol = json.loads((RAIZ.parent / "dados/rol.json").read_text(encoding="utf8"))
itens = {p["id"]: p for p in rol["procedimentos"]}
codigos = {t["codigo"]: t for t in rol["tuss"]}


def situacao(alvo: str) -> str:
    if alvo in itens:
        p = itens[alvo]
        if p["vigencias"] and all(d > HOJE for d in p["vigencias"]):
            return "ainda não vale"
        return "com regra" if p["dut"] else "na lista"
    return "na lista" if codigos[alvo]["coberto"] else "fora da lista"


baldes: dict[str, list[dict]] = {k: [] for k in COTA}
for folha in ("perguntas-prova-2", "reais-fechadas"):
    for p in json.loads((RAIZ / f"{folha}.json").read_text(encoding="utf8")):
        assunto = {"folha": folha, "frase": p["pergunta"], "aceita": p["aceita"]}
        if p["tipo"] == "lei":
            baldes["fora por lei"].append(assunto | {"inciso": p.get("inciso")})
            continue
        tipos = {situacao(a) for a in p["aceita"]}
        if p["tipo"] in ("nada", "ambigua") or len(tipos) != 1:
            continue
        tipo = tipos.pop()
        # tudo o que serve de resposta exige internação: dá para perguntar com um plano só de consultas
        so_internado = p["aceita"][0] in itens and all("AMB" not in itens[a]["segmentos"] and "OD" not in itens[a]["segmentos"] for a in p["aceita"])
        baldes["não neste plano" if so_internado and folha == "perguntas-prova-2" else tipo].append(assunto)

# só um item da lista inteira tem data para começar, e ele não caiu em nenhuma folha
baldes["ainda não vale"] = [{"folha": "planilha oficial", "frase": p["nome"], "aceita": [p["id"]]} for p in itens.values() if situacao(p["id"]) == "ainda não vale"]

if __name__ == "__main__":
    sorteio = random.Random(20261224)
    for tipo, quantas in COTA.items():
        fila = sorted(baldes[tipo], key=lambda x: x["frase"])
        sorteio.shuffle(fila)
        print(f"\n## {tipo}: {quantas} de {len(fila)}")
        for n, x in enumerate(fila[: quantas + 6], 1):
            print(f"{n if n <= quantas else 'reserva':>7}  {x['frase']}  [{x['folha']}] {x.get('inciso') or ''}")
            for a in x["aceita"][:4]:
                p = itens.get(a)
                print(f"           {p['oficial']} | DUT {p['dut']} | {','.join(p['segmentos'])}" if p else f"           TUSS {a} {codigos[a]['termo']} | coberto: {codigos[a]['coberto']}")
