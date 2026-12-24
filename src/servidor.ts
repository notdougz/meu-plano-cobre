/**
 * Um processo só: a página, a API dela e o servidor MCP, com a lista inteira na memória.
 *
 * Sem banco e sem chave de API. A pergunta vai no corpo do pedido, e não no endereço, para não
 * ficar no registro de acesso da hospedagem.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { stripTypeScriptTypes } from "node:module";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, constants } from "node:zlib";
import { hostHeaderValidation, originValidation, toNodeHandler } from "@modelcontextprotocol/node";
import * as z from "zod";
import { Busca } from "./busca.ts";
import { montarCartao } from "./cartao.ts";
import { Cobertura, PLANOS, type Plano } from "./cobertura.ts";
import { fala, frequencia, rol } from "./dados.ts";
import { paginaDaDiretriz } from "./diretriz.ts";
import { emIdioma } from "./idioma.ts";
import { Limite } from "./limite.ts";
import { criarMcp, sobre } from "./mcp.ts";
import { publicar } from "./resposta.ts";
import { Uso } from "./uso.ts";

const TIPOS: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".mp4": "video/mp4",
};

const SEGURANCA: Record<string, string> = {
  "content-security-policy":
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; media-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "strict-transport-security": "max-age=31536000",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "cross-origin-opener-policy": "same-origin",
};

const LIMITE_DO_CORPO = 4 * 1024;

const Pedido = z.object({
  pergunta: z.string().trim().min(1).max(160),
  /** id do item que a pessoa escolheu entre as opções */
  item: z.string().max(300).optional(),
  planos: z.array(z.enum(Object.keys(PLANOS) as [Plano, ...Plano[]])).max(5).optional(),
});

interface Arquivo {
  corpo: Buffer;
  menor?: Buffer;
  tipo: string;
  etag: string;
}

/** As páginas em inglês não têm caminho próprio: são as mesmas, pedidas com ?lang=en. */
const EM_INGLES = "?lang=en";

function guardado(corpo: Buffer, tipo: string): Arquivo {
  const arquivo: Arquivo = { corpo, tipo, etag: `"${createHash("sha256").update(corpo).digest("base64url").slice(0, 16)}"` };
  if (/^text|json|svg/.test(tipo) && corpo.length > 1024) arquivo.menor = brotliCompressSync(corpo, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } });
  return arquivo;
}

