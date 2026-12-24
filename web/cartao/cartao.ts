/**
 * O cartão que aparece dentro do Claude: um recorte da guia, com o carimbo.
 *
 * Fala com o hospedeiro pelo MCP Apps (JSON-RPC por postMessage). Escrito à mão porque a biblioteca
 * oficial tem 265 KB e daqui saem seis mensagens; o teste põe a ponte oficial do outro lado.
 *
 * O resultado pode trazer qualquer coisa dentro, então nada dele vira HTML: só texto, e link só
 * para endereço do governo ou da Justiça.
 */
import type { Norma } from "../../src/normas.ts";
import type { ItemPublico, RespostaPublica } from "../../src/resposta.ts";
import type { Urgencia } from "../../src/urgencia.ts";

interface Base {
  lista: string;
  publicado: string;
  pagina: string;
  planos: Record<string, string>;
  letras: { altura: number; espaco: number; letras: Record<string, [number, string]>; pares: Record<string, number> };
}
interface Resultado {
  isError?: boolean;
  content?: { type: string; text?: string }[];
  structuredContent?: RespostaPublica;
}

const base: Base = JSON.parse(document.getElementById("base")!.textContent!);
const recorte = document.getElementById("recorte")!;
const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- a conversa com o hospedeiro ---------- */

const esperando = new Map<number, { certo(r: any): void; errado(e: Error): void }>();
let proximo = 1;
let podeNoHospedeiro: Record<string, any> = {};
const mandar = (m: object) => parent.postMessage({ jsonrpc: "2.0", ...m }, "*");
const avisar = (method: string, params: object = {}) => mandar({ method, params });

function pedir(method: string, params: object): Promise<any> {
  const id = proximo++;
  return new Promise((certo, errado) => {
    esperando.set(id, { certo, errado });
    mandar({ id, method, params });
  });
}

addEventListener("message", ({ source, data }) => {
  if (source !== parent || data?.jsonrpc !== "2.0") return;
  if (!data.method) {
    const pedido = esperando.get(data.id);
    esperando.delete(data.id);
    if (data.error) pedido?.errado(new Error(data.error.message));
    else pedido?.certo(data.result);
    return;
  }
  if (data.id !== undefined) {
    if (data.method === "ping" || data.method === "ui/resource-teardown") mandar({ id: data.id, result: {} });
    else mandar({ id: data.id, error: { code: -32601, message: "não sei fazer isso" } });
    return;
  }
  const p = data.params ?? {};
  if (data.method === "ui/notifications/tool-input") aoPerguntar(p.arguments ?? {});
  else if (data.method === "ui/notifications/tool-result") mostrar(p);
  else if (data.method === "ui/notifications/tool-cancelled") trocar(soTexto("A consulta foi cancelada."));
  else if (data.method === "ui/notifications/host-context-changed") aplicar(p);
});

function aplicar(contexto: { theme?: string }): void {
  if (contexto.theme !== "light" && contexto.theme !== "dark") return;
  document.documentElement.dataset.tema = contexto.theme;
  // sem isto o navegador pinta um fundo opaco quando o tema de fora é outro
  document.documentElement.style.colorScheme = contexto.theme;
}

/* ---------- desenho ---------- */

function el(nome: string, classe = "", ...filhos: (Node | string | undefined)[]): HTMLElement {
  const e = document.createElement(nome);
  if (classe) e.className = classe;
  e.append(...filhos.filter((f) => f !== undefined));
  return e;
}

function svg(nome: string, atributos: Record<string, string | number>, ...filhos: SVGElement[]): SVGElement {
  const e = document.createElementNS("http://www.w3.org/2000/svg", nome);
  for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, String(v));
  e.append(...filhos);
  return e;
}

