/**
 * Trezentas perguntas diferentes ao mesmo tempo: alguma resposta sai trocada?
 *
 * As perguntas vêm das folhas de avaliação. Primeiro cada uma é feita sozinha, depois todas de uma
 * vez, e a resposta inteira tem que ser igual. Uso: node avaliacao/carga.ts
 */
import { lerPerguntas } from "./avaliar-busca.ts";

const FOLHAS = ["perguntas-dev", "perguntas-validacao", "perguntas-prova-1", "perguntas-prova-2"];

export async function carga(endereco: string, quantas = 300): Promise<{ perguntas: number; trocadas: number; ms: number }> {
  const perguntas = [...new Set(FOLHAS.flatMap((f) => lerPerguntas(`./${f}.json`).map((p) => p.pergunta)))].slice(0, quantas);
  const perguntar = async (pergunta: string) => {
    const r = await fetch(`${endereco}/api/perguntar`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pergunta }) });
    const { ms: _, ...resposta } = (await r.json()) as { ms: number };
    return JSON.stringify([r.status, resposta]);
  };
  const sozinhas: string[] = [];
  for (const p of perguntas) sozinhas.push(await perguntar(p));
  const inicio = performance.now();
  const juntas = await Promise.all(perguntas.map(perguntar));
  const ms = performance.now() - inicio;
  return { perguntas: perguntas.length, trocadas: juntas.filter((r, i) => r !== sozinhas[i]).length, ms };
}

if (import.meta.main) {
  const { cpus } = await import("node:os");
  const { criarServidor } = await import("../src/servidor.ts");
  const servidor = criarServidor({ folga: 10_000 }).listen(0);
  const { port } = servidor.address() as { port: number };
  const rodadas = [];
  for (let i = 0; i < 5; i++) rodadas.push(await carga(`http://127.0.0.1:${port}`));
  const tempos = rodadas.map((r) => Math.round(r.ms)).sort((a, b) => a - b);
  const trocadas = rodadas.reduce((s, r) => s + r.trocadas, 0);
  console.log(`${rodadas[0]!.perguntas} perguntas ao mesmo tempo, 5 vezes, ${cpus().length} núcleos: ${trocadas} respostas trocadas, ${tempos[2]} ms no meio (${tempos.join(", ")})`);
  servidor.close();
  servidor.closeAllConnections();
}
