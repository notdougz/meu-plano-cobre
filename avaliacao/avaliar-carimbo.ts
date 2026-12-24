/**
 * Mede o que importa para quem pergunta: o carimbo saiu certo?
 * Um carimbo errado custa muito mais que um "escolha qual destes".
 */
import { Busca } from "../src/busca.ts";
import { Cobertura } from "../src/cobertura.ts";
import { frequencia, rol } from "../src/dados.ts";
import { lerPerguntas } from "./avaliar-busca.ts";

const folhas = process.argv.slice(2).filter((a) => a.endsWith(".json"));
const HOJE = "2026-12-24";
const cobertura = new Cobertura(rol, new Busca(rol, frequencia.codigos));

for (const folha of folhas.length ? folhas : ["./perguntas-dev.json", "./perguntas-validacao.json"]) {
  const conta = { certo: 0, errado: 0, escolha: 0, naoAchei: 0, inventou: 0 };
  const ruins: string[] = [];
  const perguntas = lerPerguntas(folha);
  for (const p of perguntas) {
    const c = cobertura.perguntar(p.pergunta, { hoje: HOJE });
    const verdade = new Set(p.aceita.map((id) => cobertura.ver(id, { hoje: HOJE })?.situacao));
    if (c.certeza === "nao-achei") conta.naoAchei++;
    else if (c.certeza === "escolha") conta.escolha++;
    else if (!p.aceita.length) {
      conta.inventou++;
      ruins.push(`inventou  ${p.pergunta} -> ${c.itens[0]!.nome}`);
    } else if (verdade.has(c.itens[0]!.situacao)) conta.certo++;
    else {
      conta.errado++;
      ruins.push(`errado    ${p.pergunta} -> ${c.itens[0]!.carimbo}: ${c.itens[0]!.nome} (era ${[...verdade].join("/")}: ${p.aceita[0]})`);
    }
  }
  console.log(`${folha}: ${perguntas.length} perguntas`, conta);
  if (process.argv.includes("--erros")) for (const r of ruins) console.log("   ", r.slice(0, 190));
}
