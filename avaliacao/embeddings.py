"""Vale a pena somar busca por significado (embeddings)? Testei antes de decidir. Não valeu.

    python -m venv .venv && .venv/bin/pip install model2vec onnxruntime tokenizers huggingface_hub numpy
    node avaliacao/exportar-ranking.ts /tmp/ranking.json
    .venv/bin/python avaliacao/embeddings.py /tmp/ranking.json potion
    .venv/bin/python avaliacao/embeddings.py /tmp/ranking.json e5

Resposta certa em 1º lugar (desenvolvimento / validação), em dezembro de 2026:

    só a busca daqui                        97,5% / 80,3%
    só potion-multilingual-128M             27,5% / 47,9%
    só multilingual-e5-small                31,7% / 64,1%
    busca + potion, peso 0,3                96,7% / 82,1%
    busca + potion, peso 1,0                88,3% / 84,6%
    busca + e5-small, peso 1,0              97,5% / 80,3%

O que uma folha ganha a outra perde, e o preço é um modelo dentro do servidor.
"""
import json
import sys

import numpy as np


def carregar(qual: str):
    if qual == "potion":
        from model2vec import StaticModel

        modelo = StaticModel.from_pretrained("minishlab/potion-multilingual-128M")
        return lambda textos, pergunta=False: modelo.encode(textos)

    import onnxruntime
    from huggingface_hub import hf_hub_download
    from tokenizers import Tokenizer

    repo = "Xenova/multilingual-e5-small"
    tokenizador = Tokenizer.from_file(hf_hub_download(repo, "tokenizer.json"))
    tokenizador.enable_truncation(96)
    tokenizador.enable_padding(pad_id=1, pad_token="<pad>")
    sessao = onnxruntime.InferenceSession(hf_hub_download(repo, "onnx/model_quantized.onnx"))
    entradas = {i.name for i in sessao.get_inputs()}

    def codificar(textos: list[str], pergunta: bool = False) -> np.ndarray:
        partes = []
        for i in range(0, len(textos), 64):
            lote = tokenizador.encode_batch([("query: " if pergunta else "passage: ") + t for t in textos[i : i + 64]])
            ids = np.array([x.ids for x in lote])
            mascara = np.array([x.attention_mask for x in lote])
            dados = {"input_ids": ids, "attention_mask": mascara}
            if "token_type_ids" in entradas:
                dados["token_type_ids"] = np.zeros_like(ids)
            oculto = sessao.run(None, dados)[0]
            partes.append((oculto * mascara[..., None]).sum(1) / mascara.sum(1, keepdims=True))
        return np.concatenate(partes)

    return codificar


def main(arquivo: str, qual: str) -> None:
    dados = json.load(open(arquivo, encoding="utf8"))
    ids = [d["id"] for d in dados["docs"]]
    posicao = {i: k for k, i in enumerate(ids)}
    codificar = carregar(qual)
    normal = lambda x: x / np.linalg.norm(x, axis=1, keepdims=True)
    docs = normal(codificar([d["texto"] for d in dados["docs"]]))

    for folha in ("dev", "validacao"):
        perguntas = dados[folha]
        parecido = normal(codificar([p["pergunta"] for p in perguntas], True)) @ docs.T

        def nota(ordenar) -> str:
            certos = [0, 0, 0]
            for k, p in enumerate(perguntas):
                lugar = next((i for i, x in enumerate(ordenar(k, p)[:5]) if x in p["aceita"]), 9)
                for c, corte in enumerate((1, 3, 5)):
                    certos[c] += lugar < corte
            return "  ".join(f"{100 * c / len(perguntas):5.1f}%" for c in certos)

        def misturar(peso: float):
            def ordenar(k: int, p: dict) -> list[str]:
                topo = p["lexical"][0][1] if p["lexical"] else 1
                pontos = {i: v / topo for i, v in p["lexical"]}
                for i in np.argsort(-parecido[k])[:50]:
                    pontos.setdefault(ids[i], 0)
                return sorted(pontos, key=lambda i: -(pontos[i] + peso * float(parecido[k][posicao[i]])))

            return ordenar

        print(f"\n{qual} em {folha} ({len(perguntas)} perguntas)      1º     top 3   top 5")
        print("  só a busca daqui   ", nota(lambda k, p: [i for i, _ in p["lexical"]]))
        print("  só o embedding     ", nota(lambda k, p: [ids[i] for i in np.argsort(-parecido[k])[:5]]))
        for peso in (0.3, 0.6, 1.0):
            print(f"  mistura com peso {peso}", nota(misturar(peso)))


if __name__ == "__main__":
    main(*sys.argv[1:3])
