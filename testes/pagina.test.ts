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
const { tintaDe } = await import("../web/carimbo.ts");

const endereco = await ligarParaTeste();
const [pt, en] = await Promise.all(["/", "/?lang=en"].map(async (caminho) => (await fetch(endereco + caminho)).text())) as [string, string];
const cobertura = new Cobertura(rol, new Busca(rol, frequencia.codigos, fala));
const perguntar = (pergunta: string) => publicar(cobertura.perguntar(pergunta));

test("o mesmo arquivo vira duas páginas inteiras, sem marca de tradução sobrando", () => {
  assert.match(pt, /<html lang="pt-BR">/);
  assert.match(en, /<html lang="en">/);
  for (const html of [pt, en]) assert.doesNotMatch(html, /\[\[|\]\]|\|\|/);
  // o inglês tem um campo a mais: o que o carimbo quer dizer
  const ids = (html: string) => [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]).filter((id) => id !== "em-ingles");
  assert.deepEqual(ids(en), ids(pt));
  assert.ok(ids(pt).length > 30);
});

test("não sobra frase em português na página inglesa", () => {
  const permitido = [/<button type="button"><span>.*?<\/span>/g, /<p class="robo".*?<\/p>/g, /<span>LISTA Nº.*?<\/span>/g, /<a id="outro-idioma".*?<\/a>/g, /Meu plano cobre\?/g];
  const texto = permitido.reduce((html, trecho) => html.replace(trecho, " "), en).replace(/<[^>]+>/g, " ");
  assert.doesNotMatch(texto, / (não|você|está|para|uma|com|pelo|que) /i);
});

test("a frase do topo diz os números do teste gravado", () => {
  const { modelos, perguntas } = JSON.parse(readFileSync(new URL("../web/gravacao.json", import.meta.url), "utf8")).comESem;
  const [menor, , maior] = modelos;
  assert.match(pt, new RegExp(`<b>${menor.sem.certo} para ${menor.com.certo}</b> acertos em ${perguntas}`));
  assert.match(en, new RegExp(`<b>${menor.sem.certo} to ${menor.com.certo}</b> right out of ${perguntas}`));
  assert.equal(menor.com.certo, maior.sem.certo, "“É a nota do maior sem ela”");
  assert.match(en, new RegExp(`The largest gets ${maior.sem.certo} alone`));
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
});

test("sem base, sem mensagem pronta: urgência, sintoma, dúvida e o que a lei deixa de fora", () => {
  for (const frase of ["dor no peito", "febre", "canal no dente", "Ozempic", "xyzxyz"]) assert.equal(temCarta(perguntar(frase)), false, frase);
});
