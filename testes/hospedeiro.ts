/**
 * Um assistente de mentira para o cartão: uma página com um quadro isolado e, do lado de cá, a
 * ponte oficial do MCP Apps ligada ao servidor de verdade.
 *
 * A ponte roda no Node e conversa com o quadro por mensagens que passam pela página, então não
 * precisa empacotar nada para o navegador.
 */
import { AppBridge, type McpUiHostCapabilities, type McpUiHostContext } from "@modelcontextprotocol/ext-apps/app-bridge";
import type { Client, JSONRPCMessage, Transport } from "@modelcontextprotocol/client";
import { chromium, type Browser, type FrameLocator, type Page } from "playwright-core";

/** A regra de segurança que o protocolo manda o hospedeiro aplicar quando o cartão não pede nada. */
const CSP_PADRAO =
  "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data:; connect-src 'none'";

/** NAVEGADOR aponta para um Chromium; sem isso usa o Chrome instalado (é o que o GitHub Actions tem). */
export async function abrirNavegador(): Promise<Browser | undefined> {
  const caminho = process.env.NAVEGADOR;
  return chromium.launch(caminho ? { executablePath: caminho } : { channel: "chrome" }).catch((e: Error) => {
    // no computador de quem só quer rodar os testes, sem navegador, o teste é pulado; no CI, não
    if (process.env.CI) throw e;
    return undefined;
  });
}

export interface Aberto {
  ponte: AppBridge;
  pagina: Page;
  quadro: FrameLocator;
  alturas: number[];
  links: string[];
  contextos: string[];
  /** erros do navegador, inclusive o que a regra de segurança barrou */
  erros: string[];
}

export interface Hospedeiro {
  largura?: number;
  contexto?: McpUiHostContext;
  capacidades?: McpUiHostCapabilities;
  recusarLink?: boolean;
  escala?: number;
}

export async function abrirCartao(navegador: Browser, cartao: string, cliente: Client | null, opcoes: Hospedeiro = {}): Promise<Aberto> {
  const { largura = 720, contexto = { theme: "light" }, recusarLink = false, escala = 1 } = opcoes;
  const pagina = await navegador.newPage({ viewport: { width: largura, height: 900 }, deviceScaleFactor: escala });
  const erros: string[] = [];
  pagina.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  pagina.on("pageerror", (e) => erros.push(String(e)));

  const fundo = contexto.theme === "dark" ? "#262624" : "#faf9f5";
  await pagina.route("http://hospedeiro.test/", (r) =>
    r.fulfill({ contentType: "text/html", body: `<!doctype html><style>html{color-scheme:${contexto.theme ?? "light"}}body{margin:0;background:${fundo}}iframe{display:block;border:0;width:100%;height:60px}</style><body>` }),
  );
  await pagina.route("http://cartao.test/", (r) => r.fulfill({ contentType: "text/html; charset=utf-8", headers: { "content-security-policy": CSP_PADRAO }, body: cartao }));

  const transporte: Transport = {
    start: async () => {},
    close: async () => {},
    send: async (mensagem: JSONRPCMessage) => {
      await pagina.evaluate((m) => document.querySelector("iframe")!.contentWindow!.postMessage(m, "*"), mensagem as object);
    },
  };
  await pagina.exposeFunction("doCartao", (mensagem: JSONRPCMessage) => transporte.onmessage?.(mensagem));
  await pagina.goto("http://hospedeiro.test/");

  const capacidades = opcoes.capacidades ?? { openLinks: {}, serverTools: {}, updateModelContext: { text: {} } };
  const ponte = new AppBridge(cliente, { name: "hospedeiro-de-teste", version: "1.0.0" }, capacidades, { hostContext: contexto });
  const aberto: Aberto = { ponte, pagina, quadro: pagina.frameLocator("iframe"), alturas: [], links: [], contextos: [], erros };
  ponte.onsizechange = ({ height }) => {
    if (!height) return;
    aberto.alturas.push(height);
    void pagina.evaluate((h) => void (document.querySelector("iframe")!.style.height = `${h}px`), height).catch(() => {});
  };
  ponte.onopenlink = async ({ url }) => {
    aberto.links.push(url);
    return recusarLink ? { isError: true } : {};
  };
  ponte.onupdatemodelcontext = async ({ content }) => {
    aberto.contextos.push((content ?? []).map((c) => (c.type === "text" ? c.text : "")).join(""));
    return {};
  };
  const pronto = new Promise<void>((ok) => (ponte.oninitialized = () => ok()));
  await ponte.connect(transporte);
  await pagina.evaluate(() => {
    const quadro = document.createElement("iframe");
    quadro.setAttribute("sandbox", "allow-scripts");
    quadro.src = "http://cartao.test/";
    addEventListener("message", (e) => e.source === quadro.contentWindow && (window as unknown as { doCartao(m: unknown): void }).doCartao(e.data));
    document.body.append(quadro);
  });
  await pronto;
  return aberto;
}
