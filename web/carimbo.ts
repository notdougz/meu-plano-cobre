/**
 * O carimbo: a tinta que fica no papel e o carimbo de madeira que bate.
 *
 * Tudo desenhado aqui, sem imagem. A tinta falha por um ruído (feTurbulence) que muda de semente a
 * cada batida, então nenhuma sai igual à outra, como no balcão.
 */
import { calmo } from "./dom.ts";
import { filme } from "./relogio.ts";

const SVG = "http://www.w3.org/2000/svg";

export type Tinta = "verde" | "azul" | "vermelho" | "roxo" | "cinza";

export const TINTAS: Record<Tinta, string> = { verde: "#0f6b3a", azul: "#1b46a5", vermelho: "#b31c22", roxo: "#6b2a8c", cinza: "#575c69" };

const TINTA_DO_CARIMBO: Record<string, Tinta> = {
  "NA LISTA": "verde",
  "NA LISTA, ESCOLHA QUAL": "verde",
  "É SEU DIREITO": "verde",
  "É SEU DIREITO, SE FOR REPARADORA": "verde",
  "DEPENDE DO CASO": "azul",
  "NA LISTA, COM REGRA": "azul",
  "AINDA NÃO VALE": "azul",
  "FORA DA LISTA": "vermelho",
  "FORA POR LEI": "vermelho",
  "NÃO NESTE PLANO": "vermelho",
  "ESCOLHA QUAL": "roxo",
  "FALTA O PEDIDO": "roxo",
  "NÃO ACHEI": "cinza",
};

export const tintaDe = (carimbo: string): Tinta => TINTA_DO_CARIMBO[carimbo] ?? "cinza";

function no<K extends keyof SVGElementTagNameMap>(nome: K, atributos: Record<string, string | number>, filhos: (SVGElement | string)[] = []): SVGElementTagNameMap[K] {
  const e = document.createElementNS(SVG, nome);
  for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, String(v));
  e.append(...filhos);
  return e;
}

let batidas = 0;

/** A palavra enche a moldura sem passar dela. Só dá para medir depois que o texto está na página. */
function ajustar(svg: SVGSVGElement): void {
  const palavra = svg.querySelector<SVGTextElement>(".palavra-do-carimbo")!;
  const agora = Number(palavra.getAttribute("font-size"));
  const largura = palavra.getComputedTextLength();
  if (!largura) return;
  const curta = palavra.dataset.curta === "sim";
  const corpo = Math.min(curta ? 62 : 80, (agora * 264) / largura);
  palavra.setAttribute("font-size", corpo.toFixed(1));
  palavra.setAttribute("y", (Number(palavra.dataset.desce) + (curta ? 66 : 56 + corpo * 0.36)).toFixed(1));
}

