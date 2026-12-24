import assert from "node:assert/strict";
import { test } from "node:test";
import { medir, lerPerguntas } from "../avaliacao/avaliar-busca.ts";
import { julgar } from "../avaliacao/avaliar-carimbo.ts";
import { Busca } from "../src/busca.ts";
import { Cobertura } from "../src/cobertura.ts";
import { fala, frequencia, rol } from "../src/dados.ts";
import { distancia, palavras, parente, radical, termosDaPergunta } from "../src/texto.ts";

const busca = new Busca(rol, frequencia.codigos, fala);
const cobertura = new Cobertura(rol, busca);
const primeiro = (q: string) => busca.buscar(q)[0]?.id;

test("escreve errado e acha igual", () => {
  assert.equal(primeiro("resonansia do juelho"), primeiro("ressonância do joelho"));
  assert.equal(primeiro("vazectomia"), "cirurgia-de-esterilizacao-masculina-vasectomia");
  assert.equal(primeiro("EMOGRAMA"), primeiro("hemograma"));
});

test("a gramática do mediquês acha a cirurgia sem sinônimo nenhum", () => {
  const semApelido = new Busca(rol, frequencia.codigos, fala, { usarSinonimos: false });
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

test("o que a lei deixa de fora tem resposta, mesmo sem estar em lista nenhuma", () => {
  const norma = (q: string) => {
    const r = cobertura.perguntar(q);
    return r.certeza === "norma" ? r.norma!.id : r.certeza;
  };
  assert.equal(norma("meu plano cobre ozempic?"), "remedio");
  assert.equal(norma("óculos de grau"), "protese");
  assert.equal(norma("harmonização facial"), "estetica");
  assert.equal(norma("vacina da gripe"), "vacina");
  assert.equal(norma("acompanhante no hospital"), "acompanhante");
  // a mesma lei abre exceção para o remédio de câncer, que está na lista
  assert.notEqual(norma("remédio de câncer que toma em casa"), "remedio");
});

test("pergunta com dois lados mostra os dois", () => {
  for (const q of ["botox", "silicone", "cirurgia plástica"]) {
    const r = cobertura.perguntar(q);
    assert.equal(r.certeza, "escolha", q);
    assert.equal(r.norma?.id, "estetica", q);
  }
});

test("quando o nome oficial diz 'exceto', a exceção manda", () => {
  const [item] = cobertura.perguntar("reversão de vasectomia").itens;
  assert.match(item!.nome, /exceto para reversão/i);
  assert.equal(item!.situacao, "fora");
});

test("palavra solta ou nome com detalhe que a pessoa não falou não ganha carimbo", () => {
  for (const q of ["cirurgia", "implante", "prótese", "exame", "implante de silicone"]) {
    assert.notEqual(cobertura.perguntar(q).certeza, "carimbo", q);
  }
});

test("a nota não pode cair sem alguém perceber", () => {
  const pisos: [string, number, number][] = [
    ["./perguntas-dev.json", 0.95, 0.99],
    ["./perguntas-validacao.json", 0.87, 0.98],
    ["./reais-abertas.json", 0.86, 0.94],
  ];
  for (const [folha, em1, em5] of pisos) {
    const nota = medir(busca, lerPerguntas(folha));
    assert.ok(nota.em1 >= em1, `${folha} em 1º: ${nota.em1}`);
    assert.ok(nota.em5 >= em5, `${folha} top 5: ${nota.em5}`);
  }
});

test("carimbo errado custa caro: no máximo 1 em cada 50", () => {
  for (const folha of ["./perguntas-dev.json", "./perguntas-validacao.json", "./perguntas-prova-1.json", "./reais-abertas.json"]) {
    const perguntas = lerPerguntas(folha);
    const conta = julgar(cobertura, perguntas);
    assert.ok((conta.errado + conta.inventou) / perguntas.length <= 0.02, `${folha}: ${JSON.stringify(conta)}`);
  }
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
