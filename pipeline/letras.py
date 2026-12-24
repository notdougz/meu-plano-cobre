"""Desenho das letras do carimbo, em traço, para o cartão que aparece dentro do Claude.

O navegador do hospedeiro bloqueia fonte embutida, então o cartão leva só o contorno das letras
que os carimbos usam. Uso: python pipeline/letras.py
"""
import json
import pathlib

import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

RAIZ = pathlib.Path(__file__).parent.parent
LETRAS = "ABCDEFGHIJLMNOPQRSTUVXZÃÉÁ0123456789·/.,"

fonte = TTFont(RAIZ / "web/fontes/archivo.woff2")
fonte = instancer.instantiateVariableFont(fonte, {"wght": 880, "wdth": 64})
fonte.flavor = None
solta = pathlib.Path("/tmp/carimbo.ttf")
fonte.save(solta)

escala = 1000 / fonte["head"].unitsPerEm
nomes, glifos = fonte.getBestCmap(), fonte.getGlyphSet()
letras = {}
for letra in LETRAS:
    pena = SVGPathPen(glifos, ntos=lambda n: str(round(n)))
    # no SVG o eixo y desce
    glifos[nomes[ord(letra)]].draw(TransformPen(pena, (escala, 0, 0, -escala, 0, 0)))
    letras[letra] = [round(glifos[nomes[ord(letra)]].width * escala), pena.getCommands()]

# aproxima os pares que deixariam buraco, como VA e TA
letra_hb = hb.Font(hb.Face(hb.Blob.from_file_path(str(solta))))
pares = {}
for a in LETRAS:
    for b in LETRAS:
        texto = hb.Buffer()
        texto.add_str(a + b)
        texto.guess_segment_properties()
        hb.shape(letra_hb, texto, {"kern": True})
        ajuste = round(texto.glyph_positions[0].x_advance * escala) - letras[a][0]
        if abs(ajuste) >= 8:
            pares[a + b] = ajuste

espaco = round(glifos[nomes[ord(" ")]].width * escala)
destino = RAIZ / "web/cartao/letras.json"
destino.write_text(json.dumps({"altura": round(fonte["OS/2"].sCapHeight * escala), "espaco": espaco, "letras": letras, "pares": pares}, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
print(destino.stat().st_size, "bytes,", len(letras), "letras,", len(pares), "pares")