/** A marca de tinta. `semente` muda onde a borracha não pegou. */
export function marca(carimbo: string, linhaDeBaixo: string, semente: number): SVGSVGElement {
  const id = `tinta-${++batidas}`;
  const cor = TINTAS[tintaDe(carimbo)];
  const [grande, pequena] = carimbo.includes(", ") ? (carimbo.split(", ") as [string, string]) : [carimbo, ""];
  // sem a linha miúda embaixo, as palavras descem para o meio da moldura
  const desce = linhaDeBaixo ? 0 : pequena ? 6 : 10;
  const principal: Record<string, string | number> = { class: "palavra-do-carimbo", "data-curta": pequena ? "sim" : "nao", "data-desce": desce };
  const filtro = no("filter", { id, x: "-6%", y: "-14%", width: "112%", height: "128%", "color-interpolation-filters": "sRGB" }, [
    no("feTurbulence", { type: "fractalNoise", baseFrequency: "0.035 0.05", numOctaves: 2, seed: semente, result: "mancha" }),
    no("feTurbulence", { type: "fractalNoise", baseFrequency: "0.9", numOctaves: 2, seed: semente + 7, result: "grao" }),
    // borda mordida
    no("feDisplacementMap", { in: "SourceGraphic", in2: "grao", scale: 2.6, xChannelSelector: "R", yChannelSelector: "G", result: "roida" }),
    // onde a borracha não encostou direito
    no("feColorMatrix", { in: "mancha", type: "matrix", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  6 0 0 0 -1.22", result: "pressao" }),
    no("feColorMatrix", { in: "grao", type: "matrix", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 5 0 0 -1.1", result: "poros" }),
    no("feComposite", { in: "roida", in2: "pressao", operator: "in", result: "a" }),
    no("feComposite", { in: "a", in2: "poros", operator: "in" }),
  ]);
  const texto = (conteudo: string, y: number, tamanho: number, peso: number, extra: Record<string, string | number> = {}) =>
    no("text", { x: 160, y, "text-anchor": "middle", "font-size": tamanho, "font-weight": peso, fill: cor, ...extra }, [conteudo]);

  const conteudo = pequena
    ? [texto(grande, 66 + desce, 62, 900, principal), no("rect", { x: 52, y: 75 + desce, width: 216, height: 25, rx: 3, fill: cor })]
    : [texto(grande, 78 + desce, 60, 900, principal)];
  // o vazado do "com regra" tem que ser papel, não tinta branca
  const mascara = no("mask", { id: `${id}-m` }, [
    no("rect", { x: -20, y: -20, width: 360, height: 180, fill: "#fff" }),
    ...(pequena ? [no("text", { x: 160, y: 94.5 + desce, "text-anchor": "middle", "font-size": 21, "font-weight": 800, fill: "#000", "letter-spacing": "0.08em" }, [pequena])] : []),
  ]);

  const svg = no("svg", { viewBox: "0 0 320 132", role: "img", "aria-label": `Carimbo: ${carimbo.toLowerCase()}` }, [
    no("defs", {}, [filtro, mascara]),
    no("g", { filter: `url(#${id})` }, [
      no("g", { mask: `url(#${id}-m)` }, [
        no("rect", { x: 5, y: 5, width: 310, height: 122, rx: 12, fill: "none", stroke: cor, "stroke-width": 6 }),
        no("rect", { x: 13.5, y: 13.5, width: 293, height: 105, rx: 6, fill: "none", stroke: cor, "stroke-width": 1.8 }),
        ...conteudo,
      ]),
    ]),
    // data e número de regra não podem falhar: letra pequena sai limpa
    ...(linhaDeBaixo ? [texto(linhaDeBaixo, 113, 14, 750, { "letter-spacing": "0.05em" })] : []),
  ]);
  return svg;
}

/** O carimbo de madeira, de frente: cabo torneado, base e a borracha com a cor da tinta. */
export function madeira(carimbo: string): SVGSVGElement {
  const cor = TINTAS[tintaDe(carimbo)];
  const id = `madeira-${++batidas}`;
  const degrade = (nome: string, paradas: [string, string][], vertical = false) =>
    no("linearGradient", { id: `${id}-${nome}`, x1: 0, y1: 0, x2: vertical ? 0 : 1, y2: vertical ? 1 : 0 }, paradas.map(([offset, c]) => no("stop", { offset, "stop-color": c })));
  const cabo = "M112 66C112 24 208 24 208 66C208 96 186 103 184 126C182 152 198 166 212 182H108C122 166 138 152 136 126C134 103 112 96 112 66Z";
  return no("svg", { viewBox: "0 0 320 262", "aria-hidden": "true" }, [
    no("defs", {}, [
      degrade("cabo", [["0", "#4a2410"], [".2", "#8f4f22"], [".42", "#dd9a55"], [".56", "#c67d3d"], [".82", "#7a3f1a"], ["1", "#3d1c0b"]]),
      degrade("base", [["0", "#8a4f26"], [".5", "#c98d52"], ["1", "#7c431e"]]),
      degrade("tampo", [["0", "#d9a469"], ["1", "#a96a35"]], true),
      degrade("metal", [["0", "#6d6a60"], [".3", "#f4efdc"], [".5", "#b8b19a"], [".75", "#efe9d2"], ["1", "#5c594f"]]),
      no("clipPath", { id: `${id}-c` }, [no("path", { d: cabo })]),
    ]),
    no("path", { d: "M28 194L44 180H276L292 194Z", fill: `url(#${id}-tampo)` }),
    no("path", { d: cabo, fill: `url(#${id}-cabo)` }),
    no("g", { "clip-path": `url(#${id}-c)`, fill: "none", stroke: "#3a1a08", "stroke-opacity": ".22", "stroke-width": 1.4 }, [
      no("path", { d: "M128 20C122 60 146 100 142 190M140 20C134 70 156 110 152 190M182 20C190 64 170 104 172 190M196 24C204 70 180 100 186 190M162 18C158 80 166 120 162 190" }),
    ]),
    no("path", { d: "M130 52C132 38 146 33 156 33C148 40 140 52 140 70C140 82 144 90 148 98C136 88 127 74 130 52Z", fill: "#fff", opacity: ".38" }),
    no("rect", { x: 112, y: 176, width: 96, height: 10, rx: 3, fill: `url(#${id}-metal)` }),
    no("rect", { x: 18, y: 193, width: 284, height: 46, rx: 5, fill: `url(#${id}-base)` }),
    no("path", { d: "M22 204C90 199 150 210 298 202M22 229C110 222 190 234 298 226", fill: "none", stroke: "#4a2410", "stroke-opacity": ".28", "stroke-width": 1.5 }),
    no("rect", { x: 74, y: 200, width: 172, height: 31, rx: 2, fill: "#f7f1de" }),
    no("text", { x: 160, y: 222, "text-anchor": "middle", "font-size": Math.min(21, 300 / carimbo.length), "font-weight": 800, fill: cor }, [carimbo]),
    no("path", { d: "M24 239H296L292 254H28Z", fill: cor }),
    no("path", { d: "M24 239H296L295 243H25Z", fill: "#000", opacity: ".32" }),
  ]);
}

export interface Batida {
  /** termina quando o carimbo já saiu da frente */
  fim: Promise<void>;
  parar(): void;
}

const SUBIDA = 320;
const SAIDA = "cubic-bezier(.45,0,.75,.55)";
/** no filme, toda tomada sai igual */
const sorte = () => (filme ? 0.45 : Math.random());

/** Traz o carimbo, bate, treme o papel e deixa a tinta. */
export function bater(area: HTMLElement, papel: HTMLElement, carimbo: string, linhaDeBaixo: string): Batida {
  area.querySelectorAll(".batida, .mao").forEach((e) => e.remove());
  const angulo = -8 + sorte() * 5;
  const tinta = document.createElement("div");
  tinta.className = "batida";
  tinta.style.rotate = `${angulo.toFixed(1)}deg`;
  const svg = marca(carimbo, linhaDeBaixo, 1 + Math.floor(sorte() * 900));
  tinta.append(svg);
  area.append(tinta);
  ajustar(svg);
  void document.fonts.ready.then(() => svg.isConnected && ajustar(svg));
  if (calmo()) return { fim: Promise.resolve(), parar() {} };

  const mao = document.createElement("div");
  mao.className = "mao";
  mao.style.rotate = `${angulo.toFixed(1)}deg`;
  const sombra = document.createElement("span");
  sombra.className = "sombra-do-carimbo";
  mao.append(sombra, madeira(carimbo));
  area.append(mao);

  // vem de cima, para um instante para mirar, desce rápido, aperta e sai
  const total = 1080;
  const em = (ms: number) => ms / total;
  const movimento = mao.lastElementChild!.animate(
    [
      { offset: 0, transform: "translate(120px, -330px) scale(1.5) rotate(17deg)", easing: "cubic-bezier(.2,.75,.3,1)" },
      { offset: em(330), transform: "translate(6px, -104px) scale(1.2) rotate(3deg)", easing: "ease-in-out" },
      { offset: em(400), transform: "translate(4px, -116px) scale(1.22) rotate(2deg)", easing: "cubic-bezier(.7,0,1,.6)" },
      { offset: em(490), transform: "translate(0, 0) scale(1) rotate(0deg)", easing: "ease-out" },
      { offset: em(525), transform: "translate(0, 5px) scale(1.035, .93) rotate(0deg)", easing: "ease-in-out" },
      { offset: em(600), transform: "translate(0, 1px) scale(1.01, .985) rotate(-1.1deg)", easing: "ease-in-out" },
      { offset: em(680), transform: "translate(0, 2px) scale(1.01, .98) rotate(.9deg)", easing: SAIDA },
      { offset: 1, transform: `translate(70px, ${-SUBIDA}px) scale(1.42) rotate(13deg)` },
    ],
    { duration: total, fill: "both" },
  );
  const some = mao.animate([{ opacity: 0 }, { opacity: 1, offset: em(110) }, { opacity: 1, offset: em(860) }, { opacity: 0 }], { duration: total, fill: "both" });
  sombra.animate(
    [
      { offset: 0, transform: "translate(60px, 60px) scale(1.5, 2.4)", opacity: 0 },
      { offset: em(330), transform: "translate(26px, 40px) scale(1.15, 1.9)", opacity: 0.34, easing: "ease-in" },
      { offset: em(490), transform: "none", opacity: 0.75 },
      { offset: em(680), transform: "none", opacity: 0.75, easing: "ease-out" },
      { offset: 1, transform: "translate(60px, 60px) scale(1.5, 2.4)", opacity: 0 },
    ],
    { duration: total, fill: "both" },
  );
  // a tinta aparece por baixo da borracha enquanto ela sobe: mesma curva, mesmo tempo
  tinta.animate([{ clipPath: "inset(120% -20% -20% -20%)" }, { clipPath: `inset(${120 - (SUBIDA / tinta.offsetHeight) * 100}% -20% -20% -20%)` }], {
    duration: total - 680,
    delay: 680,
    fill: "backwards",
    easing: SAIDA,
  });
  // e seca aos poucos
  tinta.firstElementChild!.animate([{ filter: "saturate(1.6) brightness(.66)" }, { filter: "none" }], { duration: 1600, delay: 700, fill: "backwards", easing: "ease-out" });
  papel.animate(
    [
      { transform: "none" },
      { transform: "translate(1px, 4px) rotate(.22deg)", offset: 0.16 },
      { transform: "translate(-1px, -2px) rotate(-.12deg)", offset: 0.42 },
      { transform: "translate(0, 1px) rotate(.05deg)", offset: 0.7 },
      { transform: "none" },
    ],
    { duration: 300, delay: 492, easing: "ease-out" },
  );
  const fim = some.finished.then(
    () => mao.remove(),
    () => mao.remove(),
  );
  return {
    fim,
    parar() {
      movimento.cancel();
      some.cancel();
    },
  };
}
