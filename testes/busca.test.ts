import assert from "node:assert/strict";
import { test } from "node:test";
import { medir, lerPerguntas } from "../avaliacao/avaliar-busca.ts";
import { Busca } from "../src/busca.ts";
import { Cobertura } from "../src/cobertura.ts";
import { frequencia, rol } from "../src/dados.ts";
import { distancia, palavras, parente, radical, termosDaPergunta } from "../src/texto.ts";

const busca = new Busca(rol, frequencia.codigos);
const cobertura = new Cobertura(rol, busca);
const primeiro = (q: string) => busca.buscar(q)[0]?.id;

test("escreve errado e acha igual", () => {
  assert.equal(primeiro("resonansia do juelho"), primeiro("ressonância do joelho"));
  assert.equal(primeiro("vazectomia"), "cirurgia-de-esterilizacao-masculina-vasectomia");
  assert.equal(primeiro("EMOGRAMA"), primeiro("hemograma"));
});

test("a gramática do mediquês acha a cirurgia sem sinônimo nenhum", () => {
  const semApelido = new Busca(rol, frequencia.codigos, { usarSinonimos: false });
  const acha = (q: string, id: RegExp, ate = 1) =>
    assert.ok(semApelido.buscar(q, { limite: ate }).some((a) => id.test(a.id)), q);
  acha("costurar o tendão", /^tenorrafia/);
  acha("plástica no nariz", /^rinosseptoplastia/);
  acha("câmera no joelho", /^artroscopia/);
  acha("tirar as amígdalas", /amigdalectomia/);
  acha("tirar a vesícula", /^colecistectomia/, 5);
});

test("código TUSS vai direto, com ponto ou sem", () => {
  assert.equal(primeiro("40901122"), "ultrassonografia-de-abdome-total");
  assert.equal(primeiro("4.09.01.12-2"), "ultrassonografia-de-abdome-total");
});

test("a letra solta da vitamina importa", () => {
  assert.equal(primeiro("vitamina D"), "vitamina-d3-colecalciferol-25-oh-d3");
  assert.equal(primeiro("vitamina b12"), "vitamina-b12");
});

test("não carimba o que não existe na lista", () => {
  for (const q of ["transplante capilar", "tatuagem", "mapa astral", "harmonização facial", "manicure", "", "?????"]) {
    assert.notEqual(cobertura.perguntar(q).certeza, "carimbo", q);
  }
});

test("clareamento e aparelho saem como fora da lista, com o código oficial", () => {
  for (const q of ["clareamento dental", "aparelho nos dentes", "invisalign"]) {
    const [item] = cobertura.perguntar(q).itens;
    assert.equal(item?.situacao, "fora", q);
    assert.match(item!.id, /^\d{8}$/);
  }
});

test("a nota não pode cair sem alguém perceber", () => {
  const dev = medir(busca, lerPerguntas("./perguntas-dev.json"));
  const validacao = medir(busca, lerPerguntas("./perguntas-validacao.json"));
  assert.ok(dev.em1 >= 0.95, `desenvolvimento em 1º: ${dev.em1}`);
  assert.ok(validacao.em1 >= 0.78, `validação em 1º: ${validacao.em1}`);
  assert.ok(validacao.em5 >= 0.94, `validação top 5: ${validacao.em5}`);
});

test("texto: plural, radical, parente e distância", () => {
  assert.deepEqual(palavras("Anti-HBs, anti HBs"), ["antihbs", "antihbs"]);
  assert.equal(radical("infiltracoes"), radical("infiltracao"));
  assert.notEqual(radical("gastrectomia"), radical("gastroscopia"));
  assert.equal(parente(radical("congelamento")), parente(radical("congelar")));
  assert.equal(distancia("juelho", "joelho", 2), 1);
  assert.equal(distancia("ab", "abcdef", 2), 3);
  assert.deepEqual(termosDaPergunta("meu plano cobre a mamografia?"), [radical("mamografia")]);
});
