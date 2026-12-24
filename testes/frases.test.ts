/**
 * Frases que gente de verdade escreve e que comparar palavras responde errado: sintoma que saía
 * carimbado como exame, doença, família de pedidos, direito que veio da Justiça.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { Busca } from "../src/busca.ts";
import { Cobertura } from "../src/cobertura.ts";
import { fala, frequencia, rol } from "../src/dados.ts";
import { NORMAS } from "../src/normas.ts";
import { emTexto, publicar } from "../src/resposta.ts";

const cobertura = new Cobertura(rol, new Busca(rol, frequencia.codigos, fala));
const perguntar = (pergunta: string) => publicar(cobertura.perguntar(pergunta));

/** O carimbo esperado de cada frase. Entre barras, frases que têm que sair iguais. */
const CARIMBOS: [string, string][] = [
  ["LIGUE 192, SAMU", "dor no peito|dor forte no peito|falta de ar|não consigo respirar|avc|infarto|desmaio|sangramento forte|convulsão|meu filho engoliu uma pilha|picada de cobra|engasgo|bati a cabeça|tentei me matar"],
  ["LIGUE 188, CVV", "pensamento de morte|quero morrer|não quero mais viver|vontade de sumir do mundo e morrer|me cortar"],
  ["VÁ À MATERNIDADE", "bolsa estourou|sangramento na gravidez"],
  ["FALTA O PEDIDO", "dor nas costas|dor de cabeça|dor de dente|febre|tontura|ansiedade|insônia|quebrei o braço|depressão|diabetes|pressão alta|câncer de mama|autismo|endometriose"],
  ["ESCOLHA QUAL", "exame de sangue|exame do coração|cirurgia do coração|consulta|cirurgia|check-up|gravidez|parto|injeção|soro|prótese|aparelho|transplante|botox|plástica depois de emagrecer"],
  ["NA LISTA, ESCOLHA QUAL", "canal no dente|ressonância|ultrassom|raio x|fisioterapia|radioterapia|cirurgia de coluna|cirurgia no ombro|diu|tirar pinta"],
  ["DEPENDE DO CASO", "bomba de insulina|home care|enfermeira em casa|internação domiciliar"],
  ["É SEU DIREITO, SE FOR REPARADORA", "levantar o peito depois da bariátrica|tirar pele depois da bariátrica"],
  ["É SEU DIREITO", "internação|uti|internação para dependente químico|acompanhante no hospital"],
  ["FORA DA LISTA", "clareamento dental|implante dentário|rpg|vacina|massagem relaxante"],
  ["FORA POR LEI", "Ozempic|óculos|aparelho auditivo|oxigênio em casa"],
  ["NA LISTA", "tirar a vesícula|colonoscopia|consulta com cardiologista|transplante de rim|prótese de joelho|psicólogo"],
  ["NA LISTA, COM REGRA", "cirurgia bariátrica|cesárea|soro na veia"],
];

for (const [carimbo, frases] of CARIMBOS) {
  test(`${carimbo}: ${frases.split("|").length} frases`, () => {
    for (const frase of frases.split("|")) assert.equal(perguntar(frase).carimbo, carimbo, frase);
  });
}

test("com urgência, o telefone vem antes de tudo e nenhum procedimento aparece", () => {
  for (const frase of ["dor no peito", "quero morrer", "bolsa estourou"]) {
    const r = perguntar(frase);
    assert.deepEqual(r.itens, [], frase);
    assert.match(emTexto(r), /^ANTES DE FALAR DE PLANO/, frase);
    assert.match(emTexto(r), /Atendimento de urgência/, frase);
  }
  assert.deepEqual(perguntar("quero morrer").urgencia?.telefones.map((t) => t.numero), ["188", "192"]);
});

test("quem pede um exame por causa da dor recebe o aviso e a resposta do exame", () => {
  const r = perguntar("eletrocardiograma por causa de dor no peito");
  assert.equal(r.urgencia?.id, "samu");
  assert.match(r.itens[0]!.nome, /ECG/);
  assert.match(emTexto(r), /^ANTES DE FALAR DE PLANO[\s\S]*ECG convencional/);
});

test("o que já passou não vira emergência", () => {
  for (const frase of ["fisioterapia depois do avc", "sequela de avc", "tive um infarto ano passado e preciso de consulta"]) assert.equal(perguntar(frase).urgencia, undefined, frase);
});

test("sintoma e doença nunca saem carimbados: dizem o que falta e por onde começar", () => {
  for (const frase of ["dor no joelho", "diabetes", "febre", "alzheimer"]) {
    const r = perguntar(frase);
    assert.equal(r.certeza, "escolha", frase);
    assert.match(r.itens[0]!.nome, /Consulta médica/, frase);
  }
});

test("todo item sugerido para começar existe na lista", () => {
  for (const frase of ["dor de dente", "dor no joelho", "tontura", "caroço", "insônia", "asma", "gastrite", "anemia", "cistite", "insuficiência renal", "colesterol", "check-up", "exame do coração", "cirurgia do coração", "mudança de sexo"]) {
    const consulta = cobertura.perguntar(frase);
    assert.ok(consulta.falta, frase);
    assert.ok(consulta.itens.length >= 2, `${frase}: ${consulta.itens.length}`);
  }
});

test("fora da lista leva junto a exceção do Supremo, com os cinco critérios escritos", () => {
  const r = perguntar("clareamento dental");
  assert.equal(r.norma?.id, "fora-da-lista");
  const texto = emTexto(r);
  for (const c of NORMAS["fora-da-lista"]!.criterios!) assert.ok(texto.includes(c), c);
  assert.doesNotMatch(JSON.stringify(r), /só cobre se/);
  // e quem escolhe um item de fora entre as opções recebe a mesma coisa
  assert.equal(publicar(cobertura.consultar("85100021")!).norma?.id, "fora-da-lista");
});

test("bomba de insulina, home care e pós-bariátrica dizem quem decidiu e quando", () => {
  assert.match(emTexto(perguntar("bomba de insulina")), /Tema 1\.316[\s\S]*stj\.jus\.br/);
  assert.match(emTexto(perguntar("home care")), /REsp 2\.017\.759[\s\S]*stj\.jus\.br/);
  assert.match(emTexto(perguntar("levantar o peito depois da bariátrica")), /Tema 1\.069[\s\S]*stj\.jus\.br/);
});

test("a regra citada abre o documento oficial na página dela", () => {
  assert.match(perguntar("cirurgia bariátrica").itens[0]!.regra!.url, /^https:\/\/www\.gov\.br\/ans\/.*Anexo_II.*\.pdf#page=30$/);
});
