/**
 * O servidor MCP pelo terminal, para um modelo sem conector usar o mesmo que o Claude usa conectado.
 *
 * Fala com o servidor de verdade, por HTTP, com o cliente oficial do protocolo. Cada chamada fica
 * anotada em respostas/NOME.chamadas.jsonl, para conferir depois quem consultou o quê.
 *
 * Uso: node avaliacao/agente/ferramenta.ts NOME listar
 *      node avaliacao/agente/ferramenta.ts NOME chamar buscar_cobertura '{"pergunta":"raio x do pé"}'
 *
 * O endereço vem de MCP_URL. Sem ela, é o servidor desta máquina na porta 4450.
 */
import { appendFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

const ENDERECO = process.env.MCP_URL ?? "http://127.0.0.1:4450/mcp";
const RESPOSTAS = process.env.RESPOSTAS ?? fileURLToPath(new URL("respostas/", import.meta.url));

function sair(motivo: string): never {
  console.error(motivo);
  process.exit(1);
}

const [nome = "", acao = "", ferramenta = "", argumentos = "{}"] = process.argv.slice(2);
if (!/^[a-z0-9][a-z0-9.-]{0,60}$/i.test(nome) || !(acao === "listar" || (acao === "chamar" && ferramenta))) {
  sair(`Uso: ferramenta.ts NOME listar
     ferramenta.ts NOME chamar FERRAMENTA '{"campo":"valor"}'`);
}

let recebe: Record<string, unknown> = {};
try {
  recebe = JSON.parse(argumentos);
} catch {
  sair(`Os argumentos precisam ser um JSON, como '{"campo":"valor"}'. Chegou: ${argumentos}`);
}

const cliente = new Client({ name: "terminal", version: "1.0.0" });
await cliente.connect(new StreamableHTTPClientTransport(new URL(ENDERECO))).catch(() => sair(`O servidor não respondeu em ${ENDERECO}.`));

if (acao === "listar") {
  const { tools } = await cliente.listTools();
  console.log(cliente.getInstructions() ?? "");
  for (const t of tools) console.log(`\n## ${t.name}\n${t.description}\nRecebe: ${JSON.stringify(t.inputSchema)}`);
} else {
  const r = await cliente.callTool({ name: ferramenta, arguments: recebe }).catch((e: Error) => ({ isError: true, content: [{ type: "text" as const, text: e.message }] }));
  console.log(r.content.map((c) => (c.type === "text" ? c.text : "")).join("\n"));
  if (r.isError) process.exitCode = 1;
}

mkdirSync(RESPOSTAS, { recursive: true });
appendFileSync(`${RESPOSTAS}/${nome}.chamadas.jsonl`, JSON.stringify({ quando: new Date().toISOString(), ferramenta: ferramenta || acao, ...(ferramenta ? { recebe } : {}) }) + "\n");
await cliente.close();
