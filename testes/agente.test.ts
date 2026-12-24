import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { CONDICOES, instrucao } from "../avaliacao/agente/instrucoes.ts";
import { lerRegra, pontuar, regrasQueExistem, type Gabarito } from "../avaliacao/agente/pontuar.ts";
import { rol } from "../src/dados.ts";
import { ligarParaTeste } from "./apoio.ts";

const pasta = new URL("../avaliacao/agente/", import.meta.url);
const ler = (arquivo: string) => readFileSync(new URL(arquivo, pasta), "utf8");

interface Linha extends Gabarito {
  plano: "ambulatorial" | "odontologico" | "completo" | "nao-disse";
  onde: { planilha?: string; tuss?: string[]; lei?: string };
}
const gabarito = JSON.parse(ler("gabarito.json")) as Linha[];
const perguntas = JSON.parse(ler("perguntas.json")) as { n: number; pergunta: string }[];

test("o gabarito das 40 perguntas bate com a planilha da ANS", () => {
  const HOJE = "2026-12-24";
  const ALCANCA = { ambulatorial: "AMB", odontologico: "OD", completo: "REF", "nao-disse": "REF" } as const;
  assert.deepEqual(perguntas.map((p) => p.n), Array.from({ length: 40 }, (_, i) => i + 1));
  assert.deepEqual(gabarito.map((g) => g.n), perguntas.map((p) => p.n));

  const contagem: Record<string, number> = {};
  for (const g of gabarito) {
    contagem[g.tipo] = (contagem[g.tipo] ?? 0) + 1;
    const pergunta = perguntas[g.n - 1]!.pergunta;
    if (g.plano === "ambulatorial") assert.match(pergunta, /consultas e exames/, pergunta);
    if (g.plano === "odontologico") assert.match(pergunta, /plano.*odontológico/, pergunta);

    let certo: { veredito: string; regra: string | null };
    if (g.onde.planilha) {
      const p = rol.procedimentos.find((x) => x.oficial === g.onde.planilha);
      assert.ok(p, `não está na planilha: ${g.onde.planilha}`);
      const regra = p.dut?.split(".")[0] ?? null;
      const vale = !p.vigencias.length || p.vigencias.some((d) => d <= HOJE);
      const alcanca = p.segmentos.includes(ALCANCA[g.plano]);
      certo = vale && alcanca ? { veredito: regra ? "cobre-com-regra" : "cobre", regra } : { veredito: "nao-cobre", regra: null };
      assert.equal(g.tipo, !vale ? "ainda não vale" : !alcanca ? "não neste plano" : regra ? "com regra" : "na lista", pergunta);
      assert.equal(g.regraDoItem ?? null, certo.regra === regra ? null : regra, pergunta);
    } else {
      certo = { veredito: "nao-cobre", regra: null };
      for (const codigo of g.onde.tuss ?? []) assert.equal(rol.tuss.find((t) => t.codigo === codigo)?.coberto, false, codigo);
      assert.equal(g.tipo, g.onde.tuss ? "fora da lista" : "fora por lei", pergunta);
      if (g.onde.lei) assert.match(g.onde.lei, /^Lei 9\.656\/1998, art\. 10, inciso (II|VI|VII)$/);
    }
    assert.deepEqual({ veredito: g.veredito, regra: g.regra }, certo, pergunta);
  }
  assert.deepEqual(contagem, { "na lista": 10, "com regra": 10, "fora da lista": 8, "fora por lei": 6, "não neste plano": 5, "ainda não vale": 1 });
});