const TINTAS: Record<string, [classe: string, cor: string]> = {
  "NA LISTA": ["verde", "#0f6b3a"],
  "NA LISTA, ESCOLHA QUAL": ["verde", "#0f6b3a"],
  "É SEU DIREITO": ["verde", "#0f6b3a"],
  "É SEU DIREITO, SE FOR REPARADORA": ["verde", "#0f6b3a"],
  "DEPENDE DO CASO": ["azul", "#1b46a5"],
  "NA LISTA, COM REGRA": ["azul", "#1b46a5"],
  "AINDA NÃO VALE": ["azul", "#1b46a5"],
  "FORA DA LISTA": ["vermelho", "#b31c22"],
  "FORA POR LEI": ["vermelho", "#b31c22"],
  "NÃO NESTE PLANO": ["vermelho", "#b31c22"],
  "ESCOLHA QUAL": ["roxo", "#6b2a8c"],
  "FALTA O PEDIDO": ["roxo", "#6b2a8c"],
};
const tinta = (carimbo: string) => TINTAS[carimbo] ?? ["cinza", "#575c69"];

/** Escreve com os contornos guardados em letras.json: o carimbo sai igual ao da página, sem fonte. */
function escrever(texto: string, x: number, y: number, corpo: number, cor: string, folga = 0): SVGElement {
  const { letras, pares, espaco } = base.letras;
  const tracos: SVGElement[] = [];
  let andou = 0;
  for (const [i, letra] of [...texto].entries()) {
    const [largura, traco] = letras[letra] ?? [espaco, ""];
    if (traco) tracos.push(svg("path", { d: traco, transform: `translate(${andou} 0)` }));
    andou += largura + (pares[letra + (texto[i + 1] ?? "")] ?? 0) + folga;
  }
  const escala = corpo / 1000;
  return svg("g", { fill: cor, transform: `translate(${x - ((andou - folga) * escala) / 2} ${y}) scale(${escala})` }, ...tracos);
}

const larguraDe = (texto: string) => [...texto].reduce((s, l) => s + (base.letras.letras[l]?.[0] ?? base.letras.espaco), 0) / 1000;

