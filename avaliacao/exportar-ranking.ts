/** Grava os 50 primeiros da busca para cada pergunta, para testar misturas fora daqui (embeddings.py). */
import { writeFileSync } from "node:fs";
import { Busca } from "../src/busca.ts";
import { fala, frequencia, rol } from "../src/dados.ts";
import { lerPerguntas } from "./avaliar-busca.ts";

const busca = new Busca(rol, frequencia.codigos, fala);
const termos = new Map<string, string[]>();
for (const t of rol.tuss) for (const id of t.ids) termos.set(id, [...(termos.get(id) ?? []), t.termo]);

const folha = (nome: string) =>
  lerPerguntas(`./perguntas-${nome}.json`)
    .filter((p) => p.aceita.length)
    .map((p) => ({ ...p, lexical: busca.buscar(p.pergunta, { limite: 50 }).map((a) => [a.id, a.pontos]) }));

const docs = [
  ...rol.procedimentos.map((p) => ({ id: p.id, texto: `${p.nome}. ${(termos.get(p.id) ?? []).slice(0, 3).join("; ")}` })),
  ...rol.tuss.filter((t) => !t.coberto).map((t) => ({ id: t.codigo, texto: t.termo })),
];
writeFileSync(process.argv[2] ?? "ranking.json", JSON.stringify({ dev: folha("dev"), validacao: folha("validacao"), docs }));
