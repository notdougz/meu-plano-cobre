/**
 * Mede o que importa para quem pergunta: o carimbo saiu certo?
 *
 * Um carimbo errado custa muito mais que um "escolha qual destes", então as contas são separadas:
 *
 * - certo: carimbou, e a situação é a do gabarito;
 * - ERRADO: carimbou o contrário, ou carimbou uma pergunta que tem dois lados;
 * - ERRADO por inventar: carimbou o que não existe na lista;
 * - escolha: mostrou opções. Nas perguntas de dois lados, é a resposta certa;
 * - não achei: nas perguntas que não são procedimento, é a resposta certa.
 */
import { Busca } from "../src/busca.ts";
import { Cobertura, type Cortes, type Situacao } from "../src/cobertura.ts";
import { fala, frequencia, rol } from "../src/dados.ts";
import { lerPerguntas, type Pergunta } from "./avaliar-busca.ts";

export const HOJE = "2026-12-24";

export const FOLHAS = ["dev", "validacao", "prova-1", "prova-2"].map((f) => `./perguntas-${f}.json`).concat("./reais-abertas.json", "./reais-fechadas.json");

export interface Conta {
  certo: number;
  errado: number;
  inventou: number;
  escolha: number;
  naoAchei: number;
}

export function julgar(cobertura: Cobertura, perguntas: Pergunta[], cortes: Partial<Cortes> = {}, aoErrar?: (linha: string) => void): Conta {
  const conta: Conta = { certo: 0, errado: 0, inventou: 0, escolha: 0, naoAchei: 0 };
  for (const p of perguntas) {
    const r = cobertura.perguntar(p.pergunta, { hoje: HOJE, cortes });
    const verdade = new Set<Situacao>(p.aceita.flatMap((id) => cobertura.ver(id, { hoje: HOJE })?.situacao ?? []));
    if (p.tipo === "lei") verdade.add("fora");
    // o plano é obrigado mesmo fora da lista: carimbar "fora" aqui faria a pessoa desistir de um direito
    if (p.decisao) verdade.clear(), verdade.add("na-lista");
    const doisLados = p.tipo === "ambigua";
    const semResposta = !p.aceita.length && p.tipo !== "lei";

    // "nenhuma vacina está na lista" é um "não achei" que explica o porquê
    const disseQueNaoTem = r.certeza === "nao-achei" || (r.certeza === "norma" && r.norma!.tipo === "ausente");
    if (disseQueNaoTem) semResposta ? conta.certo++ : conta.naoAchei++;
    else if (r.certeza === "escolha") doisLados ? conta.certo++ : conta.escolha++;
    else {
      const situacao: Situacao = r.certeza === "norma" ? (r.norma!.tipo === "exclusao" || r.norma!.tipo === "depende" ? "fora" : "na-lista") : r.itens[0]!.situacao;
      if (!semResposta && !doisLados && verdade.has(situacao)) conta.certo++;
      else {
        semResposta ? conta.inventou++ : conta.errado++;
        const deu = r.certeza === "norma" ? r.norma!.titulo : `${r.itens[0]!.carimbo}: ${r.itens[0]!.nome}`;
        aoErrar?.(`${semResposta ? "inventou" : "ERRADO  "} [${p.tipo}] ${p.pergunta} -> ${deu.slice(0, 90)} (era ${[...verdade].join("/") || "nada"})`);
      }
    }
  }
  return conta;
}

if (import.meta.main) {
  const folhas = process.argv.slice(2).filter((a) => a.endsWith(".json"));
  const cobertura = new Cobertura(rol, new Busca(rol, frequencia.codigos, fala));
  for (const folha of folhas.length ? folhas : FOLHAS) {
    const perguntas = lerPerguntas(folha);
    const ruins: string[] = [];
    console.log(folha.padEnd(30), String(perguntas.length).padStart(4), julgar(cobertura, perguntas, {}, (l) => ruins.push(l)));
    if (process.argv.includes("--erros")) for (const r of ruins) console.log("   ", r);
  }
}