/** Lê a pasta da página uma vez. O TypeScript do navegador perde os tipos aqui, sem build. */
function carregarPagina(pasta: string): Map<string, Arquivo> {
  const arquivos = new Map<string, Arquivo>();
  if (!existsSync(pasta)) return arquivos;
  for (const nome of readdirSync(pasta, { recursive: true, encoding: "utf8" })) {
    let ext = extname(nome);
    // o cartão não é da página: vai montado, pelo MCP
    if (!ext || nome.endsWith(".d.ts") || nome.startsWith("cartao")) continue;
    let corpo: Buffer = readFileSync(join(pasta, nome));
    let caminho = `/${nome.replaceAll("\\", "/")}`;
    if (ext === ".ts") {
      corpo = Buffer.from(stripTypeScriptTypes(corpo.toString("utf8")).replace(/(from\s+"\.[^"]+)\.ts"/g, '$1.js"'));
      caminho = caminho.replace(/\.ts$/, ".js");
      ext = ".js";
    }
    const tipo = TIPOS[ext];
    if (!tipo) continue;
    if (ext === ".html") {
      const html = corpo.toString("utf8");
      const endereco = caminho === "/index.html" ? "/" : caminho.slice(0, -ext.length);
      arquivos.set(endereco, guardado(Buffer.from(emIdioma(html, "pt")), tipo)).set(endereco + EM_INGLES, guardado(Buffer.from(emIdioma(html, "en")), tipo));
    } else arquivos.set(caminho, guardado(corpo, tipo));
  }
  return arquivos;
}

function lerCorpo(req: IncomingMessage): Promise<string | undefined> {
  return new Promise((resolve, reject) => {
    const partes: Buffer[] = [];
    let total = 0;
    req.on("data", (parte: Buffer) => {
      total += parte.length;
      if (total > LIMITE_DO_CORPO) {
        req.pause();
        resolve(undefined);
      } else partes.push(parte);
    });
    req.on("end", () => resolve(Buffer.concat(partes).toString("utf8")));
    req.on("error", reject);
  });
}

/**
 * De quem é o pedido, segundo o cabeçalho que a hospedagem preenche. "x-forwarded-for" lê o primeiro
 * endereço da lista, e "x-forwarded-for:-1" o último. Atrás de uma CDN que só acrescenta no fim, os
 * da frente quem escreve é o próprio visitante.
 */
export function leitorDeEndereco(regra: string): (req: IncomingMessage) => string {
  const [nome = "", posicao = "0"] = regra.toLowerCase().split(":");
  return (req) => String(req.headers[nome] ?? "").split(",").at(Number(posicao))?.trim() || (req.socket.remoteAddress ?? "sem endereço");
}

export interface Opcoes {
  /** nomes aceitos no cabeçalho Host. Vazio aceita qualquer um, para o computador de quem desenvolve */
  hosts?: string[];
  /** false pede aos buscadores que não mostrem a página */
  indexar?: boolean;
  /** multiplica os limites por endereço; os testes de carga usam */
  folga?: number;
  /** onde está o endereço de quem chama; ver leitorDeEndereco */
  cabecalhoDoIp?: string;
}

export function criarServidor({ hosts = [], indexar = true, folga = 1, cabecalhoDoIp = "x-forwarded-for" }: Opcoes = {}) {
  const pasta = fileURLToPath(new URL("../web/", import.meta.url));
  const arquivos = carregarPagina(pasta);
  const cobertura = new Cobertura(rol, new Busca(rol, frequencia.codigos, fala));
  cobertura.perguntar("ressonância do joelho"); // a primeira pergunta paga a compilação

  const uso = new Uso();
  const mcp = criarMcp({ cobertura, cartao: montarCartao(), aoResponder: (c) => uso.contar("assistente", c) });
  const atenderMcp = toNodeHandler(mcp);
  const hostValido = hosts.length ? hostHeaderValidation([...hosts, "localhost", "127.0.0.1"]) : () => true;
  // quem não é navegador não manda Origin; os que mandam são estes
  const origemValida = originValidation([...hosts, "localhost", "127.0.0.1", "claude.ai", "claude.com", "chatgpt.com"]);

  const quemChama = leitorDeEndereco(cabecalhoDoIp);
  const porPessoa = new Limite(40 * folga, 4 * folga);
  // assistentes na nuvem chegam todos de poucos endereços
  const porAssistente = new Limite(240 * folga, 40 * folga);

  const responder = (res: ServerResponse, status: number, dados: unknown, extra: Record<string, string> = {}) => {
    res.writeHead(status, { ...SEGURANCA, "content-type": TIPOS[".json"]!, "cache-control": "no-store", "x-robots-tag": "noindex", ...extra });
    res.end(JSON.stringify(dados));
  };

  async function api(req: IncomingMessage, res: ServerResponse, caminho: string): Promise<void> {
    if (caminho === "/api/perguntar") {
      if (req.method !== "POST") return responder(res, 405, { erro: "use POST" }, { allow: "POST" });
      if (!/^application\/json\b/.test(req.headers["content-type"] ?? "")) return responder(res, 415, { erro: "mande JSON" });
      const corpo = await lerCorpo(req);
      if (corpo === undefined) return responder(res, 413, { erro: "pergunta grande demais" }, { connection: "close" });
      let bruto: unknown;
      try {
        bruto = JSON.parse(corpo);
      } catch {
        return responder(res, 400, { erro: "JSON inválido" });
      }
      const pedido = Pedido.safeParse(bruto);
      if (!pedido.success) return responder(res, 400, { erro: "mande uma pergunta de 1 a 160 letras" });
      const inicio = performance.now();
      const { pergunta, item, planos } = pedido.data;
      const consulta = item ? cobertura.consultar(item, { planos }) : cobertura.perguntar(pergunta, { planos });
      if (!consulta) return responder(res, 404, { erro: "não existe na lista" });
      const r = publicar(consulta);
      const ms = Number((performance.now() - inicio).toFixed(2));
      uso.contar("pagina", r.carimbo, ms);
      return responder(res, 200, { ...r, ms });
    }
    if (req.method !== "GET" && req.method !== "HEAD") return responder(res, 405, { erro: "use GET" }, { allow: "GET" });
    const [, , tipo, valor = "", pagina] = caminho.split("/");
    const guardar = { "cache-control": "public, max-age=3600" };
    if (tipo === "uso") return responder(res, 200, uso.resumo());
    if (tipo === "sobre") return responder(res, 200, sobre(), guardar);
    if (tipo === "diretriz") {
      const d = /^\d{1,3}(\.\d{1,2})?$/.test(valor) ? cobertura.diretriz(valor) : undefined;
      const p = d && paginaDaDiretriz(d, Number(pagina ?? 1));
      return p ? responder(res, 200, p, guardar) : responder(res, 404, { erro: "não existe na lista" });
    }
    return responder(res, 404, { erro: "não existe" });
  }

  function estatico(req: IncomingMessage, res: ServerResponse, caminho: string): void {
    const a = arquivos.get(caminho);
    if (!a || (req.method !== "GET" && req.method !== "HEAD")) {
      res.writeHead(a ? 405 : 404, { ...SEGURANCA, "content-type": TIPOS[".txt"]! });
      res.end(a ? "use GET" : "não existe");
      return;
    }
    const cabecalho: Record<string, string> = {
      ...SEGURANCA,
      "content-type": a.tipo,
      etag: a.etag,
      vary: "accept-encoding",
      "cache-control": /\.(woff2|webp|png|jpg|mp4)$/.test(caminho) ? "public, max-age=604800" : "no-cache",
      ...(indexar ? {} : { "x-robots-tag": "noindex, nofollow" }),
    };
    if (req.headers["if-none-match"] === a.etag) {
      res.writeHead(304, cabecalho);
      res.end();
      return;
    }
    const aceita = /\bbr\b/.test(String(req.headers["accept-encoding"] ?? ""));
    const corpo = aceita && a.menor ? a.menor : a.corpo;
    if (corpo === a.menor) cabecalho["content-encoding"] = "br";
    res.writeHead(200, { ...cabecalho, "content-length": corpo.length });
    res.end(req.method === "HEAD" ? undefined : corpo);
  }

  const servidor = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://x");
      const caminho = decodeURIComponent(url.pathname);
      if (caminho === "/saude") return responder(res, 200, { ok: true, node: process.version, lista: rol.versao.lista });
      if (caminho === "/mcp" || caminho.startsWith("/api/")) {
        const espera = (caminho === "/mcp" ? porAssistente : porPessoa).gastar(quemChama(req));
        if (espera) return responder(res, 429, { erro: `calma, tente de novo em ${espera} s` }, { "retry-after": String(espera) });
      }
      if (caminho === "/mcp") {
        if (!hostValido(req, res) || !origemValida(req, res)) return;
        return void (await atenderMcp(req, res));
      }
      if (caminho.startsWith("/api/")) return await api(req, res, caminho);
      const emIngles = caminho + EM_INGLES;
      return estatico(req, res, url.searchParams.get("lang") === "en" && arquivos.has(emIngles) ? emIngles : caminho);
    } catch (e) {
      // endereço quebrado ("%zz") cai aqui, e não merece linha de erro no registro
      if (!(e instanceof URIError)) console.error("erro ao responder:", e instanceof Error ? e.stack : e);
      if (!res.headersSent) responder(res, e instanceof URIError ? 400 : 500, { erro: "não deu para responder" });
      else res.end();
    }
  });
  servidor.requestTimeout = 10_000;
  servidor.headersTimeout = 6_000;
  servidor.keepAliveTimeout = 5_000;
  servidor.maxHeadersCount = 60;
  return servidor;
}

export function ligar(): void {
  const porta = Number(process.env.PORT ?? 3000);
  const hosts = (process.env.HOSTS ?? "").split(",").filter(Boolean);
  const inicio = performance.now();
  const servidor = criarServidor({ hosts, indexar: process.env.INDEXAR !== "nao", ...(process.env.IP_HEADER ? { cabecalhoDoIp: process.env.IP_HEADER } : {}) });
  servidor.listen(porta, () => console.log(`Meu plano cobre? na porta ${porta}, ligado em ${Math.round(performance.now() - inicio)} ms`));
  process.on("SIGTERM", () => servidor.close(() => process.exit(0)));
}