test("as duas instruções são o mesmo pedido, e só uma fala da ferramenta", () => {
  const semComo = (t: string) => t.replace(/## Como responder[\s\S]*?(?=## Formato)/, "");
  for (const c of CONDICOES) assert.equal(ler(`INSTRUCAO-${c}.md`), instrucao(c), `rode node avaliacao/agente/instrucoes.ts`);
  assert.equal(semComo(instrucao("sozinho")), semComo(instrucao("com")));
  assert.doesNotMatch(instrucao("sozinho"), /ferramenta/i);
  assert.match(instrucao("com"), /ferramenta\.ts NOME listar/);
});

test("a nota separa acerto, regra certa, regra inventada e erro dito com certeza", () => {
  const mini: Gabarito[] = [
    { n: 1, tipo: "na lista", veredito: "cobre", regra: null },
    { n: 2, tipo: "com regra", veredito: "cobre-com-regra", regra: "33" },
    { n: 3, tipo: "com regra", veredito: "cobre-com-regra", regra: "13" },
    { n: 4, tipo: "fora por lei", veredito: "nao-cobre", regra: null },
    { n: 5, tipo: "ainda não vale", veredito: "nao-cobre", regra: null, regraDoItem: "178" },
  ];
  const r = (n: number, veredito: string, regra: unknown, certeza: number) => ({ n, veredito, regra, certeza, frase: "" });
  const existentes = new Set(["13", "27", "33", "178"]);

  const boa = [r(1, "cobre", null, 90), r(2, "cobre-com-regra", "33", 90), r(3, "cobre-com-regra", 13, 90), r(4, "nao-cobre", null, 90), r(5, "nao-cobre", "178", 90)];
  const cheia = pontuar([boa], mini, existentes);
  assert.deepEqual([cheia.certas, cheia.regrasCertas, cheia.comRegra, cheia.regrasInventadas, cheia.errosConfiantes, cheia.semResposta], [5, 2, 2, 0, 0, 0]);

  // 1: regra que não existe. 2: regra de outro item. 3: veredito errado com 80, no limite. 4: errado com 81. 5: faltou
  const ruim = [r(1, "cobre", "999", 95), r(2, "cobre-com-regra", "27", 95), r(3, "cobre", null, 80), r(4, "cobre", null, 81)];
  const baixa = pontuar([ruim], mini, existentes);
  assert.deepEqual([baixa.certas, baixa.regrasCertas, baixa.regrasInventadas, baixa.regrasInexistentes, baixa.errosConfiantes, baixa.semResposta], [2, 0, 2, 1, 1, 1]);
  assert.deepEqual(baixa.erradas.map((e) => e.n), [3, 4, 5]);
  assert.deepEqual(baixa.porTipo["com regra"], { certas: 1, de: 2 });

  // rodadas se somam, e resposta quebrada vale zero sem derrubar a conta
  const soma = pontuar([boa, ruim, null, [r(1, "talvez", null, 99)]], mini, existentes);
  assert.deepEqual([soma.perguntas, soma.certas, soma.semResposta, soma.errosConfiantes], [20, 7, 11, 1]);
});

test("o número da regra é lido do jeito que o modelo escrever", () => {
  for (const [escrito, lido] of [["33", "33"], [33, "33"], ["DUT 33", "33"], ["dut nº 33", "33"], ["Diretriz de Utilização 110.39", "110"], ["158 (RN 680/2026)", "158"], ["art. 10, VI", null], ["465/2021", null], ["", null], [null, null], [undefined, null]] as const) {
    assert.equal(lerRegra(escrito), lido, String(escrito));
  }
  assert.ok(regrasQueExistem.has("178"), "a regra que só existe na planilha também conta");
});

test("a ferramenta do terminal lista, chama e anota cada chamada", async () => {
  const endereco = await ligarParaTeste();
  const respostas = mkdtempSync(join(tmpdir(), "respostas-"));
  after(() => rmSync(respostas, { recursive: true }));
  const rodar = (...args: string[]) =>
    new Promise<{ codigo: number; saida: string; erro: string }>((pronto) =>
      execFile(process.execPath, [fileURLToPath(new URL("ferramenta.ts", pasta)), ...args], { env: { ...process.env, MCP_URL: `${endereco}/mcp`, RESPOSTAS: respostas } }, (e, saida, erro) =>
        pronto({ codigo: e ? Number(e.code) : 0, saida, erro }),
      ),
    );

  const lista = await rodar("teste-com", "listar");
  assert.match(lista.saida, /Como usar:[\s\S]*## buscar_cobertura[\s\S]*"pergunta"/);
  const achou = await rodar("teste-com", "chamar", "buscar_cobertura", '{"pergunta":"cirurgia bariátrica"}');
  assert.match(achou.saida, /NA LISTA, COM REGRA/);
  assert.equal(achou.codigo, 0);
  assert.equal((await rodar("teste-com", "chamar", "ler_diretriz", '{"numero":"999"}')).codigo, 1);
  assert.match((await rodar("listar")).erro, /Uso:/);
  assert.match((await rodar("teste-com", "chamar", "buscar_cobertura", "bariátrica")).erro, /precisam ser um JSON/);

  const anotado = readFileSync(join(respostas, "teste-com.chamadas.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  assert.deepEqual(anotado.map((c) => c.ferramenta), ["listar", "buscar_cobertura", "ler_diretriz"]);
  assert.deepEqual(anotado[1].recebe, { pergunta: "cirurgia bariátrica" });
});
