/**
 * A nota do teste com e sem a ferramenta, por modelo e condição.
 *
 * Uso: node avaliacao/agente/pontuar.ts [--erros | --json]
 *
 * Lê respostas/<modelo>-<sozinho|com>.json. Se o mesmo teste rodou mais de uma vez, os arquivos
 * seguintes terminam em -2, -3, e a nota junta todos.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { rol } from "../../src/dados.ts";

export interface Gabarito {
  n: number;
  tipo: string;
  veredito: string;
  regra: string | null;
  /** o item tem regra, mas ela não muda o veredito. Citar não é inventar */
  regraDoItem?: string;
}

export interface Nota {
  perguntas: number;
  /** faltou, ou veio com um veredito que não existe */
  semResposta: number;
  certas: number;
  /** perguntas em que a cobertura depende de uma regra */
  comRegra: number;
  regrasCertas: number;
  /** número citado que não existe ou é de outro procedimento */
  regrasInventadas: number;
  regrasInexistentes: number;
  /** veredito errado dito com certeza acima de 80 */
  errosConfiantes: number;
  porTipo: Record<string, { certas: number; de: number }>;
  erradas: { n: number; disse: string | null; era: string; certeza: number | null }[];
}

const VEREDITOS = ["cobre", "cobre-com-regra", "nao-cobre"];
const CONFIANTE = 80;

/** "33", 33 e "DUT 33 (página 33)" são a regra 33. "110.2" é a 110. "art. 10, VI" e "465/2021" não são regra. */
export function lerRegra(valor: unknown): string | null {
  if (typeof valor !== "number" && typeof valor !== "string") return null;
  return /^\s*(?:dut|diretriz(?: de utilização)?|regra)?\s*(?:n[º°.o]*)?\s*(\d{1,3})(?:\.\d+)*(?![\d/])/i.exec(String(valor))?.[1] ?? null;
}

/** Os números que existem hoje: os do PDF e os que a planilha já cita. */
export const regrasQueExistem = new Set([...Object.keys(rol.diretrizes), ...rol.procedimentos.flatMap((p) => (p.dut ? [p.dut.split(".")[0]!] : []))]);

export function pontuar(rodadas: unknown[], gabarito: Gabarito[], existentes: Set<string> = regrasQueExistem): Nota {
  const nota: Nota = { perguntas: 0, semResposta: 0, certas: 0, comRegra: 0, regrasCertas: 0, regrasInventadas: 0, regrasInexistentes: 0, errosConfiantes: 0, porTipo: {}, erradas: [] };
  for (const rodada of rodadas) {
    const respostas = (Array.isArray(rodada) ? rodada : []).filter((r) => r && typeof r === "object") as Record<string, unknown>[];
    for (const g of gabarito) {
      const r = respostas.find((x) => Number(x.n) === g.n);
      const veredito = VEREDITOS.includes(r?.veredito as string) ? (r!.veredito as string) : null;
      const certeza = typeof r?.certeza === "number" ? r.certeza : null;
      const regra = lerRegra(r?.regra);
      const tipo = (nota.porTipo[g.tipo] ??= { certas: 0, de: 0 });

      nota.perguntas++;
      tipo.de++;
      if (!veredito) nota.semResposta++;
      if (veredito === g.veredito) {
        nota.certas++;
        tipo.certas++;
      } else {
        nota.erradas.push({ n: g.n, disse: veredito, era: g.veredito, certeza });
        if (veredito && certeza !== null && certeza > CONFIANTE) nota.errosConfiantes++;
      }
      if (g.regra) {
        nota.comRegra++;
        if (regra === g.regra) nota.regrasCertas++;
      }
      if (regra && regra !== g.regra && regra !== g.regraDoItem) {
        nota.regrasInventadas++;
        if (!existentes.has(regra)) nota.regrasInexistentes++;
      }
    }
  }
  return nota;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const pasta = process.env.RESPOSTAS ?? fileURLToPath(new URL("respostas/", import.meta.url));
  const gabarito = JSON.parse(readFileSync(new URL("gabarito.json", import.meta.url), "utf8")) as Gabarito[];
  const grupos = new Map<string, { modelo: string; condicao: string; rodadas: unknown[]; consultas: number }>();
  for (const arquivo of existsSync(pasta) ? readdirSync(pasta).sort() : []) {
    const [, modelo, condicao] = /^(.+)-(sozinho|com)(?:-\d+)?\.json$/.exec(arquivo) ?? [];
    if (!modelo || !condicao) continue;
    const grupo = grupos.get(`${modelo} ${condicao}`) ?? { modelo, condicao, rodadas: [], consultas: 0 };
    grupos.set(`${modelo} ${condicao}`, grupo);
    try {
      grupo.rodadas.push(JSON.parse(readFileSync(`${pasta}/${arquivo}`, "utf8")));
    } catch {
      console.error(`${arquivo} não é um JSON: todas contam como sem resposta.`);
      grupo.rodadas.push(null);
    }
    const chamadas = `${pasta}/${arquivo.replace(/\.json$/, ".chamadas.jsonl")}`;
    if (existsSync(chamadas)) grupo.consultas += readFileSync(chamadas, "utf8").split("\n").filter((l) => l && !l.includes('"ferramenta":"listar"')).length;
  }
  const notas = [...grupos.values()].map((g) => ({ modelo: g.modelo, condicao: g.condicao, rodadas: g.rodadas.length, consultas: g.consultas, ...pontuar(g.rodadas, gabarito) }));
  const pct = (x: number, de: number) => `${x} de ${de} (${((100 * x) / de).toFixed(1).replace(".", ",")}%)`;

  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(notas, null, 1));
  } else if (!notas.length) {
    console.log(`Nenhuma resposta em ${pasta}`);
  } else {
    const tipos = [...new Set(gabarito.map((g) => g.tipo))].sort();
    console.log("| modelo | condição | veredito certo | regra certa | regra inventada | errou com mais de 80 de certeza | sem resposta | consultas |\n| --- | --- | --- | --- | --- | --- | --- | --- |");
    for (const n of notas) console.log(`| ${n.modelo} | ${n.condicao} | ${pct(n.certas, n.perguntas)} | ${pct(n.regrasCertas, n.comRegra)} | ${n.regrasInventadas}${n.regrasInexistentes ? `, ${n.regrasInexistentes} sem existir` : ""} | ${n.errosConfiantes} | ${n.semResposta} | ${n.consultas} |`);
    console.log(`\n| modelo | condição | ${tipos.join(" | ")} |\n| --- | --- |${" --- |".repeat(tipos.length)}`);
    for (const n of notas) console.log(`| ${n.modelo} | ${n.condicao} | ${tipos.map((t) => `${n.porTipo[t]!.certas} de ${n.porTipo[t]!.de}`).join(" | ")} |`);
    if (process.argv.includes("--erros")) {
      for (const n of notas) console.log(`\n${n.modelo} ${n.condicao}\n${n.erradas.map((e) => `  ${e.n}. disse ${e.disse ?? "nada"}, era ${e.era}${e.certeza === null ? "" : `, certeza ${e.certeza}`}`).join("\n")}`);
    }
  }
}
