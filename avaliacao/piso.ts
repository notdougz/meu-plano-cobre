/**
 * Barra a mudança que piora a resposta. Roda no GitHub a cada commit. Uso: npm run piso
 *
 * Os números são contagens medidas em 24/12/2026, e não porcentagens, para dar para achar a
 * pergunta que mudou (avaliar-busca.ts e avaliar-carimbo.ts mostram quais, com --erros).
 */
import { appendFileSync } from "node:fs";
import { Busca } from "../src/busca.ts";
import { Cobertura } from "../src/cobertura.ts";
import { fala, frequencia, rol } from "../src/dados.ts";
import { lerPerguntas, medir } from "./avaliar-busca.ts";
import { julgar } from "./avaliar-carimbo.ts";

/**
 * A busca não tem sorteio, então o número só muda se alguém mexer nela. A folga existe porque uma
 * melhora de verdade às vezes troca uma ou duas perguntas de lugar. Para carimbo errado não há folga:
 * é o erro que faz alguém desistir de um direito.
 */
const FOLGA = 2;

const MEDIDO: Record<string, { primeiro: number; certo: number; errado: number }> = {
  "perguntas-dev": { primeiro: 116, certo: 109, errado: 0 },
  "perguntas-validacao": { primeiro: 105, certo: 96, errado: 0 },
  "perguntas-prova-1": { primeiro: 93, certo: 90, errado: 0 },
  "perguntas-prova-2": { primeiro: 97, certo: 83, errado: 0 },
  "reais-abertas": { primeiro: 129, certo: 142, errado: 2 },
  "reais-fechadas": { primeiro: 89, certo: 88, errado: 4 },
};

const busca = new Busca(rol, frequencia.codigos, fala);
const cobertura = new Cobertura(rol, busca);
const linhas = ["| folha | perguntas | certa em 1º lugar | carimbo certo | carimbo errado | |", "|---|--:|--:|--:|--:|---|"];
let caiu = false;

for (const [folha, medido] of Object.entries(MEDIDO)) {
  const perguntas = lerPerguntas(`./${folha}.json`);
  const nota = medir(busca, perguntas);
  const conta = julgar(cobertura, perguntas);
  const [primeiro, errado] = [Math.round(nota.em1 * nota.n), conta.errado + conta.inventou];
  const passou = primeiro >= medido.primeiro - FOLGA && conta.certo >= medido.certo - FOLGA && errado <= medido.errado;
  if (!passou) caiu = true;
  linhas.push(`| ${folha} | ${perguntas.length} | ${primeiro} (era ${medido.primeiro}) | ${conta.certo} (era ${medido.certo}) | ${errado} (era ${medido.errado}) | ${passou ? "ok" : "PIOROU"} |`);
}

console.log(linhas.join("\n"));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Busca e carimbo\n\n${linhas.join("\n")}\n`);
if (caiu) process.exitCode = 1;
