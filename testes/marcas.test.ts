import assert from "node:assert/strict";
import { test } from "node:test";
import { lerMarcas } from "../web/marcas.ts";

test("parágrafo, negrito e as duas listas", () => {
  const blocos = lerMarcas("**O que falta**\n- **Laudo:** com IMC\n- carência\n\n1. peça\n2. conteste\n\nQual motivo?");
  assert.deepEqual(blocos.map((b) => [b.tipo, b.linhas.length]), [["p", 1], ["ul", 2], ["ol", 2], ["p", 1]]);
  assert.deepEqual(blocos[1]!.linhas[0], [{ texto: "Laudo:", forte: true }, { texto: " com IMC", forte: false }]);
});

test("HTML no texto continua texto, e asterisco solto não vira nada", () => {
  const [bloco] = lerMarcas("<img src=x onerror=alert(1)> 2 ** 3");
  assert.deepEqual(bloco, { tipo: "p", linhas: [[{ texto: "<img src=x onerror=alert(1)> 2 ** 3", forte: false }]] });
});
