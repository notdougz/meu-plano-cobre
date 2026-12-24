/** A primeira tela, no navegador: pouca palavra, uma coisa de cada vez, e a pessoa manda. */
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { Page } from "playwright-core";
import { ligarParaTeste } from "./apoio.ts";
import { abrirNavegador } from "./hospedeiro.ts";

const endereco = await ligarParaTeste();
const navegador = await abrirNavegador();
after(() => navegador?.close());
const semNavegador = navegador ? false : "sem Chrome nesta máquina";

const CELULAR = { width: 390, height: 664 };

async function abrir(caminho = "/", viewport = CELULAR): Promise<Page> {
  const contexto = await navegador!.newContext({ viewport, locale: "pt-BR", hasTouch: viewport.width < 600, permissions: ["clipboard-read", "clipboard-write"] });
  const pagina = await contexto.newPage();
  pagina.on("pageerror", (e) => assert.fail(e));
  await pagina.goto(endereco + caminho);
  return pagina;
}
const fechar = (p: Page) => p.context().close();
const carimbo = (p: Page) => p.locator("svg[role=img]");
const pronto = (p: Page) => p.locator('#resposta[data-passo="3"]').waitFor();

/** as palavras que cabem na tela agora */
const palavras = (p: Page) =>
  p.evaluate(() => {
    const vistas: string[] = [];
    const textos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (textos.nextNode()) {
      const no = textos.currentNode;
      if (!no.textContent!.trim() || !no.parentElement!.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      const area = document.createRange();
      area.selectNodeContents(no);
      const { top, bottom, width } = area.getBoundingClientRect();
      if (width && top < innerHeight && bottom > 0) vistas.push(no.textContent!.trim());
    }
    return vistas.join(" ").split(/\s+/).length;
  });

for (const viewport of [CELULAR, { width: 1366, height: 768 }]) {
  test(`em ${viewport.width}, a página se demonstra sozinha, cabe na tela e tem no máximo 40 palavras`, { skip: semNavegador }, async () => {
    const p = await abrir("/", viewport);
    assert.ok((await palavras(p)) <= 40);
    await pronto(p);
    await p.waitForTimeout(500);
    assert.equal(await p.locator("#pergunta").inputValue(), "ressonância do joelho");
    assert.equal(await carimbo(p).getAttribute("aria-label"), "Carimbo: na lista");
    assert.match((await p.locator(".dito").innerText()).replace(/\s+/g, " "), /^Sim\. O plano tem que pagar, com pedido médico\. Prazo para marcar: até 21 dias úteis\. Copiar mensagem para o plano Ver a regra completa$/);
    assert.ok((await palavras(p)) <= 40, `${await palavras(p)} palavras`);
    const { baixo, largo } = await p.evaluate(() => ({ baixo: document.querySelector(".acoes")!.getBoundingClientRect().bottom, largo: document.documentElement.scrollWidth }));
    assert.ok(baixo <= viewport.height && largo <= viewport.width, `${baixo} ${largo}`);
    await fechar(p);
  });
}

test("quem toca na tela interrompe a demonstração e fica com o campo limpo", { skip: semNavegador }, async () => {
  const p = await abrir();
  await p.waitForFunction(() => document.querySelector<HTMLInputElement>("#pergunta")!.value.length > 4);
  await p.locator("#pergunta").click();
  await p.waitForTimeout(1500);
  assert.equal(await p.locator("#pergunta").inputValue(), "");
  assert.equal(await carimbo(p).count(), 0);
  await p.keyboard.type("cirurgia bariátrica");
  await p.getByRole("button", { name: "Carimbar" }).click();
  await pronto(p);
  assert.match(await p.locator(".frase").innerText(), /^Depende\./);
  // apagar traz a folha limpa de volta, com os exemplos
  await p.getByRole("button", { name: "Apagar" }).click();
  assert.equal(await p.locator("#pergunta").inputValue(), "");
  await p.getByRole("button", { name: "Ozempic" }).click();
  await pronto(p);
  assert.equal(await carimbo(p).getAttribute("aria-label"), "Carimbo: fora por lei");
  await fechar(p);
});

test("copiar leva a mensagem inteira, e a regra completa traz o que saiu da primeira tela", { skip: semNavegador }, async () => {
  const p = await abrir(`/#${new URLSearchParams({ pergunta: "cirurgia bariátrica" })}`);
  await pronto(p);
  await p.getByRole("button", { name: "Copiar mensagem" }).click();
  await p.getByText("Mensagem copiada").waitFor();
  assert.match(await p.evaluate(() => navigator.clipboard.readText()), /^Olá,[\s\S]*Diretriz de Utilização nº 27/);
  await p.getByRole("button", { name: "Ver a regra completa" }).click();
  await p.getByText("O que diz a regra 27").waitFor();
  const regra = await p.locator("dialog").innerText();
  for (const parte of [/Gastroplastia/, /31002218/, /internação ou internação e parto/, /180 dias/, /página 30/, /maiores de 18 anos/i]) assert.match(regra, parte);
  await fechar(p);
});

test("urgência mostra o telefone na hora, sem carimbo", { skip: semNavegador }, async () => {
  const p = await abrir(`/#${new URLSearchParams({ pergunta: "dor no peito" })}`);
  await p.locator('a[href="tel:192"]').waitFor();
  await p.waitForTimeout(900);
  assert.equal(await carimbo(p).count(), 0);
  await fechar(p);
});

test("pergunta larga mostra as opções, e dá para voltar a elas", { skip: semNavegador }, async () => {
  const p = await abrir(`/#${new URLSearchParams({ pergunta: "ressonância" })}`);
  await pronto(p);
  await p.locator(".opcoes button").first().click();
  await p.getByText("Sim.").waitFor();
  await pronto(p);
  await p.getByRole("button", { name: "Voltar às opções" }).click();
  await p.getByText("Está na lista.").waitFor();
  assert.ok((await p.locator(".opcoes button").count()) > 3);
  await fechar(p);
});

test("no modo filme o tempo só anda com avancar(ms), e em 20 s a mensagem está copiada", { skip: semNavegador }, async () => {
  const p = await abrir("/?filme=1", { width: 540, height: 675 });
  const avancar = (ms: number) => p.evaluate((n) => (window as unknown as { avancar(n: number): Promise<number> }).avancar(n), ms);
  await p.waitForTimeout(1200);
  assert.equal(await p.locator("#pergunta").inputValue(), "");
  for (let i = 0; i < 20; i++) await avancar(250);
  assert.equal(await p.locator("#pergunta").inputValue(), "ressonância do joelho");
  for (let i = 0; i < 60; i++) await avancar(250);
  assert.equal(await p.locator("#bilhete").isVisible(), true);
  assert.match(await p.locator("#bilhete").innerText(), /^Mensagem copiada\. É só colar\.\s+Olá,/);
  await fechar(p);
});

test("“Como foi feito” monta os números nos dois idiomas", { skip: semNavegador }, async () => {
  for (const caminho of ["/por-dentro", "/por-dentro?lang=en"]) {
    const p = await abrir(caminho);
    await p.locator(".selo").first().waitFor();
    assert.equal(await p.locator(".selo").count(), 251);
    assert.match((await p.locator("#com-e-sem tr").first().innerText()).replace(/\s+/g, " "), /^Haiku 25 37 0 → 8/);
    assert.ok((await p.evaluate(() => document.documentElement.scrollWidth)) <= CELULAR.width);
    await fechar(p);
  }
});
