/** Mede a busca. Uso: node avaliacao/avaliar-busca.ts [arquivo] [--erros] */
import { readFileSync } from "node:fs";
import { AJUSTES, Busca, type Ajustes } from "../src/busca.ts";
import { fala, frequencia, rol } from "../src/dados.ts";

export interface Pergunta {
  pergunta: string;
  tipo: string;
  aceita: string[];
  /** fora da lista, mas uma decisão da Justiça obriga: a resposta certa é a da decisão */
  decisao?: string;
}

export interface Nota {
  /** a resposta certa veio em primeiro, entre as 3 ou entre as 5 */
  em1: number;
  em3: number;
  em5: number;
  mrr: number;
  n: number;
}

export const lerPerguntas = (arquivo: string): Pergunta[] => JSON.parse(readFileSync(new URL(arquivo, import.meta.url), "utf8")) as Pergunta[];

export function medir(busca: Pick<Busca, "buscar">, perguntas: Pergunta[], aoErrar?: (p: Pergunta, posicao: number) => void): Nota {
  let [em1, em3, em5, mrr] = [0, 0, 0, 0];
  const comResposta = perguntas.filter((p) => p.aceita.length);
  for (const p of comResposta) {
    const posicao = busca.buscar(p.pergunta, { limite: 10 }).findIndex((a) => p.aceita.includes(a.id)) + 1;
    if (posicao === 1) em1++;
    if (posicao >= 1 && posicao <= 3) em3++;
    if (posicao >= 1 && posicao <= 5) em5++;
    if (posicao) mrr += 1 / posicao;
    if (posicao !== 1) aoErrar?.(p, posicao);
  }
  const n = comResposta.length;
  return { em1: em1 / n, em3: em3 / n, em5: em5 / n, mrr: mrr / n, n };
}

const pct = (x: number) => `${(x * 100).toFixed(1).padStart(5)}%`;

if (import.meta.main) {
  const arquivo = process.argv[2]?.endsWith(".json") ? process.argv[2] : "./perguntas-dev.json";
  const perguntas = lerPerguntas(arquivo);
  const semUso = {};
  const degraus: [string, Partial<Ajustes>, Record<string, number>][] = [
    ["só o nome oficial (BM25)", { pesos: [1, 0, 0, 0, 0, 0, 0], usarMediques: false, usarSinonimos: false, usarErros: false, usarFala: false, forcaDoEncaixe: 0 }, semUso],
    ["+ termos da TUSS e começo do nome", { usarMediques: false, usarSinonimos: false, usarErros: false, usarFala: false, forcaDoEncaixe: 0 }, semUso],
    ["+ gramática do mediquês", { usarSinonimos: false, usarErros: false, usarFala: false, forcaDoEncaixe: 0 }, semUso],
    ["+ erro de digitação", { usarSinonimos: false, usarFala: false, forcaDoEncaixe: 0 }, semUso],
    ["+ apelidos", { usarFala: false, forcaDoEncaixe: 0 }, semUso],
    ["+ uso real (TISS)", { usarFala: false, forcaDoEncaixe: 0 }, frequencia.codigos],
    ["+ jeito de falar (escrito por IA)", { forcaDoEncaixe: 0 }, frequencia.codigos],
    ["+ encaixe", {}, frequencia.codigos],
  ];
  console.log(`${arquivo}: ${perguntas.length} perguntas\n${"".padEnd(34)}  em 1º   top 3   top 5   MRR`);
  for (const [nome, ajustes, uso] of degraus) {
    const nota = medir(new Busca(rol, uso, fala, { ...AJUSTES, ...ajustes }), perguntas);
    console.log(`${nome.padEnd(34)} ${pct(nota.em1)}  ${pct(nota.em3)}  ${pct(nota.em5)}  ${nota.mrr.toFixed(3)}`);
  }
  if (process.argv.includes("--erros")) {
    const busca = new Busca(rol, frequencia.codigos, fala);
    medir(busca, perguntas, (p, posicao) => {
      console.log(`\n${posicao || "-"} [${p.tipo}] ${p.pergunta}  (${busca.ideias(p.pergunta).map((i) => i.escrito).join(" + ")})`);
      for (const a of busca.buscar(p.pergunta, { limite: 3 })) console.log(`     ${a.pontos.toFixed(2)} ${a.cobertura.toFixed(2)} ${a.id.slice(0, 90)}`);
    });
  }
}
