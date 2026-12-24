/** A página: os dois idiomas saem do mesmo arquivo, os números dela são os medidos, e a mensagem para copiar diz o que a decisão diz. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Busca } from "../src/busca.ts";
import { CARIMBO, Cobertura } from "../src/cobertura.ts";
import { fala, frequencia, rol } from "../src/dados.ts";
import { NORMAS } from "../src/normas.ts";
import { publicar } from "../src/resposta.ts";
import { carta, temCarta } from "../web/carta.ts";
import { ligarParaTeste } from "./apoio.ts";

// os módulos da página leem o idioma no <html>; aqui ela é a inglesa
Object.assign(globalThis, { document: { documentElement: { lang: "en" } } });
const { carimboEmIngles, URGENCIA_EM_INGLES } = await import("../web/idioma.ts");
const { fraseCurta } = await import("../web/frase.ts");
const { tintaDe } = await import("../web/carimbo.ts");

const endereco = await ligarParaTeste();
const abrir = async (caminho: string) => (await fetch(endereco + caminho)).text();
const [pt, en, dentroPt, dentroEn] = (await Promise.all(["/", "/?lang=en", "/por-dentro", "/por-dentro?lang=en"].map(abrir))) as [string, string, string, string];
const gravacao = JSON.parse(readFileSync(new URL("../web/gravacao.json", import.meta.url), "utf8"));
const cobertura = new Cobertura(rol, new Busca(rol, frequencia.codigos, fala));
const perguntar = (pergunta: string) => publicar(cobertura.perguntar(pergunta));

test("o mesmo arquivo vira duas páginas inteiras, sem marca de tradução sobrando", () => {
  const ids = (html: string) => [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  for (const [portugues, ingles] of [
    [pt, en],
    [dentroPt, dentroEn],
  ] as const) {
    assert.match(portugues, /<html lang="pt-BR">/);
    assert.match(ingles, /<html lang="en">/);
    for (const html of [portugues, ingles]) assert.doesNotMatch(html, /\[\[|\]\]|\|\|/);
    assert.deepEqual(ids(ingles), ids(portugues));
    assert.ok(ids(portugues).length >= 5);
  }
});

test("não sobra frase em português nas páginas inglesas", () => {
  const permitido = [/<button type="button"><span>.*?<\/span>/g, /<span class="mini.*?<\/span>/g, /<a [^>]*lang="pt-BR".*?<\/a>/g, /Meu plano cobre\?/g];
  for (const html of [en, dentroEn]) {
    const texto = permitido.reduce((h, trecho) => h.replace(trecho, " "), html).replace(/<[^>]+>/g, " ");
    assert.doesNotMatch(texto, / (não|você|está|para|uma|com|pelo|que) /i);
  }
});

test("os números da página são os do teste gravado", () => {
  const { modelos, perguntas, comRegra } = gravacao.comESem;
  const [menor, , maior] = modelos;
  assert.match(pt, new RegExp(`acertava <b>${menor.sem.certo} de ${perguntas}</b>[\\s\\S]*Com esta lista, <b[^>]*>${menor.com.certo}</b>`));
  assert.match(en, new RegExp(`<b>${menor.sem.certo} of ${perguntas}</b> right[\\s\\S]*With this list, <b[^>]*>${menor.com.certo}</b>`));
  assert.equal(menor.com.certo, maior.sem.certo, "“O menor com ela empatou com o maior sem ela”");
  assert.match(dentroPt, new RegExp(`mesmas ${perguntas} perguntas[\\s\\S]*Em ${comRegra} delas`));
  // os quadradinhos: 25 e 37 de 40
  const css = readFileSync(new URL("../web/estilo.css", import.meta.url), "utf8");
  assert.ok(css.includes(`.vinte-e-cinco { --certas: ${(menor.sem.certo / perguntas) * 100}%`) && css.includes(`.trinta-e-sete { --certas: ${(menor.com.certo / perguntas) * 100}%`));
});

test("a conversa encurtada só tem palavras da gravação", () => {
  const falas = gravacao.conversa.falas as { quem: string; texto: string; en: string }[];
  const limpo = (x: string) => x.replaceAll("**", "").replace(/\s+/g, " ");
  for (const [html, lingua] of [
    [pt, "texto"],
    [en, "en"],
  ] as const) {
    for (const quem of ["pessoa", "claude"]) {
      const curta = html.match(new RegExp(`<p class="fala-${quem}">(.*?)</p>`))![1]!.replace(/<[^>]+>/g, "");
      const inteira = limpo(falas.filter((f) => f.quem === quem).map((f) => f[lingua]).join(" "));
      for (const pedaco of curta.split("(…)")) assert.ok(inteira.includes(pedaco.trim()), pedaco);
    }
  }
});

test("a frase curta nunca promete mais que o carimbo", () => {
  const espera: [RegExp, string][] = [
    [/^Sim\.$/, "ressonância do joelho|colonoscopia"],
    [/^Sim, se o plano tem /, "tirar a vesícula|psicólogo|dentista|internação|acompanhante no hospital"],
    [/^Sim, se for reparadora\.$/, "levantar o peito depois da bariátrica"],
    [/^Depende/, "cirurgia bariátrica|vasectomia|bomba de insulina|home care|botox|parto|exame de sangue|emagreci muito pele sobrando"],
    [/^Está na lista\.$/, "ressonância|canal no dente|fisioterapia"],
    [/^(Em geral, não|Não)/, "clareamento dental|vacina|óculos|Ozempic|massagem relaxante|lipoaspiração|canabidiol"],
    [/^Falta o pedido/, "febre|diabetes"],
    [/^Não achei/, "xyzxyz"],
  ];
  for (const [forte, frases] of espera) for (const f of frases.split("|")) assert.match(fraseCurta(perguntar(f), false).forte, forte, f);
  // um "Sim." sem mais nada só sai quando não existe condição nenhuma
  for (const p of rol.procedimentos) {
    const r = publicar(cobertura.consultar(p.id)!);
    const { forte, resto, prazo } = fraseCurta(r, false);
    const [item] = r.itens;
    if (item!.situacao === "com-regra") assert.match(`${forte} ${resto}`, /^Depende\..*regra da ANS/, p.nome);
    if (forte === "Sim.") assert.ok(item!.situacao === "na-lista" && (!item!.planos.length || (item!.planos.includes("ambulatorial") && item!.planos.includes("hospitalar"))), p.nome);
    if (prazo) assert.ok(prazo.includes(`até ${item!.prazo!.dias} dias úteis`), p.nome);
  }
});

test("toda norma tem frase própria, nos dois idiomas", () => {
  for (const norma of Object.values(NORMAS)) {
    if (["doencas", "fora-da-lista"].includes(norma.id)) continue; // só acompanham outra resposta
    const r = publicar({ certeza: "norma", norma, itens: [] });
    for (const ingles of [false, true]) assert.notEqual(fraseCurta(r, ingles).forte, `${norma.titulo}.`, norma.id);
  }
});

test("todo carimbo tem cor e explicação em inglês, e toda urgência tem o aviso traduzido", () => {
  const frases = ["bomba de insulina", "clareamento dental", "Ozempic", "internação", "levantar o peito depois da bariátrica", "febre", "consulta", "xyzxyz", "canal no dente"];
  const carimbos = new Set([...Object.values(CARIMBO), ...frases.map((f) => perguntar(f).carimbo)]);
  assert.ok(carimbos.size >= 12, [...carimbos].join(" | "));
  for (const c of carimbos) {
    assert.ok(carimboEmIngles(c), `sem inglês: ${c}`);
    if (c !== "NÃO ACHEI") assert.notEqual(tintaDe(c), "cinza", c);
  }
  for (const frase of ["dor no peito", "bolsa estourou", "quero morrer", "tentei me matar"]) assert.ok(URGENCIA_EM_INGLES[perguntar(frase).urgencia!.id], frase);
});

test("a mensagem para o plano leva os mesmos critérios da decisão, e diz qual é ela", () => {
  for (const [frase, id, decisao] of [
    ["clareamento dental", "fora-da-lista", /ADI 7265/],
    ["bomba de insulina", "bomba-de-insulina", /Tema 1\.316/],
    ["home care", "home-care", /REsp 2\.017\.759/],
  ] as const) {
    const texto = carta(perguntar(frase));
    assert.match(texto, decisao, frase);
    for (const c of NORMAS[id]!.criterios!) assert.ok(texto.includes(c), `${frase}: ${c}`);
  }
  const plastica = carta(perguntar("levantar o peito depois da bariátrica"));
  assert.match(plastica, /Tema 1\.069/);
  assert.match(plastica, /não é estética/);
  assert.match(carta(perguntar("cirurgia bariátrica")), /Diretriz de Utilização nº 27 .*página 30/);
  // o plano não pode levar mais tempo para responder do que tem para atender
  assert.match(carta(perguntar("hemograma")), /resposta precisa sair em até 3 dias úteis.*atendimento precisa acontecer em até 3 dias úteis/);
  assert.match(carta(perguntar("ressonância do joelho")), /resposta precisa sair em até 10 dias úteis.*atendimento precisa acontecer em até 21 dias úteis/);
});

test("sem base, sem mensagem pronta: urgência, sintoma, dúvida e o que a lei deixa de fora", () => {
  for (const frase of ["dor no peito", "febre", "canal no dente", "Ozempic", "xyzxyz"]) assert.equal(temCarta(perguntar(frase)), false, frase);
});
