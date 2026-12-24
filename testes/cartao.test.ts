/** O cartão de verdade, no navegador, com o servidor de verdade atrás e a ponte oficial no meio. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import type { CallToolResult } from "@modelcontextprotocol/client";
import { montarCartao } from "../src/cartao.ts";
import { linkDaRegra } from "../src/resposta.ts";
import { conectar, ligarParaTeste } from "./apoio.ts";
import { abrirCartao, abrirNavegador, type Hospedeiro } from "./hospedeiro.ts";

const cliente = await conectar(await ligarParaTeste());
const recurso = await cliente.readResource({ uri: "ui://meu-plano-cobre/carimbo.html" });
const cartao = (recurso.contents[0] as { text: string }).text;
const navegador = await abrirNavegador();
after(() => navegador?.close());
const semNavegador = navegador ? false : "sem Chrome nesta máquina";

const perguntar = async (pergunta: string, planos?: string[]) =>
  (await cliente.callTool({ name: "buscar_cobertura", arguments: { pergunta, ...(planos ? { planos } : {}) } })) as CallToolResult;

/** Abre, manda a pergunta e a resposta na ordem do protocolo, e espera o carimbo. */
async function abrirCom(pergunta: string, opcoes: Hospedeiro = {}, planos?: string[]) {
  const c = await abrirCartao(navegador!, cartao, cliente, opcoes);
  await c.ponte.sendToolInput({ arguments: { pergunta, ...(planos ? { planos } : {}) } });
  await c.ponte.sendToolResult(await perguntar(pergunta, planos));
  await c.quadro.locator("svg[role=img]").waitFor();
  return c;
}

