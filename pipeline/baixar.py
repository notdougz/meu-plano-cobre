"""Baixa os três arquivos oficiais da ANS para pipeline/bruto/ e anota o hash de cada um."""
import hashlib
import json
import pathlib
import urllib.request

AQUI = pathlib.Path(__file__).parent
BRUTO = AQUI / "bruto"


def baixar() -> None:
    fontes = json.loads((AQUI / "fontes.json").read_text(encoding="utf8"))
    BRUTO.mkdir(exist_ok=True)
    travas = {}
    for chave in ("rol", "tuss", "dut"):
        fonte = fontes[chave]
        destino = BRUTO / fonte["arquivo"]
        if not destino.exists():
            pedido = urllib.request.Request(fonte["url"], headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(pedido, timeout=120) as resposta:
                destino.write_bytes(resposta.read())
        travas[fonte["arquivo"]] = hashlib.sha256(destino.read_bytes()).hexdigest()
        print(f"{fonte['arquivo']:>9}  {destino.stat().st_size:>9} bytes  {travas[fonte['arquivo']][:12]}")
    (AQUI / "fontes.lock.json").write_text(json.dumps(travas, indent=2) + "\n", encoding="utf8")


if __name__ == "__main__":
    baixar()
