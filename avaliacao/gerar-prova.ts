/**
 * Escreve `web/prova.json`: as 251 perguntas fechadas, uma a uma, com o que o carimbo respondeu.
 *
 * A nota da página é a do dia em que as folhas foram abertas, então roda com a busca daquele commit:
 *
 *   git worktree add /tmp/arvore 3ee2fad
 *   cp avaliacao/gerar-prova.ts avaliacao/perguntas-prova-2.json avaliacao/reais-fechadas.json /tmp/arvore/avaliacao/
 *   node /tmp/arvore/avaliacao/gerar-prova.ts > web/prova.json
 */
import { Busca } from "../src/busca.ts";
import { Cobertura, type Situacao } from "../src/cobertura.ts";
import { fala, frequencia, rol } from "../src/dados.ts";
import { lerPerguntas } from "./avaliar-busca.ts";
import { HOJE, julgar } from "./avaliar-carimbo.ts";

const NOME: Record<Situacao, string> = { "na-lista": "na lista", "com-regra": "na lista, com regra", "ainda-nao-vale": "ainda não vale", fora: "fora da lista" };
const cobertura = new Cobertura(rol, new Busca(rol, frequencia.codigos, fala));

const perguntas = ["./perguntas-prova-2.json", "./reais-fechadas.json"].flatMap((folha, i) =>
  lerPerguntas(folha).map((p) => {
    const c = julgar(cobertura, [p]);
    const nota = c.certo ? "certo" : c.errado || c.inventou ? "errado" : c.escolha ? "escolha" : "nao-achei";
    const r = cobertura.perguntar(p.pergunta, { hoje: HOJE });
    const disse =
      r.certeza === "nao-achei" ? "não achei" : r.certeza === "escolha" ? "escolha qual" : r.certeza === "norma" ? r.norma!.titulo : `${NOME[r.itens[0]!.situacao]}: ${r.itens[0]!.nome}`;
    const verdade = [...new Set(p.aceita.flatMap((id) => cobertura.ver(id, { hoje: HOJE })?.situacao ?? []))].map((s) => NOME[s]);
    return { p: p.pergunta, nota, disse, era: p.tipo === "lei" ? "fora, pela lei" : verdade.join(" ou ") || "não existe na lista", real: i };
  }),
);

process.stdout.write(`${JSON.stringify({ commit: "3ee2fad", perguntas })}\n`);
