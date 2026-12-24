import type { AddressInfo } from "node:net";
import { after } from "node:test";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { criarServidor, type Opcoes } from "../src/servidor.ts";

/** Liga o servidor de verdade em uma porta livre e desliga no fim do arquivo de teste. */
export async function ligarParaTeste(opcoes: Opcoes = {}): Promise<string> {
  const servidor = criarServidor({ folga: 100, ...opcoes });
  await new Promise<void>((pronto) => servidor.listen(0, "127.0.0.1", pronto));
  after(() => {
    servidor.closeAllConnections();
    servidor.close();
  });
  return `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
}

/** O cliente oficial do protocolo, igual ao que um assistente usa. */
export async function conectar(endereco: string): Promise<Client> {
  const cliente = new Client({ name: "teste", version: "1.0.0" });
  await cliente.connect(new StreamableHTTPClientTransport(new URL("/mcp", endereco)));
  after(() => cliente.close());
  return cliente;
}

export const textoDe = (r: unknown): string => ((r as { content: { type: string; text?: string }[] }).content ?? []).map((c) => c.text ?? "").join("\n");