function carimbar(carimbo: string, apoio: string): HTMLElement {
  const [, cor] = tinta(carimbo);
  const [grande = "", pequena] = carimbo.split(", ");
  const corpo = Math.min(pequena ? 74 : 88, 264 / larguraDe(grande));
  const semente = 1 + Math.floor(Math.random() * 900);
  const maiuscula = (base.letras.altura / 1000) * corpo;
  const filtro = (id: string, ...depois: SVGElement[]) =>
    svg(
      "filter",
      { id, x: "-6%", y: "-14%", width: "112%", height: "128%", "color-interpolation-filters": "sRGB" },
      svg("feTurbulence", { type: "fractalNoise", baseFrequency: "0.9", numOctaves: 2, seed: semente + 7, result: "grao" }),
      svg("feDisplacementMap", { in: "SourceGraphic", in2: "grao", scale: 2.6, xChannelSelector: "R", yChannelSelector: "G", result: "roida" }),
      svg("feColorMatrix", { in: "grao", type: "matrix", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 4.2 0 0 -.8", result: "poros" }),
      svg("feComposite", { in: "roida", in2: "poros", operator: "in", result: "porosa" }),
      ...depois,
    );
  const falha = [
    svg("feTurbulence", { type: "fractalNoise", baseFrequency: "0.035 0.05", numOctaves: 2, seed: semente, result: "mancha" }),
    svg("feColorMatrix", { in: "mancha", type: "matrix", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  4.6 0 0 0 -.85", result: "pressao" }),
    svg("feComposite", { in: "porosa", in2: "pressao", operator: "in" }),
  ];
  const desenho = svg(
    "svg",
    { viewBox: "0 0 320 132", role: "img", "aria-label": `Carimbo: ${carimbo.toLowerCase()}` },
    svg("defs", {}, filtro("tinta", ...falha), filtro("faixa"), svg("mask", { id: "vazado" }, svg("rect", { x: -20, y: -20, width: 360, height: 180, fill: "#fff" }), ...(pequena ? [escrever(pequena, 160, 95.5, Math.min(22, 214 / (larguraDe(pequena) + pequena.length * 0.09)), "#000", 90)] : []))),
    svg(
      "g",
      { filter: "url(#tinta)" },
      svg("rect", { x: 5, y: 5, width: 310, height: 122, rx: 12, fill: "none", stroke: cor, "stroke-width": 6 }),
      svg("rect", { x: 13.5, y: 13.5, width: 293, height: 105, rx: 6, fill: "none", stroke: cor, "stroke-width": 1.8 }),
      escrever(grande, 160, pequena ? 69 : 57 + maiuscula / 2, corpo, cor),
    ),
    // a falha de tinta come letra pequena: a faixa leva só o grão, e a última linha sai limpa
    ...(pequena ? [svg("g", { filter: "url(#faixa)" }, svg("rect", { x: 40, y: 76, width: 240, height: 24, rx: 3, fill: cor, mask: "url(#vazado)" }))] : []),
    escrever(String(apoio ?? "").toUpperCase(), 160, 112.5, 12, cor, 70),
  );
  const marca = el("div", "tinta", desenho);
  if (!calmo) {
    marca.animate([{ transform: "scale(1.9)", opacity: 0 }, { transform: "scale(.97)", opacity: 1, offset: 0.7 }, { transform: "none", opacity: 1 }], { duration: 260, delay: 180, fill: "backwards", easing: "cubic-bezier(.6,0,.9,.5)" });
  }
  return marca;
}

const rotulo = (numero: string, texto: string) => el("span", "rotulo", numero ? el("b", "", numero) : undefined, numero ? ` ${texto}` : texto);
const campo = (classe: string, numero: string, texto: string, ...filhos: (Node | undefined)[]) => el("div", `campo ${classe}`, rotulo(numero, texto), ...filhos);
const juntar = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} ou ${xs.at(-1)}` : (xs[0] ?? ""));

const cabeca = () => el("header", "cabeca", el("b", "", "Meu plano cobre?"), el("span", "", `Rol da ANS, publicado em ${base.publicado}`));
const soTexto = (texto: string) => [cabeca(), el("p", "solto", texto)];

let entrada: { pergunta?: string; planos?: string[] } = {};
const nomeDoPlano = (p: string) => (base.planos[p] ?? p).toLowerCase();

function pedido(): (HTMLElement | undefined)[] {
  const { pergunta, planos } = entrada;
  const temPlano = Array.isArray(planos) && planos.length > 0;
  return [
    typeof pergunta === "string" ? campo(temPlano ? "pedido metade" : "pedido", "1", "O pedido", el("p", "mao", pergunta.slice(0, 160))) : undefined,
    temPlano ? campo("pedido metade", "2", "O plano tem", el("p", "datilo", planos.map(nomeDoPlano).join(", "))) : undefined,
  ];
}

function aoPerguntar(argumentos: typeof entrada): void {
  entrada = argumentos;
  if (!recorte.dataset.pronto) recorte.replaceChildren(cabeca(), el("div", "grade", ...pedido(), campo("resumo", "", "Resposta", el("p", "espera", "Procurando na lista oficial…"))));
}

function pecas(item: ItemPublico): HTMLElement | undefined {
  if (!item.palavras?.length) return undefined;
  return el("div", "pedacos", ...item.palavras.slice(0, 5).map((p) => el("div", "palavra", ...p.pecas.map((x) => el("div", x.quer ? "peca" : "peca muda", el("b", "", x.pedaco), el("span", "", x.quer || "\u00a0"))))));
}

function codigo(item: ItemPublico): HTMLElement {
  const [primeiro, ...outros] = item.codigos;
  if (!primeiro) return el("p", "casas", "sem código próprio");
  return el("p", "casas", el("span", "numero", ...[...primeiro.codigo].map((n) => el("span", "", n))), outros.length ? `e mais ${outros.length}` : undefined);
}

function camposDoItem(r: RespostaPublica, item: ItemPublico): HTMLElement[] {
  const planos = item.planos.filter((p) => p !== "referencia").map(nomeDoPlano);
  const campos = [
    campo("nome", "3", item.situacao === "fora" ? "Nome oficial do que você perguntou" : "Na lista da ANS, isso se chama", el("p", "datilo", item.nome), pecas(item)),
    campo("area", "4", "Carimbo", carimbar(r.carimbo, r.base)),
    campo(item.planos.length ? "codigo terco" : "", "5", "Código TUSS", codigo(item)),
  ];
  if (item.planos.length) {
    campos.push(
      campo("terco", "6", "Regra", el("p", "datilo", item.regra ? `nº ${item.regra.numero}, página ${item.regra.pagina}` : "sem regra extra")),
      campo("terco", "7", "Obrigatório em plano com", el("p", "datilo", juntar(planos))),
      campo("metade", "8", "Prazo para marcarem", el("p", "datilo", item.prazo ? `até ${item.prazo.dias} dias úteis` : "a lista não diz")),
      campo("metade", "9", "Carência, no máximo", el("p", "datilo", item.carencia ? `${item.carencia.dias} dias` : "a lista não diz")),
    );
  }
  return campos;
}

/** Tocar em uma opção consulta de novo ali mesmo e conta para o assistente qual foi. */
function opcoes(itens: ItemPublico[]): HTMLElement {
  const tocavel = Boolean(podeNoHospedeiro.serverTools);
  return el(
    "ol",
    "opcoes",
    ...itens.slice(0, 6).map((i) => {
      const linha = el(tocavel ? "button" : "div", "opcao", el("span", "", i.nome, i.lugar ? el("small", "", i.lugar) : undefined), el("span", `mini ${tinta(i.carimbo)[0]}`, i.carimbo));
      if (tocavel) linha.addEventListener("click", () => void escolher(i, linha));
      return el("li", "", linha);
    }),
  );
}

async function escolher(item: ItemPublico, linha: HTMLElement): Promise<void> {
  linha.setAttribute("disabled", "");
  try {
    const planos = Array.isArray(entrada.planos) ? { planos: entrada.planos } : {};
    const r: Resultado = await pedir("tools/call", { name: "ver_procedimento", arguments: { codigo: item.id, ...planos } });
    if (r.isError) throw new Error("sem resposta");
    mostrar(r);
    if (podeNoHospedeiro.updateModelContext) {
      const texto = `No cartão, a pessoa escolheu: ${item.nome} (id ${item.id}). Situação: ${r.structuredContent?.carimbo ?? item.carimbo}.`;
      void pedir("ui/update-model-context", { content: [{ type: "text", text: texto }] }).catch(() => {});
    }
  } catch {
    linha.removeAttribute("disabled");
  }
}

function oficial(endereco: string): boolean {
  const url = URL.canParse(endereco) ? new URL(endereco) : undefined;
  return url?.protocol === "https:" && /(^|\.)(gov|leg|jus)\.br$/.test(url.hostname);
}

function botaoDeLink(texto: string, endereco: string): HTMLElement | undefined {
  if (!oficial(endereco)) return undefined;
  const botao = el("button", "", texto);
  botao.addEventListener("click", async () => {
    const abriu = await pedir("ui/open-link", { url: endereco }).then((r) => !r?.isError, () => false);
    if (abriu) return;
    document.querySelector(".endereco")?.remove();
    botao.parentElement!.after(el("p", "endereco", endereco));
  });
  return botao;
}

/** A lei ou a decisão, com o que precisa ser provado sempre à vista. */
const daNorma = (n: Norma, comTitulo: boolean): (HTMLElement | undefined)[] => [
  comTitulo ? el("p", "", el("b", "", `${n.titulo}. `), n.texto) : undefined,
  n.criterios?.length ? el("ol", "criterios", ...n.criterios.map((c) => el("li", "", c))) : undefined,
  n.depois ? el("p", "", n.depois) : undefined,
  el("p", "nota", `Fonte: ${n.fonte.nome}, ${n.fonte.onde}.`),
];

const socorro = (u: Urgencia): HTMLElement =>
  el("div", "campo socorro", el("p", "", el("b", "", u.titulo)), el("p", "", u.texto), el("p", "telefones", ...u.telefones.map((t) => el("span", "", el("b", "", t.numero), ` ${t.nome}, ${t.quando}`))));

const lerNorma = (n: Norma) => botaoDeLink(/^ST[FJ]/.test(n.fonte.nome) ? "Ler a decisão" : n.fonte.nome.startsWith("Lei") ? "Ler a lei" : "Ler a norma", n.fonte.url);

function desenhar(r: RespostaPublica): Node[] {
  const [item] = r.itens;
  const campos: (Node | undefined)[] = [r.urgencia ? socorro(r.urgencia) : undefined, ...pedido()];
  const botoes: (HTMLElement | undefined)[] = [];
  const explica: (HTMLElement | undefined)[] = [];
  if (r.certeza !== "urgencia") explica.push(el("p", "", r.resumo));
  if (r.certeza === "carimbo" && item) {
    campos.push(...camposDoItem(r, item));
    if (item.regra) botoes.push(botaoDeLink(`Ler a regra ${item.regra.numero}`, item.regra.url));
  } else if (r.certeza === "norma" && r.norma) {
    campos.push(campo("nome", "3", "Quem responde é a lei ou a Justiça", el("p", "datilo", r.norma.titulo)), campo("area", "4", "Carimbo", carimbar(r.carimbo, r.base)));
  } else if (r.certeza !== "urgencia") {
    const temLista = r.itens.length > 0;
    campos.push(
      campo("nome", "3", !temLista ? "Na lista da ANS" : r.certeza === "escolha" ? "Qual destes está no pedido?" : "O mais parecido na lista", temLista ? opcoes(r.itens) : el("p", "datilo", "nada parecido")),
      campo("area alta", "4", "Carimbo", carimbar(r.carimbo, r.base)),
    );
  }
  if (r.norma) {
    explica.push(...daNorma(r.norma, r.certeza !== "norma"));
    botoes.push(lerNorma(r.norma));
  }
  campos.push(campo("resumo", r.certeza === "urgencia" ? "" : "10", r.certeza === "urgencia" ? "Depois, sobre o plano" : "O que isso quer dizer", ...explica));
  botoes.push(botaoDeLink("Ver a lista oficial", base.pagina));
  const ressalva = el("p", "nota", "Carimbo do site Meu plano cobre?, e não da ANS. Não é parecer médico nem jurídico.");
  return [cabeca(), el("div", "grade", ...campos), el("div", "acoes", ...botoes), ressalva];
}

function trocar(novo: Node[]): void {
  recorte.dataset.pronto = "sim";
  recorte.replaceChildren(...novo);
}

function mostrar(resultado: Resultado): void {
  const texto = (resultado.content ?? []).map((c) => c.text ?? "").join("\n") || "Não deu para ler a resposta.";
  try {
    // qualquer campo faltando cai no texto, que é o que o assistente leu
    trocar(resultado.isError ? soTexto(texto) : desenhar(resultado.structuredContent!));
  } catch {
    trocar(soTexto(texto));
  }
}

/* ---------- começo ---------- */

const inicio = await pedir("ui/initialize", {
  appInfo: { name: "meu-plano-cobre", title: "Meu plano cobre?", version: "1.0.0" },
  appCapabilities: { availableDisplayModes: ["inline"] },
  protocolVersion: "2026-01-26",
});
podeNoHospedeiro = inicio.hostCapabilities ?? {};
aplicar(inicio.hostContext ?? {});
avisar("ui/notifications/initialized");

let avisada = "";
new ResizeObserver(() => {
  const width = Math.ceil(document.documentElement.clientWidth);
  const height = Math.ceil(document.body.getBoundingClientRect().height);
  if (avisada === `${width}x${height}`) return;
  avisada = `${width}x${height}`;
  avisar("ui/notifications/size-changed", { width, height });
}).observe(document.body);
