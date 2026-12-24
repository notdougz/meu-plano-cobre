import assert from "node:assert/strict";
import { test } from "node:test";
import { conectar, ligarParaTeste, textoDe } from "./apoio.ts";

const endereco = await ligarParaTeste();
const cliente = await conectar(endereco);
const chamar = async (name: string, args: Record<string, unknown>) => (await cliente.callTool({ name, arguments: args })) as { isError?: boolean; structuredContent?: any };

test("o assistente enxerga quatro ferramentas, todas só de leitura", async () => {
  const { tools } = await cliente.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), ["buscar_cobertura", "ler_diretriz", "ver_procedimento", "versao_da_lista"]);
  for (const t of tools) {
    assert.equal(t.annotations?.readOnlyHint, true, t.name);
    assert.ok(t.description!.length > 60, t.name);
  }
  assert.match(cliente.getInstructions() ?? "", /ler_diretriz/);
});

test("bariátrica: na lista, com regra, e a regra se lê na chamada seguinte", async () => {
  const r = await chamar("buscar_cobertura", { pergunta: "cirurgia bariátrica" });
  assert.equal(r.structuredContent.carimbo, "NA LISTA, COM REGRA");
  assert.equal(r.structuredContent.itens[0].regra.numero, "27");
  assert.match(textoDe(r), /ler_diretriz/);
  const regra = await chamar("ler_diretriz", { numero: "27" });
  assert.match(textoDe(regra), /IMC igual ou maior do que 50/);
  assert.equal(regra.structuredContent.paginaNoPdf, 30);
});

test("o plano da pessoa muda a resposta", async () => {
  const so = await chamar("buscar_cobertura", { pergunta: "cirurgia bariátrica", planos: ["ambulatorial"] });
  assert.equal(so.structuredContent.carimbo, "NÃO NESTE PLANO");
  const com = await chamar("buscar_cobertura", { pergunta: "cirurgia bariátrica", planos: ["ambulatorial", "hospitalar"] });
  assert.equal(com.structuredContent.carimbo, "NA LISTA, COM REGRA");
});

test("código fora da lista vem com a porta que o Supremo deixou aberta", async () => {
  const r = await chamar("buscar_cobertura", { pergunta: "clareamento dental" });
  assert.equal(r.structuredContent.itens[0].situacao, "fora");
  assert.match(textoDe(r), /ADI 7265/);
});

test("quando há mais de um com o mesmo nome, a resposta manda perguntar", async () => {
  const r = await chamar("buscar_cobertura", { pergunta: "botox" });
  assert.equal(r.structuredContent.carimbo, "ESCOLHA QUAL");
  assert.ok(r.structuredContent.itens.length > 1);
});

test("regra comprida vem em páginas que juntas dão o texto inteiro", async () => {
  const primeira = await chamar("ler_diretriz", { numero: "110" });
  const { paginas } = primeira.structuredContent;
  assert.ok(paginas > 5);
  const todas = await Promise.all(Array.from({ length: paginas }, (_, i) => chamar("ler_diretriz", { numero: "110", pagina: i + 1 })));
  const tamanho = todas.reduce((s, p) => s + p.structuredContent.texto.length, 0);
  const inteiro = await cliente.readResource({ uri: "ans://diretriz/110" });
  assert.ok(Math.abs((inteiro.contents[0] as { text: string }).text.length - tamanho) < 400);
  assert.equal((await chamar("ler_diretriz", { numero: "110", pagina: paginas + 1 })).isError, true);
});

test("código do pedido médico acha o item", async () => {
  const r = await chamar("ver_procedimento", { codigo: "4.09.01.12-2" });
  assert.match(r.structuredContent.itens[0].nome, /abdome total/i);
  assert.equal((await chamar("ver_procedimento", { codigo: "99999999" })).isError, true);
});

test("prompts, recursos e o cartão estão lá", async () => {
  const { prompts } = await cliente.listPrompts();
  assert.deepEqual(prompts.map((p) => p.name).sort(), ["contestar_negativa", "posso_fazer"]);
  const p = await cliente.getPrompt({ name: "contestar_negativa", arguments: { procedimento: "pet ct" } });
  assert.match(JSON.stringify(p.messages), /RN 623\/2024/);
  const { resources } = await cliente.listResources();
  assert.deepEqual(resources.map((r) => r.uri).sort(), ["ans://versao", "ui://meu-plano-cobre/carimbo.html"]);
  const cartao = await cliente.readResource({ uri: "ui://meu-plano-cobre/carimbo.html" });
  assert.match((cartao.contents[0] as { mimeType: string }).mimeType, /profile=mcp-app/);
});