test("é um arquivo só, leve, e não busca nada fora", () => {
  assert.equal(cartao, montarCartao());
  assert.ok(cartao.length < 60_000, `${cartao.length} letras`);
  const enderecos = new Set([...cartao.matchAll(/https?:\/\/[^/"'\s]+/g)].map((m) => m[0]));
  assert.deepEqual([...enderecos].sort(), ["http://www.w3.org", "https://www.gov.br"]);
  assert.doesNotMatch(cartao, /\b(src|href)=|@import|url\(["']?(?!#)|\/\*(ESTILO|BASE|PROGRAMA)\*\//);
  const fontes = JSON.parse(readFileSync(new URL("../pipeline/fontes.json", import.meta.url), "utf8"));
  assert.equal(linkDaRegra(30), `${fontes.dut.url}#page=30`, "o link das regras é o mesmo arquivo que virou base");
});

test("avisa ao hospedeiro que já tem borda, na lista e no conteúdo", async () => {
  const { resources } = await cliente.listResources();
  for (const r of [resources.find((x) => x.uri.startsWith("ui://")), recurso.contents[0]]) {
    assert.deepEqual(r?._meta, { ui: { prefersBorder: false, availableDisplayModes: ["inline"] } });
  }
});

test("bariátrica: pinta o carimbo certo, avisa a altura e segue o tema", { skip: semNavegador }, async () => {
  const c = await abrirCom("cirurgia bariátrica", { contexto: { theme: "dark" } });
  assert.equal(await c.quadro.locator("svg[role=img]").getAttribute("aria-label"), "Carimbo: na lista, com regra");
  assert.match(await c.quadro.locator("#recorte").innerText(), /nº 27, página 30/);
  assert.equal(await c.quadro.locator("html").getAttribute("data-tema"), "dark");
  c.ponte.setHostContext({ theme: "light" });
  await c.quadro.locator("html[data-tema=light]").waitFor();

  await c.pagina.waitForTimeout(150);
  const sobra = await c.quadro.locator("html").evaluate((e) => e.scrollHeight - e.clientHeight);
  assert.ok(c.alturas.at(-1)! > 300 && sobra <= 0, `altura ${c.alturas.at(-1)}, sobra ${sobra}`);
  assert.deepEqual(c.erros, []);
  await c.pagina.close();
});

test("o plano da pessoa aparece no carimbo", { skip: semNavegador }, async () => {
  const c = await abrirCom("cirurgia bariátrica", {}, ["ambulatorial"]);
  assert.equal(await c.quadro.locator("svg[role=img]").getAttribute("aria-label"), "Carimbo: não neste plano");
  await c.pagina.close();
});

test("o que está fora não aparece como nome da lista", { skip: semNavegador }, async () => {
  const c = await abrirCom("clareamento dental");
  assert.equal(await c.quadro.locator("svg[role=img]").getAttribute("aria-label"), "Carimbo: fora da lista");
  const texto = await c.quadro.locator("#recorte").innerText();
  assert.match(texto, /Nome oficial do que você perguntou/);
  assert.doesNotMatch(texto, /Na lista da ANS, isso se chama/);
  assert.match(texto, /cinco coisas aparecem juntas[\s\S]*registro na Anvisa/);
  await c.quadro.getByRole("button", { name: "Ler a decisão" }).click();
  await c.pagina.waitForTimeout(100);
  assert.match(c.links[0]!, /^https:\/\/www\.stf\.jus\.br\//);
  await c.pagina.close();
});

test("dor no peito mostra o telefone, e nenhum carimbo", { skip: semNavegador }, async () => {
  const c = await abrirCartao(navegador!, cartao, cliente, { largura: 390 });
  await c.ponte.sendToolInput({ arguments: { pergunta: "dor no peito" } });
  await c.ponte.sendToolResult(await perguntar("dor no peito"));
  assert.match(await c.quadro.locator(".socorro").innerText(), /192 SAMU/);
  assert.equal(await c.quadro.locator("svg[role=img]").count(), 0);
  assert.deepEqual(c.erros, []);
  await c.pagina.close();
});

test("ler a regra pede ao hospedeiro para abrir a página certa do anexo", { skip: semNavegador }, async () => {
  const c = await abrirCom("cirurgia bariátrica");
  await c.quadro.getByRole("button", { name: "Ler a regra 27" }).click();
  await c.pagina.waitForTimeout(100);
  assert.match(c.links[0]!, /^https:\/\/www\.gov\.br\/ans\/.*Anexo_II.*\.pdf#page=30$/);
  await c.pagina.close();

  const negado = await abrirCom("cirurgia bariátrica", { recusarLink: true });
  await negado.quadro.getByRole("button", { name: "Ler a regra 27" }).click();
  assert.match(await negado.quadro.locator(".endereco").innerText(), /#page=30$/);
  await negado.pagina.close();
});

test("escolher uma opção consulta de novo e conta para o assistente", { skip: semNavegador }, async () => {
  const c = await abrirCom("botox");
  assert.equal(await c.quadro.locator("svg[role=img]").getAttribute("aria-label"), "Carimbo: escolha qual");
  const primeira = c.quadro.locator("button.opcao").first();
  const nome = (await primeira.locator("span").first().innerText()).split("\n")[0]!;
  await primeira.click();
  await c.quadro.locator('svg[aria-label="Carimbo: na lista"], svg[aria-label="Carimbo: na lista, com regra"]').waitFor();
  assert.match(await c.quadro.locator(".nome").innerText(), new RegExp(nome.slice(0, 20)));
  await c.pagina.waitForTimeout(100);
  assert.ok(c.contextos[0]?.includes(nome), c.contextos[0]);
  await c.pagina.close();

  const mudo = await abrirCom("botox", { capacidades: {} });
  assert.equal(await mudo.quadro.locator("button.opcao").count(), 0);
  assert.ok((await mudo.quadro.locator(".opcao").count()) > 1);
  await mudo.pagina.close();
});

test("resultado torto vira texto, e nada dele vira HTML", { skip: semNavegador }, async () => {
  const c = await abrirCartao(navegador!, cartao, cliente);
  const veneno = '<img src="https://ruim.exemplo/x" onerror="document.title=1"><b id="veneno">oi</b>';
  await c.ponte.sendToolInput({ arguments: { pergunta: veneno } });
  for (const structuredContent of [undefined, {}, { carimbo: veneno, itens: "não é lista" }, { certeza: "carimbo", carimbo: "NA LISTA", resumo: "x", itens: [{ nome: "sem o resto" }] }]) {
    await c.ponte.sendToolResult({ content: [{ type: "text", text: `Texto de reserva ${veneno}` }], ...(structuredContent ? { structuredContent } : {}) });
    await c.quadro.getByText("Texto de reserva <img").waitFor();
  }
  await c.ponte.sendToolResult({ isError: true, content: [{ type: "text", text: "Não existe item com esse código." }] });
  await c.quadro.getByText("Não existe item com esse código.").waitFor();

  // no formato certo, com veneno em todo campo de texto e um link de fora
  const item = { situacao: "na-lista", carimbo: "NA LISTA", id: "x", nome: veneno, codigos: [{ codigo: veneno, termo: veneno }], planos: [veneno], palavras: [{ palavra: veneno, pecas: [{ pedaco: veneno, quer: veneno }] }] };
  const norma = { id: "x", tipo: "exclusao", titulo: veneno, texto: veneno, fonte: { nome: "Lei", onde: veneno, url: "https://gov.br.ruim.exemplo/" } };
  await c.ponte.sendToolResult({ content: [], structuredContent: { certeza: "escolha", carimbo: "ESCOLHA QUAL", resumo: veneno, base: veneno, itens: [item, item], norma } });
  await c.quadro.getByText("Qual destes está no pedido?").waitFor();
  assert.equal(await c.quadro.locator("img, #veneno, script[src]").count(), 0);
  assert.equal(await c.quadro.getByRole("button", { name: /Ler a (lei|norma|decisão)/ }).count(), 0);
  assert.deepEqual(c.erros, []);
  await c.pagina.close();
});

test("cabe de 320 a 800 sem rolar de lado", { skip: semNavegador }, async () => {
  for (const largura of [320, 390, 720, 800]) {
    const c = await abrirCom("ultrassom para ver os rins e as vias urinárias", { largura });
    const { rola, vaza } = await c.quadro.locator("html").evaluate((e) => ({
      rola: e.scrollWidth - e.clientWidth,
      vaza: [...e.querySelectorAll<HTMLElement>(".campo")].filter((x) => x.scrollWidth > x.clientWidth + 1 && !x.querySelector(".tinta")).length,
    }));
    assert.deepEqual({ largura, rola, vaza }, { largura, rola: 0, vaza: 0 });
    await c.pagina.close();
  }
});
